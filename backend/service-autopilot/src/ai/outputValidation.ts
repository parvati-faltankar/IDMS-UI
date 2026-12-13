import type * as C from '@service-autopilot/contracts';
import type {AiToolbox,PolicySnapshot} from './tools.js';
import {modelOutputSchema} from './validation.js';
import {DomainError,validate} from '../domain/validation.js';
import {businessDate,daysBetween} from '../domain/serviceEngine.js';
const invalid=(message:string):never=>{throw new DomainError(422,'AI_OUTPUT_REJECTED',message);};
const normalize=(s:string)=>s.normalize('NFKC').replace(/[०-९]/g,c=>String(c.charCodeAt(0)-0x966)).replace(/\s+/g,' ').trim().toLowerCase();
function excerpt(response:string,quote:string){if(!quote.trim()||!normalize(response).includes(normalize(quote)))invalid('Disposition/action evidence must be an exact excerpt from the actual response.');}
const weekdays=[['sunday','रविवार'],['monday','सोमवार'],['tuesday','मंगळवार','मंगलवार'],['wednesday','बुधवार'],['thursday','गुरुवार'],['friday','शुक्रवार'],['saturday','शनिवार']];
export function supportsDateTime(quote:string,instant:string,operationalNow:string):boolean{
 if(!Number.isFinite(Date.parse(instant)))return false;const local=new Date(Date.parse(instant)+330*60000),date=local.toISOString().slice(0,10),q=normalize(quote);
 const today=businessDate(operationalNow),delta=daysBetween(today,date),day=local.getUTCDay(),h=local.getUTCHours(),m=local.getUTCMinutes();
 const dateKnown=q.includes(date)||(delta===0&&/\btoday\b|आज/u.test(q))||(delta===1&&/\btomorrow\b|उद्या/u.test(q))||(delta>=0&&delta<7&&weekdays[day]!.some(w=>q.includes(w)));
 const h12=h%12||12,minute=String(m).padStart(2,'0'),period=h>=12?'p\\.?\\s*m\\.?':'a\\.?\\s*m\\.?';
 const timeKnown=new RegExp(`(?:^|\\s)${h}:${minute}(?:\\s|$)|\\b${h12}(?::${minute})?\\s*${period}(?:\\s|[.,]|$)`,'i').test(q);
 return dateKnown&&timeKnown;
}
const acceptance=/\b(want|accept|agree|yes|please book|book it)\b|चाह|मान्य|हवे|होय|करा/iu;
const negative=/\b(no|not|decline|don.t|do not|don’t)\b|नहीं|नको|नाही/iu;
const callback=/\b(call me|call back|callback|phone me|ring me)\b|कॉल|फोन|फ़ोन/iu;
const material=/\p{Nd}|[₹$€£]|https?:|javascript:|<\/?[a-z]|\]\s*\(|\b(free|complimentary|no charge|coverage|covered|warranty|insured|guaranteed|unlimited|in stock|diagnosis|diagnosed|INR|rupees|percent|thousand|hundred|million)\b|मुफ्त|मोफत|निःशुल्क|कवरेज|कव्हर|गारंटी|हमी|रुपये|टक्के|हजार/iu;
export function guardedText(text:string){const prose=text.replace(/\{\{fact:\d+\}\}/g,'');if(material.test(prose))invalid('Material prices, quantities, benefits and dates must use evidence fact placeholders; links and unsupported promises are forbidden.');}
function subjectMatches(op:C.AiEvidence,quote:string,tools:AiToolbox):boolean{
 const q=normalize(quote),category=op.facts.category;
 if(category==='SERVICE')return op.facts.subtype==='FREE'?/\bfree\b|मुफ्त|मोफत|निःशुल्क/u.test(q):/\bpaid\b|सशुल्क|पेड/u.test(q);
 if(category==='CONTRACT'){const family=String(op.facts.coverageFamily??'').toLowerCase();return !!family&&q.includes(family);}
 const source=tools.evidence.get(String(op.facts.sourceId));const component=source?.facts.component;return typeof component==='string'&&q.includes(normalize(component));
}
export function validateOutput(raw:unknown,tools:AiToolbox,snapshot:PolicySnapshot,unsupported:boolean):C.AiModelOutput{
 const out:C.AiModelOutput=validate(modelOutputSchema,raw),r=tools.request,p=snapshot.policy,allowed=new Set(snapshot.opportunityIds);
 if(out.conversationalAction&&out.conversationalAction.kind!=='none'){if(r.mode!=='business')invalid('Conversational actions require business mode.');if(['opportunities','customers','export'].includes(out.conversationalAction.kind)&&!tools.queries[out.conversationalAction.queryIndex])invalid('Requery the exact population before navigation or export.');}
 if(new Set(out.dispositions.map(d=>d.opportunityId)).size!==out.dispositions.length||new Set(out.selectedOpportunityIds).size!==out.selectedOpportunityIds.length)invalid('Duplicate opportunity proposals are forbidden.');
 for(const id of [...out.selectedOpportunityIds,...out.dispositions.map(d=>d.opportunityId),...out.recommendations.flatMap(a=>a.opportunityId?[a.opportunityId]:[])])if(!allowed.has(id)||!tools.evidence.has(id))invalid('Opportunity IDs must belong to the selected vehicle and actual returned tool evidence.');
 for(const id of [...out.citations,...out.recommendations.flatMap(a=>a.evidenceIds)])if(!tools.evidence.has(id))invalid('Unknown evidence reference.');
 for(const ref of out.factReferences)if(!tools.evidence.has(ref.evidenceId)||!Object.hasOwn(tools.evidence.get(ref.evidenceId)!.facts,ref.field))invalid('Unknown material fact reference.');
 for(const [field,text] of Object.entries({objective:out.objective,reason:out.reason,communicationDraft:out.communicationDraft,answer:out.answer,...Object.fromEntries(out.recommendations.map((a,i)=>[`recommendation.${i}`,a.explanation])),...Object.fromEntries(out.missingInformation.map((v,i)=>[`missing.${i}`,v])),...Object.fromEntries(out.warnings.map((v,i)=>[`warning.${i}`,v])),...Object.fromEntries(out.unresolved.map((v,i)=>[`unresolved.${i}`,v]))})){try{guardedText(text);}catch{const match=text.replace(/\{\{fact:\d+\}\}/g,'').match(material);invalid(`Material fact in ${field} must use an evidence placeholder; prohibited token: ${match?.[0]??'unvalidated material'}.`);}for(const token of text.matchAll(/\{\{fact:(\d+)\}\}/g))if(!out.factReferences[Number(token[1])])invalid('Invalid fact placeholder.');}
 if(r.mode!=='interpretation'&&(out.dispositions.length||out.callback||out.appointment))invalid('Only conversation interpretation can propose reviewed transaction fields.');
 if(r.mode==='business'&&out.communicationDraft)invalid('Business Assistant does not draft outbound contact.');
 if(r.mode==='business'&&!tools.queries.length&&!tools.slots.size&&!tools.growthResult&&!unsupported)invalid('Business answers require an actual structured query, Growth aggregate or slot read.');
 if(p.internalOnly&&(out.communicationDraft||out.recommendations.some(a=>!['internal_review','honor_callback'].includes(a.action))))invalid('Deterministic safety/contact/callback restrictions require internal-only guidance and no outbound communication draft.');
 if(r.classification==='internal_review'&&(out.dispositions.some(d=>!['unchanged','discussed'].includes(d.outcome))||out.appointment||out.callback))invalid('Internal review cannot assert customer intent or commitments.');
 for(const d of out.dispositions){
  if(d.outcome!=='unchanged'){excerpt(r.response,d.responseExcerpt);if(!subjectMatches(tools.evidence.get(d.opportunityId)!,d.responseExcerpt,tools))invalid('The quoted response must explicitly identify this independent opportunity. Ambiguous/unmentioned needs stay unchanged.');}
  if(d.uncertainty&&d.outcome!=='unchanged')invalid('Ambiguous opportunity outcomes must remain unchanged.');
  if(d.outcome==='accepted'&&(!acceptance.test(d.responseExcerpt)||negative.test(d.responseExcerpt)||!p.eligibleOpportunityIds.includes(d.opportunityId)))invalid('Acceptance requires explicit non-negative customer evidence and current eligibility.');
  if(d.outcome==='declined'&&!negative.test(d.responseExcerpt))invalid('Decline requires an explicit negative customer excerpt.');
  if(d.outcome==='deferred'&&(!out.callback||!out.callback.opportunityIds.includes(d.opportunityId)))invalid('Without an explicitly agreed callback, leave the unresolved opportunity unchanged.');
 }
 if(out.callback){excerpt(r.response,out.callback.responseExcerpt);if(!callback.test(out.callback.responseExcerpt)||negative.test(out.callback.responseExcerpt)||/\?|\b(maybe|perhaps|might)\b/iu.test(out.callback.responseExcerpt)||!supportsDateTime(out.callback.responseExcerpt,out.callback.dueAt,p.operationalNow)||Date.parse(out.callback.dueAt)<=Date.parse(p.operationalNow))invalid('No callback may be invented: explicit affirmative callback/date/time excerpt and a future instant are required.');for(const id of out.callback.opportunityIds)if(!allowed.has(id))invalid('Callback opportunity scope mismatch.');}
 const slotIds=[...out.suggestedSlotIds,...out.appointment?[out.appointment.slotId]:[]];
 for(const id of slotIds){const slot=tools.slots.get(id);if(!slot||!slot.active||!slot.remaining||slot.startsAt<=p.operationalNow)invalid('Only actually returned available future slots may be proposed.');}
 if(out.appointment){const a=out.appointment,s=tools.slots.get(a.slotId)!;excerpt(r.response,a.responseExcerpt);if(!supportsDateTime(a.responseExcerpt,s.startsAt,p.operationalNow)||!acceptance.test(r.response))invalid('An appointment suggestion needs explicit response evidence for its actual date/time; human acceptance remains unchecked.');
  if(p.reasons.includes('EXISTING_ACTIVE_BOOKING'))invalid('An active booking already exists. Explicitly review/reschedule that actual record instead of proposing a duplicate.');
  if(negative.test(a.responseExcerpt)||/\?|\b(maybe|perhaps|might|could possibly)\b/iu.test(a.responseExcerpt)||!/\b(can bring|will bring|can come|will come|book|schedule|appointment)\b|आऊंगा|आऊँगा|आऊंगी|येईन|आणेन|बुक/iu.test(a.responseExcerpt))invalid('Tentative or negative appointment language must remain unresolved; explicit intent is required.');
  if(a.serviceType==='FREE'&&![...tools.evidence.values()].some(e=>e.kind==='opportunity'&&e.facts.category==='SERVICE'&&e.facts.subtype==='FREE'&&e.facts.entitlement==='ELIGIBLE'&&e.facts.currentSourceEligible===true))invalid('Unknown or expired free entitlement cannot be promised.');
  if(a.serviceType==='PAID'&&!/\bpaid\b|सशुल्क|पेड/iu.test(r.response))invalid('A paid alternative requires explicit customer support; never silently substitute it.');
  if(a.serviceType==='FREE'&&!/\bfree\b|मुफ्त|मोफत|निःशुल्क/iu.test(r.response))invalid('Service type requires explicit customer support.');
  if(a.serviceType==='INSPECTION'&&!/\binspect(?:ion)?\b|तपासणी|जांच/iu.test(r.response))invalid('Inspection type requires explicit customer support.');
  if(a.serviceType==='RECOVERY'&&!/\brecovery\b|पुनर्प्राप्ति/iu.test(r.response))invalid('Recovery type requires explicit customer support.');
 }
 return out;
}
export function renderFact(e:C.AiEvidence,field:string,language:C.AiLanguage):string{
 const v=e.facts[field],locale=language==='Hindi'?'hi-IN':language==='Marathi'?'mr-IN':'en-IN';if(v===null)return language==='English'?'Unknown':'अज्ञात';
 if(typeof v==='number')return field.endsWith('Paise')?new Intl.NumberFormat(locale,{style:'currency',currency:'INR'}).format(v/100):new Intl.NumberFormat(locale).format(v);
 if(typeof v==='boolean')return language==='English'?(v?'Yes':'No'):(v?'होय':'नाही');
 if(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v))return new Intl.DateTimeFormat(locale,{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(v))+' Asia/Kolkata';
 return String(v);
}
export function renderText(text:string,out:C.AiModelOutput,tools:AiToolbox):string{return text.replace(/\{\{fact:(\d+)\}\}/g,(_match,index:string)=>{const ref=out.factReferences[Number(index)]!;return renderFact(tools.evidence.get(ref.evidenceId)!,ref.field,tools.request.language);});}
export function queryLinks(tools:AiToolbox):C.AiProposal['links']{
 const links:C.AiProposal['links']=[];
 for(const result of tools.queries){const path=result.query.granularity==='customers'?'customers':'opportunities';links.push({label:'Open actual matching records',to:`/service-autopilot/${path}?${new URLSearchParams({assistantQuery:JSON.stringify(result.query),includeOther:String(!result.query.actionableOnly)})}`});for(const row of result.rows.slice(0,5))links.push({label:row.customerId,to:`/service-autopilot/customers/${encodeURIComponent(row.customerId)}${row.vehicleId?'?vehicleId='+encodeURIComponent(row.vehicleId):''}`});}
 if(tools.slots.size)links.push({label:'Open CRE Calendar',to:'/service-autopilot/calendar'});return links.slice(0,15);
}
