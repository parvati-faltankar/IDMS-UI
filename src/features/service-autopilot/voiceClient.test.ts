import {afterEach, expect, it, vi} from 'vitest';
import {loadVoiceStatus, requestRealtimeToken, VoiceServiceError} from './api/voiceClient';

afterEach(() => vi.unstubAllGlobals());
const stub = (response: Response | Error) => vi.stubGlobal('fetch', vi.fn().mockImplementation(() => response instanceof Error ? Promise.reject(response) : Promise.resolve(response)));
const unknown = {configured: true, state: 'unknown', checkedAt: null};

it('loadVoiceStatus returns a valid status', async () => {
  const body = {configured: true, state: 'invalid_key', checkedAt: '2026-01-01T00:00:00.000Z'};
  stub(new Response(JSON.stringify(body)));
  expect(await loadVoiceStatus(new AbortController().signal)).toEqual(body);
});

it('loadVoiceStatus never blocks on uncertainty', async () => {
  const signal = new AbortController().signal;
  stub(new Response('nope', {status: 404})); expect(await loadVoiceStatus(signal)).toEqual(unknown);
  stub(new Error('offline')); expect(await loadVoiceStatus(signal)).toEqual(unknown);
  stub(new Response('not json')); expect(await loadVoiceStatus(signal)).toEqual(unknown);
  stub(new Response(JSON.stringify({configured: 'yes', state: 'ok', checkedAt: null}))); expect(await loadVoiceStatus(signal)).toEqual(unknown);
  stub(new Response(JSON.stringify({configured: true, state: 'weird', checkedAt: null}))); expect(await loadVoiceStatus(signal)).toEqual(unknown);
  stub(new Response(JSON.stringify({configured: true, state: 'ok', checkedAt: 5}))); expect(await loadVoiceStatus(signal)).toEqual(unknown);
});

it('requestRealtimeToken surfaces the server error code and message', async () => {
  stub(new Response(JSON.stringify({error: {code: 'VOICE_KEY_INVALID', message: 'Key rejected.'}}), {status: 503}));
  const error = await requestRealtimeToken(new AbortController().signal).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(VoiceServiceError);
  expect(error).toMatchObject({code: 'VOICE_KEY_INVALID', message: 'Key rejected.'});
});

it('requestRealtimeToken falls back when the error body is malformed', async () => {
  stub(new Response('<html>', {status: 503}));
  expect(await requestRealtimeToken(new AbortController().signal).catch((e: unknown) => e)).toMatchObject({code: 'VOICE_UNAVAILABLE', message: 'Voice input is unavailable right now. Retry or type your question.'});
});

it('requestRealtimeToken still returns a valid token and rejects a malformed one', async () => {
  stub(new Response(JSON.stringify({token: 'sutkn_test_temporary_token'})));
  expect(await requestRealtimeToken(new AbortController().signal)).toBe('sutkn_test_temporary_token');
  stub(new Response(JSON.stringify({token: 'x'})));
  await expect(requestRealtimeToken(new AbortController().signal)).rejects.toThrow();
});
