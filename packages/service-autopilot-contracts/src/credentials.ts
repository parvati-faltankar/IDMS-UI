/** Managed provider keys. Responses carry only a masked hint (last four characters), never a key. */
export type CredentialServiceName = 'elevenlabs' | 'anthropic';
export type CredentialState = 'ok' | 'not_configured' | 'invalid_key' | 'key_id' | 'unreachable' | 'error';
export interface CredentialStatus {
  service: CredentialServiceName;
  configured: boolean;
  hint: string | null;
  state: CredentialState;
  checkedAt: string | null;
  /** 'environment' when the server started with a value set outside .env (that value wins on restart). */
  source: 'env-file' | 'environment' | null;
}
export type VoiceCheckState = 'ok' | 'plan_required' | 'not_found' | 'invalid_key' | 'unreachable' | 'error';
/** ElevenLabs voice for spoken replies. Voice IDs are not secrets. voiceId null = the built-in voice. */
export interface VoiceSetting { voiceId: string | null; defaultVoiceId: string; state: VoiceCheckState | null; checkedAt: string | null }
export interface CredentialsResponse { elevenlabs: CredentialStatus; anthropic: CredentialStatus; aiEnabled: boolean; voice: VoiceSetting }
export interface VoiceTestResponse { voiceId: string; state: VoiceCheckState }
export interface CredentialTestResponse { service: CredentialServiceName; state: CredentialState; warning: string | null }

const STATES: readonly string[] = ['ok', 'not_configured', 'invalid_key', 'key_id', 'unreachable', 'error'];
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function isCredentialStatus(value: unknown): value is CredentialStatus {
  return record(value) && (value.service === 'elevenlabs' || value.service === 'anthropic') && typeof value.configured === 'boolean'
    && (value.hint === null || typeof value.hint === 'string') && STATES.includes(String(value.state))
    && (value.checkedAt === null || typeof value.checkedAt === 'string') && (value.source === null || value.source === 'env-file' || value.source === 'environment');
}
const VOICE_STATES: readonly string[] = ['ok', 'plan_required', 'not_found', 'invalid_key', 'unreachable', 'error'];
export function isVoiceSetting(value: unknown): value is VoiceSetting {
  return record(value) && (value.voiceId === null || typeof value.voiceId === 'string') && typeof value.defaultVoiceId === 'string'
    && (value.state === null || VOICE_STATES.includes(String(value.state))) && (value.checkedAt === null || typeof value.checkedAt === 'string');
}
export function isCredentialsResponse(value: unknown): value is CredentialsResponse {
  return record(value) && isCredentialStatus(value.elevenlabs) && isCredentialStatus(value.anthropic) && typeof value.aiEnabled === 'boolean' && isVoiceSetting(value.voice);
}
export function isVoiceTestResponse(value: unknown): value is VoiceTestResponse {
  return record(value) && typeof value.voiceId === 'string' && VOICE_STATES.includes(String(value.state));
}
export function isCredentialTestResponse(value: unknown): value is CredentialTestResponse {
  return record(value) && (value.service === 'elevenlabs' || value.service === 'anthropic') && STATES.includes(String(value.state))
    && (value.warning === null || typeof value.warning === 'string');
}
