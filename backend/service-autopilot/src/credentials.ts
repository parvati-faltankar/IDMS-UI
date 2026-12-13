import { createHash, randomBytes } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { packageRoot } from './config.js';

/** Provider keys that can be managed from the Integration page. Values are never returned, logged or echoed. */
export type CredentialService = 'elevenlabs' | 'anthropic';
export const CREDENTIAL_SERVICES: readonly CredentialService[] = ['elevenlabs', 'anthropic'];
export const ENV_KEYS = { elevenlabs: 'ELEVENLABS_API_KEY', anthropic: 'ANTHROPIC_API_KEY' } as const;
export type KeyCheck = 'ok' | 'invalid_key' | 'key_id' | 'unreachable' | 'error';

export const envFilePath = () => join(packageRoot, '.env');
export const keyFingerprint = (key: string) => createHash('sha256').update(key.trim()).digest('hex').slice(0, 16);
export const keyHint = (key: string | undefined) => (key?.trim() ? `••••${key.trim().slice(-4)}` : null);

/** Returns a plain message when the key cannot safely be stored, otherwise null. Blocks .env injection. */
export function keyFormatProblem(raw: string): string | null {
  const key = raw.trim();
  if (!key) return 'Enter a key.';
  if (/[^\x21-\x7E]/.test(key)) return 'A key cannot contain spaces, line breaks or special characters. Copy it again.';
  if (/[#"'`\\$]/.test(key)) return 'A key cannot contain quotes, #, $ or backslashes. Copy it again.';
  if (key.length < 20 || key.length > 200) return 'That does not look like a full key (expected 20–200 characters). Copy it again.';
  return null;
}

/** Soft check only: older ElevenLabs keys have no prefix, so this never blocks a save. */
export function keyPrefixWarning(service: CredentialService, raw: string): string | null {
  const key = raw.trim();
  if (service === 'anthropic' && !key.startsWith('sk-ant-')) return 'Anthropic keys usually start with sk-ant-.';
  if (service === 'elevenlabs' && !key.startsWith('sk_')) return 'Current ElevenLabs keys start with sk_. Make sure you copied the key itself, not its ID.';
  return null;
}

/** Changes only the named lines; keeps every other line, comment, order and line ending. Missing keys are appended. */
export function applyEnvChanges(text: string, changes: Readonly<Record<string, string>>): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.length ? text.split('\n') : [];
  const seen = new Set<string>();
  const next = lines.map((line) => {
    const cr = line.endsWith('\r') ? '\r' : '';
    const body = cr ? line.slice(0, -1) : line;
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(body);
    const name = match?.[1];
    if (!name || !(name in changes)) return line;
    seen.add(name);
    return `${name}=${changes[name]}${cr}`;
  });
  const missing = Object.keys(changes).filter((name) => !seen.has(name));
  if (!missing.length) return next.join('\n');
  let out = next.join('\n');
  if (out.length && !out.endsWith('\n')) out += eol;
  return out + missing.map((name) => `${name}=${changes[name]}`).join(eol) + eol;
}

/** Reads one value from a .env text the way the file would be loaded (last assignment wins, optional quotes). */
export function readEnvValue(text: string, name: string): string | undefined {
  let value: string | undefined;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (match?.[1] !== name) continue;
    const raw2 = (match[2] ?? '').trim();
    value = /^(['"]).*\1$/.test(raw2) ? raw2.slice(1, -1) : raw2.replace(/\s+#.*$/, '');
  }
  return value;
}

export function readEnvFileSync(path: string): string {
  try { return readFileSync(path, 'utf8'); } catch { return ''; }
}

export class EnvWriteError extends Error {}
const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES']);
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let queue: Promise<unknown> = Promise.resolve();

/** Atomic and serialized: temp file + rename, retried while Windows holds the file. No backup copy of old keys is kept. */
export function writeEnvFile(path: string, changes: Readonly<Record<string, string>>, retries = 5): Promise<void> {
  const task = queue.then(async () => {
    let current = '';
    try { current = await readFile(path, 'utf8'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new EnvWriteError('The settings file could not be read.'); }
    const temp = `${path}.tmp-${randomBytes(6).toString('hex')}`;
    try {
      await writeFile(temp, applyEnvChanges(current, changes), { encoding: 'utf8', mode: 0o600 });
      for (let attempt = 0; ; attempt++) {
        try { await rename(temp, path); return; }
        catch (error) {
          if (attempt >= retries || !RETRYABLE.has(String((error as NodeJS.ErrnoException).code))) throw error;
          await pause(100);
        }
      }
    } catch (error) {
      await rm(temp, { force: true }).catch(() => {});
      if (error instanceof EnvWriteError) throw error;
      throw new EnvWriteError(RETRYABLE.has(String((error as NodeJS.ErrnoException).code))
        ? 'The settings file is locked. Close .env in your editor and save again. Nothing was changed.'
        : 'The settings file could not be saved (check disk space and folder permissions). Nothing was changed.');
    }
  });
  queue = task.catch(() => {});
  return task;
}

const ELEVENLABS_TOKEN_URL = 'https://api.elevenlabs.io/v1/single-use-token/realtime_scribe?max_session_duration_seconds=60';

async function boundedText(response: Response): Promise<string> {
  try { return (await response.text()).slice(0, 2000); } catch { return ''; }
}

/** Free check: one single-use realtime token, discarded unread. */
export async function checkElevenLabsKey(key: string, fetchImpl: typeof fetch = fetch, timeoutMs = 10000): Promise<KeyCheck> {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(ELEVENLABS_TOKEN_URL, { method: 'POST', headers: { 'xi-api-key': key.trim() }, signal: controller.signal });
    if (response.ok) { await response.body?.cancel().catch(() => {}); return 'ok'; }
    const text = await boundedText(response);
    if (text.includes('api_key_id_used_as_api_key')) return 'key_id';
    if (response.status === 401 || response.status === 403 || text.includes('invalid_api_key')) return 'invalid_key';
    return 'error';
  } catch { return 'unreachable'; }
  finally { clearTimeout(timer); }
}

/** Free check: list one model. */
export async function checkAnthropicKey(key: string, fetchImpl: typeof fetch = fetch, timeoutMs = 10000): Promise<KeyCheck> {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl('https://api.anthropic.com/v1/models?limit=1', {
      headers: { 'x-api-key': key.trim(), 'anthropic-version': '2023-06-01' }, signal: controller.signal,
    });
    await response.body?.cancel().catch(() => {});
    if (response.ok) return 'ok';
    return response.status === 401 || response.status === 403 ? 'invalid_key' : 'error';
  } catch { return 'unreachable'; }
  finally { clearTimeout(timer); }
}

/** ElevenLabs voice used for spoken replies. Voice IDs are not secrets. */
export const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb'; // built-in voice, available on every plan
export type VoiceCheck = 'ok' | 'plan_required' | 'not_found' | 'invalid_key' | 'unreachable' | 'error';
export function voiceIdProblem(raw: string): string | null {
  const id = raw.trim();
  if (!id) return null; // empty = use the built-in voice
  return /^[A-Za-z0-9]{10,40}$/.test(id) ? null : 'A voice ID is 10–40 letters and numbers. Copy it from ElevenLabs → Voices → (voice) → ID.';
}
/** Speaks two characters ("Hi") with the voice: the only check that proves the plan allows it. */
export async function checkElevenLabsVoice(key: string, voiceId: string, fetchImpl: typeof fetch = fetch, timeoutMs = 10000): Promise<VoiceCheck> {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: 'POST', signal: controller.signal,
      headers: { 'xi-api-key': key.trim(), 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: 'Hi', model_id: process.env.ELEVENLABS_TTS_MODEL?.trim() || 'eleven_multilingual_v2' }),
    });
    if (response.ok) { await response.body?.cancel().catch(() => {}); return 'ok'; }
    const text = await boundedText(response);
    if (response.status === 402 || /paid_plan_required|library voice/i.test(text)) return 'plan_required';
    if (response.status === 404 || /voice_not_found/i.test(text)) return 'not_found';
    if (response.status === 401 || response.status === 403 || /invalid_api_key|api_key_id_used/.test(text)) return 'invalid_key';
    return 'error';
  } catch { return 'unreachable'; }
  finally { clearTimeout(timer); }
}
