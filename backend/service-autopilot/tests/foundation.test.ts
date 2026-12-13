import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { API_BASE, isHealthResponse, isApplicationMetadata } from '@service-autopilot/contracts';
import { createApp } from '../dist/app.js';
import { MetadataStore } from '../dist/database.js';
import { readConfig } from '../dist/config.js';

function fixture() {
  const directory = mkdtempSync(join(tmpdir(), 'service-autopilot-test-'));
  const databasePath = join(directory, 'test.sqlite');
  const store = new MetadataStore(databasePath);
  store.migrate();
  return { store, databasePath, cleanup() {
    store.close();
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + '\\') || resolve(directory).startsWith(resolve(tmpdir()) + '/'));
    assert.ok(directory.includes('service-autopilot-test-'));
    rmSync(directory, { recursive: true, force: true });
  } };
}

test('migrations are idempotent, enable WAL/foreign keys, and preserve writes after reopen', () => {
  const value = fixture();
  try {
    assert.deepEqual(value.store.status(), { status: 'connected', engine: 'sqlite', migrationVersion: '009', foreignKeysEnabled: true, journalMode: 'wal' });
    value.store.updateMetadata('Synthetic persistence test');
    value.store.migrate();
    value.store.close();
    const reopened = new MetadataStore(value.databasePath);
    try {
      reopened.migrate();
      assert.equal(reopened.getMetadata().displayName, 'Synthetic persistence test');
      assert.equal(isApplicationMetadata(reopened.getMetadata()), true);
    } finally { reopened.close(); }
  } finally { value.cleanup(); }
});

test('migration checksum drift and invalid metadata are rejected', () => {
  const value = fixture();
  try {
    assert.throws(() => value.store.updateMetadata(''));
    const connection = new DatabaseSync(value.databasePath);
    try { connection.exec("UPDATE schema_migrations SET checksum = 'changed'"); }
    finally { connection.close(); }
    assert.throws(() => value.store.migrate(), /Applied migration changed/);
  } finally { value.cleanup(); }
});

test('Express health, metadata, validation, structured errors and database failure use the actual database', async () => {
  const value = fixture();
  const server = createApp(value.store).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}${API_BASE}`;
    const healthResponse = await fetch(`${base}/health`);
    assert.equal(healthResponse.status, 200);
    const health: unknown = await healthResponse.json();
    assert.ok(isHealthResponse(health));
    assert.equal(health.database.status, 'connected');
    assert.equal(health.ai.state, 'unavailable');
    assert.ok(healthResponse.headers.get('x-request-id'));

    const update = await fetch(`${base}/metadata`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: 'API persistence test' }) });
    assert.equal(update.status, 200);
    const metadata: unknown = await (await fetch(`${base}/metadata`)).json();
    assert.ok(isApplicationMetadata(metadata));
    assert.equal(metadata.displayName, 'API persistence test');

    for (const input of [{ displayName: '' }, { displayName: 'ok', extra: true }, { displayName: 'x'.repeat(101) }, {}]) {
      const response = await fetch(`${base}/metadata`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
      assert.equal(response.status, 400);
      assert.match(await response.text(), /VALIDATION_ERROR/);
    }
    const malformed = await fetch(`${base}/metadata`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(malformed.status, 400);
    assert.match(await malformed.text(), /INVALID_JSON/);
    assert.equal((await fetch(`${base}/metadata`, { method: 'PUT', body: 'plain text' })).status, 415);
    const large = await fetch(`${base}/metadata`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: 'x'.repeat(17000) }) });
    assert.equal(large.status, 413);
    assert.equal((await fetch(`${base}/missing`)).status, 404);
    value.store.close();
    const degraded = await fetch(`${base}/health`);
    assert.equal(degraded.status, 503);
    const degradedBody: unknown = await degraded.json();
    assert.ok(isHealthResponse(degradedBody));
    assert.equal(degradedBody.database.status, 'unavailable');
    const failure = await fetch(`${base}/metadata`);
    assert.equal(failure.status, 500);
    assert.doesNotMatch(await failure.text(), /SQLITE|stack|databasePath|test.sqlite/);
  } finally {
    await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done()));
    value.cleanup();
  }
});

test('configuration rejects non-local binding, invalid ports and unimplemented provider modes', () => {
  assert.equal(readConfig({}).host, '127.0.0.1');
  assert.throws(() => readConfig({ HOST: '0.0.0.0' }));
  assert.throws(() => readConfig({ PORT: 'invalid' }));
  assert.throws(() => readConfig({ AI_PROVIDER: 'live' }));
});
