// One-off, idempotent demo-data polish for Customer screen v2: adds the deterministic fictional `personal`
// profile (same generator as the functional seed) to individual customers that lack it, and replaces
// placeholder names ("Synthetic Asha 000001") with realistic fictional ones ("Asha Kulkarni").
// Takes a backup first, runs in one transaction and asserts that business evidence is untouched.
// Name copies: customers.display_name/normalized_name and customer_opportunity_summaries.data.customerName
// are the only stored copies of a customer's display name; both are kept consistent here.
// Also replaces placeholder contact emails (*.invalid / service-demo) with first.last@example.in (mobiles kept)
// and placeholder addresses (locality/city containing Fictional/Demo) with deterministic Pune/Mumbai values.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {backup} from 'node:sqlite';
import {readConfig} from '../dist/config.js';
import {MetadataStore} from '../dist/database.js';
import {SqliteCrmRepository,normalizeName} from '../dist/repositories/crmRepository.js';
import {customerSchema,contactSchema,addressSchema} from '../dist/domain/validation.js';
import {syntheticPersonal,demoSurname} from '../dist/seeds/functionalSeed.js';

const PLACEHOLDER=/^Synthetic\s+/;
// Seeded customers keep their seed ordinal; any other customer gets a stable ordinal from its id.
const ordinalOf=id=>{const seeded=/^demo-customer-(\d+)$/.exec(id);return seeded?Number(seeded[1]):1+parseInt(createHash('sha256').update(id).digest('hex').slice(0,8),16)%997;};
const PLACEHOLDER_EMAIL=/(\.invalid$|service-demo)/i,PLACEHOLDER_PLACE=/Fictional|Demo/i;
const LOCALITIES=[['Kothrud','Pune','411038'],['Baner','Pune','411045'],['Aundh','Pune','411007'],['Wakad','Pune','411057'],['Hinjewadi','Pune','411057'],['Viman Nagar','Pune','411014'],['Chinchwad','Pune','411033'],['Hadapsar','Pune','411028'],['Andheri West','Mumbai','400058'],['Powai','Mumbai','400076']];
const BUILDINGS=['Sai Residency','Shanti Kunj','Ganga Heights','Om Apartments','Laxmi Niwas','Green Valley','Sunshine Towers','Krishna Kunj','Silver Oak','Prime Plaza'];
const emailPart=value=>value.normalize('NFKD').replace(/[^A-Za-z]/g,'').toLowerCase();
const givenName=customer=>(customer.displayName.replace(PLACEHOLDER,'').trim().split(/\s+/)[0]??'');

