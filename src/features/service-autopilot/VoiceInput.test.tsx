import {afterEach, expect, it, vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {createRequire} from 'node:module';
import {createVoiceRouter, MAX_AUDIO_BYTES, validateVoiceAudio, type ErrorRequestHandler} from '../../../backend/service-autopilot/src/routes/voiceRoutes';
import {DomainError} from '../../../backend/service-autopilot/src/domain/validation';
import VoiceInput from './VoiceInput';
import {appendVoiceTranscript, encodeVoiceWav} from './voiceAudio';
import {requestVoiceSpeech,transcribeVoice} from './api/voiceClient';
import {generateAi} from './api/aiClient';
import type {AiRequest} from '../../../packages/service-autopilot-contracts/src/index';
import {isAiRunResult} from '../../../packages/service-autopilot-contracts/src/index';
import {spokenAnswer} from './voicePlayback';

afterEach(() => vi.unstubAllGlobals());
const express = createRequire(new URL('../../../backend/service-autopilot/package.json', import.meta.url))('express');
function audio(seconds = 1, sampleRate = 16000) {
  const samples = new Float32Array(seconds * sampleRate).fill(0.2);
  return {duration: seconds, sampleRate, numberOfChannels: 1, length: samples.length, getChannelData: () => samples} as unknown as AudioBuffer;
}
async function wav(seconds = 1) { return Buffer.from(await encodeVoiceWav(audio(seconds)).arrayBuffer()); }

it('encodes bounded PCM WAV from browser audio; server validates real duration and format', async () => {
  expect(validateVoiceAudio(await wav())).toBe(1);
  expect(validateVoiceAudio(Buffer.from(await encodeVoiceWav(audio(1, 48000)).arrayBuffer()))).toBe(1);
  expect(validateVoiceAudio(await wav(60))).toBe(60);
  const long = Buffer.concat([await wav(60), Buffer.alloc(32000)]);
  long.writeUInt32LE(long.length - 8, 4); long.writeUInt32LE(long.length - 44, 40);
  expect(() => validateVoiceAudio(long)).toThrow('60 seconds');
  expect(() => validateVoiceAudio(Buffer.alloc(MAX_AUDIO_BYTES + 1))).toThrow('10 MB');
  expect(() => validateVoiceAudio(Buffer.from('not audio'))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.alloc(44))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from(long.subarray(0, 500)))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from(long).fill(2, 20, 22))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from(long).fill(2, 22, 24))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from(long).fill(0, 24, 28))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from(long).fill(0, 40, 44))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from([]))).toThrow('WAV');
  expect(() => validateVoiceAudio(Buffer.from(long).subarray(0, 43))).toThrow('WAV');
  const empty = await wav(0); expect(() => validateVoiceAudio(empty)).toThrow('No speech');
});

it('keeps amounts, negation and dates intact; overlong transcripts are rejected without truncation', () => {
  for (const text of ['10,000 rupees; one lakh this month', 'मेरे कौन से ग्राहक पेड सर्विस के लिए ड्यू हैं?', 'Customer Saturday ko paid service ke liye aayega, lekin RSA nahi chahiye.']) {
    expect(appendVoiceTranscript('', text, 2000)).toBe(text);
    expect(appendVoiceTranscript('Draft.', text, 2000)).toBe(`Draft. ${text}`);
  }
  expect(appendVoiceTranscript('x'.repeat(999), 'no RSA', 1000)).toBeNull();
});

