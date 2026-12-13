import type * as C from '@service-autopilot/contracts';
import * as CV from '../domain/commercialValidation.js';
import * as V from '../domain/validation.js';
import { addDays, type BusinessClock, evaluateVehicle } from '../domain/serviceEngine.js';
import { CommercialRepository } from '../repositories/commercialRepository.js';
import { customerId, vehicleId } from './functionalSeed.js';

export function demoProducts():C.ContractProduct[]{
  const base={version:1,oemId:'demo-oem',modelIds:['demo-model-1','demo-model-2'],variantIds:[],ageAnchor:'purchase',minAgeDays:0,minKm:null,maxKm:null,tenureDays:365,
    renewalEnabled:true,renewalDays:30,recoveryEnabled:true,recoveryDays:30,transferable:true,compliance:'none',maxMaintenanceAgeDays:null,unsupportedRules:[],contributionPaise:null,currency:'INR',priceVerification:'verified',effectiveFrom:'2020-01-01',effectiveTo:null,sourceReference:'FICTIONAL-P02-DEMONSTRATION-NOT-OEM-TERMS',status:'active'};
  return [
    CV.productSchema.parse({...base,id:'RSA-DEMO',code:'RSA-DEMO',name:'RSA demonstration cover (fictional)',category:'RSA',coverageFamily:'RSA',maxAgeDays:1095,purchaseWindowDays:1095,pricePaise:49900,priceBasis:'synthetic verified product price',components:[{family:'RSA',effect:'coverage',equivalence:'equivalent',scope:'Synthetic roadside assistance',quantityLimit:null,valueLimitPaise:null}]}),
    CV.productSchema.parse({...base,id:'EW-DEMO',code:'EW-DEMO',name:'Extended warranty demonstration (fictional)',category:'EW',coverageFamily:'WARRANTY',maxAgeDays:365,purchaseWindowDays:180,maxKm:20000,tenureDays:730,renewalEnabled:false,recoveryEnabled:false,transferable:false,pricePaise:999900,contributionPaise:200000,priceBasis:'synthetic verified product price',components:[{family:'WARRANTY',effect:'coverage',equivalence:'equivalent',scope:'Synthetic limited component warranty',quantityLimit:null,valueLimitPaise:20000000}]}),
    CV.productSchema.parse({...base,id:'AMC-DEMO',code:'AMC-DEMO',name:'AMC demonstration service plan (fictional)',category:'AMC',coverageFamily:'MAINTENANCE',maxAgeDays:1825,purchaseWindowDays:1825,maxKm:100000,compliance:'verified_maintenance',maxMaintenanceAgeDays:180,recoveryEnabled:false,pricePaise:699900,priceBasis:'synthetic verified three-service plan price',components:[{family:'MAINTENANCE',effect:'coverage',equivalence:'equivalent',scope:'Three synthetic scheduled-maintenance benefits',quantityLimit:3,valueLimitPaise:null}]}),
  ];
}
export function seedCommercial(repo:CommercialRepository,clock:BusinessClock):{seeded:boolean;flagshipCustomerId:string;flagshipVehicleId:string}{
  const key=`synthetic-commercial-v1:${repo.scope.dealerId}:${repo.scope.outletId}`;
  if(repo.db.prepare('SELECT seed_key FROM synthetic_seed_runs WHERE seed_key=?').get(key))return{seeded:false,flagshipCustomerId:customerId(7),flagshipVehicleId:vehicleId(7)};
  return repo.core.transaction(()=>{
    const asOf=clock.today();const instant=(date:string)=>`${date}T06:00:00.000Z`;const products=demoProducts();for(const product of products)repo.saveProduct(product);
    repo.saveRule('ADVICE',{id:'FA-DEMO-1',version:1,reminderDays:7,reminderKm:200,staleDays:180,odometerFreshnessDays:30,stockFreshnessDays:7,reassessmentRequired:true});
    repo.saveRule('RELATIONSHIP',{id:'REL-DEMO-1',version:1,inactiveAfterDays:180});
    const flagship=repo.core.context(vehicleId(7),asOf);const service=evaluateVehicle(flagship,asOf).current;
    if(service?.serviceType!=='PAID'||service.timing!=='OVERDUE'||flagship.profile?.customer.id!==customerId(7))throw new V.DomainError(409,'FLAGSHIP_P01_CONTEXT_CHANGED','The expected compatible paid-service scenario changed; seed refuses to overwrite it.');
    for(const number of [1,7,10,18]){
      const profile=repo.core.profile(customerId(number));const contact=profile.contacts.find(value=>value.active&&value.verification==='verified');const channel=profile.customer.preferredChannel;if(!contact||!channel)continue;
      for(const purpose of ['service','promotion','recovery']as const){if(profile.permissions.some(value=>value.channel===channel&&value.purpose===purpose&&(value.permission==='denied'||value.permission==='allowed')))continue;
        const value=V.permissionSchema.parse({id:`p02-permission-${number}-${purpose}`,customerId:profile.customer.id,contactId:contact.id,channel,purpose,permission:'allowed',source:'SYNTHETIC-EXPLICIT-CONSENT-P02',recordedAt:instant(addDays(asOf,-1))});
        if(repo.db.prepare('SELECT id FROM contact_permissions WHERE id=?').get(value.id))throw new V.DomainError(409,'P02_SEED_ID_CONFLICT','Seed refuses to replace an existing record.');
        repo.db.prepare('INSERT INTO contact_permissions VALUES (?,?,?,?,?,?,?,?,?)').run(value.id,repo.scope.dealerId,value.customerId,value.contactId,value.channel,value.purpose,value.permission,value.recordedAt,JSON.stringify(value));
      }
    }
    const defaults={recordVersion:1,sourceVersion:'1',...repo.scope};
    const makeContract=(id:string,index:number,productId:string,expiry:string,patch:Partial<C.CustomerContract>={})=>{
      const context=repo.core.context(vehicleId(index),asOf);const product=products.find(value=>value.id===productId);if(!product||!context.profile)throw new Error('Synthetic contract context missing');
      const start=addDays(expiry,-product.tenureDays+1);
      return CV.contractSchema.parse({...defaults,id,externalReference:`SYN-${id}`,contractNumber:id,customerId:context.profile.customer.id,vehicleId:context.vehicle.id,productId,productVersion:1,
        activatedOn:start,activationVerification:'verified',activationEvidence:'SYNTHETIC-VERIFIED-ACTIVATION',validFrom:start,validThrough:expiry,status:'ACTIVE',components:product.components,remainingBenefits:productId==='AMC-DEMO'?2:null,
        cancelledOn:null,cancellationVerification:'unverified',cancellationEvidence:null,transferredToCustomerId:null,transferDate:null,transferVerification:'unverified',transferEvidence:null,
        transactionReference:`SYN-TRANSACTION-${id}`,amountPaise:product.pricePaise,contributionPaise:product.contributionPaise,currency:'INR',replacesContractId:null,verification:'verified',sourceReference:'SYNTHETIC-P02-CONTRACT',recordedAt:instant(addDays(asOf,-1)),...patch});
    };
    const contracts=[
      makeContract('p02-rsa-recovery',7,'RSA-DEMO',addDays(asOf,-10)),makeContract('p02-rsa-renewal',18,'RSA-DEMO',addDays(asOf,10)),makeContract('p02-rsa-expired-long',29,'RSA-DEMO',addDays(asOf,-40)),
      makeContract('p02-amc-bundled-rsa',5,'AMC-DEMO',addDays(asOf,265),{components:[...products[2]!.components,...products[0]!.components]}),
      makeContract('p02-amc-rsa-discount',6,'AMC-DEMO',addDays(asOf,149),{components:[...products[2]!.components,{family:'RSA',effect:'discount',equivalence:'partial',scope:'Synthetic discount only, not cover',quantityLimit:null,valueLimitPaise:10000}]}),
      makeContract('p02-rsa-unknown',8,'RSA-DEMO',addDays(asOf,100),{activatedOn:null,activationVerification:'unverified',activationEvidence:null,validFrom:addDays(asOf,-10),verification:'unverified'}),
    ];
    for(const record of contracts)repo.saveContract(record);
    const part=CV.partSchema.parse({id:'p02-part-brake-model1',recordVersion:1,sourceVersion:'1',code:'DEMO-BRAKE-M1',number:'SYN-PART-M1',name:'Synthetic brake component for Model 1',modelIds:['demo-model-1'],variantIds:['demo-variant-1'],compatibilityVerification:'verified',currentPricePaise:250000,priceVerification:'verified',currency:'INR',updatedAt:instant(asOf)});
    const electric=CV.partSchema.parse({...part,id:'p02-part-ev-model2',code:'DEMO-EV-M2',number:'SYN-PART-M2',name:'Synthetic EV inspection component',modelIds:['demo-model-2'],variantIds:['demo-variant-2'],currentPricePaise:null,priceVerification:'unverified'});
    const unrelated=CV.partSchema.parse({...part,id:'p02-part-unrelated',code:'DEMO-UNRELATED',number:'SYN-UNRELATED',name:'Synthetic unrelated part'});
    for(const record of [part,electric,unrelated]){repo.savePart(record);repo.saveStock(CV.stockSchema.parse({...defaults,id:`${record.id}-stock`,partId:record.id,physical:10,reserved:3,unusable:2,authoritativeAvailable:5,available:5,verification:'verified',updatedAt:instant(asOf)}));}
    const advice=(id:string,index:number,patch:Partial<C.FutureAdvice>={})=>{const context=repo.core.context(vehicleId(index),asOf);if(!context.profile)throw new Error('Synthetic advice owner missing');return CV.adviceSchema.parse({...defaults,id,externalReference:`SYN-${id}`,customerId:context.profile.customer.id,vehicleId:context.vehicle.id,sourceHistoryId:context.history[0]?.id??null,advisorId:context.profile.customer.assignedCreId,
      recordedAt:instant(context.vehicle.purchaseDate&&context.vehicle.purchaseDate>addDays(asOf,-20)?addDays(context.vehicle.purchaseDate,1):addDays(asOf,-20)),component:'component inspection',recommendation:'Synthetic recorded recommendation; reassess current condition before work.',action:'REASSESS',severity:'medium',partId:null,quantity:null,deferralReason:'customer_choice',customerDecision:'deferred',comments:'Synthetic demonstration record',reviewDate:addDays(asOf,30),reviewKm:null,triggerOperator:'OR',
      historicalPartsPaise:200000,historicalLaborPaise:50000,historicalTotalPaise:250000,estimateDate:addDays(asOf,-20),reassessmentRequired:true,reassessmentStatus:'pending',reassessedAt:null,reassessmentVerification:'unverified',reassessmentCustomerId:null,reassessmentEvidence:null,assessedSeverity:null,
      quotationPaise:null,quotationContributionPaise:null,quotationReference:null,quotationVerification:'unverified',quotationValidThrough:null,fulfilmentStatus:'OPEN',completionHistoryId:null,completionComponent:null,fulfilmentVerification:'unverified',completionEvidence:null,verification:'verified',sourceReference:'SYNTHETIC-P02-ADVICE',...patch});};
    repo.saveAdvice(advice('p02-fa-stock-flagship',7,{component:'brake component',partId:part.id,quantity:2,deferralReason:'parts_unavailable',reviewKm:14000}));
    repo.saveAdvice(advice('p02-fa-date',1,{component:'tyre inspection',reviewDate:addDays(asOf,5),reviewKm:2000}));
    repo.saveAdvice(advice('p02-fa-mileage',2,{component:'wiper inspection',reviewKm:400,reassessmentStatus:'verified',reassessedAt:instant(addDays(asOf,-1)),reassessmentVerification:'verified',reassessmentCustomerId:customerId(2),reassessmentEvidence:'SYNTHETIC-TECHNICAL-REVIEW',assessedSeverity:'low',quotationPaise:30000,quotationReference:'SYN-QUOTE-002',quotationVerification:'verified',quotationValidThrough:addDays(asOf,7)}));
    repo.saveAdvice(advice('p02-fa-wrong-part',3,{partId:part.id,quantity:2,deferralReason:'parts_unavailable'}));
    repo.saveAdvice(advice('p02-fa-cost',4,{partId:electric.id,quantity:1,deferralReason:'cost'}));
    repo.saveAdvice(advice('p02-fa-stale',6,{recordedAt:instant(addDays(asOf,-200)),reviewDate:asOf}));
    repo.saveAdvice(advice('p02-fa-safety-declined',6,{component:'recorded braking concern',severity:'safety',customerDecision:'declined_permanent',reviewDate:asOf}));
    repo.saveAdvice(advice('p02-fa-unknown-severity',10,{severity:'unknown',reviewDate:asOf}));
    const transferred=repo.core.context(vehicleId(54),asOf);const formerOwner=transferred.ownerships.find(value=>value.endsOn!==null);if(formerOwner)repo.saveAdvice(advice('p02-fa-previous-owner',54,{customerId:formerOwner.customerId,recordedAt:instant(addDays(asOf,-20)),component:'previous-owner inspection record',partId:electric.id,quantity:1,deferralReason:'parts_unavailable'}));
    const completedContext=repo.core.context(vehicleId(5),asOf);if(!completedContext.profile)throw new Error('Completion owner missing');
    repo.core.saveHistory(V.historySchema.parse({...repo.scope,id:'p02-fa-fulfilment-history',externalJobCardId:'SYN-P02-REPAIR',jobCardNumber:'SYN-P02-REPAIR',vehicleId:vehicleId(5),customerId:completedContext.profile.customer.id,openedAt:instant(addDays(asOf,-2)),completedAt:instant(addDays(asOf,-2)),category:'repair',maintenanceType:'REPAIR',milestoneId:null,policyId:null,policyVersion:null,odometerKm:2800,status:'COMPLETED',qualifying:false,location:'LOCAL',concerns:'Synthetic cabin filter advice',workPerformed:'Verified synthetic cabin filter replacement',currency:'INR',sourceReference:'SYN-P02-FULFILMENT',verification:'verified'}));
    repo.saveAdvice(advice('p02-fa-fulfilled',5,{component:'cabin filter',fulfilmentStatus:'COMPLETED',completionHistoryId:'p02-fa-fulfilment-history',completionComponent:'cabin filter',fulfilmentVerification:'verified',completionEvidence:'SYN-P02-MATCHED-COMPONENT-COMPLETION'}));
    for(const [id,status]of [['p02-complaint-open','OPEN'],['p02-complaint-resolved','RESOLVED']]as const)repo.saveComplaint(CV.complaintSchema.parse({...defaults,id,customerId:customerId(10),vehicleId:vehicleId(10),category:'service billing',description:'Synthetic recorded billing complaint',severity:'high',raisedOn:addDays(asOf,id.endsWith('open')?-5:-30),status,responsibleEmployeeId:repo.core.profile(customerId(10)).customer.assignedCreId,resolutionTarget:addDays(asOf,2),resolvedOn:status==='RESOLVED'?addDays(asOf,-1):null,resolutionVerification:status==='RESOLVED'?'verified':'unverified',resolutionEvidence:status==='RESOLVED'?'SYNTHETIC-VERIFIED-RESOLUTION':null,verification:'verified',sourceReference:'SYN-P02-COMPLAINT'}));
    // One additive vehicle supplies a genuine >180-day paid lifecycle without editing any P01 record.
    const prototype=repo.core.context(vehicleId(7),asOf).vehicle;const lapsedId='p02-vehicle-lapsed';const purchase=addDays(asOf,-600);const owner=customerId(20);
    repo.core.saveVehicle({...prototype,id:lapsedId,externalReference:'SYN-P02-LAPSED',registration:'DEMO P02 LAPSED',chassis:'SYN-P02-CHASSIS-LAPSED',purchaseDate:purchase,deliveryDate:addDays(purchase,3),invoiceDate:purchase});
    repo.core.saveOwnership({...repo.scope,id:'p02-ownership-lapsed',customerId:owner,vehicleId:lapsedId,startsOn:purchase,endsOn:null,verification:'verified',relationship:'owner',sourceEvidence:'SYN-P02-PURCHASE'});
    repo.core.assignPolicy({id:'p02-policy-assignment-lapsed',vehicleId:lapsedId,policyId:'SP-DEMO-1',policyVersion:1,startsOn:purchase,endsOn:null,sourceEvidence:'EXPLICIT-P02-SYNTHETIC-ASSIGNMENT'});
    const policy=repo.core.policy('SP-DEMO-1',1);for(const milestone of policy.milestones.filter(value=>value.serviceType==='FREE'))repo.core.saveHistory(V.historySchema.parse({...repo.scope,id:`p02-lapsed-${milestone.id}`,jobCardNumber:`SYN-P02-${milestone.label}`,vehicleId:lapsedId,customerId:owner,openedAt:instant(addDays(purchase,milestone.targetDays??0)),completedAt:instant(addDays(purchase,milestone.targetDays??0)),category:'maintenance',maintenanceType:'FREE_MAINTENANCE',milestoneId:milestone.id,policyId:policy.id,policyVersion:1,odometerKm:milestone.targetKm,status:'COMPLETED',qualifying:true,location:'LOCAL',concerns:'Synthetic maintenance',workPerformed:'Synthetic verified maintenance',currency:'INR',sourceReference:'SYN-P02-SERVICE',verification:'verified'}));
    repo.core.saveHistory(V.historySchema.parse({...repo.scope,id:'p02-lapsed-paid-anchor',jobCardNumber:'SYN-P02-PAID-ANCHOR',vehicleId:lapsedId,customerId:owner,openedAt:instant(addDays(asOf,-200)),completedAt:instant(addDays(asOf,-200)),category:'maintenance',maintenanceType:'PERIODIC',policyId:'SP-DEMO-1',policyVersion:1,odometerKm:14000,status:'COMPLETED',qualifying:true,location:'LOCAL',concerns:'Synthetic maintenance',workPerformed:'Synthetic verified periodic service',currency:'INR',sourceReference:'SYN-P02-SERVICE',verification:'verified'}));
    repo.core.saveReading(V.odometerSchema.parse({id:'p02-lapsed-odometer',vehicleId:lapsedId,km:20000,recordedAt:instant(addDays(asOf,-1)),source:'SYN-P02-VERIFIED-OBSERVATION',verification:'verified'}));
    for(const id of repo.core.vehicleIds('',100))for(const family of ['RSA','WARRANTY','MAINTENANCE']){
      const matching=contracts.some(record=>record.vehicleId===id&&products.find(product=>product.id===record.productId)?.coverageFamily===family);
      repo.saveCoverageCheck(CV.coverageCheckSchema.parse({...defaults,id:`p02-coverage-${id}-${family}`,vehicleId:id,family,checkedOn:asOf,result:id===vehicleId(8)&&family==='RSA'?'unknown':matching?'known':'none',verification:'verified',sourceReference:'EXPLICIT-SYNTHETIC-COVERAGE-CHECK'}));
    }
    repo.db.prepare('INSERT INTO synthetic_seed_runs VALUES (?,?,?)').run(key,asOf,clock.now());return{seeded:true,flagshipCustomerId:customerId(7),flagshipVehicleId:vehicleId(7)};
  });
}
