import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {backup} from 'node:sqlite';
import {readConfig} from '../dist/config.js';
import {MetadataStore} from '../dist/database.js';
import {SqliteCrmRepository} from '../dist/repositories/crmRepository.js';
import {CommercialCoordinator} from '../dist/services/commercialCoordinator.js';
import {demoClock} from '../dist/domain/serviceEngine.js';
import {applyDemoRevenueEstimate,demoRevenueRates} from '../dist/seeds/demoRevenueEstimates.js';
const config=readConfig();assert.equal(config.scope.dealerId,'demo-dealer');assert.equal(config.scope.outletId,'demo-outlet');
const store=new MetadataStore(config.databasePath),db=store.connection;
try{
 const backupPath=`${config.databasePath}.before-demo-pricing-${Date.now()}.sqlite`;await backup(db,backupPath);
 const protectedTables=['service_history','customer_contracts','appointments','opportunity_dispositions','opportunity_conversions'];
 const snapshot=()=>Object.fromEntries(protectedTables.filter(name=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)).map(name=>[name,createHash('sha256').update(JSON.stringify(db.prepare(`SELECT * FROM ${name}`).all().map(row=>JSON.stringify(row)).sort())).digest('hex')]));
 const before=snapshot(),core=new SqliteCrmRepository(db,config.scope),coordinator=new CommercialCoordinator(core,demoClock(config.businessDate));
 let updated=0;const customers=new Set();
 core.transaction(()=>{
  for(const row of db.prepare('SELECT id,data,record_version FROM opportunities WHERE dealer_id=? AND outlet_id=? AND is_current=1').all(config.scope.dealerId,config.scope.outletId)){
   const old=JSON.parse(row.data),priced=applyDemoRevenueEstimate(old,true);if(priced===old)continue;
   priced.recordVersion=Number(row.record_version)+1;priced.updatedAt=new Date().toISOString();
   db.prepare('UPDATE opportunities SET data=?,record_version=?,updated_at=? WHERE id=? AND dealer_id=? AND outlet_id=?').run(JSON.stringify(priced),priced.recordVersion,priced.updatedAt,row.id,config.scope.dealerId,config.scope.outletId);
   customers.add(priced.customerId);updated++;
  }
  for(const id of customers)coordinator.reevaluateCustomer(id);
  assert.deepEqual(snapshot(),before,'Historical financial evidence and reviewed actions must remain unchanged');
 });
 const remaining=db.prepare("SELECT count(*) n FROM opportunities WHERE dealer_id=? AND outlet_id=? AND is_current=1 AND json_extract(data,'$.estimatedValuePaise') IS NULL").get(config.scope.dealerId,config.scope.outletId).n;
 assert.equal(Number(remaining),0,'Every current demo opportunity must have an explicit estimate');
 console.log(JSON.stringify({updated,remainingUnpriced:Number(remaining),ratesPaise:demoRevenueRates,backup:backupPath,protectedRecords:'unchanged'}));
}finally{store.close();}
