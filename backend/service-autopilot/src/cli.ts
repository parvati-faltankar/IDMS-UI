import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readConfig } from './config.js';
import { MetadataStore } from './database.js';

const command = process.argv[2];
if (command !== 'migrate' && command !== 'smoke') throw new Error('Usage: cli.js migrate|smoke');
const { databasePath } = readConfig();
let store = new MetadataStore(databasePath);
let originalName: string | undefined;
try {
  store.migrate();
  if (command === 'smoke') {
    originalName = store.getMetadata().displayName;
    const marker = `Persistence smoke ${randomUUID()}`;
    store.updateMetadata(marker);
    assert.equal(store.getMetadata().displayName, marker);
    store.close();
    store = new MetadataStore(databasePath);
    store.migrate();
    assert.equal(store.getMetadata().displayName, marker);
    store.updateMetadata(originalName);
    originalName = undefined;
    console.log('PASS: SQLite write/read persisted across connection reopen; original display name restored.');
  }
  console.log(JSON.stringify({ databasePath, database: store.status(), metadata: store.getMetadata() }));
} finally {
  if (originalName !== undefined) store.updateMetadata(originalName);
  store.close();
}
