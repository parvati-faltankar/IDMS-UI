import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {createRequire} from 'node:module';
import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request as httpRequest} from 'node:http';
import {renderToStaticMarkup} from 'react-dom/server';
import {applyEnvChanges, keyFormatProblem, keyPrefixWarning, readEnvValue, writeEnvFile} from '../../../backend/service-autopilot/src/credentials';
import {createSettingsRouter, type AiChange} from '../../../backend/service-autopilot/src/routes/settingsRoutes';
import {createVoiceRouter, type ErrorRequestHandler} from '../../../backend/service-autopilot/src/routes/voiceRoutes';
import {DomainError} from '../../../backend/service-autopilot/src/domain/validation';
import type {CredentialStatus, CredentialsResponse} from '../../../packages/service-autopilot-contracts/src/index';
import CredentialsPanel from './CredentialsPanel';
import {creStatusLine, stateChip, testResultMessage} from './credentialsPresentation';

const express = createRequire(new URL('../../../backend/service-autopilot/package.json', import.meta.url))('express');
const GOOD = 'sk_goodkey0000000000000000000000000000000000000000', NEW = 'sk_newkey11111111111111111111111111111111111111111';
const ANTHROPIC = 'sk-ant-api03-testkey-000000000000000000000000000000';
let dir = '';
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'sa-credentials-')); });
afterEach(() => { rmSync(dir, {recursive: true, force: true}); });

/** Fake providers: a key containing "bad" is rejected, "keyid" is a key ID, "down" is unreachable. */
const provider = vi.fn<typeof fetch>(async (url, init) => {
  if (String(url).includes('LibraryVoice')) return new Response(JSON.stringify({detail: {code: 'paid_plan_required'}}), {status: 402});
  if (String(url).includes('MissingVoice')) return new Response(JSON.stringify({detail: {status: 'voice_not_found'}}), {status: 404});
  const headers = new Headers(init?.headers), key = headers.get('xi-api-key') ?? headers.get('x-api-key') ?? '';
  if (key.includes('down')) throw new TypeError('fetch failed');
  if (key.includes('keyid')) return new Response(JSON.stringify({detail: {status: 'api_key_id_used_as_api_key'}}), {status: 400});
  if (key.includes('bad')) return new Response(JSON.stringify({detail: {status: 'invalid_api_key', echo: key}}), {status: 401});
  return new Response(JSON.stringify({token: 'sutkn_secret_should_never_leak', data: []}));
});

async function withSettings(run: (url: string, ctx: {env: NodeJS.ProcessEnv; envPath: string; changes: AiChange[]}) => Promise<void>, initial = `# keys\r\nAI_PROVIDER=unavailable\r\nELEVENLABS_API_KEY=${GOOD}\r\nPORT=4317\r\n`) {
  const envPath = join(dir, '.env'); writeFileSync(envPath, initial);
  const env: NodeJS.ProcessEnv = {ELEVENLABS_API_KEY: readEnvValue(initial, 'ELEVENLABS_API_KEY'), AI_PROVIDER: 'unavailable'};
  const changes: AiChange[] = [];
  const app = express(); app.use(express.json({limit: '16kb'}));
  app.use('/settings', createSettingsRouter({envPath, env, fetch: provider, onAiChange: change => changes.push(change)}));
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    res.status(error instanceof DomainError ? error.status : 500).json({error: {code: error instanceof DomainError ? error.code : 'INTERNAL', message: error instanceof DomainError ? error.message : 'Unexpected'}});
  };
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('No test address');
  try { await run(`http://127.0.0.1:${address.port}/settings`, {env, envPath, changes}); }
  finally { await new Promise<void>(resolve => server.close(() => resolve())); }
}
const put = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${url}/credentials`, {method: 'PUT', headers: {'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)});

it('.env update changes only the named lines and keeps comments, order, export prefixes and CRLF', () => {
  const before = '# Service Autopilot\r\nHOST=127.0.0.1\r\nexport ELEVENLABS_API_KEY=old\r\n\r\n# AI\r\nAI_PROVIDER=unavailable\r\n';
  const after = applyEnvChanges(before, {ELEVENLABS_API_KEY: NEW, AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: ANTHROPIC});
  expect(after).toBe(`# Service Autopilot\r\nHOST=127.0.0.1\r\nELEVENLABS_API_KEY=${NEW}\r\n\r\n# AI\r\nAI_PROVIDER=anthropic\r\nANTHROPIC_API_KEY=${ANTHROPIC}\r\n`);
  expect(applyEnvChanges('', {A: '1'})).toBe('A=1\n');
  expect(applyEnvChanges('X=1', {A: '2'})).toBe('X=1\nA=2\n');
  expect(readEnvValue('K=1\nK="2"\n', 'K')).toBe('2');
  expect(readEnvValue('K=abc # note\n', 'K')).toBe('abc');
});

