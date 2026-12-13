import express from 'express';
import { z } from 'zod';
import { API_BASE, type CredentialsResponse, type CredentialState, type CredentialStatus, type VoiceSetting } from '@service-autopilot/contracts';
import { DomainError } from '../domain/validation.js';
import {
  CREDENTIAL_SERVICES, DEFAULT_VOICE_ID, ENV_KEYS, EnvWriteError, checkAnthropicKey, checkElevenLabsKey, checkElevenLabsVoice, envFilePath, voiceIdProblem, type VoiceCheck, keyFingerprint, keyFormatProblem,
  keyHint, keyPrefixWarning, readEnvFileSync, readEnvValue, writeEnvFile, type CredentialService, type KeyCheck,
} from '../credentials.js';

export type AiChange = { enabled: boolean; apiKey: string | undefined };
export type SettingsOptions = {
  envPath?: string; env?: NodeJS.ProcessEnv; fetch?: typeof fetch; now?: () => number;
  /** Called after a saved change to the Anthropic key or AI switch, so the server can swap its AI provider without a restart. */
  onAiChange?: (change: AiChange) => void;
};

const OK_TTL_MS = 10 * 60 * 1000, FAILURE_TTL_MS = 60 * 1000, WRITE_LIMIT = 10, WINDOW_MS = 60 * 1000;
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const NAMES: Record<CredentialService, string> = { elevenlabs: 'ElevenLabs', anthropic: 'Anthropic' };
const serviceSchema = z.enum(['elevenlabs', 'anthropic']);
const keySchema = z.string().max(300);
const testInput = z.strictObject({ service: serviceSchema, key: keySchema });
const voiceSchema = z.string().max(60);
const voiceInput = z.strictObject({ voiceId: voiceSchema });
const saveInput = z.strictObject({ elevenlabsKey: keySchema.optional(), anthropicKey: keySchema.optional(), elevenlabsVoiceId: voiceSchema.optional(), enableAi: z.boolean().optional(), force: z.boolean().optional() })
  .refine((v) => v.elevenlabsKey !== undefined || v.anthropicKey !== undefined || v.elevenlabsVoiceId !== undefined || v.enableAi !== undefined, 'Nothing to save.');
const VOICE_OK_TTL_MS = 6 * 60 * 60 * 1000, VOICE_FAILURE_TTL_MS = 10 * 60 * 1000;

/** Plain-language result of a voice check that blocks saving (unless the admin chooses Save anyway where allowed). */
export function voiceMessage(state: VoiceCheck): string {
  switch (state) {
    case 'plan_required': return 'This is a Voice Library voice, and your ElevenLabs plan cannot use library voices through the API. Upgrade to a paid ElevenLabs plan, or Save anyway: replies use the built-in voice until the plan allows it, then switch automatically.';
    case 'not_found': return 'ElevenLabs has no voice with this ID for this account. Copy the ID again from ElevenLabs → Voices. Nothing was changed.';
    case 'invalid_key': return 'The ElevenLabs key was rejected, so the voice cannot be checked. Update the key first. Nothing was changed.';
    case 'unreachable': return 'ElevenLabs could not be reached to check this voice. Check the network, or choose Save anyway.';
    default: return 'ElevenLabs did not confirm this voice. Retry, or choose Save anyway.';
  }
}

function hostname(value: string, withScheme: boolean): string {
  try { return new URL(withScheme ? value : `http://${value}`).hostname; } catch { return ''; }
}

/** Plain-language result of a rejected key; nothing is saved in these cases. */
export function rejectionMessage(service: CredentialService, state: KeyCheck): string {
  if (state === 'key_id') return 'This is the key ID, not the key. In ElevenLabs → Developers → API keys, create a key and copy the secret shown once (it starts with sk_). Nothing was changed.';
  if (state === 'invalid_key') return service === 'elevenlabs'
    ? 'ElevenLabs rejected this key. Copy it again from elevenlabs.io → Developers → API keys. Nothing was changed.'
    : 'Anthropic rejected this key. Copy it again from console.anthropic.com → API keys. Nothing was changed.';
  return `${NAMES[service]} could not be reached to check this key. Check the network, or choose Save anyway.`;
}

