export const API_BASE = '/api/service-autopilot/v1';
export * from './crm.js';
export * from './crmGuards.js';
export * from './commercial.js';
export * from './commercialGuards.js';
export * from './businessQuery.js';
export * from './engagement.js';
export * from './ai.js';
export * from './credentials.js';

export interface ApplicationMetadata {
  appId: 'service-autopilot';
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateMetadataRequest {
  displayName: string;
}

// These modes are distinct. P00.1 supplies only an unavailable provider.
export type AiProviderStatus =
  | { provider: 'anthropic'; state: 'unavailable'; reason: string }
  | { provider: 'anthropic'; state: 'test'; reason: string }
  | { provider: 'anthropic'; state: 'live'; reason: string };

export interface DatabaseStatus {
  status: 'connected' | 'unavailable';
  engine: 'sqlite';
  migrationVersion: string | null;
  foreignKeysEnabled: boolean;
  journalMode: string | null;
}

export interface HealthResponse {
  application: 'service-autopilot';
  status: 'ok' | 'degraded';
  backend: { status: 'available'; version: string };
  database: DatabaseStatus;
  ai: AiProviderStatus;
  checkedAt: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId: string;
    issues?: { path: string; message: string }[];
    conflict?: { resource: string; id: string; expectedVersion?: number; actualVersion?: number; remaining?: number; reason: string };
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
}

export function isApplicationMetadata(value: unknown): value is ApplicationMetadata {
  return isRecord(value) && value.appId === 'service-autopilot'
    && typeof value.displayName === 'string' && value.displayName.trim().length > 0
    && value.displayName.length <= 100 && isIsoDate(value.createdAt) && isIsoDate(value.updatedAt);
}

export function isHealthResponse(value: unknown): value is HealthResponse {
  if (!isRecord(value) || !isRecord(value.backend) || !isRecord(value.database) || !isRecord(value.ai)) return false;
  const db = value.database;
  return value.application === 'service-autopilot' && (value.status === 'ok' || value.status === 'degraded')
    && value.backend.status === 'available' && typeof value.backend.version === 'string'
    && (db.status === 'connected' || db.status === 'unavailable') && db.engine === 'sqlite'
    && (typeof db.migrationVersion === 'string' || db.migrationVersion === null)
    && typeof db.foreignKeysEnabled === 'boolean' && (typeof db.journalMode === 'string' || db.journalMode === null)
    && value.ai.provider === 'anthropic' && (value.ai.state === 'unavailable' || value.ai.state === 'test' || value.ai.state === 'live')
    && typeof value.ai.reason === 'string' && isIsoDate(value.checkedAt);
}
export * from './growth.js';
export * from './growthGuards.js';
export * from './growthPopulations.js';