async function withEndpoint(provider: typeof fetch, run: (url: string) => Promise<void>, timeoutMs?: number, apiKey: string | undefined = 'test-secret', now?: () => number) {
  const app = express(); app.use('/voice', createVoiceRouter({apiKey, fetch: provider, timeoutMs, now}));
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    res.status(error instanceof DomainError ? error.status : 500).json({error: {code: error instanceof DomainError ? error.code : undefined, message: error instanceof DomainError ? error.message : 'Unexpected error'}});
  };
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('No test address');
  try { await run(`http://127.0.0.1:${address.port}/voice/transcriptions`); }
  finally { await new Promise<void>((resolve, reject) => server.close((error?: Error) => error ? reject(error) : resolve())); }
}
const providerResult = (text = 'No RSA on Saturday') => new Response(JSON.stringify({text, language_code: 'eng', language_probability: 0.99, words: [{text, type: 'word'}]}));
const syntheticMp3=()=>new Response('ID3synthetic-test-audio',{headers:{'Content-Type':'audio/mpeg'}});
const speechUrl=(url:string)=>url.replace('/transcriptions','/speech');

const tokenUrl=(url:string)=>url.replace('/transcriptions','/realtime-token');
const statusUrl=(url:string)=>url.replace('/transcriptions','/status');
it('realtime token 401/403 from the provider yields VOICE_KEY_INVALID without leaking the key',async()=>{
  for(const status of [401,403])await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(new Response('test-secret',{status})),async url=>{
    const r=await fetch(tokenUrl(url),{method:'POST'});const text=await r.text();
    expect(r.status).toBe(503);expect(JSON.parse(text).error.code).toBe('VOICE_KEY_INVALID');expect(text).not.toContain('test-secret');
  });
});
it('realtime token network failure yields VOICE_PROVIDER_UNREACHABLE',async()=>{
  await withEndpoint(vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')),async url=>{
    const r=await fetch(tokenUrl(url),{method:'POST'});
    expect(r.status).toBe(503);expect((await r.json()).error.code).toBe('VOICE_PROVIDER_UNREACHABLE');
  });
});
it('speech and transcription 401 yield VOICE_KEY_INVALID',async()=>{
  await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(new Response('x',{status:401})),async url=>{
    const s=await fetch(speechUrl(url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'Answer'})});
    expect(s.status).toBe(503);expect((await s.json()).error.code).toBe('VOICE_KEY_INVALID');
    const t=await fetch(url,{method:'POST',headers:{'Content-Type':'audio/wav'},body:await wav()});
    expect(t.status).toBe(503);expect((await t.json()).error.code).toBe('VOICE_KEY_INVALID');
  });
});
it('/status reports not_configured without calling the provider',async()=>{
  const provider=vi.fn<typeof fetch>();
  await withEndpoint(provider,async url=>{
    const r=await fetch(statusUrl(url));expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await r.json()).toEqual({configured:false,state:'not_configured',checkedAt:null});
  },undefined,'  ');
  expect(provider).not.toHaveBeenCalled();
});
it('/status caches ok for 10 minutes, never exposes the token and discards it',async()=>{
  let clock=1_000_000;
  const provider=vi.fn<typeof fetch>().mockImplementation(async()=>new Response(JSON.stringify({token:'sutkn_secret_status_token'})));
  await withEndpoint(provider,async url=>{
    const first=await fetch(statusUrl(url));const text=await first.text();
    expect(JSON.parse(text)).toEqual({configured:true,state:'ok',checkedAt:new Date(1_000_000).toISOString()});
    expect(text).not.toContain('sutkn_secret_status_token');
    expect(await (await fetch(statusUrl(url))).text()).toBe(text);expect(provider).toHaveBeenCalledTimes(1);
    clock+=9*60*1000;await fetch(statusUrl(url));expect(provider).toHaveBeenCalledTimes(1);
    clock+=2*60*1000;await fetch(statusUrl(url));expect(provider).toHaveBeenCalledTimes(2);
  },undefined,'test-secret',()=>clock);
});
it('/status caches invalid_key for 60 seconds then rechecks; maps network and other failures',async()=>{
  let clock=5_000;
  const provider=vi.fn<typeof fetch>().mockImplementation(async()=>new Response('no',{status:401}));
  await withEndpoint(provider,async url=>{
    expect((await (await fetch(statusUrl(url))).json()).state).toBe('invalid_key');
    clock+=59_000;await fetch(statusUrl(url));expect(provider).toHaveBeenCalledTimes(1);
    clock+=2_000;provider.mockRejectedValueOnce(new TypeError('down'));
    expect((await (await fetch(statusUrl(url))).json()).state).toBe('unreachable');expect(provider).toHaveBeenCalledTimes(2);
    clock+=61_000;provider.mockResolvedValueOnce(new Response('x',{status:500}));
    expect((await (await fetch(statusUrl(url))).json()).state).toBe('error');
  },undefined,'test-secret',()=>clock);
});
it('realtime token endpoint bounds provider sessions to sixty seconds and exposes only a temporary token',async()=>{
 const provider=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({token:'sutkn_test_temporary_token'})));
 await withEndpoint(provider,async url=>{const r=await fetch(url.replace('/transcriptions','/realtime-token'),{method:'POST'});expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('no-store');expect(await r.json()).toEqual({token:'sutkn_test_temporary_token'});});
 expect(String(provider.mock.calls[0]![0])).toContain('max_session_duration_seconds=60');
});
it('realtime permission errors and malformed tokens never expose provider responses or the API key',async()=>{
 for(const response of [new Response('test-secret',{status:403}),new Response('{}')])await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(response),async url=>{const r=await fetch(url.replace('/transcriptions','/realtime-token'),{method:'POST'});expect(r.status).toBe(503);expect(await r.text()).not.toContain('test-secret');});
});

