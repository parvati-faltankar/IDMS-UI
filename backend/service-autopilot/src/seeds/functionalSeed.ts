import type * as C from '@service-autopilot/contracts';
import * as V from '../domain/validation.js';
import { addDays } from '../domain/serviceEngine.js';
import { SqliteCrmRepository } from '../repositories/crmRepository.js';

const stamp = '2026-01-01T00:00:00.000Z';
const number = (value: number) => String(value).padStart(6, '0');
export const customerId = (value: number) => `demo-customer-${number(value)}`;
export const vehicleId = (value: number) => `demo-vehicle-${number(value)}`;
const instant = (date: string) => `${date}T06:00:00.000Z`;

export function syntheticPolicies(): C.ServicePolicy[] {
  return [1, 2].map((index) => {
    const days = index === 1 ? [30, 120, 240] : [45, 135, 225, 315, 405];
    const distance = [750, 3000, 6000, 9000, 12000];
    const id = `SP-DEMO-${index}`;
    const milestones: C.Milestone[] = days.map((targetDays, offset) => V.milestoneSchema.parse({
      id: `${id}-milestone-${offset + 1}`, sequence: offset + 1, label: `F${offset + 1}`, serviceType: 'FREE',
      dateAnchor: 'purchase', mileageAnchor: 'absolute', targetDays, targetKm: distance[offset],
      maxDays: index === 1 ? [45, 150, 270][offset] : targetDays + 30,
      maxKm: index === 1 ? [1000, 3500, 6500][offset] : (distance[offset] ?? 0) + 500,
      triggerOperator: 'OR', entitlementOperator: 'AND', reminderDays: 10, reminderKm: 300, odometerFreshnessDays: 30,
      qualifyingMaintenanceTypes: ['PERIODIC', 'FREE_MAINTENANCE'], prerequisiteMilestoneId: offset ? `${id}-milestone-${offset}` : null,
      missedHandling: 'verified_transition_required',
    }));
    milestones.push(V.milestoneSchema.parse({ id: `${id}-paid`, sequence: days.length + 1, label: 'Recurring paid service', serviceType: 'PAID',
      dateAnchor: 'latest_maintenance', mileageAnchor: 'latest_maintenance', targetDays: index === 1 ? 90 : 120, targetKm: index === 1 ? 3000 : 4000,
      triggerOperator: 'OR', entitlementOperator: 'AND', reminderDays: 10, reminderKm: 300, odometerFreshnessDays: 30,
      qualifyingMaintenanceTypes: ['PERIODIC', 'FREE_MAINTENANCE'], prerequisiteMilestoneId: `${id}-milestone-${days.length}`, missedHandling: 'verified_transition_required' }));
    return V.policySchema.parse({ id, version: 1, name: `${id} — fictional demonstration policy`, oemId: 'demo-oem', modelId: `demo-model-${index}`, variantId: `demo-variant-${index}`,
      effectiveFrom: '2020-01-01', applicabilityAnchor: 'purchase', sourceReference: 'FICTIONAL-DEMO-NOT-OEM-INSTRUCTIONS', status: 'active', milestones });
  });
}

