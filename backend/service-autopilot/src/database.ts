import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { ApplicationMetadata, DatabaseStatus } from '@service-autopilot/contracts';
import { packageRoot } from './config.js';

const metadataSchema = z.object({
  appId: z.literal('service-autopilot'), displayName: z.string().trim().min(1).max(100),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
});

export class MetadataStore {
  private readonly db: DatabaseSync;
  private closed = false;

  constructor(readonly databasePath: string) {
    if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
    this.db = new DatabaseSync(databasePath);
    try {
      this.db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
      if (this.db.prepare('PRAGMA foreign_keys').get()?.foreign_keys !== 1) throw new Error('Foreign keys could not be enabled');
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  migrate(throughVersion?: string): void {
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL) STRICT');
    const migrationDir = join(packageRoot, 'db/migrations');
    const files = readdirSync(migrationDir).filter((name) => /^\d{3}_.+\.sql$/.test(name)).sort();
    const versions = new Set<string>();
    for (const file of files) {
      const version = file.slice(0, 3);
      if (throughVersion && version > throughVersion) continue;
      if (versions.has(version)) throw new Error(`Duplicate migration version: ${version}`);
      versions.add(version);
      const sql = readFileSync(join(migrationDir, file), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      this.db.exec('BEGIN IMMEDIATE');
      try {
        const existing = this.db.prepare('SELECT checksum FROM schema_migrations WHERE version = ?').get(version);
        if (existing && existing.checksum !== checksum) throw new Error(`Applied migration changed: ${file}`);
        if (!existing) {
          this.db.exec(sql);
          this.db.prepare('INSERT INTO schema_migrations VALUES (?, ?, ?)').run(version, checksum, new Date().toISOString());
        }
        this.db.exec('COMMIT');
      } catch (error) {
        this.db.exec('ROLLBACK');
        throw error;
      }
    }
    this.db.exec(readFileSync(join(packageRoot, 'db/seeds/001_application_metadata.sql'), 'utf8'));
  }

  getMetadata(): ApplicationMetadata {
    return metadataSchema.parse(this.db.prepare(`SELECT app_id AS appId, display_name AS displayName,
      created_at AS createdAt, updated_at AS updatedAt FROM application_metadata WHERE app_id = ?`).get('service-autopilot'));
  }

  updateMetadata(displayName: string): ApplicationMetadata {
    this.db.prepare('UPDATE application_metadata SET display_name = ?, updated_at = ? WHERE app_id = ?')
      .run(displayName, new Date().toISOString(), 'service-autopilot');
    return this.getMetadata();
  }

  status(): DatabaseStatus {
    if (this.db.prepare('SELECT 1 AS connected').get()?.connected !== 1) throw new Error('Database probe failed');
    const version = this.db.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()?.version;
    const journalMode = this.db.prepare('PRAGMA journal_mode').get()?.journal_mode;
    const foreignKeysEnabled = this.db.prepare('PRAGMA foreign_keys').get()?.foreign_keys === 1;
    if (!foreignKeysEnabled) throw new Error('Foreign key enforcement disabled');
    // Reading the actual metadata also detects a missing/incomplete application schema.
    this.getMetadata();
    return { status: 'connected', engine: 'sqlite', migrationVersion: typeof version === 'string' ? version : null,
      foreignKeysEnabled, journalMode: typeof journalMode === 'string' ? journalMode : null };
  }

  close(): void {
    if (!this.closed) { this.db.close(); this.closed = true; }
  }
  get connection(): DatabaseSync { return this.db; }
}