const config=readConfig();assert.equal(config.scope.dealerId,'demo-dealer');assert.equal(config.scope.outletId,'demo-outlet');
const store=new MetadataStore(config.databasePath),db=store.connection;
try{
 const backupPath=`${config.databasePath}.before-realistic-profiles-${Date.now()}.sqlite`;await backup(db,backupPath);
 const protectedTables=['service_history','customer_contracts','appointments','opportunities','opportunity_dispositions','opportunity_conversions','vehicles','contact_permissions'];
 const snapshot=()=>Object.fromEntries(protectedTables.filter(name=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)).map(name=>[name,createHash('sha256').update(JSON.stringify(db.prepare(`SELECT * FROM ${name}`).all().map(row=>JSON.stringify(row)).sort())).digest('hex')]));
 const before=snapshot(),core=new SqliteCrmRepository(db,config.scope),now=new Date().toISOString(),{dealerId,outletId}=config.scope;
 let personalAdded=0,renamed=0,summariesRenamed=0,contactsUpdated=0,addressesUpdated=0;const samples=[];const usedEmails=new Set();
 core.transaction(()=>{
  const rows=db.prepare('SELECT id,data FROM customers WHERE dealer_id=? AND outlet_id=? ORDER BY id').all(dealerId,outletId);
  // Real (non-placeholder) emails already in use are never duplicated.
  for(const item of db.prepare('SELECT normalized_email FROM customer_contacts WHERE dealer_id=?').all(dealerId))if(item.normalized_email&&!PLACEHOLDER_EMAIL.test(item.normalized_email))usedEmails.add(item.normalized_email);
  for(const row of rows){
   const customer=customerSchema.parse(JSON.parse(row.data)),index=ordinalOf(customer.id),next={...customer};let changed=false;
   if(customer.type==='individual'&&customer.personal===undefined){
    const jobCards=db.prepare("SELECT json_extract(data,'$.jobCardNumber') AS jobCardNumber,json_extract(data,'$.openedAt') AS openedAt FROM service_history WHERE dealer_id=? AND customer_id=? ORDER BY id").all(dealerId,customer.id)
     .filter(item=>typeof item.jobCardNumber==='string'&&typeof item.openedAt==='string').map(item=>({jobCardNumber:item.jobCardNumber,date:item.openedAt.slice(0,10)}));
    next.personal=syntheticPersonal(index,givenName(customer),jobCards,config.businessDate);personalAdded++;changed=true;
   }
   if(PLACEHOLDER.test(customer.displayName)){
    const first=customer.firstName.replace(PLACEHOLDER,'').trim()||givenName(customer);
    next.firstName=first;next.lastName=demoSurname(index);next.displayName=`${first} ${next.lastName}`;
    if(samples.length<5)samples.push(`${customer.displayName} -> ${next.displayName}`);
    renamed++;changed=true;
   }
   const contacts=db.prepare('SELECT id,data FROM customer_contacts WHERE dealer_id=? AND customer_id=? ORDER BY id').all(dealerId,customer.id).map(item=>contactSchema.parse(JSON.parse(item.data)));
   const addresses=db.prepare('SELECT id,data FROM customer_addresses WHERE dealer_id=? AND customer_id=? ORDER BY id').all(dealerId,customer.id).map(item=>addressSchema.parse(JSON.parse(item.data)));
   if(changed){
    next.updatedAt=now;
    const value=customerSchema.parse(next);
    db.prepare('UPDATE customers SET data=?,display_name=?,normalized_name=? WHERE id=? AND dealer_id=? AND outlet_id=?').run(JSON.stringify(value),value.displayName,normalizeName(value.displayName),value.id,dealerId,outletId);
    if(value.displayName!==customer.displayName)summariesRenamed+=Number(db.prepare("UPDATE customer_opportunity_summaries SET data=json_set(data,'$.customerName',?) WHERE customer_id=? AND dealer_id=? AND outlet_id=?").run(value.displayName,value.id,dealerId,outletId).changes);
   }
   // Name parts for email come from the final display name (first and last word), so they match what the screen shows.
   const words=next.displayName.trim().split(/\s+/),local=[emailPart(words[0]??''),emailPart(words.length>1?words.at(-1):'')].filter(Boolean).join('.')||`customer${index}`;
   for(const contact of contacts){
    if(!contact.email||!PLACEHOLDER_EMAIL.test(contact.email))continue;
    let email=`${local}@example.in`;for(let n=2;usedEmails.has(email);n++)email=`${local}${n}@example.in`;usedEmails.add(email);
    const value=contactSchema.parse({...contact,email});
    db.prepare('UPDATE customer_contacts SET data=?,normalized_email=? WHERE id=? AND dealer_id=? AND customer_id=?').run(JSON.stringify(value),email.trim().toLowerCase(),value.id,dealerId,customer.id);
    contactsUpdated++;
   }
   addresses.forEach((address,offset)=>{
    if(!PLACEHOLDER_PLACE.test(`${address.locality??''} ${address.city}`))return;
    const slot=index+offset,[locality,city,pinCode]=LOCALITIES[slot%LOCALITIES.length];
    const line1=`Flat ${(slot%9+1)*100+slot%4+2}, ${BUILDINGS[(slot*3)%BUILDINGS.length]}`;
    const value=addressSchema.parse({...address,line1,locality,city,district:city,state:'Maharashtra',pinCode,country:'IN'});
    db.prepare('UPDATE customer_addresses SET data=? WHERE id=? AND dealer_id=? AND customer_id=?').run(JSON.stringify(value),value.id,dealerId,customer.id);
    addressesUpdated++;
   });
  }
  assert.deepEqual(snapshot(),before,'History, contracts, appointments, opportunities, vehicles and permissions must remain unchanged');
 });
 const remaining=db.prepare('SELECT data FROM customers WHERE dealer_id=? AND outlet_id=?').all(dealerId,outletId).map(row=>JSON.parse(row.data));
 assert.equal(remaining.filter(item=>PLACEHOLDER.test(item.displayName)).length,0,'No placeholder display names may remain');
 assert.equal(remaining.filter(item=>item.type==='individual'&&item.personal===undefined).length,0,'Every individual customer must have a personal profile');
 assert.equal(db.prepare('SELECT data FROM customer_contacts WHERE dealer_id=?').all(dealerId).filter(row=>PLACEHOLDER_EMAIL.test(JSON.parse(row.data).email??'')).length,0,'No placeholder emails may remain');
 console.log(JSON.stringify({customersUpdated:{personalAdded,renamed},summariesRenamed,contactsUpdated,addressesUpdated,samples,backup:backupPath,protectedRecords:'unchanged'}));
}finally{store.close();}