const FEMALE_NAMES = new Set(['asha', 'meera', 'tara', 'isha', 'ananya', 'priya', 'kavya', 'sneha', 'pooja', 'neha', 'divya', 'lakshmi', 'anjali', 'riya', 'shreya', 'aditi', 'sunita', 'nisha']);
const MALE_NAMES = new Set(['kabir', 'rohan', 'dev', 'neil', 'arjun', 'vikram', 'rahul', 'amit', 'sanjay', 'karan', 'aditya', 'nikhil', 'suresh', 'rajesh', 'vivek', 'manish', 'ramesh', 'vijay']);
const SPOUSE_FOR_MALE = ['Priya', 'Kavya', 'Sneha', 'Pooja', 'Neha', 'Divya', 'Anjali'];
const SPOUSE_FOR_FEMALE = ['Arjun', 'Vikram', 'Rahul', 'Amit', 'Sanjay', 'Karan', 'Nikhil'];
const PARENTS = [['Sunita', 'Mother'], ['Ramesh', 'Father'], ['Lakshmi', 'Mother'], ['Suresh', 'Father']] as const;
const DRIVERS = ['Ganesh Pawar', 'Manoj Shinde', 'Vijay Kamble', 'Raju Yadav', 'Santosh More', 'Anil Gaikwad'];
const FAMILY_SURNAMES = ['Kulkarni', 'Deshpande', 'Iyer', 'Sharma', 'Patil', 'Nair', 'Joshi', 'Rao', 'Menon', 'Gupta'];
/** Deterministic fictional family name for a demo customer ordinal. */
export const demoSurname = (index: number): string => FAMILY_SURNAMES[index % FAMILY_SURNAMES.length] ?? 'Sharma';
export interface FeedbackJobCard { jobCardNumber: string; date: string }
/** Deterministic fictional personal profile for demo individuals (also reused by scripts/realistic-demo-profiles.mjs). */
export function syntheticPersonal(index: number, givenName: string, jobCards: readonly FeedbackJobCard[] = [], asOf = '2026-12-10'): C.CustomerPersonal {
  const first = (givenName.replace(/^Synthetic\s+/i, '').trim().split(/\s+/)[0] ?? '').toLowerCase();
  const gender: C.Gender = FEMALE_NAMES.has(first) ? 'female' : MALE_NAMES.has(first) ? 'male' : index % 2 ? 'female' : 'male';
  const two = (value: number) => String(value).padStart(2, '0');
  const birthYear = 1965 + (index * 7) % 36;
  const dateOfBirth = `${birthYear}-${two((index * 5) % 12 + 1)}-${two((index * 11) % 28 + 1)}`;
  const maritalStatus: C.MaritalStatus = index % 4 === 1 || birthYear > 1996 ? 'single' : 'married';
  // Every third married customer has an anniversary within the next 60 days of the business date.
  const monthDay = index % 3 === 0 ? addDays(asOf, 3 + (index * 7) % 55).slice(5) : `${two((index * 7) % 12 + 1)}-${two((index * 13) % 28 + 1)}`;
  const anniversaryDate = maritalStatus === 'married' ? `${birthYear + 24 + index % 6}-${monthDay}` : null;
  const surname = demoSurname(index);
  const relations: C.CustomerRelation[] = [];
  const family = maritalStatus === 'married'
    ? { name: `${(gender === 'female' ? SPOUSE_FOR_FEMALE : SPOUSE_FOR_MALE)[index % 7] ?? 'Priya'} ${surname}`, label: 'Spouse' }
    : { name: `${PARENTS[index % PARENTS.length]?.[0] ?? 'Sunita'} ${surname}`, label: PARENTS[index % PARENTS.length]?.[1] ?? 'Mother' };
  if (index % 3 >= 1) relations.push({ ...family, relation: 'family', mobile: `DEMO-NOT-CALLABLE-${number(index)}-R1` });
  if (index % 3 === 2) relations.push({ name: DRIVERS[index % DRIVERS.length] ?? 'Ganesh Pawar', relation: 'driver', label: 'Driver', mobile: `DEMO-NOT-CALLABLE-${number(index)}-R2` });
  const cards = [...jobCards].sort((a, b) => b.date.localeCompare(a.date) || a.jobCardNumber.localeCompare(b.jobCardNumber));
  const feedback: C.CustomerFeedback[] = [];
  for (let k = 0; k < index % 4; k++) {
    const card = cards[k];
    const raw = card ? addDays(card.date, 2) : addDays(asOf, -(20 + k * 75 + (index * 3) % 40));
    const score = (index + k * 3) % 7 === 0 ? 4 + index % 3 : 8 + (index + k) % 3;
    feedback.push({ date: raw < asOf ? raw : asOf, score, jobCardNumber: card?.jobCardNumber ?? null });
  }
  feedback.sort((a, b) => b.date.localeCompare(a.date));
  return V.personalSchema.parse({ gender, dateOfBirth, maritalStatus, anniversaryDate, relations, feedback });
}

