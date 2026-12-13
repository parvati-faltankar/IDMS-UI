import type { Channel, Milestone, ServiceHistory, ServiceEvaluation, Timing, VehicleContext, VehicleEvaluation } from '@service-autopilot/contracts';

export interface BusinessClock { today(): string; now(): string; timezone: string }
export function demoClock(businessDate = '2026-12-10'): BusinessClock {
  return { today: () => businessDate, now: () => new Date().toISOString(), timezone: 'Asia/Kolkata' };
}
export function addDays(date: string, days: number): string { return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10); }
export function daysBetween(from: string, to: string): number { return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000); }
export function businessDate(timestamp: string, timezone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(timestamp));
  const field = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${field('year')}-${field('month')}-${field('day')}`;
}
export function isQualifying(history: ServiceHistory, milestone: Milestone, asOf: string, timezone: string): boolean {
  return history.verification === 'verified' && history.status === 'COMPLETED' && !!history.completedAt
    && businessDate(history.completedAt, timezone) <= asOf && history.qualifying && milestone.qualifyingMaintenanceTypes.includes(history.maintenanceType);
}

type Dimension = { value: number | null; target: number; reminder: number };
export function timingFor(dimensions: Dimension[], operator: 'OR' | 'AND'): Timing {
  const known = dimensions.filter((item): item is Dimension & { value: number } => item.value !== null);
  if (operator === 'OR') {
    if (known.some((item) => item.value > item.target)) return 'OVERDUE';
    if (known.some((item) => item.value === item.target)) return 'DUE';
    if (known.some((item) => item.value >= item.target - item.reminder)) return 'UPCOMING';
  } else if (known.length === dimensions.length) {
    if (known.every((item) => item.value > item.target)) return 'OVERDUE';
    if (known.every((item) => item.value >= item.target)) return 'DUE';
    if (known.every((item) => item.value >= item.target - item.reminder)) return 'UPCOMING';
  }
  return known.length === dimensions.length ? 'NOT_DUE' : 'UNKNOWN';
}

export function communication(context: VehicleContext, asOf: string, timezone: string, purpose: 'service' | 'promotion' | 'recovery' | 'callback' = 'service'): { state: ServiceEvaluation['communication']; channels: Channel[] } {
  if (!context.profile || context.profile.customer.status !== 'active') return { state: 'DENIED', channels: [] };
  const { customer, contacts, permissions } = context.profile;
  const validContacts = new Set(contacts.filter((contact) => contact.active && contact.verification === 'verified').map((contact) => contact.id));
  const candidates = permissions.filter((permission) => permission.purpose === purpose && businessDate(permission.recordedAt, timezone) <= asOf
    && (permission.contactId === null || validContacts.has(permission.contactId)));
  const channels: Channel[] = [];
  let denied = false;
  for (const channel of ['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person'] as const) {
    if (customer.preferredChannel && customer.preferredChannel !== channel) continue;
    const latest = new Map<string, typeof candidates[number]>();
    const priority = { allowed: 0, unknown: 1, denied: 2 };
    for (const permission of candidates.filter((item) => item.channel === channel).sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt) || priority[a.permission] - priority[b.permission] || a.id.localeCompare(b.id))) latest.set(permission.contactId ?? 'customer', permission);
    const values = [...latest.values()];
    const customerRule = latest.get('customer');
    if (customerRule?.permission === 'denied') { denied = true; continue; }
    const contactValues = values.filter((item) => item.contactId !== null);
    if (contactValues.some((item) => item.permission === 'denied')) denied = true;
    // An explicit denial is conservative at channel level; absence never authorizes communication.
    if (values.length > 0 && values.every((item) => item.permission === 'allowed')
      && (channel === 'in_person' || contacts.some((contact) => validContacts.has(contact.id) && (channel === 'email' ? !!contact.email : !!(contact.mobile || contact.telephone))))) channels.push(channel);
  }
  return { state: channels.length ? 'ALLOWED' : denied ? 'DENIED' : 'UNKNOWN', channels };
}

export function evaluateVehicle(context: VehicleContext, asOf: string, timezone = 'Asia/Kolkata'): VehicleEvaluation {
  const output: VehicleEvaluation = { current: null, completedMilestoneIds: [], suppressionReasons: [], terminated: false };
  const { vehicle, ownership, profile, policy } = context;
  if (!ownership || ownership.verification !== 'verified' || ownership.startsOn > asOf || (ownership.endsOn !== null && ownership.endsOn <= asOf)) {
    output.suppressionReasons.push('NO_CURRENT_VERIFIED_OWNERSHIP'); return output;
  }
  if (!profile || !policy || !context.assignment) { output.suppressionReasons.push('CUSTOMER_OR_POLICY_ASSIGNMENT_MISSING'); return output; }
  const sorted = [...policy.milestones].sort((a, b) => a.sequence - b.sequence);
  let selected: Milestone | undefined;
  let transitionAnchor: ServiceHistory | undefined;
  const transitions = context.transitions.filter((item) => item.policyId === policy.id && item.verification === 'verified' && item.authorized && item.effectiveOn <= asOf)
    .sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn) || a.id.localeCompare(b.id));
  for (const milestone of sorted) {
    if (milestone.serviceType === 'PAID') { selected = milestone; break; }
    const completed = context.history.filter((item) => item.policyId === policy.id && item.milestoneId === milestone.id && isQualifying(item, milestone, asOf, timezone));
    if (completed.length) { output.completedMilestoneIds.push(milestone.id); continue; }
    const transition = transitions.filter((item) => item.fromMilestoneId === milestone.id).at(-1);
    if (transition?.action === 'TERMINATE') { output.terminated = true; output.suppressionReasons.push(`VERIFIED_TERMINATION:${transition.id}`); return output; }
    if (transition?.action === 'ADVANCE') {
      const next = sorted.find((item) => item.id === transition.toMilestoneId);
      if (next && next.id === sorted[sorted.indexOf(milestone) + 1]?.id) {
        if (next.serviceType === 'PAID') {
          const anchor = context.history.find((item) => item.id === transition.anchorHistoryId && isQualifying(item, next, asOf, timezone));
          if (!anchor) { output.suppressionReasons.push('PAID_TRANSITION_ANCHOR_REQUIRED'); selected = milestone; break; }
          transitionAnchor = anchor;
        }
        output.suppressionReasons.push(`AUTHORIZED_MISSED_TRANSITION:${transition.id}`); continue;
      }
    }
    selected = milestone; break;
  }
  if (!selected) return output;
  const milestone = selected;
  const qualifying = context.history.filter((item) => isQualifying(item, milestone, asOf, timezone))
    .sort((a, b) => Date.parse(b.completedAt ?? '') - Date.parse(a.completedAt ?? '') || b.id.localeCompare(a.id));
  const anchor = qualifying[0] ?? transitionAnchor;
  if (milestone.serviceType === 'PAID' && !anchor) { output.suppressionReasons.push('PAID_ANCHOR_REQUIRED'); return output; }
  const missing: string[] = [];
  const evidence = [`vehicle:${vehicle.id}`, `ownership:${ownership.id}`, `policy:${policy.id}:v${policy.version}`, `assignment:${context.assignment.id}`];
  const dateAnchor = milestone.dateAnchor === 'latest_maintenance' ? anchor?.completedAt ? businessDate(anchor.completedAt, timezone) : null
    : milestone.dateAnchor === 'purchase' ? vehicle.purchaseDate : milestone.dateAnchor === 'delivery' ? vehicle.deliveryDate : vehicle.invoiceDate;
  const verifiedReadings = context.readings.filter((item) => item.verification === 'verified' && businessDate(item.recordedAt, timezone) <= asOf)
    .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt) || b.id.localeCompare(a.id));
  const reading = verifiedReadings[0];
  let readingKm: number | null = reading?.km ?? null;
  if (!reading) missing.push('ODOMETER_MISSING');
  else if (daysBetween(businessDate(reading.recordedAt, timezone), asOf) > milestone.odometerFreshnessDays) { missing.push('ODOMETER_STALE'); readingKm = null; }
  if (reading) evidence.push(`odometer:${reading.id}`);
  if (verifiedReadings.some((item) => item.correctionKind === 'reset' && (milestone.mileageAnchor === 'absolute' || (!!anchor?.completedAt && Date.parse(item.recordedAt) > Date.parse(anchor.completedAt))))) {
    missing.push('ODOMETER_RESET_REQUIRES_RECONCILIATION'); readingKm = null;
  }
  if (vehicle.verification !== 'verified') { missing.push('VEHICLE_SOURCE_UNVERIFIED'); readingKm = null; }
  const dayValue = dateAnchor && vehicle.verification === 'verified' ? daysBetween(dateAnchor, asOf) : null;
  if (milestone.targetDays !== null && dayValue === null) missing.push('DATE_ANCHOR_UNVERIFIED_OR_MISSING');
  const mileageBase = milestone.mileageAnchor === 'absolute' ? 0 : anchor?.odometerKm ?? null;
  if (milestone.targetKm !== null && mileageBase === null) missing.push('MAINTENANCE_ODOMETER_MISSING');
  if (anchor) evidence.push(`service:${anchor.id}`);
  if (anchor?.completedAt && reading && Date.parse(reading.recordedAt) < Date.parse(anchor.completedAt)) { missing.push('ODOMETER_BEFORE_MAINTENANCE_ANCHOR'); readingKm = null; }
  if (readingKm !== null && mileageBase !== null && readingKm < mileageBase) { missing.push('ODOMETER_BELOW_MAINTENANCE_ANCHOR'); readingKm = null; }
  const mileageValue = readingKm !== null && mileageBase !== null ? readingKm - mileageBase : null;
  const dimensions: Dimension[] = [];
  if (milestone.targetDays !== null) dimensions.push({ value: dayValue, target: milestone.targetDays, reminder: milestone.reminderDays });
  if (milestone.targetKm !== null) dimensions.push({ value: mileageValue, target: milestone.targetKm, reminder: milestone.reminderKm });
  const timing = timingFor(dimensions, milestone.triggerOperator);
  let entitlement: ServiceEvaluation['entitlement'] = 'NOT_APPLICABLE';
  if (milestone.serviceType === 'FREE') {
    const maxima: { value: number | null; max: number }[] = [];
    if (milestone.maxDays !== null) maxima.push({ value: dayValue, max: milestone.maxDays });
    if (milestone.maxKm !== null) maxima.push({ value: mileageValue, max: milestone.maxKm });
    if (milestone.entitlementOperator === 'AND') entitlement = maxima.some((item) => item.value !== null && item.value > item.max) ? 'EXPIRED'
      : maxima.every((item) => item.value !== null && item.value <= item.max) ? 'ELIGIBLE' : 'REVIEW_REQUIRED';
    else entitlement = maxima.some((item) => item.value !== null && item.value <= item.max) ? 'ELIGIBLE'
      : maxima.every((item) => item.value !== null && item.value > item.max) ? 'EXPIRED' : 'REVIEW_REQUIRED';
  }
  const suppressionReasons = [...output.suppressionReasons];
  let eligibility: ServiceEvaluation['eligibility'] = entitlement === 'EXPIRED' || entitlement === 'REVIEW_REQUIRED' ? 'REVIEW_REQUIRED' : 'ELIGIBLE';
  const earliest = [{ value: dayValue, min: milestone.earliestDays }, { value: mileageValue, min: milestone.earliestKm }].filter((item) => item.min !== null);
  if (earliest.some((item) => item.value !== null && item.min !== null && item.value < item.min)) { eligibility = 'INELIGIBLE'; suppressionReasons.push('EARLIEST_WINDOW_NOT_OPEN'); }
  else if (earliest.some((item) => item.value === null)) { eligibility = 'REVIEW_REQUIRED'; missing.push('EARLIEST_WINDOW_EVIDENCE_MISSING'); }
  if (vehicle.status !== 'active' || profile.customer.status !== 'active') { eligibility = 'INELIGIBLE'; suppressionReasons.push('CUSTOMER_OR_VEHICLE_NOT_ACTIVE'); }
  if (vehicle.verification !== 'verified') eligibility = eligibility === 'INELIGIBLE' ? eligibility : 'REVIEW_REQUIRED';
  const contact = communication(context, asOf, timezone);
  const actionClass: ServiceEvaluation['actionClass'] = eligibility === 'INELIGIBLE' ? 'SUPPRESSED' : entitlement === 'EXPIRED' ? 'RECOVERY_REVIEW'
    : eligibility === 'REVIEW_REQUIRED' || timing === 'UNKNOWN' ? 'EVIDENCE_REVIEW' : timing === 'NOT_DUE' ? 'MONITOR' : 'SERVICE';
  const lifecycle: ServiceEvaluation['lifecycle'] = actionClass === 'SUPPRESSED' ? 'SUPPRESSED' : actionClass === 'MONITOR' ? 'MONITORING'
    : actionClass === 'RECOVERY_REVIEW' || actionClass === 'EVIDENCE_REVIEW' ? 'REVIEW' : 'OPEN';
  output.current = { vehicleId: vehicle.id, customerId: profile.customer.id, ownershipId: ownership.id, milestoneId: milestone.id, milestoneLabel: milestone.label,
    serviceType: milestone.serviceType, cycleKey: milestone.serviceType === 'FREE' ? `FREE:${vehicle.id}:${milestone.id}` : `PAID:${vehicle.id}:${anchor?.id}`,
    sourceId: milestone.serviceType === 'FREE' ? milestone.id : anchor?.id ?? milestone.id, policyId: policy.id, policyVersion: policy.version,
    dueDate: dateAnchor && milestone.targetDays !== null ? addDays(dateAnchor, milestone.targetDays) : null,
    dueKm: mileageBase !== null && milestone.targetKm !== null ? mileageBase + milestone.targetKm : null,
    timing, entitlement, eligibility, communication: contact.state, allowedChannels: contact.channels, lifecycle, actionClass,
    priorityReason: actionClass === 'RECOVERY_REVIEW' ? 'Maintenance needs review; free benefit has expired. Do not promise free service.'
      : `${milestone.label}: ${timing}${missing.length ? '; incomplete evidence may indicate greater urgency' : ''}`,
    evidence, missingInformation: [...new Set(missing)], suppressionReasons, estimatedValuePaise: null, valueBasis: null, assignedCreId: profile.customer.assignedCreId };
  return output;
}
