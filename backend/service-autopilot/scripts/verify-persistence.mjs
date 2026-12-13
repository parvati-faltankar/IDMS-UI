import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { API_BASE, isApplicationMetadata, isHealthResponse } from '@service-autopilot/contracts';
import { MetadataStore } from '../dist/database.js';
import { readConfig } from '../dist/config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = readConfig();
const base = `http://127.0.0.1:${config.port}${API_BASE}`;
// Refuse to reuse or stop an unrelated listener.
const probe = createServer();
probe.listen(config.port, '127.0.0.1');
await once(probe, 'listening');
await new Promise((done, reject) => probe.close((error) => error ? reject(error) : done()));

let child;
async function start() {
  child = spawn(process.execPath, ['dist/server.js'], {
    cwd: root,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(config.port), DATABASE_PATH: config.databasePath, AI_PROVIDER: 'unavailable' },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  let errors = '';
  child.stderr.on('data', (data) => { errors += data.toString(); });
  await new Promise((done, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Backend did not start within 10 seconds.')), 10000);
    child.once('error', (error) => { clearTimeout(timeout); reject(error); });
    child.once('exit', (code) => { clearTimeout(timeout); reject(new Error(`Backend exited before readiness (${code}): ${errors}`)); });
    child.stdout.on('data', (data) => {
      output += data.toString();
      if (output.includes('Service Autopilot listening at')) { clearTimeout(timeout); done(); }
    });
  });
  console.log(`Started owned backend PID ${child.pid}`);
}
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  child = undefined;
}
async function request(path, options) {
  const response = await fetch(`${base}${path}`, { ...options, signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  return response.json();
}

let originalName;
try {
  await start();
  const health = await request('/health');
  assert.ok(isHealthResponse(health));
  assert.equal(health.database.status, 'connected');
  const initial = await request('/metadata');
  const domainBefore = await request('/aggregates');
  assert.ok(isApplicationMetadata(initial));
  originalName = initial.displayName;
  const marker = `Process restart smoke ${randomUUID()}`;
  await request('/metadata', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: marker }) });
  await stop();
  await start();
  const persisted = await request('/metadata');
  assert.ok(isApplicationMetadata(persisted));
  assert.equal(persisted.displayName, marker);
  assert.deepEqual(await request('/aggregates'), domainBefore);
  console.log(JSON.stringify({ result: 'PASS', backendRestarted: true, metadataPersisted: true, domainCountsPersisted: true, domainCounts: domainBefore, database: health.database }));
} finally {
  await stop();
  if (originalName !== undefined) {
    const store = new MetadataStore(config.databasePath);
    try { store.updateMetadata(originalName); } finally { store.close(); }
  }
}
