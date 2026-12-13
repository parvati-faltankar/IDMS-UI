// One-off, idempotent demo-data polish: replaces placeholder registrations ("DEMO R000006", "GS11O")
// and catalog names ("Synthetic Model 1") with realistic, fictional values in the live demo DB.
// Takes a backup first, runs in one transaction and asserts that business evidence is untouched.
// Seeds are intentionally unchanged: a fresh reseed brings the placeholder values back.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {backup} from 'node:sqlite';
import {readConfig} from '../dist/config.js';
import {MetadataStore} from '../dist/database.js';
import {SqliteCrmRepository,normalizeIdentity} from '../dist/repositories/crmRepository.js';

const DEMO_REGISTRATION=/^(DEMO\s|GS\d\d[OC]$)/;
const RTO=['MH 12','MH 14','MH 04'];
const LETTERS='ABCDEFGHJKLMNPRSTUVWXYZ';
// Deterministic and unique: the 4-digit number is a bijection of the ordinal (389 is coprime with 9000).
export const realisticPlate=ordinal=>`${RTO[ordinal%3]} ${LETTERS[(ordinal*7)%LETTERS.length]}${LETTERS[(ordinal*11+3)%LETTERS.length]} ${String(1000+(ordinal*389)%9000)}`;
const CATALOG_NAMES={models:{'demo-model-1':'Aria 1.2 Petrol','demo-model-2':'Aria EV'},variants:{'demo-variant-1':'Aria ZX','demo-variant-2':'Aria EV Plus'}};

const config=readConfig();assert.equal(config.scope.dealerId,'demo-dealer');assert.equal(config.scope.outletId,'demo-outlet');
const store=new MetadataStore(config.databasePath),db=store.connection;
try{
 assert.equal(normalizeIdentity('DEMO R000001'),'DEMOR000001','Repository normaliser must match stored registrations');
 const backupPath=`${config.databasePath}.before-realistic-vehicles-${Date.now()}.sqlite`;await backup(db,backupPath);
 const protectedTables=['customers','ownerships','service_history','customer_contracts','appointments','opportunities','opportunity_dispositions','opportunity_conversions'];
 const snapshot=()=>Object.fromEntries(protectedTables.filter(name=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)).map(name=>[name,createHash('sha256').update(JSON.stringify(db.prepare(`SELECT * FROM ${name}`).all().map(row=>JSON.stringify(row)).sort())).digest('hex')]));
 const before=snapshot(),core=new SqliteCrmRepository(db,config.scope),now=new Date().toISOString();
 let vehicles=0,catalog=0;const samples=[];
 core.transaction(()=>{
  const rows=db.prepare('SELECT id,data FROM vehicles WHERE dealer_id=? AND outlet_id=? ORDER BY id').all(config.scope.dealerId,config.scope.outletId);
  rows.forEach((row,index)=>{
   const vehicle=JSON.parse(row.data);if(!DEMO_REGISTRATION.test(vehicle.registration??''))return;
   const plate=realisticPlate(index+1);
   if(samples.length<5)samples.push(`${vehicle.registration} -> ${plate}`);
   vehicle.registration=plate;vehicle.updatedAt=now;
   db.prepare('UPDATE vehicles SET data=?,registration_normalized=? WHERE id=? AND dealer_id=? AND outlet_id=?').run(JSON.stringify(vehicle),normalizeIdentity(plate),row.id,config.scope.dealerId,config.scope.outletId);
   vehicles++;
  });
  for(const [table,names] of Object.entries(CATALOG_NAMES))for(const [id,name] of Object.entries(names)){
   const row=db.prepare(`SELECT data FROM ${table} WHERE id=? AND dealer_id=?`).get(id,config.scope.dealerId);if(!row)continue;
   const record=JSON.parse(row.data);if(record.name===name)continue;
   record.name=name;db.prepare(`UPDATE ${table} SET data=? WHERE id=? AND dealer_id=?`).run(JSON.stringify(record),id,config.scope.dealerId);catalog++;
  }
  const duplicates=db.prepare('SELECT registration_normalized r,count(*) n FROM vehicles WHERE dealer_id=? GROUP BY registration_normalized HAVING n>1').all(config.scope.dealerId);
  assert.equal(duplicates.length,0,'Registrations must stay unique');
  assert.deepEqual(snapshot(),before,'Customers, history, contracts, appointments and opportunities must remain unchanged');
 });
 const remaining=db.prepare('SELECT data FROM vehicles WHERE dealer_id=?').all(config.scope.dealerId).filter(row=>DEMO_REGISTRATION.test(JSON.parse(row.data).registration??'')).length;
 assert.equal(remaining,0,'No placeholder registrations may remain');
 console.log(JSON.stringify({vehiclesUpdated:vehicles,catalogNamesUpdated:catalog,samples,backup:backupPath,protectedRecords:'unchanged'}));
}finally{store.close();}