export function* generateCustomers(count: number, scope: C.Scope, jobCards: ReadonlyMap<string, readonly FeedbackJobCard[]> = new Map(), asOf = '2026-12-10'): Generator<C.CustomerProfile> {
  const names = ['Asha', 'Kabir', 'Meera', 'Rohan', 'Tara', 'Dev', 'Isha', 'Neil'];
  for (let index = 1; index <= count; index++) {
    const id = customerId(index); const contactId = `demo-contact-${number(index)}`;
    const individual = index % 10 !== 0;
    yield V.profileSchema.parse({
      customer: { ...scope, id, externalReference: `SYN-C-${number(index)}`, type: index % 10 === 0 ? 'business' : 'individual',
        firstName: `Synthetic ${names[(index - 1) % names.length]}`, lastName: `Demo ${number(index)}`, organizationName: index % 10 === 0 ? `Synthetic Fleet ${index}` : null,
        displayName: `Synthetic ${names[(index - 1) % names.length]} ${number(index)}`, preferredLanguage: ['en', 'hi', 'mr', 'ta'][index % 4],
        assignedCreId: `demo-cre-${index % 3 + 1}`, status: index === 39 ? 'review' : 'active', sourceSystem: 'synthetic-generator', sourceVersion: '1', createdAt: stamp, updatedAt: stamp,
        preferredChannel: index % 2 ? 'call' : 'email', preferredContactTime: '10:00–12:00 Asia/Kolkata', preferredServicePeriod: 'weekday morning',
        ...(individual ? { personal: syntheticPersonal(index, names[(index - 1) % names.length] ?? '', jobCards.get(id) ?? [], asOf) } : {}) },
      contacts: [{ id: contactId, customerId: id, type: 'primary', mobile: `DEMO-NOT-CALLABLE-${number(index)}`, alternateMobile: index % 5 === 0 ? 'DEMO-SHARED-FAMILY-CONTACT' : null,
        email: `customer-${number(index)}@service-demo.invalid`, primary: true, active: true, verification: 'verified' }],
      addresses: [{ id: `demo-address-${number(index)}`, customerId: id, type: 'home', line1: `${index} Synthetic Demo Lane`, locality: 'Fictional district', city: 'Demo City', state: 'Demo State', pinCode: `DEMO-${number(index)}`, country: 'IN', preferredPickup: true, verification: 'unverified' }],
      permissions: index % 7 === 0 ? [] : [{ id: `demo-permission-${number(index)}`, customerId: id, contactId, channel: index % 2 ? 'call' : 'email', purpose: 'service', permission: index % 6 === 0 ? 'denied' : 'allowed', source: 'synthetic-explicit-preference', recordedAt: stamp }],
    });
  }
}

const RECALL_SET: C.VehicleRecall[] = [
  { id: 'recall-airbag-inflator', code: 'R-2026-014', name: 'Airbag inflator moisture inspection', severity: 'safety-critical', issuedOn: '2026-07-12', status: 'open',
    description: 'Inspect the driver-side airbag inflator for moisture ingress. If moisture is detected, the inflator must be replaced; no in-place correction is permitted for this recall.',
    parts: [{ name: 'Airbag inflator, driver side', partNumber: 'AB-44210', qty: 1, action: 'replace' }],
    labour: [{ name: 'Airbag inflator inspection and replacement', code: 'L-4471', hours: 0.8 }] },
  { id: 'recall-hose-clamp', code: 'R-2026-015', name: 'Coolant hose clamp recheck', severity: 'compliance', issuedOn: '2026-06-28', status: 'open',
    description: 'Recheck the coolant hose clamp torque at the front subframe mount and correct to specification. The clamp only needs replacement if it shows visible deformation or corrosion.',
    parts: [{ name: 'Coolant hose clamp, front', partNumber: 'HC-2210', qty: 1, action: 'inspect' }, { name: 'Coolant hose clamp, rear', partNumber: 'HC-2211', qty: 1, action: 'inspect' }],
    labour: [{ name: 'Hose clamp torque recheck', code: 'L-4488', hours: 0.3 }] },
  { id: 'recall-fuel-cap', code: 'R-2026-016', name: 'Fuel filler cap seal replacement', severity: 'compliance', issuedOn: '2026-05-14', status: 'open',
    description: 'Inspect the fuel filler cap seal for cracking. Replace the seal if any cracking or hardening is present to prevent vapour leakage past the cap.',
    parts: [{ name: 'Fuel filler cap seal', partNumber: 'FC-7790', qty: 1, action: 'replace' }],
    labour: [{ name: 'Fuel filler cap seal inspection and replacement', code: 'L-4502', hours: 0.2 }] },
];
const SOFTWARE_UPDATE_SET: C.VehicleSoftwareUpdate[] = [
  { id: 'ecu-ems', ecuType: 'EMS (Engine Management System)', currentVersion: 'v2.14', nextVersion: 'v2.18', status: 'pending',
    description: 'This firmware update corrects an emissions calibration fault in EMS output logging. Flash the ECU before returning the vehicle.' },
  { id: 'ecu-bcm', ecuType: 'BCM (Body Control Module)', currentVersion: 'v1.07', nextVersion: 'v1.09', status: 'pending',
    description: 'This firmware update fixes intermittent central-locking and interior lighting faults reported by the body control module.' },
  { id: 'ecu-tcu', ecuType: 'TCU (Transmission Control Unit)', currentVersion: 'v3.02', nextVersion: 'v3.05', status: 'pending',
    description: 'This firmware update improves low-speed gear-shift smoothness and corrects a rare limp-mode trigger.' },
];
/** Deterministic OEM recall campaigns for a vehicle ordinal (about 15%: ordinals 2, 9 and 16 of every 20). Also used by scripts/realistic-demo-recalls.mjs. */
export function syntheticRecalls(index: number): C.VehicleRecall[] | undefined {
  const slot = [2, 9, 16].indexOf(index % 20); if (slot < 0) return undefined;
  const first = RECALL_SET[slot]; if (!first) return undefined;
  const picked = [first, ...(index % 3 === 0 ? [RECALL_SET[(slot + 1) % RECALL_SET.length]] : [])].filter((item): item is C.VehicleRecall => !!item);
  // Every other cycle of 20 vehicles has its compliance recalls already completed.
  return picked.map((item) => V.recallSchema.parse({ ...item, status: item.severity === 'compliance' && Math.floor(index / 20) % 2 === 1 ? 'completed' : 'open' }));
}
/** Deterministic pending ECU software updates for a vehicle ordinal (about 20%: ordinal % 5 === 4). */
export function syntheticSoftwareUpdates(index: number): C.VehicleSoftwareUpdate[] | undefined {
  if (index % 5 !== 4) return undefined;
  const item = SOFTWARE_UPDATE_SET[Math.floor(index / 5) % SOFTWARE_UPDATE_SET.length]; if (!item) return undefined;
  return [V.softwareUpdateSchema.parse({ ...item, status: index % 20 === 19 ? 'done' : 'pending' })];
}

