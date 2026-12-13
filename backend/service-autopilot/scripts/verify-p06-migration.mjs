import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MetadataStore } from '../dist/database.js';
import { readConfig } from '../dist/config.js';
const env=fileURLToPath(new URL('../.env',import.meta.url));if(existsSync(env))process.loadEnvFile(env);
const config=readConfig(),directory=mkdtempSync(join(tmpdir(),'service-autopilot-p06-migration-')),source=new DatabaseSync(config.databasePath,{readOnly:true});await backup(source,join(directory,'before.sqlite'));source.close();
const target=process.argv.includes('--apply')?config.databasePath:join(directory,'populated-copy.sqlite');
if(!process.argv.includes('--apply')){const source=new DatabaseSync(join(directory,'before.sqlite'),{readOnly:true});await backup(source,target);source.close();}
const store=new MetadataStore(target);try{const tables=store.connection.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'schema_migrations' ORDER BY name").all().map(r=>r.name),snapshot=()=>Object.fromEntries(tables.map(t=>[t,store.connection.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));const before=snapshot(),oldVersion=store.status().migrationVersion,migrations=store.connection.prepare('SELECT * FROM schema_migrations WHERE version<=? ORDER BY version').all(oldVersion);store.migrate();assert.deepEqual(snapshot(),before);assert.deepEqual(store.connection.prepare('SELECT * FROM schema_migrations WHERE version<=? ORDER BY version').all(oldVersion),migrations);assert.deepEqual(store.connection.prepare('PRAGMA foreign_key_check').all(),[]);const result={target,previousVersion:oldVersion,backup:join(directory,'before.sqlite'),migrationVersion:store.status().migrationVersion,preservedTables:tables.length,preservedRows:Object.values(before).reduce((n,rows)=>n+rows.length,0),foreignKeys:'clean'};writeFileSync(join(directory,'summary.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));}finally{store.close();}