export function createSettingsRouter(options: SettingsOptions = {}) {
  const router = express.Router();
  const env = options.env ?? process.env, envPath = options.envPath ?? envFilePath(), now = options.now ?? Date.now;
  const fetchImpl = options.fetch ?? fetch;
  // A value present at start-up that differs from .env came from the OS environment; it wins again on every restart.
  const startupFile = readEnvFileSync(envPath);
  const outsideFile = Object.fromEntries(CREDENTIAL_SERVICES.map((s) => {
    const live = env[ENV_KEYS[s]]?.trim();
    return [s, !!live && live !== readEnvValue(startupFile, ENV_KEYS[s])?.trim()];
  })) as Record<CredentialService, boolean>;
  const cache = new Map<CredentialService, { fp: string; state: KeyCheck; checkedAt: string; expiresAt: number }>();
  const inFlight = new Map<string, Promise<{ state: KeyCheck; checkedAt: string }>>();
  let writes: number[] = [];
  let voiceCache: { id: string; state: VoiceCheck; checkedAt: string; expiresAt: number } | null = null;
  let voiceInFlight: { id: string; promise: Promise<{ state: VoiceCheck; checkedAt: string }> } | null = null;
  function rememberVoice(key: string, voiceId: string, state: VoiceCheck) {
    const at = now(), checkedAt = new Date(at).toISOString();
    voiceCache = { id: `${keyFingerprint(key)}:${voiceId}`, state, checkedAt, expiresAt: at + (state === 'ok' ? VOICE_OK_TTL_MS : VOICE_FAILURE_TTL_MS) };
    return { state, checkedAt };
  }
  async function voiceStatus(refresh = false): Promise<VoiceSetting> {
    const voiceId = env.ELEVENLABS_VOICE_ID?.trim() || null, key = env[ENV_KEYS.elevenlabs]?.trim();
    const base = { voiceId, defaultVoiceId: DEFAULT_VOICE_ID };
    if (!voiceId || voiceId === DEFAULT_VOICE_ID || !key) return { ...base, state: null, checkedAt: null };
    const id = `${keyFingerprint(key)}:${voiceId}`;
    if (!refresh && voiceCache?.id === id && now() < voiceCache.expiresAt) return { ...base, state: voiceCache.state, checkedAt: voiceCache.checkedAt };
    if (voiceInFlight?.id !== id) {
      const promise: Promise<{ state: VoiceCheck; checkedAt: string }> = checkElevenLabsVoice(key, voiceId, fetchImpl).then((state) => rememberVoice(key, voiceId, state))
        .finally(() => { if (voiceInFlight?.promise === promise) voiceInFlight = null; });
      voiceInFlight = { id, promise };
    }
    const fresh = await voiceInFlight.promise;
    return { ...base, ...fresh };
  }

  const check = (service: CredentialService, key: string) => (service === 'elevenlabs' ? checkElevenLabsKey : checkAnthropicKey)(key, fetchImpl);
  function remember(service: CredentialService, key: string, state: KeyCheck) {
    const at = now(), checkedAt = new Date(at).toISOString();
    cache.set(service, { fp: keyFingerprint(key), state, checkedAt, expiresAt: at + (state === 'ok' ? OK_TTL_MS : FAILURE_TTL_MS) });
    return { state, checkedAt };
  }
  async function status(service: CredentialService, refresh = false): Promise<CredentialStatus> {
    const key = env[ENV_KEYS[service]]?.trim();
    const base = { service, configured: !!key, hint: keyHint(key), source: key ? (outsideFile[service] ? 'environment' as const : 'env-file' as const) : null };
    if (!key) return { ...base, state: 'not_configured', checkedAt: null };
    const fp = keyFingerprint(key), hit = cache.get(service);
    if (!refresh && hit && hit.fp === fp && now() < hit.expiresAt) return { ...base, state: hit.state, checkedAt: hit.checkedAt };
    const id = `${service}:${fp}`;
    let pending = inFlight.get(id);
    if (!pending) {
      pending = check(service, key).then((state) => remember(service, key, state)).finally(() => inFlight.delete(id));
      inFlight.set(id, pending);
    }
    // Use this check's own result: a save or remove may change the cache while the provider is answering.
    const fresh = await pending;
    return { ...base, state: fresh.state as CredentialState, checkedAt: fresh.checkedAt };
  }
  async function body(refresh = false): Promise<CredentialsResponse> {
    const [elevenlabs, anthropic, voice] = await Promise.all([status('elevenlabs', refresh), status('anthropic', refresh), voiceStatus(refresh)]);
    return { elevenlabs, anthropic, aiEnabled: env.AI_PROVIDER === 'anthropic', voice };
  }
  function limit() {
    const at = now();
    writes = writes.filter((t) => at - t < WINDOW_MS);
    if (writes.length >= WRITE_LIMIT) throw new DomainError(429, 'SETTINGS_RATE_LIMITED', 'Too many key checks. Wait a minute and try again.');
    writes.push(at);
  }
  function requireJson(req: express.Request) {
    if (!req.is('application/json')) throw new DomainError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json.');
  }
  function invalid(message: string): never { throw new DomainError(400, 'KEY_FORMAT', message); }
  async function save(changes: Record<string, string>) {
    try { await writeEnvFile(envPath, changes); }
    catch (error) {
      throw new DomainError(503, 'SETTINGS_FILE_LOCKED', error instanceof EnvWriteError ? error.message : 'The settings file could not be saved. Nothing was changed.');
    }
    Object.assign(env, changes); // Applied only after the file write succeeded.
    if (ENV_KEYS.anthropic in changes || 'AI_PROVIDER' in changes) {
      options.onAiChange?.({ enabled: env.AI_PROVIDER === 'anthropic', apiKey: env[ENV_KEYS.anthropic]?.trim() || undefined });
    }
  }

  // Keys can only be changed from this computer: loopback Host (blocks DNS rebinding) and, when sent, a loopback Origin.
  router.use((req, _res, next) => {
    if (!LOOPBACK.has(hostname(req.headers.host ?? '', false))) throw new DomainError(403, 'SETTINGS_LOCAL_ONLY', 'Keys can only be managed on the computer running Service Autopilot.');
    // Browsers mark requests from other websites (even <img> tags that send no Origin) as cross-site.
    if (req.headers['sec-fetch-site'] === 'cross-site') throw new DomainError(403, 'SETTINGS_LOCAL_ONLY', 'Keys can only be managed on the computer running Service Autopilot.');
    const origin = req.headers.origin;
    if (origin !== undefined && !LOOPBACK.has(hostname(origin, true))) throw new DomainError(403, 'SETTINGS_LOCAL_ONLY', 'Keys can only be managed on the computer running Service Autopilot.');
    next();
  });
  router.get('/credentials', async (req, res) => {
    const refresh = req.query.refresh === '1';
    if (refresh) limit();
    res.json(await body(refresh));
  });
  router.post('/credentials/test', async (req, res) => {
    requireJson(req);
    const input = testInput.safeParse(req.body);
    if (!input.success) invalid('Choose a service and enter a key.');
    const problem = keyFormatProblem(input.data.key);
    if (problem) invalid(problem);
    limit();
    res.json({ service: input.data.service, state: await check(input.data.service, input.data.key), warning: keyPrefixWarning(input.data.service, input.data.key) });
  });
  router.post('/voice/test', async (req, res) => {
    requireJson(req);
    const input = voiceInput.safeParse(req.body);
    if (!input.success || !input.data.voiceId.trim()) invalid('Enter a voice ID.');
    const problem = voiceIdProblem(input.data.voiceId);
    if (problem) invalid(problem);
    const key = env[ENV_KEYS.elevenlabs]?.trim();
    if (!key) throw new DomainError(400, 'KEY_FORMAT', 'Save the ElevenLabs key first, then test a voice.');
    limit();
    const voiceId = input.data.voiceId.trim();
    res.json({ voiceId, state: await checkElevenLabsVoice(key, voiceId, fetchImpl) });
  });
  router.put('/credentials', async (req, res) => {
    requireJson(req);
    const input = saveInput.safeParse(req.body);
    if (!input.success) invalid('Enter a key to save.');
    const keys: [CredentialService, string][] = [];
    if (input.data.elevenlabsKey !== undefined) keys.push(['elevenlabs', input.data.elevenlabsKey.trim()]);
    if (input.data.anthropicKey !== undefined) keys.push(['anthropic', input.data.anthropicKey.trim()]);
    for (const [, key] of keys) { const problem = keyFormatProblem(key); if (problem) invalid(problem); }
    const voiceId = input.data.elevenlabsVoiceId?.trim();
    if (voiceId !== undefined) { const problem = voiceIdProblem(voiceId); if (problem) invalid(problem); }
    limit();
    const results = await Promise.all(keys.map(async ([service, key]) => [service, key, await check(service, key)] as const));
    for (const [service, , state] of results) {
      if (state === 'invalid_key' || state === 'key_id') throw new DomainError(400, state === 'key_id' ? 'KEY_IS_ID' : 'KEY_REJECTED', rejectionMessage(service, state));
    }
    const unverified = results.find(([, , state]) => state !== 'ok');
    if (unverified && !input.data.force) throw new DomainError(409, 'KEY_UNVERIFIED', rejectionMessage(unverified[0], unverified[2]));
    // The voice is checked with the key that will be in use after this save.
    const voiceKey = (input.data.elevenlabsKey?.trim() || env[ENV_KEYS.elevenlabs]?.trim()) ?? '';
    let voiceResult: VoiceCheck | null = null;
    if (voiceId && voiceId !== DEFAULT_VOICE_ID) {
      if (!voiceKey) throw new DomainError(400, 'KEY_FORMAT', 'Save the ElevenLabs key first, then the voice.');
      voiceResult = await checkElevenLabsVoice(voiceKey, voiceId, fetchImpl);
      if (voiceResult === 'not_found' || voiceResult === 'invalid_key') throw new DomainError(400, voiceResult === 'not_found' ? 'VOICE_NOT_FOUND' : 'KEY_REJECTED', voiceMessage(voiceResult));
      if (voiceResult !== 'ok' && !input.data.force) throw new DomainError(409, voiceResult === 'plan_required' ? 'VOICE_NEEDS_PLAN' : 'VOICE_UNVERIFIED', voiceMessage(voiceResult));
    }
    const changes: Record<string, string> = {};
    for (const [service, key] of keys) changes[ENV_KEYS[service]] = key;
    if (voiceId !== undefined) changes.ELEVENLABS_VOICE_ID = voiceId;
    const enable = input.data.enableAi ?? (input.data.anthropicKey !== undefined ? true : undefined);
    if (enable !== undefined) changes.AI_PROVIDER = enable ? 'anthropic' : 'unavailable';
    await save(changes);
    for (const [service, key, state] of results) remember(service, key, state);
    if (voiceId && voiceResult) rememberVoice(voiceKey, voiceId, voiceResult);
    console.info(`Service Autopilot: ${[...keys.map(([s]) => s), ...voiceId !== undefined ? ['voice'] : []].join(', ') || 'AI switch'} updated (request ${String(res.locals.requestId)})`);
    res.json(await body());
  });
  router.delete('/credentials/:service', async (req, res) => {
    const service = serviceSchema.safeParse(req.params.service);
    if (!service.success) throw new DomainError(404, 'NOT_FOUND', 'Unknown service.');
    limit();
    await save({ [ENV_KEYS[service.data]]: '' });
    cache.delete(service.data);
    console.info(`Service Autopilot: ${service.data} key removed (request ${String(res.locals.requestId)})`);
    res.json(await body());
  });
  return router;
}

export function registerSettingsRoutes(app: express.Express, options: SettingsOptions = {}) {
  app.use(`${API_BASE}/settings`, createSettingsRouter(options));
}