it('speech endpoint uses server-owned voice/model and returns no-store MP3',async()=>{
  const provider=vi.fn<typeof fetch>().mockResolvedValue(syntheticMp3());
  await withEndpoint(provider,async url=>{
    const r=await fetch(speechUrl(url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'RSA नहीं चाहिए।'})});
    expect(r.status).toBe(200);expect(r.headers.get('content-type')).toContain('audio/mpeg');expect(r.headers.get('cache-control')).toBe('no-store');expect((await r.arrayBuffer()).byteLength).toBeGreaterThan(3);
  });
  expect(provider).toHaveBeenCalledOnce();const [url,init]=provider.mock.calls[0]!;
  expect(String(url)).toContain('https://api.elevenlabs.io/v1/text-to-speech/');
  expect(JSON.parse(String(init!.body))).toEqual({text:'RSA नहीं चाहिए।',model_id:'eleven_multilingual_v2'});
});
it('speech endpoint rejects blank, oversized and unexpected input without calling provider',async()=>{
  const provider=vi.fn<typeof fetch>();await withEndpoint(provider,async url=>{
    for(const body of [{text:''},{text:'x'.repeat(4001)},{text:'Answer',voice_id:'client-controlled'},{}]){
      const r=await fetch(speechUrl(url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});expect(r.status).toBe(400);
    }
  });expect(provider).not.toHaveBeenCalled();
});
it.each([403,429,500])('speech HTTP %s errors keep provider internals private',async status=>{
  await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(new Response('test-secret internals',{status})),async url=>{
    const r=await fetch(speechUrl(url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'Answer'})});
    expect(r.status).toBe(status===429?429:status===403?503:502);expect(await r.text()).not.toContain('test-secret');
  });
});
it('speech rejects invalid audio, misleading content type and excessive response size',async()=>{
  for(const response of [new Response('{}',{headers:{'Content-Type':'audio/mpeg'}}),new Response('ID3body'),new Response('ID3body',{headers:{'Content-Type':'audio/mpeg','Content-Length':String(MAX_AUDIO_BYTES+1)}}),new Response(new Uint8Array(MAX_AUDIO_BYTES+1),{headers:{'Content-Type':'audio/mpeg'}})]){
    await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(response),async url=>{
      const r=await fetch(speechUrl(url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'Answer'})});expect(r.status).toBe(502);
    });
  }
});
it('speech aborts timed out generation',async()=>{
  const provider=vi.fn<typeof fetch>().mockImplementation((_url,init)=>new Promise((_resolve,reject)=>{init!.signal!.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});}));
  await withEndpoint(provider,async url=>{const r=await fetch(speechUrl(url),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'Answer'})});expect(r.status).toBe(504);},10);
});
it('speech client requests only bounded audio; failed speech leaves the text workflow available',async()=>{
  const provider=vi.fn().mockImplementation(()=>Promise.resolve(syntheticMp3()));vi.stubGlobal('fetch',provider);
  const audio=await requestVoiceSpeech('Actual Claude answer',new AbortController().signal);expect(audio.type).toBe('audio/mpeg');
  expect(provider.mock.calls[0]![0]).toContain('/voice/speech');expect(JSON.parse(provider.mock.calls[0]![1].body)).toEqual({text:'Actual Claude answer'});
  await expect(requestVoiceSpeech('x'.repeat(4001),new AbortController().signal)).rejects.toThrow('text');
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('private',{status:503})));
  await expect(requestVoiceSpeech('Answer',new AbortController().signal)).rejects.toThrow('Read the answer');
});

