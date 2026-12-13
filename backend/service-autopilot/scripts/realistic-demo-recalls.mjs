// One-off, idempotent demo-data backfill: adds the deterministic OEM recall campaigns and pending ECU software updates
// (same generators as the functional seed) to live vehicles that lack those fields. Customers whose name contains "Asha"
// always get at least one open safety-critical recall and one pending software update on their currently selected vehicle(s).
// Takes a backup first, runs in one transaction and asserts that business evidence is untouched.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {backup} from 'node:sqlite';
import {readConfig} from '../dist/config.js';
import {MetadataStore} from '../dist/database.js';
import {SqliteCrmRepository} from '../dist/repositories/crmRepository.js';
import {vehicleSchema} from '../dist/domain/validation.js';
import {syntheticRecalls,syntheticSoftwareUpdates} from '../dist/seeds/functionalSeed.js';

// Seeded vehicles keep their seed ordinal; any other vehicle gets a stable ordinal from its id.
const ordinalOf=id=>{const seeded=/^demo-vehicle-(\d+)$/.exec(id);return seeded?Number(seeded[1]):1+parseInt(createHash('sha256').update(id).digest('hex').slice(0,8),16)%997;};
const hasOpenSafety=v=>(v.recalls??[]).some(item=>item.severity==='safety-critical'&&item.status==='open');
const hasPending=v=>(v.softwareUpdates??[]).some(item=>item.status==='pending');

const config=readConfig();assert.equal(config.scope.dealerId,'demo-dealer');assert.equal(config.scope.outletId,'demo-outlet');
const store=new MetadataStore(config.databasePath),db=store.connection;
try{
 const backupPath=`${config.databasePath}.before-demo-recalls-${Date.now()}.sqlite`;await backup(db,backupPath);
 const protectedTables=['customers','customer_contacts','customer_addresses','ownerships','service_history','customer_contracts','appointments','opportunities','opportunity_dispositions','opportunity_conversions','contact_permissions'];
 const snapshot=()=>Object.fromEntries(protectedTables.filter(name=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)).map(name=>[name,createHash('sha256').update(JSON.stringify(db.prepare(`SELECT * FROM ${name}`).all().map(row=>JSON.stringify(row)).sort())).digest('hex')]));
 const before=snapshot(),core=new SqliteCrmRepository(db,config.scope),now=new Date().toISOString(),{dealerId,outletId}=config.scope;
 let recallsAdded=0,updatesAdded=0,ashaVehicles=0;const samples=[];
 core.transaction(()=>{
  // Vehicles currently selected (open ownership) by any customer whose display name contains "Asha".
  const ashaIds=new Set(db.prepare("SELECT DISTINCT o.vehicle_id AS id,c.display_name AS name FROM ownerships o JOIN customers c ON c.id=o.customer_id AND c.dealer_id=o.dealer_id WHERE o.dealer_id=? AND o.outlet_id=? AND o.ends_on IS NULL").all(dealerId,outletId).filter(row=>/\bAsha\b/.test(String(row.name))).map(row=>row.id));
  const rows=db.prepare('SELECT id,data FROM vehicles WHERE dealer_id=? AND outlet_id=? ORDER BY id').all(dealerId,outletId);
  rows.forEach(row=>{
   const vehicle=JSON.parse(row.data),next={...vehicle},ordinal=ordinalOf(row.id),asha=ashaIds.has(row.id);let changed=false;
   if(vehicle.recalls===undefined){
    const recalls=syntheticRecalls(ordinal)??(asha?syntheticRecalls(2):undefined);
    if(recalls){next.recalls=recalls;recallsAdded++;changed=true;}
   }
   if(vehicle.softwareUpdates===undefined){
    const updates=syntheticSoftwareUpdates(ordinal)??(asha?syntheticSoftwareUpdates(4):undefined);
    if(updates){next.softwareUpdates=updates;updatesAdded++;changed=true;}
   }
   // Asha's vehicles must always show an open safety-critical recall and a pending update, even if earlier data exists but is completed.
   if(asha){
    // Reopen an existing item with the same id (e.g. a seeded 'done' update) instead of silently skipping it.
    let ashaChanged=false;
    if(!hasOpenSafety(next)){const wanted=syntheticRecalls(2).filter(item=>item.severity==='safety-critical'),list=[...(next.recalls??[])];
     for(const item of wanted){const at=list.findIndex(r=>r.id===item.id);if(at>=0)list[at]={...list[at],status:'open'};else list.push(item);}
     next.recalls=list;ashaChanged=true;}
    if(!hasPending(next)){const wanted=syntheticSoftwareUpdates(4),list=[...(next.softwareUpdates??[])];
     for(const item of wanted){const at=list.findIndex(u=>u.id===item.id);if(at>=0)list[at]={...list[at],status:'pending'};else list.push({...item,status:'pending'});}
     next.softwareUpdates=list;ashaChanged=true;}
    assert.ok(hasOpenSafety(next)&&hasPending(next),`Asha vehicle ${row.id} must end with an open safety recall and a pending update`);
    if(ashaChanged){changed=true;ashaVehicles++;}
   }
   if(!changed)return;
   next.updatedAt=now;
   const value=vehicleSchema.parse(next);
   db.prepare('UPDATE vehicles SET data=? WHERE id=? AND dealer_id=? AND outlet_id=?').run(JSON.stringify(value),row.id,dealerId,outletId);
   if(samples.length<5)samples.push(`${value.registration??row.id}: recalls=${value.recalls?.length??0} updates=${value.softwareUpdates?.length??0}`);
  });
  assert.deepEqual(snapshot(),before,'Customers, ownerships, history, contracts, appointments and opportunities must remain unchanged');
 });
 console.log(JSON.stringify({vehiclesWithRecallsAdded:recallsAdded,vehiclesWithUpdatesAdded:updatesAdded,ashaVehiclesUpdated:ashaVehicles,samples,backup:backupPath,protectedRecords:'unchanged'}));
}finally{store.close();}
