import { openSync, closeSync } from 'node:fs';
import { resolve } from 'node:path';
import { readConfig, packageRoot } from './config.js';
import { MetadataStore } from './database.js';
import { SqliteCrmRepository } from './repositories/crmRepository.js';
import { CrmService } from './services/crmService.js';
import { demoClock } from './domain/serviceEngine.js';
import { seedSynthetic } from './seeds/functionalSeed.js';
import { CommercialCoordinator } from './services/commercialCoordinator.js';

const command = process.argv[2]; const config = readConfig();
if (!['seed', 'generate', 'benchmark'].includes(command ?? '')) throw new Error('Usage: domainCli.js seed|generate|benchmark [10000|100000]');
let path = config.databasePath; let count = 40;
if (command === 'benchmark') {
  count = Number(process.argv[3]); if (count !== 10000 && count !== 100000) throw new Error('Benchmark size must be 10000 or 100000');
  path = resolve(packageRoot, `var/benchmark-${count}.sqlite`);
  closeSync(openSync(path, 'wx')); // Explicitly separate database, and never overwrite an existing benchmark.
}
const store = new MetadataStore(path);
const started = performance.now();
try {
  store.migrate();
  const repository=new SqliteCrmRepository(store.connection,config.scope);const clock=demoClock(config.businessDate);const service=new CrmService(repository,clock,new CommercialCoordinator(repository,clock));
  if (command !== 'generate') console.log(JSON.stringify(seedSynthetic(repository, clock.today(), count, command === 'benchmark' ? Math.round(count * 1.375) : 55)));
  if (command !== 'seed') {
    let after = ''; let processed = 0; let generated = 0;
    do { const batch = service.generateBatch(after, 100); processed += batch.processed; generated += batch.generated; after = batch.nextAfter ?? ''; } while (after);
    console.log(JSON.stringify({ processed, generated, businessDate: clock.today(), durationMs: Math.round(performance.now() - started), database: path }));
  }
} finally { store.close(); }
