import { backup } from 'node:sqlite';
import { readConfig } from './config.js';
import { MetadataStore } from './database.js';
import { SqliteCrmRepository } from './repositories/crmRepository.js';
import { demoClock } from './domain/serviceEngine.js';
import { seedGrowthSamples } from './seeds/growthSampleSeed.js';

const config=readConfig(),store=new MetadataStore(config.databasePath);
try{
 const backupPath=`${config.databasePath}.before-growth-samples-${Date.now()}.sqlite`;
 await backup(store.connection,backupPath);
 console.log(JSON.stringify({backupPath,...seedGrowthSamples(new SqliteCrmRepository(store.connection,config.scope),demoClock(config.businessDate))}));
}finally{store.close();}
