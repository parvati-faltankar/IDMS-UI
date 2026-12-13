import type * as C from '@service-autopilot/contracts';
import { businessDate, communication, daysBetween, isQualifying, timingFor, type BusinessClock } from './serviceEngine.js';

export function unresolvedComplaint(item: C.Complaint, asOf: string): boolean {
  return item.raisedOn <= asOf && !(item.status === 'RESOLVED' && item.resolutionVerification === 'verified' && item.resolvedOn && item.resolvedOn <= asOf && item.resolutionEvidence);
}
export function latestMaintenance(context: C.VehicleContext, clock: BusinessClock) {
  const paid = context.policy?.milestones.find((item) => item.serviceType === 'PAID');
  return paid ? context.history.filter((item) => isQualifying(item, paid, clock.today(), clock.timezone))
    .sort((a,b) => Date.parse(b.completedAt ?? '') - Date.parse(a.completedAt ?? '') || b.id.localeCompare(a.id))[0] : undefined;
}
export function usableMileage(context: C.VehicleContext, clock: BusinessClock, freshness = 30): number | null {
  const readings = context.readings.filter((item) => item.verification === 'verified' && businessDate(item.recordedAt, clock.timezone) <= clock.today()).sort((a,b) => Date.parse(b.recordedAt)-Date.parse(a.recordedAt)||b.id.localeCompare(a.id));
  const latest = readings[0];
  if (!latest || daysBetween(businessDate(latest.recordedAt,clock.timezone), clock.today()) > freshness || readings.some((item) => item.correctionKind === 'reset')) return null;
  return latest.km;
}
function hasOwner(context: C.VehicleContext, clock: BusinessClock): boolean {
  return !!context.profile && !!context.ownership && context.ownership.verification === 'verified' && context.ownership.startsOn <= clock.today() && (!context.ownership.endsOn || clock.today() < context.ownership.endsOn);
}
function base(context: C.CommercialContext, clock: BusinessClock, type: 'CONTRACT' | 'FUTURE_ADVICE', cycleKey: string, sourceId: string): C.NonServiceOpportunity {
  const vehicle = context.vehicle; const profile = vehicle.profile; const ownership = vehicle.ownership;
  if (!profile || !ownership) throw new Error('Commercial candidate requires current ownership');
  const now=clock.now();
  return { id: 'candidate', opportunityType: type, subtype: type === 'CONTRACT' ? 'NEW_ENROLMENT' : 'REASSESSMENT',
    dealerId: vehicle.vehicle.dealerId,outletId:vehicle.vehicle.outletId, customerId: profile.customer.id, vehicleId:vehicle.vehicle.id,ownershipId:ownership.id,
    cycleKey,sourceId,sourceType:type==='CONTRACT'?'CONTRACT_PRODUCT':'FUTURE_ADVICE',policyId:null,policyVersion:null,productId:null,productVersion:null,ruleId:'pending-rule',ruleVersion:1,coverageFamily:null,
    dueDate:null,dueKm:null,timing:'UNKNOWN',entitlement:'NOT_APPLICABLE',eligibility:'ELIGIBLE',communication:'UNKNOWN',allowedChannels:[],engagementPurpose:type==='CONTRACT'?'promotion':'service',lifecycle:'OPEN',actionClass:type==='CONTRACT'?'ENROLMENT':'REASSESSMENT',
    title:'',priorityReason:'',evidence:[`vehicle:${vehicle.vehicle.id}`,`ownership:${ownership.id}`],missingInformation:[],suppressionReasons:[],estimatedValuePaise:null,contributionPaise:null,valueBasis:null,assignedCreId:profile.customer.assignedCreId,
    current:true,createdAt:now,evaluatedAt:now,updatedAt:now,businessDate:clock.today(),recordVersion:1 };
}
function finish(item: C.NonServiceOpportunity, context: C.CommercialContext, clock: BusinessClock, optional = false): C.NonServiceOpportunity {
  const vehicle=context.vehicle;
  if (vehicle.vehicle.status!=='active'||vehicle.profile?.customer.status!=='active') {item.eligibility='INELIGIBLE';item.suppressionReasons.push('CUSTOMER_OR_VEHICLE_NOT_ACTIVE');}
  const contact=communication(vehicle,clock.today(),clock.timezone,item.engagementPurpose);item.communication=contact.state;item.allowedChannels=contact.channels;
  if (optional && context.complaints.some((complaint)=>complaint.customerId===item.customerId&&unresolvedComplaint(complaint,clock.today()))) {item.communication='DENIED';item.allowedChannels=[];item.suppressionReasons.push('COMPLAINT_RECOVERY_BEFORE_OPTIONAL_PROMOTION');}
  if(item.lifecycle!=='COMPLETED'&&item.actionClass!=='INTERNAL_ESCALATION') {
    if(item.eligibility==='INELIGIBLE') {item.lifecycle='SUPPRESSED';item.actionClass='SUPPRESSED';}
    else if(item.eligibility==='REVIEW_REQUIRED') {item.lifecycle='REVIEW';item.actionClass='EVIDENCE_REVIEW';}
    else if(item.timing==='NOT_DUE') {item.lifecycle='MONITORING';item.actionClass='MONITOR';}
    else if(item.timing==='UNKNOWN') {item.lifecycle='REVIEW';item.actionClass='EVIDENCE_REVIEW';}
  }
  if(item.eligibility!=='ELIGIBLE'||item.lifecycle==='COMPLETED') {item.estimatedValuePaise=null;item.contributionPaise=null;item.valueBasis=null;}
  item.missingInformation=[...new Set(item.missingInformation)]; item.suppressionReasons=[...new Set(item.suppressionReasons)];
  return item;
}
export function coverageState(contract: C.CustomerContract, product: C.ContractProduct | undefined, context: C.VehicleContext, clock: BusinessClock): 'active'|'expired'|'cancelled'|'unknown'|'other_owner'|'future' {
  const asOf=clock.today();const owner=context.ownership?.customerId;
  if(contract.customerId!==owner) {
    if(!product?.transferable)return 'other_owner';
    if(contract.transferredToCustomerId!==owner||contract.transferVerification!=='verified'||!contract.transferEvidence||!contract.transferDate||contract.transferDate>asOf)return 'unknown';
  }
  if(contract.verification!=='verified'||contract.activationVerification!=='verified'||!contract.activationEvidence||!contract.activatedOn)return 'unknown';
  if(contract.status==='CANCELLED'&&!contract.cancelledOn)return 'unknown';
  if(contract.cancelledOn) {if(contract.cancellationVerification!=='verified'||!contract.cancellationEvidence)return 'unknown';if(contract.cancelledOn<=asOf)return 'cancelled';}
  if(contract.activatedOn>asOf||contract.validFrom>asOf)return 'future';
  return asOf<=contract.validThrough?'active':'expired';
}
export function evaluateContracts(context: C.CommercialContext, clock: BusinessClock): C.NonServiceOpportunity[] {
  if(!hasOwner(context.vehicle,clock))return [];
  const asOf=clock.today(); const vehicle=context.vehicle.vehicle;const results:C.NonServiceOpportunity[]=[];
  const products=new Map<string,C.ContractProduct>();
  for(const product of context.products.filter((item)=>item.status==='active'&&item.effectiveFrom<=asOf&&(!item.effectiveTo||asOf<item.effectiveTo)).sort((a,b)=>a.version-b.version||a.id.localeCompare(b.id)))products.set(product.coverageFamily,product);
  for(const product of products.values()) {
    const records=context.contracts.filter((record)=>context.products.some((p)=>p.id===record.productId&&p.version===record.productVersion&&p.coverageFamily===product.coverageFamily))
      .filter((record)=>coverageState(record,context.products.find((p)=>p.id===record.productId&&p.version===record.productVersion),context.vehicle,clock)!=='other_owner')
      .sort((a,b)=>b.validThrough.localeCompare(a.validThrough)||b.id.localeCompare(a.id));
    const term=records[0]; const item=base(context,clock,'CONTRACT',`CONTRACT:${vehicle.id}:${product.coverageFamily}:${term?`TERM:${term.id}`:`ENROLL:${context.vehicle.ownership?.id}`}`,term?.id??product.id);
    item.productId=product.id;item.productVersion=product.version;item.ruleId=product.id;item.ruleVersion=product.version;item.coverageFamily=product.coverageFamily;
    item.title=`${product.name} ${term?'term review':'enrolment'}`;item.evidence.push(`product:${product.id}:v${product.version}`);item.timing='DUE';item.dueDate=asOf;
    const age=vehicle.verification==='verified'&&vehicle.purchaseDate?daysBetween(vehicle.purchaseDate,asOf):null;
    if(age===null){item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('VERIFIED_PURCHASE_DATE_REQUIRED');}
    else if(age<product.minAgeDays||age>product.maxAgeDays){item.eligibility='INELIGIBLE';item.suppressionReasons.push('VEHICLE_AGE_OUTSIDE_INCLUSIVE_LIMITS');}
    if(product.oemId!==vehicle.oemId||(product.modelIds.length&&!product.modelIds.includes(vehicle.modelId))||(product.variantIds.length&&!product.variantIds.includes(vehicle.variantId))){item.eligibility='INELIGIBLE';item.suppressionReasons.push('PRODUCT_NOT_APPLICABLE');}
    const mileage=usableMileage(context.vehicle,clock);
    if(product.minKm!==null||product.maxKm!==null) {if(mileage===null){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('MILEAGE_ELIGIBILITY_UNVERIFIED');}else if((product.minKm!==null&&mileage<product.minKm)||(product.maxKm!==null&&mileage>product.maxKm)){item.eligibility='INELIGIBLE';item.suppressionReasons.push('MILEAGE_OUTSIDE_PRODUCT_LIMITS');}}
    if(product.compliance==='unsupported'||product.unsupportedRules.length){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('UNSUPPORTED_PRODUCT_RULES');}
    if(product.compliance==='verified_maintenance'){const maintenance=latestMaintenance(context.vehicle,clock);if(!maintenance?.completedAt||product.maxMaintenanceAgeDays===null||daysBetween(businessDate(maintenance.completedAt,clock.timezone),asOf)>product.maxMaintenanceAgeDays){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('VERIFIED_MAINTENANCE_COMPLIANCE_REQUIRED');}else item.evidence.push(`maintenance:${maintenance.id}`);}
    const check=context.coverageChecks.filter((value)=>value.family===product.coverageFamily&&value.checkedOn<=asOf).sort((a,b)=>b.checkedOn.localeCompare(a.checkedOn)||b.id.localeCompare(a.id))[0];
    const activeEquivalent=context.contracts.filter((record)=>record.id!==term?.id&&record.components.some((component)=>component.family===product.coverageFamily&&component.effect==='coverage'&&component.equivalence==='equivalent')
      &&coverageState(record,context.products.find((p)=>p.id===record.productId&&p.version===record.productVersion),context.vehicle,clock)==='active');
    const unknownEquivalent=context.contracts.some((record)=>record.components.some((component)=>component.family===product.coverageFamily&&component.effect==='coverage')&&coverageState(record,context.products.find((p)=>p.id===record.productId&&p.version===record.productVersion),context.vehicle,clock)==='unknown');
    if(term){
      item.sourceType='CUSTOMER_CONTRACT';item.subtype='RENEWAL';item.engagementPurpose='service';item.dueDate=term.validThrough;item.evidence.push(`contract:${term.id}`);
      const state=coverageState(term,context.products.find((p)=>p.id===term.productId&&p.version===term.productVersion),context.vehicle,clock);
      const until=daysBetween(asOf,term.validThrough);
      if(state==='unknown'||state==='future'){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('COVERAGE_OR_ACTIVATION_REQUIRES_REVIEW');item.timing='UNKNOWN';}
      else if(state==='cancelled'){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('CANCELLED_TERM_REQUIRES_EXPLICIT_REVIEW');}
      else if(until>=0){item.timing=until===0?'DUE':until<=product.renewalDays?'UPCOMING':'NOT_DUE';item.actionClass='RENEWAL';if(!product.renewalEnabled){item.eligibility='INELIGIBLE';item.suppressionReasons.push('RENEWAL_NOT_SUPPORTED');}}
      else {item.subtype='RECOVERY';item.actionClass='RECOVERY';item.engagementPurpose='recovery';item.timing='OVERDUE';if(!product.recoveryEnabled||-until>product.recoveryDays){item.eligibility='INELIGIBLE';item.suppressionReasons.push('RECOVERY_WINDOW_CLOSED_NO_NEW_SALE_RELABEL');}}
    }else{
      if(age!==null&&age>product.purchaseWindowDays){item.eligibility='INELIGIBLE';item.suppressionReasons.push('PURCHASE_WINDOW_CLOSED');}
      if(!check||check.verification!=='verified'||check.result!=='none'){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('ABSENCE_OF_RELEVANT_COVERAGE_NOT_ESTABLISHED');}
    }
    if(activeEquivalent.length){item.eligibility='INELIGIBLE';item.suppressionReasons.push('ACTIVE_EQUIVALENT_COVERAGE');item.evidence.push(...activeEquivalent.map((record)=>`equivalent-contract:${record.id}`));}
    if(unknownEquivalent||check?.result==='unknown'||check?.result==='conflict'||(term&&check?.verification==='verified'&&check.result==='none')){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('UNKNOWN_OR_CONFLICTING_COVERAGE');}
    if(product.priceVerification==='verified'&&product.pricePaise!==null&&product.priceBasis){item.estimatedValuePaise=product.pricePaise;item.contributionPaise=product.contributionPaise;item.valueBasis=`VERIFIED_PRODUCT_PRICE:${product.priceBasis}`;}
    else item.missingInformation.push('CURRENT_VERIFIED_PRICE_UNKNOWN');
    item.priorityReason=`${product.coverageFamily} ${item.subtype}: ${item.timing}; ${item.eligibility}. Fictional demonstration terms.`;
    results.push(finish(item,context,clock,item.subtype==='NEW_ENROLMENT'));
  }
  return results;
}
export function evaluateAdvice(context:C.CommercialContext,clock:BusinessClock):C.NonServiceOpportunity[]{
  if(!hasOwner(context.vehicle,clock))return [];
  const asOf=clock.today(); const rule=context.adviceRule; const result:C.NonServiceOpportunity[]=[];
  for(const advice of context.advice.filter((item)=>businessDate(item.recordedAt,clock.timezone)<=asOf)){
    const item=base(context,clock,'FUTURE_ADVICE',`ADVICE:${context.vehicle.vehicle.id}:${advice.id}`,advice.id);
    item.ruleId=rule.id;item.ruleVersion=rule.version;item.title=`Reassess recorded ${advice.component} advice`;item.dueDate=advice.reviewDate;item.dueKm=advice.reviewKm;item.evidence.push(`advice:${advice.id}`,`advice-rule:${rule.id}:v${rule.version}`);
    const technical=advice.reassessmentStatus==='verified'&&advice.reassessmentVerification==='verified'&&!!advice.reassessmentEvidence&&!!advice.reassessedAt&&businessDate(advice.reassessedAt,clock.timezone)<=asOf;
    const latest=technical&&advice.reassessedAt?businessDate(advice.reassessedAt,clock.timezone):businessDate(advice.recordedAt,clock.timezone);
    const stale=daysBetween(latest,asOf)>rule.staleDays; const severity=technical&&advice.assessedSeverity?advice.assessedSeverity:advice.severity;
    const mileage=usableMileage(context.vehicle,clock,rule.odometerFreshnessDays);const dimensions:{value:number|null;target:number;reminder:number}[]=[];
    if(advice.reviewDate)dimensions.push({value:daysBetween(advice.reviewDate,asOf),target:0,reminder:rule.reminderDays});
    if(advice.reviewKm!==null)dimensions.push({value:mileage,target:advice.reviewKm,reminder:rule.reminderKm});
    item.timing=dimensions.length?timingFor(dimensions,advice.triggerOperator):'UNKNOWN';
    if(!dimensions.length)item.missingInformation.push('REVIEW_DATE_AND_MILEAGE_MISSING');
    if(advice.reviewKm!==null&&mileage===null)item.missingInformation.push('CURRENT_MILEAGE_UNCERTAIN');
    const ownership=context.vehicle.ownership;
    const transferred=advice.customerId!==ownership?.customerId&&!(technical&&advice.reassessmentCustomerId===ownership?.customerId&&advice.reassessedAt&&businessDate(advice.reassessedAt,clock.timezone)>=(ownership?.startsOn??'9999-12-31'));
    if(stale||severity==='unknown'||(advice.verification!=='verified'&&!technical)||transferred){item.eligibility='REVIEW_REQUIRED';if(stale)item.missingInformation.push('STALE_ADVICE_TECHNICAL_REVIEW_REQUIRED');if(severity==='unknown')item.missingInformation.push('SEVERITY_UNKNOWN');if(transferred)item.missingInformation.push('NEW_OWNER_TECHNICAL_RECONCILIATION_REQUIRED');if(advice.verification!=='verified'&&!technical)item.missingInformation.push('TECHNICAL_SOURCE_UNVERIFIED');}
    const completion=context.vehicle.history.find((record)=>record.id===advice.completionHistoryId&&record.status==='COMPLETED'&&record.verification==='verified'&&record.completedAt&&businessDate(record.completedAt,clock.timezone)<=asOf&&Date.parse(record.completedAt)>=Date.parse(advice.recordedAt));
    const fulfilled=!!completion&&advice.fulfilmentVerification==='verified'&&!!advice.completionEvidence&&advice.completionComponent?.trim().toLowerCase()===advice.component.trim().toLowerCase();
    if(fulfilled){item.lifecycle='COMPLETED';item.current=false;item.evidence.push(`verified-fulfilment:${completion.id}`);}
    else if(advice.fulfilmentStatus==='COMPLETED'){item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('MATCHING_VERIFIED_FULFILMENT_REQUIRED');}
    if(advice.fulfilmentStatus==='CANCELLED'){item.eligibility='INELIGIBLE';item.suppressionReasons.push('ADVICE_CANCELLED');}
    if(advice.customerDecision==='declined_permanent'){item.eligibility='INELIGIBLE';item.communication='DENIED';item.suppressionReasons.push('PERMANENT_OPTIONAL_COMMERCIAL_DECLINE');}
    const part=context.parts.find((value)=>value.id===advice.partId); const stock=context.stock.find((value)=>value.partId===advice.partId&&value.outletId===context.vehicle.vehicle.outletId);
    const compatible=!!part&&part.compatibilityVerification==='verified'&&(part.modelIds.length>0||part.variantIds.length>0)&&(!part.modelIds.length||part.modelIds.includes(context.vehicle.vehicle.modelId))&&(!part.variantIds.length||part.variantIds.includes(context.vehicle.vehicle.variantId));
    const stockUsable=!!stock&&stock.verification==='verified'&&businessDate(stock.updatedAt,clock.timezone)<=asOf&&daysBetween(businessDate(stock.updatedAt,clock.timezone),asOf)<=rule.stockFreshnessDays&&stock.available>=(advice.quantity??Infinity);
    if(advice.deferralReason==='parts_unavailable'&&!fulfilled){
      if(!compatible){if(item.eligibility!=='INELIGIBLE')item.eligibility='REVIEW_REQUIRED';item.missingInformation.push('PART_COMPATIBILITY_UNVERIFIED_OR_WRONG');}
      if(compatible&&stockUsable&&item.eligibility==='ELIGIBLE'&&severity!=='safety'){item.timing='EVENT_READY';item.evidence.push(`stock:${stock.id}:available=${stock.available}`);item.priorityReason='Previously stock-deferred advice is ready for reassessment. Stock is shared and is not reserved.';}
    }
    if(!fulfilled&&severity==='safety'){item.actionClass='INTERNAL_ESCALATION';item.lifecycle='REVIEW';item.priorityReason='Recorded safety concern requires internal technical escalation; this is not a new diagnosis or permission to solicit.';}
    if(technical)item.evidence.push(`technical-reassessment:${advice.id}:${advice.reassessmentEvidence}`);
    if(advice.quotationVerification==='verified'&&advice.quotationPaise!==null&&advice.quotationReference&&advice.quotationValidThrough&&asOf<=advice.quotationValidThrough&&!stale){item.estimatedValuePaise=advice.quotationPaise;item.contributionPaise=advice.quotationContributionPaise;item.valueBasis=`VERIFIED_QUOTATION_REQUIRES_REASSESSMENT:${advice.quotationReference}`;}
    else item.missingInformation.push('CURRENT_VERIFIED_QUOTATION_UNKNOWN');
    if(!item.priorityReason)item.priorityReason=`Recorded ${advice.component} advice: ${item.timing}. Reassessment is required before promising repair or replacement; historical estimates are not current quotations.`;
    finish(item,context,clock,true);
    if(advice.customerDecision==='declined_permanent'){item.communication='DENIED';item.allowedChannels=[];}
    result.push(item);
  }
  return result;
}
