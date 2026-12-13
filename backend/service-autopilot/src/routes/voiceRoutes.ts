import express, {type ErrorRequestHandler} from 'express';
import {API_BASE} from '@service-autopilot/contracts';
import {z} from 'zod';
import {DomainError} from '../domain/validation.js';
import {DEFAULT_VOICE_ID, keyFingerprint} from '../credentials.js';
export type {ErrorRequestHandler} from 'express';

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const VOICE_TIMEOUT_MS = 45000;

// Accept canonical mono PCM WAV only. Inspect actual sample data, never a client duration claim.
export function validateVoiceAudio(audio: Buffer): number {
  if (audio.length > MAX_AUDIO_BYTES) throw new DomainError(413, 'VOICE_TOO_LARGE', 'Record up to 60 seconds (10 MB maximum).');
  if (audio.length < 44 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE'
    || audio.readUInt32LE(4) !== audio.length - 8 || audio.toString('ascii', 12, 16) !== 'fmt '
    || audio.readUInt32LE(16) !== 16 || audio.readUInt16LE(20) !== 1 || audio.readUInt16LE(22) !== 1
    || audio.readUInt32LE(24) !== 16000 || audio.readUInt32LE(28) !== 32000 || audio.readUInt16LE(32) !== 2
    || audio.readUInt16LE(34) !== 16 || audio.toString('ascii', 36, 40) !== 'data'
    || audio.readUInt32LE(40) !== audio.length - 44 || (audio.length - 44) % 2 !== 0) {
    throw new DomainError(415, 'VOICE_FORMAT', 'Use a mono 16 kHz PCM WAV recording.');
  }
  const duration = (audio.length - 44) / 32000;
  if (duration < 0.1) throw new DomainError(400, 'VOICE_EMPTY', 'No speech recorded. Try again or type your message.');
  if (duration > 60) throw new DomainError(400, 'VOICE_DURATION', 'Record up to 60 seconds.');
  return duration;
}

const transcriptSchema = z.object({
  text: z.string().trim().min(1).max(12000),
  language_code: z.string().regex(/^[a-z]{2,3}$/),
  language_probability: z.number().min(0).max(1),
  words: z.array(z.object({type: z.string(), text: z.string()})).max(12000),
});

const speechInput = z.strictObject({text: z.string().trim().min(1).max(4000)});
async function readSpeech(response: Response): Promise<Buffer> {
  if (!response.headers.get('content-type')?.toLowerCase().startsWith('audio/mpeg') || !response.body
    || Number(response.headers.get('content-length') ?? 0) > MAX_AUDIO_BYTES) { await response.body?.cancel(); throw new Error('Invalid audio'); }
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.length;
      if (size > MAX_AUDIO_BYTES) throw new Error('Audio limit');
      chunks.push(part.value);
    }
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
  const audio = Buffer.concat(chunks);
  if (audio.length < 3 || !(audio.toString('ascii', 0, 3) === 'ID3' || (audio[0] === 255 && (audio[1]! & 224) === 224))) throw new Error('Invalid MP3');
  return audio;
}

const REALTIME_TOKEN_URL = 'https://api.elevenlabs.io/v1/single-use-token/realtime_scribe?max_session_duration_seconds=60';
const UNREACHABLE_MESSAGE = 'The voice service could not be reached from the server. Check the network, or type meanwhile.';
const isAuthFailure = (status: number) => status === 401 || status === 403;
/** A rejected key: 401/403, or a key ID pasted in place of the key (ElevenLabs answers 400). Reads at most 2 KB, never returned. */
async function keyRejected(response: Response): Promise<boolean> {
  if (isAuthFailure(response.status)) { await response.body?.cancel().catch(() => {}); return true; }
  const text = await response.text().then(t => t.slice(0, 2000), () => '');
  return text.includes('api_key_id_used_as_api_key') || text.includes('invalid_api_key');
}
/** True when ElevenLabs refused the chosen voice (plan or missing voice), not the key. Reads at most 2 KB; never returned. */
async function voiceRefused(response: Response): Promise<boolean> {
  if (response.status !== 402 && response.status !== 404 && response.status !== 400) return false;
  const text = await response.clone().text().then(t => t.slice(0, 2000), () => '');
  return response.status === 402 || /paid_plan_required|voice_not_found|library voice/i.test(text);
}
const keyInvalidError = () => new DomainError(503, 'VOICE_KEY_INVALID', 'Voice service sign-in failed: the ElevenLabs key was rejected. Ask your admin to update it. You can type meanwhile.');

export type VoiceStatusState = 'ok' | 'not_configured' | 'invalid_key' | 'unreachable' | 'error';
export type VoiceStatusBody = {configured: boolean; state: VoiceStatusState; checkedAt: string | null};
const STATUS_OK_TTL_MS = 10 * 60 * 1000, STATUS_FAILURE_TTL_MS = 60 * 1000;

