import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { MetadataStore } from '../dist/database.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { EngagementService } from '../dist/services/engagementService.js';
import { readConfig } from '../dist/config.js';
import { demoClock } from '../dist/domain/serviceEngine.js';
const config = readConfig();
const directory = mkdtempSync(join(tmpdir(), 'service-autopilot-p04-migration-'));
const source = new DatabaseSync(config.databasePath, { readOnly: true });
const backupPath = join(directory, 'before.sqlite');
await backup(source, backupPath); source.close();
const targetPath = process.argv.includes('--apply') ? config.databasePath : join(directory, 'populated-copy.sqlite');
if (targetPath !== config.databasePath) { const original = new DatabaseSync(backupPath, { readOnly: true }); await backup(original, targetPath); original.close(); }
const store = new MetadataStore(targetPath);
try {
  const tables = store.connection.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'schema_migrations' ORDER BY name").all().map(r => r.name);
  const snapshot = () => Object.fromEntries(tables.map(table => [table, store.connection.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).all()]));
  const before = snapshot(), ledger = store.connection.prepare('SELECT * FROM schema_migrations ORDER BY version').all();
  store.migrate(); assert.deepEqual(snapshot(), before); assert.deepEqual(store.connection.prepare("SELECT * FROM schema_migrations WHERE version<='006' ORDER BY version").all(), ledger.filter(r => r.version <= '006'));
  const service = new EngagementService(new SqliteCrmRepository(store.connection, config.scope), demoClock(config.businessDate)); service.initialize();
  assert.deepEqual(snapshot(), before); assert.deepEqual(store.connection.prepare('PRAGMA foreign_key_check').all(), []);
  const flagship = service.calendar('2026-12-12', '2026-12-13', 'demo-cre-1').slots;
  const result = { target: resolve(targetPath), backupPath, preservedTables: tables.length, preservedRows: Object.values(before).reduce((n, rows) => n + rows.length, 0), migrationVersion: store.status().migrationVersion,
    slots: flagship.map(s => ({ startsAt: s.startsAt, active: s.active, occupied: s.occupied, remaining: s.remaining, capacity: s.capacity, recordVersion: s.recordVersion })), foreignKeys: 'clean' };
  writeFileSync(join(directory, 'preservation-evidence.json'), JSON.stringify({ ...result, tables: Object.fromEntries(Object.entries(before).map(([t, rows]) => [t, rows.length])) }, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally { store.close(); }