it('endpoint sends audio only to official Scribe, auto-detects language and returns reviewed draft text only', async () => {
  const provider = vi.fn<typeof fetch>().mockResolvedValue(providerResult());
  await withEndpoint(provider, async url => {
    const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: await wav()});
    expect(response.status).toBe(200); expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({text: 'No RSA on Saturday', language: 'eng'});
  });
  expect(provider).toHaveBeenCalledTimes(1);
  const [url, init] = provider.mock.calls[0]!;
  expect(url).toBe('https://api.elevenlabs.io/v1/speech-to-text');
  const form = init!.body as FormData;
  expect(form.get('model_id')).toBe('scribe_v2'); expect(form.has('language_code')).toBe(false);
  expect(form.get('file')).toBeInstanceOf(Blob); expect(init!.signal).toBeInstanceOf(AbortSignal);
});

it('rejects unsupported, invalid and oversized uploads before contacting provider', async () => {
  const provider = vi.fn<typeof fetch>();
  await withEndpoint(provider, async url => {
    for (const [type, body, expected] of [['audio/webm', 'bad', 415], ['audio/wav', 'bad', 415], ['audio/wav', Buffer.alloc(MAX_AUDIO_BYTES + 1), 413]] as const) {
      const response = await fetch(url, {method: 'POST', headers: {'Content-Type': type}, body}); expect(response.status).toBe(expected);
    }
  });
  expect(provider).not.toHaveBeenCalled();
});

it.each([401, 403, 429, 500])('sanitizes provider HTTP %s without exposing credentials or response bodies', async status => {
  await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(new Response('test-secret upstream internals', {status})), async url => {
    const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: await wav()});
    expect(response.status).toBe(status === 429 ? 429 : status === 401 || status === 403 ? 503 : 502); expect(await response.text()).not.toContain('test-secret');
  });
});

it('rejects blank, non-speech and malformed provider responses', async () => {
  for (const result of [providerResult(' '), new Response('{}'), new Response('not JSON'), new Response(JSON.stringify({text: '(silence)', language_code: 'en', language_probability: 1, words: []}))]) {
    await withEndpoint(vi.fn<typeof fetch>().mockResolvedValue(result), async url => {
      const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: await wav()});
      expect([422, 502]).toContain(response.status);
    });
  }
});

it('aborts timed out provider calls', async () => {
  const provider = vi.fn<typeof fetch>().mockImplementation((_url, init) => new Promise((_resolve, reject) => {
    init!.signal!.addEventListener('abort', () => reject(new Error('aborted')), {once: true});
  }));
  await withEndpoint(provider, async url => {
    const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: await wav()});
    expect(response.status).toBe(504);
  }, 10);
});