export interface VehicleSeedPlan { vehicle: C.Vehicle; ownerships: C.Ownership[]; assignment: C.PolicyAssignment; readings: C.Odometer[]; history: C.ServiceHistory[] }
export function* generateVehiclePlans(customers: number, vehicles: number, scope: C.Scope, asOf: string, policies = syntheticPolicies()): Generator<VehicleSeedPlan> {
  for (let index = 1; index <= vehicles; index++) {
    const id = vehicleId(index); const customer = customerId((index - 1) % customers + 1); const p2 = index % 5 >= 3;
    const policy = policies[p2 ? 1 : 0]; if (!policy) throw new Error('Synthetic policy missing');
    const free = policy.milestones.filter((item) => item.serviceType === 'FREE'); const scenario = index === 54 ? 3 : (index - 1) % 11;
    const completed = scenario === 4 ? 1 : scenario === 5 ? p2 ? index % 2 ? 3 : 4 : 2 : scenario === 6 ? free.length : 0;
    const age = scenario === 0 ? p2 ? 45 : 30 : scenario === 1 ? p2 ? 39 : 24 : scenario === 2 ? 15 : scenario === 3 ? p2 ? 85 : 60
      : scenario === 4 ? p2 ? 120 : 100 : scenario === 5 ? p2 ? completed === 4 ? 390 : 300 : 220 : scenario === 6 ? p2 ? 900 : 600 : scenario === 7 ? 25 : scenario === 8 ? 35 : scenario === 9 ? 5 : 28;
    const purchaseDate = addDays(asOf, -age);
    const vehicle = V.vehicleSchema.parse({ ...scope, id, externalReference: `SYN-V-${number(index)}`, registration: `DEMO R${number(index)}`, chassis: `SYNTHETIC-CHASSIS-${number(index)}`,
      engineNumber: p2 ? null : `DEMO-ENGINE-${number(index)}`, oemId: 'demo-oem', modelId: `demo-model-${p2 ? 2 : 1}`, variantId: `demo-variant-${p2 ? 2 : 1}`,
      color: ['Silver', 'Blue', 'White'][index % 3], powertrain: p2 ? 'EV' : 'PETROL', modelYear: 2025, purchaseDate, deliveryDate: addDays(purchaseDate, 3), invoiceDate: addDays(purchaseDate, -1),
      salesInvoiceReference: `DEMO-SALES-${number(index)}`, sellingDealerId: scope.dealerId, sellingOutletId: scope.outletId, status: index === 55 ? 'inactive' : 'active', verification: 'verified', sourceSystem: 'synthetic-generator', sourceVersion: '1', createdAt: stamp, updatedAt: stamp,
      ...(syntheticRecalls(index) ? { recalls: syntheticRecalls(index) } : {}), ...(syntheticSoftwareUpdates(index) ? { softwareUpdates: syntheticSoftwareUpdates(index) } : {}) });
    const ownership = V.ownershipSchema.parse({ ...scope, id: `demo-ownership-${number(index)}`, vehicleId: id, customerId: customer, startsOn: purchaseDate, endsOn: index === 54 ? addDays(asOf, -10) : null,
      verification: index === 53 ? 'unverified' : 'verified', relationship: 'owner', sourceEvidence: 'SYNTHETIC-PURCHASE-EVIDENCE' });
    const ownerships = [ownership];
    if (index === 54) ownerships.push(V.ownershipSchema.parse({ ...ownership, id: `${ownership.id}-transfer`, customerId: customerId(40), startsOn: addDays(asOf, -10), endsOn: null, sourceEvidence: 'SYNTHETIC-VERIFIED-TRANSFER' }));
    const history: C.ServiceHistory[] = [];
    for (let offset = 0; offset < completed; offset++) {
      const milestone = free[offset]; if (!milestone) continue;
      history.push(V.historySchema.parse({ ...scope, id: `${id}-service-${offset + 1}`, externalJobCardId: `SYN-JC-${number(index)}-${offset + 1}`, jobCardNumber: `DEMO-JC-${number(index)}-${offset + 1}`,
        invoiceReference: index % 3 === 0 ? null : `DEMO-INVOICE-${number(index)}-${offset + 1}`, vehicleId: id, customerId: customer,
        openedAt: instant(addDays(purchaseDate, milestone.targetDays ?? 0)), completedAt: instant(addDays(purchaseDate, milestone.targetDays ?? 0)), category: 'scheduled maintenance', maintenanceType: 'FREE_MAINTENANCE',
        milestoneId: milestone.id, policyId: policy.id, policyVersion: policy.version, odometerKm: milestone.targetKm, status: 'COMPLETED', qualifying: true, location: index % 4 === 0 ? 'EXTERNAL' : 'LOCAL',
        concerns: 'Synthetic scheduled maintenance', workPerformed: 'Synthetic verified maintenance record', laborPaise: 100000, invoicePaise: index % 3 === 0 ? null : 118000,
        currency: 'INR', sourceReference: 'SYNTHETIC-VERIFIED-SERVICE', verification: 'verified' }));
    }
    if (scenario === 6) history.push(V.historySchema.parse({ ...scope, id: `${id}-paid-anchor`, externalJobCardId: `SYN-PAID-${number(index)}`, jobCardNumber: `DEMO-PAID-${number(index)}`,
      invoiceReference: index % 4 === 0 ? 'EXTERNAL-DEMO-INVOICE' : `DEMO-PAID-INVOICE-${number(index)}`, vehicleId: id, customerId: customer,
      openedAt: instant(addDays(asOf, -(p2 ? 125 : 95))), completedAt: instant(addDays(asOf, -(p2 ? 125 : 95))), category: 'maintenance', maintenanceType: 'PERIODIC',
      policyId: policy.id, policyVersion: 1, odometerKm: p2 ? 15000 : 9000, status: 'COMPLETED', qualifying: true, location: index % 4 === 0 ? 'EXTERNAL' : 'LOCAL', concerns: 'Synthetic recurring maintenance', workPerformed: 'Synthetic paid maintenance',
      laborPaise: 200000, invoicePaise: 236000, contributionPaise: 50000, currency: 'INR', sourceReference: 'SYNTHETIC-VERIFIED-MAINTENANCE', verification: 'verified' }));
    const mileage = scenario === 0 ? 500 : scenario === 1 ? 400 : scenario === 2 ? 750 : scenario === 3 ? 1400 : scenario === 4 ? 2800 : scenario === 5 ? p2 ? completed === 4 ? 11800 : 8800 : 5900 : scenario === 6 ? p2 ? 19200 : 12200 : scenario === 9 ? 100 : 700;
    const readings = scenario === 7 ? [] : [V.odometerSchema.parse({ id: `${id}-odometer`, vehicleId: id, km: mileage, recordedAt: instant(addDays(asOf, scenario === 8 ? -40 : -2)), source: 'synthetic verified observation', verification: 'verified' })];
    yield { vehicle, ownerships, assignment: V.assignmentSchema.parse({ id: `${id}-assignment-1`, vehicleId: id, policyId: policy.id, policyVersion: 1, startsOn: purchaseDate, sourceEvidence: 'EXPLICIT-SYNTHETIC-POLICY-ASSIGNMENT' }), readings, history };
  }
}