it('rejects values that could inject .env lines or comments; the prefix is only a warning', () => {
  for (const bad of [`${GOOD}\nAI_PROVIDER=anthropic`, `${GOOD} x`, `${GOOD}#c`, `"${GOOD}"`, `${GOOD}\\`, `${GOOD}$X`, 'short', 'x'.repeat(201)]) expect(keyFormatProblem(bad)).not.toBeNull();
  expect(keyFormatProblem(`  ${GOOD}  `)).toBeNull();
  const legacy = '591d7a2d145f510e79b3eaa1e7a8839e';
  expect(keyFormatProblem(legacy)).toBeNull();
  expect(keyPrefixWarning('elevenlabs', legacy)).toContain('sk_');
  expect(keyPrefixWarning('anthropic', ANTHROPIC)).toBeNull();
});

it('writes atomically and serializes concurrent saves without leaving temp files', async () => {
  const path = join(dir, '.env'); writeFileSync(path, 'A=0\nB=0\n');
  await Promise.all([writeEnvFile(path, {A: '1'}), writeEnvFile(path, {B: '2'})]);
  expect(readFileSync(path, 'utf8')).toBe('A=1\nB=2\n');
  expect(readdirSync(dir)).toEqual(['.env']);
  await writeEnvFile(join(dir, 'missing.env'), {A: '3'});
  expect(readFileSync(join(dir, 'missing.env'), 'utf8')).toBe('A=3\n');
});

it('GET returns masked status only and never a key or provider body', async () => {
  await withSettings(async url => {
    const response = await fetch(`${url}/credentials`), text = await response.text(), body = JSON.parse(text) as CredentialsResponse;
    expect(body.elevenlabs).toMatchObject({configured: true, state: 'ok', hint: `••••${GOOD.slice(-4)}`, source: 'env-file'});
    expect(body.anthropic).toMatchObject({configured: false, state: 'not_configured', hint: null});
    expect(body.aiEnabled).toBe(false);
    expect(text).not.toContain(GOOD); expect(text).not.toContain('sutkn_');
  });
});

it('a rejected key or key ID changes nothing on disk or in memory', async () => {
  await withSettings(async (url, {env, envPath}) => {
    const before = readFileSync(envPath, 'utf8');
    for (const [key, code] of [['sk_badkey0000000000000000000000000', 'KEY_REJECTED'], ['sk_keyid00000000000000000000000000', 'KEY_IS_ID']] as const) {
      const response = await put(url, {elevenlabsKey: key}), text = await response.text();
      expect(response.status).toBe(400); expect(JSON.parse(text).error.code).toBe(code);
      expect(text).not.toContain(key);
    }
    expect(readFileSync(envPath, 'utf8')).toBe(before); expect(env.ELEVENLABS_API_KEY).toBe(GOOD);
  });
});

it('an unreachable provider needs an explicit Save anyway', async () => {
  await withSettings(async (url, {env, envPath}) => {
    const key = 'sk_downkey000000000000000000000000';
    const first = await put(url, {elevenlabsKey: key});
    expect(first.status).toBe(409); expect((await first.json()).error.code).toBe('KEY_UNVERIFIED');
    expect(env.ELEVENLABS_API_KEY).toBe(GOOD);
    const forced = await put(url, {elevenlabsKey: key, force: true});
    expect(forced.status).toBe(200); expect(env.ELEVENLABS_API_KEY).toBe(key);
    expect(readEnvValue(readFileSync(envPath, 'utf8'), 'ELEVENLABS_API_KEY')).toBe(key);
  });
});

