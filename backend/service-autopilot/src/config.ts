import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { z } from 'zod';

export const packageRoot = fileURLToPath(new URL('../', import.meta.url));

const environmentSchema = z.object({
  HOST: z.enum(['127.0.0.1', 'localhost', '::1']).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4317),
  DATABASE_PATH: z.string().trim().min(1).default('./var/service-autopilot.sqlite'),
  AI_PROVIDER: z.enum(['unavailable','anthropic']).default('unavailable'),
  ANTHROPIC_API_KEY: z.string().trim().optional(),
  ANTHROPIC_MODEL: z.string().trim().min(1).max(150).optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(60000),
  AI_MAX_TOOL_CALLS: z.coerce.number().int().min(1).max(8).default(8),
  SYNTHETIC_DEALER_ID: z.string().regex(/^[A-Za-z0-9_.:-]+$/).default('demo-dealer'),
  SYNTHETIC_OUTLET_ID: z.string().regex(/^[A-Za-z0-9_.:-]+$/).default('demo-outlet'),
  DEMO_BUSINESS_DATE: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00Z`); return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }).default('2026-12-10'),
});

export function readConfig(environment: NodeJS.ProcessEnv = process.env) {
  const values = environmentSchema.parse(environment);
  return { host: values.HOST, port: values.PORT, databasePath: resolve(packageRoot, values.DATABASE_PATH),
    scope: { dealerId: values.SYNTHETIC_DEALER_ID, outletId: values.SYNTHETIC_OUTLET_ID }, businessDate: values.DEMO_BUSINESS_DATE,
    ai:{provider:values.AI_PROVIDER,apiKey:values.ANTHROPIC_API_KEY,model:values.ANTHROPIC_MODEL,timeoutMs:values.AI_TIMEOUT_MS,maxToolCalls:values.AI_MAX_TOOL_CALLS} };
}