it('voice client posts no AI request and preserves transcript verbatim for manual review', async () => {
  const text = 'Customer Saturday ko aayega, lekin RSA nahi chahiye.';
  const provider = vi.fn().mockResolvedValue(new Response(JSON.stringify({text, language: 'hin'}))); vi.stubGlobal('fetch', provider);
  expect(await transcribeVoice(encodeVoiceWav(audio()), new AbortController().signal)).toBe(text);
  expect(provider).toHaveBeenCalledTimes(1); expect(provider.mock.calls[0]![0]).toContain('/voice/transcriptions');
  expect(provider.mock.calls[0]![1].headers['Content-Type']).toBe('audio/wav');
});

it('voice client rejects malformed transcripts and provides manual fallback on provider failure', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}')));
  await expect(transcribeVoice(encodeVoiceWav(audio()), new AbortController().signal)).rejects.toThrow('type your message');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('internal', {status: 403})));
  await expect(transcribeVoice(encodeVoiceWav(audio()), new AbortController().signal)).rejects.toThrow('type your message');
});

it('reusable microphone renders compact accessible input without submitting a form', () => {
  const onTranscript = vi.fn(); const html = renderToStaticMarkup(<VoiceInput identity="test" onTranscript={onTranscript}/>);
  expect(html).toContain('Start voice input'); expect(html).not.toContain('type="submit"'); expect(onTranscript).not.toHaveBeenCalled();
});

it.each(['business', 'interpretation'] as const)('passes the actual reviewed transcription to the existing %s AI request', async mode => {
  const reviewed = 'Customer Saturday ko paid service ke liye aayega, lekin RSA nahi chahiye.';
  const provider = vi.fn().mockResolvedValue(new Response('{}')); vi.stubGlobal('fetch', provider);
  const request: AiRequest = {dealerId: 'demo-dealer', outletId: 'demo-outlet', actorId: 'demo-cre-2',
    mode, customerId: mode === 'interpretation' ? 'demo-customer-000007' : null, vehicleId: mode === 'interpretation' ? 'demo-vehicle-000007' : null,
    question: mode === 'business' ? reviewed : '', response: mode === 'interpretation' ? reviewed : '',
    opportunityIds: [], objective: '', recentContext: [], language: 'English', channel: 'call', purpose: 'service', classification: 'outbound'};
  await generateAi(request).catch(() => {}); // The deliberately minimal provider response fails its existing response guard.
  expect(provider).toHaveBeenCalledTimes(1);
  const payload = JSON.parse(provider.mock.calls[0]![1].body);
  expect(payload[mode === 'business' ? 'question' : 'response']).toBe(reviewed);
  expect(payload.response + payload.question).not.toContain('2 PM');
});