it('saving keys updates .env and the live process, swaps AI, and keeps other lines', async () => {
  await withSettings(async (url, {env, envPath, changes}) => {
    const response = await put(url, {elevenlabsKey: NEW, anthropicKey: ANTHROPIC}), text = await response.text();
    expect(response.status).toBe(200);
    expect(text).not.toContain(NEW); expect(text).not.toContain(ANTHROPIC);
    const body = JSON.parse(text) as CredentialsResponse;
    expect(body.elevenlabs.hint).toBe(`••••${NEW.slice(-4)}`); expect(body.aiEnabled).toBe(true);
    expect(env.ELEVENLABS_API_KEY).toBe(NEW); expect(env.ANTHROPIC_API_KEY).toBe(ANTHROPIC); expect(env.AI_PROVIDER).toBe('anthropic');
    expect(readFileSync(envPath, 'utf8')).toBe(`# keys\r\nAI_PROVIDER=anthropic\r\nELEVENLABS_API_KEY=${NEW}\r\nPORT=4317\r\nANTHROPIC_API_KEY=${ANTHROPIC}\r\n`);
    expect(changes).toEqual([{enabled: true, apiKey: ANTHROPIC}]);
    const off = await put(url, {enableAi: false});
    expect((await off.json()).aiEnabled).toBe(false); expect(changes.at(-1)).toEqual({enabled: false, apiKey: ANTHROPIC});
    const removed = await fetch(`${url}/credentials/elevenlabs`, {method: 'DELETE'});
    expect(((await removed.json()) as CredentialsResponse).elevenlabs.state).toBe('not_configured');
    expect(readEnvValue(readFileSync(envPath, 'utf8'), 'ELEVENLABS_API_KEY')).toBe('');
  });
});

it('only this computer can manage keys: foreign Origin or Host is refused, JSON is required', async () => {
  await withSettings(async (url, {env}) => {
    expect((await put(url, {elevenlabsKey: NEW}, {Origin: 'https://evil.example'})).status).toBe(403);
    expect((await fetch(`${url}/credentials?refresh=1`, {headers: {'Sec-Fetch-Site': 'cross-site'}})).status).toBe(403);
    expect((await put(url, {elevenlabsKey: NEW}, {Origin: 'http://localhost:5198'})).status).toBe(200);
    const text = await fetch(`${url}/credentials/test`, {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: JSON.stringify({service: 'elevenlabs', key: NEW})});
    expect(text.status).toBe(415);
    const port = new URL(url).port;
    const status = await new Promise<number>((resolve, reject) => {
      const req = httpRequest({host: '127.0.0.1', port, path: '/settings/credentials', headers: {Host: 'attacker.example'}}, res => { res.resume(); resolve(res.statusCode ?? 0); });
      req.on('error', reject); req.end();
    });
    expect(status).toBe(403);
    expect(env.ELEVENLABS_API_KEY).toBe(NEW);
  });
});

it('limits key checks to ten a minute', async () => {
  await withSettings(async url => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await fetch(`${url}/credentials/test`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({service: 'elevenlabs', key: GOOD})})).status);
    expect(statuses.slice(0, 10).every(s => s === 200)).toBe(true); expect(statuses[10]).toBe(429);
  });
});

