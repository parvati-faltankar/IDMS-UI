import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { API_BASE, type ApiErrorResponse, type HealthResponse } from '@service-autopilot/contracts';
import { getAiProviderStatus,AnthropicProvider,defaultAiConfig,type AgentProvider,type AiConfig } from './ai/provider.js';
import {AgentRuntime} from './ai/runtime.js';
import {registerAiRoutes} from './routes/aiRoutes.js';
import {registerGrowthRoutes} from './routes/growthRoutes.js';
import {registerVoiceRoutes} from './routes/voiceRoutes.js';
import {registerSettingsRoutes} from './routes/settingsRoutes.js';
import {SqliteCrmRepository} from './repositories/crmRepository.js';
import type { MetadataStore } from './database.js';
import { registerCrmRoutes, defaultCrmOptions, type CrmOptions } from './routes/crmRoutes.js';
import { DomainError } from './domain/validation.js';
import { OperationalConflict } from './services/engagementService.js';

const metadataInput = z.strictObject({ displayName: z.string().trim().min(1).max(100) });

export function createApp(store: MetadataStore, options: CrmOptions = defaultCrmOptions(),ai:{config:AiConfig;provider?:AgentProvider}={config:defaultAiConfig}) {
  const app = express();
  const provider=ai.provider??new AnthropicProvider(ai.config);
  const runtime=new AgentRuntime(new SqliteCrmRepository(store.connection,options.scope),options.clock,provider,ai.config);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader('X-Request-Id', String(res.locals.requestId));
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '16kb' }));
  app.get(`${API_BASE}/health`, (_req, res) => {
    let database: HealthResponse['database'];
    try { database = store.status(); }
    catch { database = { status: 'unavailable', engine: 'sqlite', migrationVersion: null, foreignKeysEnabled: false, journalMode: null }; }
    const health: HealthResponse = {
      application: 'service-autopilot', status: database.status === 'connected' ? 'ok' : 'degraded',
      backend: { status: 'available', version: '0.1.0' }, database,
      ai: getAiProviderStatus(runtime.provider), checkedAt: new Date().toISOString(),
    };
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  });
  app.get(`${API_BASE}/metadata`, (_req, res) => { res.json(store.getMetadata()); });
  app.put(`${API_BASE}/metadata`, (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Use application/json.', requestId: String(res.locals.requestId) } } satisfies ApiErrorResponse);
      return;
    }
    const input = metadataInput.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request.', requestId: String(res.locals.requestId),
        issues: input.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) } } satisfies ApiErrorResponse);
      return;
    }
    res.json(store.updateMetadata(input.data.displayName));
  });
  registerCrmRoutes(app, store.connection, options);
  registerAiRoutes(app,runtime);
  registerVoiceRoutes(app);
  // Key changes from the Integration page swap the AI provider in place; AI runs already in progress keep theirs.
  registerSettingsRoutes(app,{onAiChange:({enabled,apiKey})=>runtime.useProvider(new AnthropicProvider({...ai.config,provider:enabled?'anthropic':'unavailable',apiKey}))});
  registerGrowthRoutes(app,runtime);
  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API endpoint not found.', requestId: String(res.locals.requestId) } } satisfies ApiErrorResponse);
  });
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const body: ApiErrorResponse = { error: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.', requestId: String(res.locals.requestId) } };
    let status = 500;
    if (error instanceof DomainError) {
      status = error.status; body.error.code = error.code; body.error.message = error.message;
      if (error.issues) body.error.issues = error.issues;
      if (error instanceof OperationalConflict) body.error.conflict = error.conflict;
    } else if (error instanceof Error && /VERIFIED_OWNERSHIP_OVERLAP|POLICY_ASSIGNMENT_OVERLAP|UNIQUE constraint failed|FOREIGN KEY constraint failed|CHECK constraint failed/.test(error.message)) {
      status = 409; body.error.code = 'DATA_CONFLICT'; body.error.message = 'A scoped identity, interval or reference constraint was violated.';
    } else if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.parse.failed') {
      status = 400; body.error.code = 'INVALID_JSON'; body.error.message = 'Malformed JSON body.';
    } else if (typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large') {
      status = 413; body.error.code = 'PAYLOAD_TOO_LARGE'; body.error.message = 'Request body exceeds 16 KB.';
    }
    res.status(status).json(body);
  };
  app.use(errorHandler);
  return app;
}
