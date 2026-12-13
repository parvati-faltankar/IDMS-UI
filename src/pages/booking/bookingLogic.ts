import { branches, dealerDate, dealerInstant, estimateVehicle, isDealerTime, salespeople, vehicleCatalogue } from './bookingCatalogueData';
import type { BookingAction, BookingDocument, BookingFormData } from './bookingCatalogueData';
export const DELIVERY_ATTENTION_DAYS = 3;
export type AttentionGroup = 'Needs attention' | 'Follow-ups today' | 'Upcoming' | 'Completed';
export interface BookingAttention { priority: number; deadline: string; group: AttentionGroup; reasons: string[] }
export function getBookingAttention(record: BookingDocument, now = new Date()): BookingAttention {
  const today = dealerDate(now);
  if (record.state !== 'Recorded') return { priority: 8, deadline: record.createdAt, group: 'Completed', reasons: [record.state] };
  const reasons: { priority: number; deadline: string; text: string }[] = [];
  const promise = record.confirmedPromise?.date;
  const difference = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  if (promise && promise < today) reasons.push({ priority: 1, deadline: promise, text: `Confirmed delivery overdue by ${-difference(promise)} day(s)` });
  const dependencies = record.dependencies.filter(item => item.state === 'Pending' || item.state === 'Unknown');
  if (promise && difference(promise) >= 0 && difference(promise) <= DELIVERY_ATTENTION_DAYS && dependencies.length) {
    reasons.push({ priority: 2, deadline: promise, text: `Confirmed delivery ${difference(promise) === 0 ? 'today' : `in ${difference(promise)} day(s)`} · ${dependencies.map(item => `${item.name.toLowerCase()} ${item.state.toLowerCase()}`).join(', ')}` });
  }
  if (record.nextAction && dealerInstant(record.nextAction.dueAt) < now.getTime()) reasons.push({ priority: 3, deadline: record.nextAction.dueAt, text: 'Customer follow-up overdue' });
  if (!record.salespersonId) reasons.push({ priority: 4, deadline: today, text: 'Booking owner missing' });
  if (!record.nextAction) reasons.push({ priority: 4, deadline: today, text: 'Next action not planned' });
  if (record.requestedDate && !promise && difference(record.requestedDate) <= DELIVERY_ATTENTION_DAYS) {
    reasons.push({ priority: 5, deadline: record.requestedDate, text: `Customer request ${difference(record.requestedDate) < 0 ? 'has passed' : difference(record.requestedDate) === 0 ? 'is today' : `in ${difference(record.requestedDate)} day(s)`} · dealer promise not confirmed` });
  }
  if (record.nextAction?.dueAt.slice(0, 10) === today && dealerInstant(record.nextAction.dueAt) >= now.getTime()) reasons.push({ priority: 6, deadline: record.nextAction.dueAt, text: 'Customer follow-up due today' });
  reasons.sort((a, b) => a.priority - b.priority || a.deadline.localeCompare(b.deadline));
  const first = reasons[0];
  return { priority: first?.priority ?? 7, deadline: first?.deadline ?? record.nextAction?.dueAt ?? record.createdAt,
    group: !first || first.priority === 7 ? 'Upcoming' : first.priority === 6 ? 'Follow-ups today' : 'Needs attention',
    reasons: reasons.length ? reasons.map(item => item.text) : ['Next action planned'] };
}
export function compareAttention(a: BookingDocument, b: BookingDocument, now: Date): number {
  const left = getBookingAttention(a, now); const right = getBookingAttention(b, now);
  return left.priority - right.priority || left.deadline.localeCompare(right.deadline) || a.number.localeCompare(b.number);
}
export function isDateOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00+05:30`)) && dealerDate(new Date(`${value}T12:00:00+05:30`)) === value;
}
export type BookingErrors = Partial<Record<keyof BookingFormData, string>>;
export function validateBookingStep(data: BookingFormData, step: number, now = new Date()): BookingErrors {
  const errors: BookingErrors = {};
  if (step === 1) {
    if (!data.customerName.trim()) errors.customerName = 'Enter the customer name.';
    const digits = data.mobile.replace(/\D/g, '');
    if (!/^[+\d\s()-]+$/.test(data.mobile) || digits.length < 7 || digits.length > 15) errors.mobile = 'Enter a mobile number with 7-15 digits.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.email = 'Enter a valid email address.';
    if (!salespeople.some(person => person.id === data.salespersonId)) errors.salespersonId = 'Select a salesperson.';
    if (!branches.some(branch => branch.id === data.branchId)) errors.branchId = 'Select a branch.';
  }
  if (step === 2) {
    const model = vehicleCatalogue.find(item => item.id === data.modelId);
    if (!model) errors.modelId = 'Select a model.';
    if (!model?.variants.includes(data.variant)) errors.variant = 'Select a variant for this model.';
    if (!model?.colours.includes(data.colour)) errors.colour = 'Select a colour for this model.';
  }
  if (step === 3) {
    const today = dealerDate(now);
    if (!['Self-funded', 'Finance needed', 'Undecided'].includes(data.funding)) errors.funding = 'Choose a funding preference.';
    if (!['Yes', 'No', 'Undecided'].includes(data.exchange)) errors.exchange = 'Choose whether exchange assistance is needed.';
    if (!['date', 'undecided'].includes(data.deliveryChoice)) errors.deliveryChoice = 'Choose a date or Not decided.';
    if (data.deliveryChoice === 'date' && (!isDateOnly(data.requestedDate) || data.requestedDate < today)) errors.requestedDate = 'Choose today or a future date.';
    if (data.tentativeDate && (!isDateOnly(data.tentativeDate) || data.tentativeDate < today)) errors.tentativeDate = 'Choose today or a future tentative date.';
    if (!data.actionTitle.trim()) errors.actionTitle = 'Accept or enter the next action.';
    if (!salespeople.some(person => person.id === data.actionOwnerId)) errors.actionOwnerId = 'Select an action owner.';
    if (!isDealerTime(data.actionDueAt) || !isDateOnly(data.actionDueAt.slice(0, 10)) || !Number.isFinite(dealerInstant(data.actionDueAt)) || dealerInstant(data.actionDueAt) <= now.getTime()) errors.actionDueAt = 'Choose a future date and time (India time).';
    if (data.paymentEnabled) {
      if (!/^\d+(\.\d{1,2})?$/.test(data.paymentAmount) || !Number.isFinite(Number(data.paymentAmount)) || Number(data.paymentAmount) <= 0) errors.paymentAmount = 'Enter a positive amount, with at most two decimal places.';
      if (!['Cash', 'UPI', 'Card', 'Bank transfer', 'Cheque'].includes(data.paymentMethod)) errors.paymentMethod = 'Select the recorded payment method.';
      if (!isDateOnly(data.paymentDate) || data.paymentDate > today) errors.paymentDate = 'Choose today or an earlier payment date.';
    }
  }
  return errors;
}
export function createBooking(data: BookingFormData, records: BookingDocument[], now = new Date()): BookingDocument {
  const errors = [1, 2, 3].flatMap(step => Object.values(validateBookingStep(data, step, now)));
  if (errors.length) throw new Error(errors[0]);
  const id = crypto.randomUUID(); const year = dealerDate(now).slice(0, 4);
  const sequence = Math.max(0, ...records.filter(record => record.number.startsWith(`BKG-${year}-`)).map(record => Number(record.number.split('-').at(-1)) || 0)) + 1;
  return {
    id, number: `BKG-${year}-${String(sequence).padStart(5, '0')}`, createdAt: now.toISOString(), state: 'Recorded',
    customerId: data.customerId || `customer-${id}`, enquiryReference: data.enquiryReference, customerName: data.customerName.trim(), mobile: data.mobile.trim(), email: data.email.trim(),
    salespersonId: data.salespersonId, branchId: data.branchId, modelId: data.modelId, variant: data.variant, colour: data.colour, estimate: estimateVehicle(data.modelId, data.variant),
    funding: data.funding as BookingDocument['funding'], exchange: data.exchange as BookingDocument['exchange'],
    requestedDate: data.deliveryChoice === 'date' ? data.requestedDate : undefined, tentativeDate: data.tentativeDate || undefined, instruction: data.instruction.trim(),
    payment: data.paymentEnabled ? { amount: Number(data.paymentAmount), method: data.paymentMethod, date: data.paymentDate, reference: data.paymentReference.trim() } : undefined,
    dependencies: ['Allocation', 'Finance', 'Payment verification'].map(name => ({ name, state: name === 'Finance' && data.funding === 'Self-funded' ? 'Not required' : 'Unknown', source: 'No operational confirmation connected', updatedAt: now.toISOString() })),
    nextAction: { title: data.actionTitle.trim(), ownerId: data.actionOwnerId, dueAt: data.actionDueAt }, activities: [{ id: crypto.randomUUID(), at: now.toISOString(), text: 'Booking recorded. No payment, finance, allocation or delivery confirmation implied.' }],
  };
}

export function completeBookingFollowup(record: BookingDocument, now = new Date()): BookingDocument {
  if (record.state !== 'Recorded' || !record.nextAction) return record;
  return { ...record, nextAction: undefined, activities: [...record.activities, { id: crypto.randomUUID(), at: now.toISOString(), text: `Follow-up completed: ${record.nextAction.title}` }] };
}
export function planBookingFollowup(record: BookingDocument, action: BookingAction, now = new Date()): BookingDocument {
  if (record.state !== 'Recorded') throw new Error('This booking is no longer active.');
  if (!action.title.trim() || !salespeople.some(person => person.id === action.ownerId) || !isDateOnly(action.dueAt.slice(0, 10)) || !isDealerTime(action.dueAt) || dealerInstant(action.dueAt) <= now.getTime()) throw new Error('Enter a next action, select its owner, and choose a future deadline in India time.');
  return { ...record, nextAction: { ...action, title: action.title.trim() }, activities: [...record.activities, { id: crypto.randomUUID(), at: now.toISOString(), text: `Next action planned: ${action.title.trim()} \u00b7 Due ${action.dueAt} IST \u00b7 Owner ${action.ownerId}` }] };
}
