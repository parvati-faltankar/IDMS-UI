// Protocol-only diagnostic: sends tool schemas, no CRM records, notes or contacts.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MetadataStore } from '../dist/database.js';
import { readConfig } from '../dist/config.js';
import { AnthropicProvider } from '../dist/ai/provider.js';
import { AiToolbox } from '../dist/ai/tools.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { demoClock } from '../dist/domain/serviceEngine.js';
const env=fileURLToPath(new URL('../.env',import.meta.url));if(existsSync(env))process.loadEnvFile(env);
const config=readConfig(),store=new MetadataStore(config.databasePath),provider=new AnthropicProvider(config.ai);
try{const tools=new AiToolbox(new SqliteCrmRepository(store.connection,config.scope),demoClock(config.businessDate),{...config.scope,actorId:'demo-cre-2',mode:'business',customerId:null,vehicleId:null,opportunityIds:[],question:'Protocol schema validation',response:'',objective:'',recentContext:[],language:'English',channel:'call',purpose:'service',classification:'internal_review'});await provider.initialize(AbortSignal.timeout(20000));
 try{await provider.client.messages.create({model:provider.status().model,max_tokens:32,messages:[{role:'user',content:'Protocol validation only. Say ready.'}],tools:[...tools.definitions,tools.outputTool()]},{signal:AbortSignal.timeout(20000)});console.log(JSON.stringify({schemaAccepted:true}));}
 catch(error){const detail=error?.error?.error;console.log(JSON.stringify({schemaAccepted:false,status:error?.status,type:detail?.type,validationMessage:[400,422].includes(error?.status)&&typeof detail?.message==='string'?detail.message.slice(0,1800):'Provider/network rejection; raw diagnostics omitted.'}));}
}finally{store.close();}
