import {
  API_BASE, isCredentialTestResponse, isCredentialsResponse, isVoiceTestResponse,
  type CredentialServiceName, type CredentialTestResponse, type CredentialsResponse, type VoiceTestResponse,
} from '../../../../packages/service-autopilot-contracts/src/index';

/** Key text only ever travels in a request body; it is never stored, logged or kept after the request. */
export class SettingsError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

const SAFE_CODES = new Set(['KEY_FORMAT', 'KEY_REJECTED', 'KEY_IS_ID', 'KEY_UNVERIFIED', 'SETTINGS_FILE_LOCKED', 'SETTINGS_RATE_LIMITED', 'SETTINGS_LOCAL_ONLY', 'VOICE_NEEDS_PLAN', 'VOICE_NOT_FOUND', 'VOICE_UNVERIFIED']);

async function call<T>(path: string, guard: (v: unknown) => v is T, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(25000);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/settings${path}`, {
      method, cache: 'no-store', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new SettingsError(0, 'OFFLINE', 'The Service Autopilot backend could not be reached. Check that it is running, then retry.');
  }
  let data: unknown = null;
  try { data = await response.json(); } catch { /* handled below */ }
  if (!response.ok) {
    const error = data && typeof data === 'object' && 'error' in data && data.error && typeof data.error === 'object' ? data.error as Record<string, unknown> : {};
    const code = typeof error.code === 'string' ? error.code : 'REQUEST_FAILED';
    if (response.status === 404) throw new SettingsError(404, 'NOT_AVAILABLE', 'Key management needs the latest backend. Restart the Service Autopilot backend once.');
    if (SAFE_CODES.has(code) && typeof error.message === 'string') throw new SettingsError(response.status, code, error.message);
    throw new SettingsError(response.status, code, `The keys could not be updated (HTTP ${response.status}). Nothing was changed. Retry.`);
  }
  if (!guard(data)) throw new SettingsError(response.status, 'INVALID_RESPONSE', 'The service returned an unexpected response. Refresh and retry.');
  return data;
}

export const loadCredentials = (refresh = false, signal?: AbortSignal) =>
  call(`/credentials${refresh ? '?refresh=1' : ''}`, isCredentialsResponse, 'GET', undefined, signal);
export const testCredential = (service: CredentialServiceName, key: string): Promise<CredentialTestResponse> =>
  call('/credentials/test', isCredentialTestResponse, 'POST', { service, key });
export const testVoice = (voiceId: string): Promise<VoiceTestResponse> => call('/voice/test', isVoiceTestResponse, 'POST', { voiceId });
export const saveCredentials = (input: { elevenlabsKey?: string; anthropicKey?: string; elevenlabsVoiceId?: string; enableAi?: boolean; force?: boolean }): Promise<CredentialsResponse> =>
  call('/credentials', isCredentialsResponse, 'PUT', input);
export const removeCredential = (service: CredentialServiceName): Promise<CredentialsResponse> =>
  call(`/credentials/${service}`, isCredentialsResponse, 'DELETE');