export function seedSynthetic(repository: SqliteCrmRepository, asOf = '2026-12-10', customers = 40, vehicles = 55): { seeded: boolean; customers: number; vehicles: number } {
  const seedKey = `synthetic-service-v1:${repository.scope.dealerId}:${repository.scope.outletId}`;
  if (repository.db.prepare('SELECT seed_key FROM synthetic_seed_runs WHERE seed_key=?').get(seedKey)) return { seeded: false,
    customers: Number(repository.db.prepare('SELECT count(*) AS count FROM customers WHERE dealer_id=? AND outlet_id=?').get(repository.scope.dealerId, repository.scope.outletId)?.count ?? 0),
    vehicles: Number(repository.db.prepare('SELECT count(*) AS count FROM vehicles WHERE dealer_id=? AND outlet_id=?').get(repository.scope.dealerId, repository.scope.outletId)?.count ?? 0) };
  if (repository.db.prepare('SELECT id FROM customers WHERE dealer_id=? LIMIT 1').get(repository.scope.dealerId)) throw new V.DomainError(409, 'SEED_WOULD_OVERWRITE', 'Domain records already exist; functional seed refuses to overwrite user work.');
  return repository.transaction(() => {
    const { scope } = repository;
    repository.saveOrganization(V.organizationSchema.parse({ id: scope.dealerId, code: 'SYN-DEALER', name: 'Synthetic Demo Dealer', timezone: 'Asia/Kolkata', status: 'active', phone: 'DEMO-NOT-CONTACTABLE', email: 'dealer@service-demo.invalid' }),
      V.outletSchema.parse({ id: scope.outletId, dealerId: scope.dealerId, code: 'SYN-OUTLET', name: 'Synthetic Demo Outlet', timezone: 'Asia/Kolkata', status: 'active', email: 'outlet@service-demo.invalid' }));
    for (let index = 1; index <= 3; index++) repository.saveEmployee({ ...scope, id: `demo-cre-${index}`, code: `SYN-CRE-${index}`, name: `Synthetic CRE ${index}`, role: 'CRE', active: true });
    const catalog = { id: 'demo-oem', code: 'SYN-OEM', name: 'Synthetic Mobility (fictional)', category: 'passenger vehicle', powertrain: 'mixed', active: true, effectiveFrom: '2020-01-01', effectiveTo: null };
    repository.saveCatalog('oem', catalog);
    for (let index = 1; index <= 2; index++) {
      repository.saveCatalog('model', { ...catalog, id: `demo-model-${index}`, oemId: 'demo-oem', code: `SYN-MODEL-${index}`, name: `Synthetic Model ${index}`, powertrain: index === 2 ? 'EV' : 'PETROL' });
      repository.saveCatalog('variant', { ...catalog, id: `demo-variant-${index}`, oemId: 'demo-oem', modelId: `demo-model-${index}`, code: `SYN-VARIANT-${index}`, name: `Synthetic Variant ${index}`, powertrain: index === 2 ? 'EV' : 'PETROL' });
    }
    const policies = syntheticPolicies(); for (const policy of policies) repository.savePolicy(policy);
    const plans = [...generateVehiclePlans(customers, vehicles, scope, asOf, policies)];
    const jobCards = new Map<string, FeedbackJobCard[]>();
    for (const item of plans.flatMap((plan) => plan.history)) jobCards.set(item.customerId, [...(jobCards.get(item.customerId) ?? []), { jobCardNumber: item.jobCardNumber, date: item.openedAt.slice(0, 10) }]);
    for (const profile of generateCustomers(customers, scope, jobCards, asOf)) repository.saveCustomer(profile);
    for (const plan of plans) {
      repository.saveVehicle(plan.vehicle); for (const owner of plan.ownerships) repository.saveOwnership(owner);
      repository.assignPolicy(plan.assignment); for (const history of plan.history) repository.saveHistory(history); for (const reading of plan.readings) repository.saveReading(reading);
    }
    repository.db.prepare('INSERT INTO synthetic_seed_runs VALUES (?,?,?)').run(seedKey, asOf, new Date().toISOString());
    return { seeded: true, customers, vehicles };
  });
}