export function createVoiceRouter(options: {apiKey?: string; fetch?: typeof fetch; timeoutMs?: number; now?: () => number} = {}) {
  const router = express.Router();
  // Key + voice that ElevenLabs refused for plan reasons; retried after 10 minutes so a plan upgrade takes effect by itself.
  let blockedVoice: string | null = null, blockedUntil = 0;
  const now = options.now ?? Date.now;
  // Keyed to the key itself: a key saved from the Integration page is re-checked at once instead of serving the old result.
  let cached: {body: VoiceStatusBody; expiresAt: number; fp: string} | null = null;
  let inFlight: {fp: string; promise: Promise<VoiceStatusBody>} | null = null;
  async function checkProvider(apiKey: string): Promise<VoiceStatusBody> {
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 10000);
    let state: VoiceStatusState;
    try {
      const response = await (options.fetch ?? fetch)(REALTIME_TOKEN_URL, {method: 'POST', headers: {'xi-api-key': apiKey}, signal: controller.signal});
      if (response.ok) { await response.body?.cancel().catch(() => {}); state = 'ok'; } // the single-use token is discarded unread
      else state = await keyRejected(response) ? 'invalid_key' : 'error';
    } catch { state = 'unreachable'; }
    finally { clearTimeout(timeout); }
    const at = now();
    const body: VoiceStatusBody = {configured: true, state, checkedAt: new Date(at).toISOString()};
    cached = {body, fp: keyFingerprint(apiKey), expiresAt: at + (state === 'ok' ? STATUS_OK_TTL_MS : STATUS_FAILURE_TTL_MS)};
    return body;
  }
  router.get('/status', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const apiKey = options.apiKey ?? process.env.ELEVENLABS_API_KEY;
    if (!apiKey?.trim()) { res.json({configured: false, state: 'not_configured', checkedAt: null} satisfies VoiceStatusBody); return; }
    const fp = keyFingerprint(apiKey);
    if (cached && cached.fp === fp && now() < cached.expiresAt) { res.json(cached.body); return; }
    if (inFlight?.fp !== fp) { const promise: Promise<VoiceStatusBody> = checkProvider(apiKey).finally(() => { if (inFlight?.promise === promise) inFlight = null; }); inFlight = {fp, promise}; }
    res.json(await inFlight.promise);
  });
  router.post('/realtime-token',async (_req,res)=>{
    const apiKey=options.apiKey??process.env.ELEVENLABS_API_KEY;
    if(!apiKey?.trim())throw new DomainError(503,'VOICE_UNAVAILABLE','Voice input is unavailable. You can type your question.');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    const cancel=()=>{if(!res.writableEnded)controller.abort();};res.on('close',cancel);
    try{
      let response:Response;
      try{response=await (options.fetch??fetch)(REALTIME_TOKEN_URL,{method:'POST',headers:{'xi-api-key':apiKey},signal:controller.signal});}
      catch(error){if(controller.signal.aborted)throw error;throw new DomainError(503,'VOICE_PROVIDER_UNREACHABLE',UNREACHABLE_MESSAGE);}
      if(!response.ok){if(await keyRejected(response))throw keyInvalidError();throw new Error('Token unavailable');}
      const result=z.object({token:z.string().min(10).max(4096)}).safeParse(await response.json());
      if(!result.success)throw new Error('Invalid token');
      if(!res.destroyed)res.set('Cache-Control','no-store').json({token:result.data.token});
    }catch(error){if(!res.destroyed){if(error instanceof DomainError)throw error;throw new DomainError(503,'VOICE_UNAVAILABLE','Voice input is unavailable right now. Retry or type your question.');}}
    finally{clearTimeout(timeout);res.off('close',cancel);}
  });
  router.post('/speech', express.json({limit: '16kb'}), async (req, res) => {
    if (!req.is('application/json')) throw new DomainError(415, 'VOICE_FORMAT', 'Use application/json.');
    const input = speechInput.safeParse(req.body);
    if (!input.success) throw new DomainError(400, 'VOICE_SPEECH_INPUT', 'Choose an answer of up to 4,000 characters to read aloud.');
    const apiKey = options.apiKey ?? process.env.ELEVENLABS_API_KEY;
    if (!apiKey?.trim()) throw new DomainError(503, 'VOICE_UNAVAILABLE', 'Spoken replies are unavailable. Your answer is still available as text.');
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? VOICE_TIMEOUT_MS);
    const cancel = () => { if (!res.writableEnded) controller.abort(); }; res.on('close', cancel);
    try {
      const configured = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
      const speak = (voice: string) => (options.fetch ?? fetch)(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
        method: 'POST', headers: {'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg'},
        body: JSON.stringify({text: input.data.text, model_id: process.env.ELEVENLABS_TTS_MODEL?.trim()||'eleven_multilingual_v2'}), signal: controller.signal,
      });
      const blockedKey = `${keyFingerprint(apiKey)}:${configured}`;
      const skip = blockedVoice === blockedKey && now() < blockedUntil;
      let response = await speak(configured === DEFAULT_VOICE_ID || !skip ? configured : DEFAULT_VOICE_ID);
      // A Voice Library voice needs a paid ElevenLabs plan (and a deleted voice is 404): fall back to the built-in voice so replies still speak.
      if (!response.ok && configured !== DEFAULT_VOICE_ID && !skip && await voiceRefused(response)) {
        blockedVoice = blockedKey; blockedUntil = now() + 10 * 60 * 1000;
        console.warn('Service Autopilot: ELEVENLABS_VOICE_ID is not usable with this ElevenLabs plan; using the built-in voice.');
        response = await speak(DEFAULT_VOICE_ID);
      }
      else if (response.ok && blockedVoice === blockedKey && !skip) blockedVoice = null; // the chosen voice works again
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        if (isAuthFailure(response.status)) throw keyInvalidError();
        throw new DomainError(response.status === 429 ? 429 : 502, 'VOICE_SPEECH_PROVIDER', 'Spoken replies are unavailable right now. Read the answer or retry.');
      }
      const audio = await readSpeech(response);
      if (!res.destroyed) res.set({'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}).send(audio);
    } catch (error) {
      if (res.destroyed) return;
      if (controller.signal.aborted) throw new DomainError(504, 'VOICE_SPEECH_TIMEOUT', 'The spoken reply took too long. Read the answer or retry.');
      if (error instanceof DomainError) throw error;
      throw new DomainError(502, 'VOICE_SPEECH_PROVIDER', 'Spoken replies are unavailable right now. Read the answer or retry.');
    } finally { clearTimeout(timeout); res.off('close', cancel); }
  });
  router.post('/transcriptions', (req, res, next) => {
    if (!req.is('audio/wav')) return next(new DomainError(415, 'VOICE_FORMAT', 'Use audio/wav.'));
    const uploadTimer = setTimeout(() => req.destroy(), 15000);
    const finishUpload = () => clearTimeout(uploadTimer);
    req.once('end', finishUpload);
    req.once('close', finishUpload);
    res.setHeader('Cache-Control', 'no-store');
    next();
  }, express.raw({type: 'audio/wav', limit: MAX_AUDIO_BYTES, inflate: false}), async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw new DomainError(400, 'VOICE_EMPTY', 'No recording received.');
    validateVoiceAudio(req.body);
    const apiKey = options.apiKey ?? process.env.ELEVENLABS_API_KEY;
    if (!apiKey?.trim()) throw new DomainError(503, 'VOICE_UNAVAILABLE', 'Voice input is unavailable. You can still type your message.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? VOICE_TIMEOUT_MS);
    const cancel = () => { if (!res.writableEnded) controller.abort(); };
    res.on('close', cancel);
    try {
      const form = new FormData();
      form.set('file', new Blob([new Uint8Array(req.body)], {type: 'audio/wav'}), 'recording.wav');
      form.set('model_id', 'scribe_v2');
      // Omit language_code for automatic detection, including English/Hindi mixed speech.
      form.set('tag_audio_events', 'false');
      form.set('diarize', 'false');
      const response = await (options.fetch ?? fetch)('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST', headers: {'xi-api-key': apiKey}, body: form, signal: controller.signal,
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (isAuthFailure(response.status)) throw keyInvalidError();
        if (response.status === 429) throw new DomainError(429, 'VOICE_BUSY', 'Voice input is busy. Retry shortly or type your message.');
        throw new DomainError(502, 'VOICE_PROVIDER_ERROR', 'Voice input could not transcribe this recording. Retry or type your message.');
      }
      const result = transcriptSchema.safeParse(await response.json());
      if (!result.success || !result.data.words.some(word => word.type === 'word' && word.text.trim())) {
        throw new DomainError(422, 'VOICE_NO_SPEECH', 'No clear speech was found. Try again or type your message.');
      }
      if (!res.destroyed) res.json({text: result.data.text, language: result.data.language_code});
    } catch (error) {
      if (res.destroyed) return;
      if (controller.signal.aborted) throw new DomainError(504, 'VOICE_TIMEOUT', 'Transcription took too long. Retry or type your message.');
      if (error instanceof DomainError) throw error;
      throw new DomainError(502, 'VOICE_PROVIDER_ERROR', 'Voice input could not transcribe this recording. Retry or type your message.');
    } finally {
      clearTimeout(timeout);
      res.off('close', cancel);
    }
  });
  const uploadError: ErrorRequestHandler = (error: unknown, _req, _res, next) => {
    if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.too.large') {
      next(new DomainError(413, 'VOICE_TOO_LARGE', 'Record up to 60 seconds (10 MB maximum).'));
    } else next(error);
  };
  router.use(uploadError);
  return router;
}

export function registerVoiceRoutes(app: express.Express) {
  app.use(`${API_BASE}/voice`, createVoiceRouter());
}