it('voice status re-checks immediately when the key changes instead of serving the cached failure', async () => {
  const previous = process.env.ELEVENLABS_API_KEY;
  const app = express(); app.use('/voice', createVoiceRouter({fetch: provider}));
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('No test address');
  try {
    process.env.ELEVENLABS_API_KEY = 'sk_badkey0000000000000000000000000';
    expect((await (await fetch(`http://127.0.0.1:${address.port}/voice/status`)).json()).state).toBe('invalid_key');
    process.env.ELEVENLABS_API_KEY = 'sk_keyid00000000000000000000000000';
    expect((await (await fetch(`http://127.0.0.1:${address.port}/voice/status`)).json()).state).toBe('invalid_key');
    process.env.ELEVENLABS_API_KEY = NEW;
    expect((await (await fetch(`http://127.0.0.1:${address.port}/voice/status`)).json()).state).toBe('ok');
  } finally {
    if (previous === undefined) delete process.env.ELEVENLABS_API_KEY; else process.env.ELEVENLABS_API_KEY = previous;
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

const status = (patch: Partial<CredentialStatus>): CredentialStatus => ({service: 'elevenlabs', configured: true, hint: '••••ab12', state: 'ok', checkedAt: null, source: 'env-file', ...patch});

it('CRE-facing copy names the problem and who to ask, never key details', () => {
  expect(creStatusLine(status({state: 'invalid_key'}))).toBe('Voice: unavailable. Ask your admin: the ElevenLabs key was rejected.');
  expect(creStatusLine(status({service: 'anthropic', state: 'ok'}), false)).toContain('switched off');
  expect(stateChip('key_id').label).toBe('Key ID, not a key');
  expect(testResultMessage('elevenlabs', 'key_id').text).toContain('key ID');
});

it('panel renders both services with masked hints, the environment warning, and no key text', () => {
  const html = renderToStaticMarkup(<CredentialsPanel initial={{elevenlabs: status({state: 'invalid_key', source: 'environment'}), anthropic: status({service: 'anthropic', configured: false, hint: null, state: 'not_configured', source: null}), aiEnabled: false, voice: {voiceId: 'LibraryVoice123', defaultVoiceId: 'JBFqnCBsd6RMkjVDRZzb', state: 'plan_required', checkedAt: null}}}/>);
  expect(html).toContain('Voice (ElevenLabs)'); expect(html).toContain('AI assistant (Anthropic)');
  expect(html).toContain('Key rejected'); expect(html).toContain('Key ••••ab12'); expect(html).toContain('Not set');
  expect(html).toContain('set outside the .env file'); expect(html).toContain('Admin · Update key');
  expect(html).toContain('Reply voice LibraryVoice123 needs a paid ElevenLabs plan');
});

it('spoken replies fall back to the built-in voice when the plan refuses a library voice, then skip the refused voice', async () => {
  const previous = {key: process.env.ELEVENLABS_API_KEY, voice: process.env.ELEVENLABS_VOICE_ID};
  process.env.ELEVENLABS_API_KEY = NEW; process.env.ELEVENLABS_VOICE_ID = 'LibraryVoice123';
  const calls: string[] = [];
  const tts = vi.fn<typeof fetch>(async url => {
    calls.push(String(url));
    if (String(url).includes('LibraryVoice123')) return new Response(JSON.stringify({detail: {code: 'paid_plan_required'}}), {status: 402});
    return new Response(Buffer.from('ID3fake-mp3-audio'), {headers: {'Content-Type': 'audio/mpeg'}});
  });
  const app = express(); app.use('/voice', createVoiceRouter({fetch: tts}));
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => { res.status(error instanceof DomainError ? error.status : 500).json({error: {code: error instanceof DomainError ? error.code : 'INTERNAL'}}); };
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('No test address');
  const speak = () => fetch(`http://127.0.0.1:${address.port}/voice/speech`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text: 'Hello'})});
  try {
    const first = await speak();
    expect(first.status).toBe(200); expect(first.headers.get('content-type')).toBe('audio/mpeg');
    expect(calls.map(u => u.includes('LibraryVoice123'))).toEqual([true, false]);
    expect((await speak()).status).toBe(200);
    expect(calls.length).toBe(3); expect(calls[2]).toContain('JBFqnCBsd6RMkjVDRZzb');
  } finally {
    for (const [name, value] of [['ELEVENLABS_API_KEY', previous.key], ['ELEVENLABS_VOICE_ID', previous.voice]] as const) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

it('voice ID: unknown voices are refused, library voices need Save anyway, and the setting is saved without a restart', async () => {
  await withSettings(async (url, {env, envPath}) => {
    const testVoice = (voiceId: string) => fetch(`${url}/voice/test`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({voiceId})}).then(r => r.json());
    expect((await testVoice('LibraryVoice123')).state).toBe('plan_required');
    expect((await testVoice('GoodVoice12345')).state).toBe('ok');
    const missing = await put(url, {elevenlabsVoiceId: 'MissingVoice123'});
    expect(missing.status).toBe(400); expect((await missing.json()).error.code).toBe('VOICE_NOT_FOUND');
    const library = await put(url, {elevenlabsVoiceId: 'LibraryVoice123'});
    expect(library.status).toBe(409); expect((await library.json()).error.code).toBe('VOICE_NEEDS_PLAN');
    expect(env.ELEVENLABS_VOICE_ID).toBeUndefined();
    const forced = await put(url, {elevenlabsVoiceId: 'LibraryVoice123', force: true});
    const body = await forced.json() as CredentialsResponse;
    expect(body.voice).toMatchObject({voiceId: 'LibraryVoice123', state: 'plan_required'});
    expect(env.ELEVENLABS_VOICE_ID).toBe('LibraryVoice123');
    expect(readEnvValue(readFileSync(envPath, 'utf8'), 'ELEVENLABS_VOICE_ID')).toBe('LibraryVoice123');
    const good = await (await put(url, {elevenlabsVoiceId: 'GoodVoice12345'})).json() as CredentialsResponse;
    expect(good.voice.state).toBe('ok');
    const builtIn = await (await put(url, {elevenlabsVoiceId: ''})).json() as CredentialsResponse;
    expect(builtIn.voice).toMatchObject({voiceId: null, state: null});
    expect((await put(url, {elevenlabsVoiceId: 'bad id!'})).status).toBe(400);
  });
});