it.skipIf(process.env.VERIFY_LIVE_VOICE !== '1')('live ElevenLabs endpoint: synthetic English, Hindi and Hinglish roleplay', async () => {
  const key = process.env.ELEVENLABS_API_KEY; expect(key).toBeTruthy();
  const scenarios = [
    {name: 'English', text: 'My current business is ten thousand rupees. Help me achieve one lakh this month.'},
    {name: 'Hindi', text: 'मेरे कौन से ग्राहक पेड सर्विस के लिए ड्यू हैं?'},
    {name: 'Hinglish', text: 'Customer Saturday ko paid service ke liye aayega, lekin RSA nahi chahiye.'},
  ];
  const verifyScenarios = async (url: string) => {
    for (const scenario of scenarios) {
      if(process.env.VOICE_LIVE_SCENARIO&&scenario.name!==process.env.VOICE_LIVE_SCENARIO)continue;
      const speech = await fetch('https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb?output_format=pcm_16000', {
        method: 'POST', headers: {'xi-api-key': key!, 'Content-Type': 'application/json'},
        body: JSON.stringify({text: scenario.text, model_id: 'eleven_multilingual_v2'}), signal: AbortSignal.timeout(30000),
      });
      expect(speech.status, `${scenario.name} synthetic speech permission`).toBe(200);
      const pcm = Buffer.from(await speech.arrayBuffer());
      const recording = Buffer.alloc(44 + pcm.length);
      (await wav(0)).copy(recording); recording.writeUInt32LE(recording.length - 8, 4); recording.writeUInt32LE(pcm.length, 40); pcm.copy(recording, 44);
      expect(validateVoiceAudio(recording)).toBeLessThanOrEqual(60);
      const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: recording});
      expect(response.status, `${scenario.name} actual Scribe permission`).toBe(200);
      const result = await response.json();
      process.stdout.write(JSON.stringify({scenario: scenario.name, status: response.status, language: result.language, transcript: result.text}) + '\n');
      expect(result.text.trim()).not.toBe('');
      if (scenario.name === 'English') { expect(result.text).toMatch(/10,?000|ten thousand/i); expect(result.text).toMatch(/lakh|100,?000/i); }
      if (scenario.name === 'Hindi') { expect(result.text).toMatch(/ग्राहक/); expect(result.text).toMatch(/पेड|paid/i); expect(result.text).toMatch(/ड्यू|due/i); }
      if (scenario.name === 'Hinglish') { expect(result.text).toMatch(/RSA|आर\s*एस\s*ए/i); expect(result.text).toMatch(/नहीं|नही|nahi|not/i); expect(result.text).toMatch(/Saturday|सैटरडे|सैटर्डे|शनिवार/i); expect(result.text).toMatch(/पेड|paid/i); }
      expect(result.text).not.toMatch(/2\s*PM|14:00|दो बजे/i);
      if(process.env.VERIFY_VOICE_CONVERSATION==='1'&&scenario.name!=='Hinglish'){
        const request:AiRequest={dealerId:'demo-dealer',outletId:'demo-outlet',actorId:'demo-cre-2',mode:'business',businessScope:'selected_cre',customerId:null,vehicleId:null,opportunityIds:[],objective:'',question:result.text,response:'',recentContext:[],language:scenario.name==='Hindi'?'Hindi':'English',channel:'call',purpose:'service',classification:'outbound'};
        const agentResponse=await fetch(url.replace('/voice/transcriptions','/ai/runs'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(65000)});
        const run:unknown=await agentResponse.json();expect(agentResponse.status).toBe(200);expect(isAiRunResult(run)).toBe(true);if(!isAiRunResult(run))throw new Error('Invalid live agent response');
        process.stdout.write(JSON.stringify({scenario:scenario.name,agentStatus:run.status,model:run.provider.model,liveToolUseVerified:run.provider.liveToolUseVerified,errorCode:run.errorCode,message:run.message})+'\n');
        expect(run.status).toBe('completed');expect(run.provider.liveToolUseVerified).toBe(true);
        const answer=spokenAnswer(run);expect(answer.trim()).not.toBe('');expect(answer.length).toBeLessThanOrEqual(4000);
        if(scenario.name==='Hindi')expect(answer).toMatch(/[\u0900-\u097f]/);
        expect(answer).not.toMatch(/\u20b9[\d,.]+\s+paise/i);
        const spoken=await fetch(url.replace('/transcriptions','/speech'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:answer}),signal:AbortSignal.timeout(50000)});
        expect(spoken.status).toBe(200);expect(spoken.headers.get('content-type')).toContain('audio/mpeg');
        const output=Buffer.from(await spoken.arrayBuffer());expect(output.length).toBeGreaterThan(100);
        process.stdout.write(JSON.stringify({scenario:scenario.name,spokenReplyStatus:spoken.status,audioBytes:output.length,answerPreview:answer.slice(0,180)})+'\n');
      }
    }
  };
  if (process.env.VOICE_LIVE_ENDPOINT) await verifyScenarios(process.env.VOICE_LIVE_ENDPOINT);
  else await withEndpoint(fetch, verifyScenarios, undefined, key);
}, 180000);
