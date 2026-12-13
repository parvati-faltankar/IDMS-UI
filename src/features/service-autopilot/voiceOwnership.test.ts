import {afterEach, expect, it, vi} from 'vitest';
import {acquireVoiceInputAsync, currentVoiceOwner, registerVoiceYield, releaseVoiceInput} from '../../components/common/voiceInputOwnership';
import {mediaErrorStage, startRealtimeVoice, VoiceStageError} from './realtimeVoice';
import {fallbackStages, statusBlockReason} from './VoiceInput';
import {VoiceServiceError} from './api/voiceClient';

afterEach(() => { vi.useRealTimers(); });

it('mic handoff waits for the wake listener to let go, but never longer than the cap', async () => {
  let release!: () => void;
  const unregister = registerVoiceYield(() => new Promise<void>(resolve => { release = resolve; }));
  let done = false; const pending = acquireVoiceInputAsync('assistant').then(() => { done = true; });
  await Promise.resolve(); expect(currentVoiceOwner()).toBe('assistant'); expect(done).toBe(false);
  release(); await pending; expect(done).toBe(true);
  vi.useFakeTimers();
  const stuck = registerVoiceYield(() => new Promise<void>(() => undefined));
  let capped = false; const waiting = acquireVoiceInputAsync('assistant-2', 600).then(() => { capped = true; });
  await vi.advanceTimersByTimeAsync(599); expect(capped).toBe(false);
  await vi.advanceTimersByTimeAsync(1); await waiting; expect(capped).toBe(true);
  stuck(); unregister(); releaseVoiceInput('assistant-2');
});

it('microphone failures name the real problem instead of one generic message', () => {
  const named = (name: string) => new DOMException('x', name);
  expect(mediaErrorStage(named('NotAllowedError'))).toBe('permission');
  expect(mediaErrorStage(named('NotFoundError'))).toBe('no-device');
  expect(mediaErrorStage(named('NotReadableError'))).toBe('device-busy');
  expect(mediaErrorStage(new Error('weird'))).toBe('audio-engine');
  expect(fallbackStages.has('connection')).toBe(true);
  expect(fallbackStages.has('permission')).toBe(false);
  // Silence after a live session started is not a blocked network: no recorded (billed) retry.
  expect(fallbackStages.has('no-speech')).toBe(false);
});

function deps(overrides: Record<string, unknown> = {}) {
  const track = {stop: vi.fn(), label: 'Jabra headset', getSettings: () => ({deviceId: 'jabra'})};
  const stream = {getTracks: () => [track], getAudioTracks: () => [track]} as unknown as MediaStream;
  const context = {sampleRate: 16000, close: vi.fn().mockResolvedValue(undefined), audioWorklet: {addModule: vi.fn().mockResolvedValue(undefined)}};
  return {track, context, d: {token: vi.fn().mockResolvedValue('sutkn_test_token'), media: vi.fn().mockResolvedValue(stream), context: () => context as unknown as AudioContext, ...overrides}};
}

it('a rejected ElevenLabs key is reported as a sign-in problem and the microphone is released', async () => {
  const {track, d} = deps({token: vi.fn().mockRejectedValue(new VoiceServiceError('VOICE_KEY_INVALID', 'server text'))});
  const error = await startRealtimeVoice(new AbortController().signal, {partial: vi.fn(), final: vi.fn(), error: vi.fn()}, d).catch(e => e);
  expect(error).toBeInstanceOf(VoiceStageError);
  expect(error.stage).toBe('service');
  expect(error.message).toContain('ElevenLabs key was rejected');
  expect(track.stop).toHaveBeenCalled();
});

it('a microphone held by another app says so; token and microphone are requested together', async () => {
  const {d} = deps({media: vi.fn().mockRejectedValue(new DOMException('busy', 'NotReadableError'))});
  const error = await startRealtimeVoice(new AbortController().signal, {partial: vi.fn(), final: vi.fn(), error: vi.fn()}, d).catch(e => e);
  expect(error.stage).toBe('device-busy');
  expect(error.message).toContain('another app');
  expect(d.token).toHaveBeenCalledOnce();
});

it('an unplugged saved headset falls back to the default microphone once', async () => {
  const {d} = deps();
  const fallbackStream = (await d.media()) as MediaStream;
  d.media = vi.fn().mockRejectedValueOnce(new DOMException('gone', 'OverconstrainedError')).mockResolvedValueOnce(fallbackStream);
  const device = vi.fn();
  // The worklet node is not stubbed, so the session stops at the audio graph; the device fallback has already happened.
  await startRealtimeVoice(new AbortController().signal, {partial: vi.fn(), final: vi.fn(), error: vi.fn(), device}, {...d, deviceId: 'old-headset'}).catch(() => undefined);
  expect(d.media).toHaveBeenNthCalledWith(1, 'old-headset');
  expect(d.media).toHaveBeenNthCalledWith(2, undefined);
  expect(device).toHaveBeenCalledWith({deviceId: 'jabra', label: 'Jabra headset'});
});

it('voice status disables the mic up front only when the server knows it cannot work', () => {
  expect(statusBlockReason({configured: true, state: 'invalid_key', checkedAt: null})).toContain('ElevenLabs key was rejected');
  expect(statusBlockReason({configured: false, state: 'not_configured', checkedAt: null})).toContain('not set up');
  for (const state of ['ok', 'unknown', 'unreachable', 'error'] as const) expect(statusBlockReason({configured: true, state, checkedAt: null})).toBe('');
  expect(statusBlockReason(null)).toBe('');
});
