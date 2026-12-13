import { branches, dateOffset, dealerDate, dealerInstant, salespeople, salespersonName, vehicleCatalogue, vehicleName } from './bookingCatalogueData';
import type { BookingDocument } from './bookingCatalogueData';
import { compareAttention, getBookingAttention, isDateOnly } from './bookingLogic';
export interface BookingFilters {
  salesperson: string; branch: string; model: string; funding: string; state: string; attention: string;
  dateBasis: 'requested' | 'confirmed'; from: string; to: string;
}
export const emptyBookingFilters: BookingFilters = { salesperson: '', branch: '', model: '', funding: '', state: '', attention: '', dateBasis: 'requested', from: '', to: '' };
export type BookingView = 'all' | 'mine' | 'attention' | 'followups' | 'delivery' | 'drafts';
export type BookingSort = 'attention' | 'newest' | 'customer';
export const bookingViews: { value: BookingView; label: string }[] = [
  { value: 'all', label: 'All Bookings' }, { value: 'mine', label: 'My Bookings' }, { value: 'attention', label: 'Needs Attention' },
  { value: 'followups', label: 'Follow-ups Due' }, { value: 'delivery', label: 'Delivery in Next 7 Days' }, { value: 'drafts', label: 'Drafts' },
];
export const QUEUE_PREFERENCES_KEY = 'vehicle-booking-queue-preferences:v1';
export function parseQueuePreferences(raw: string | null): { view: BookingView; sort: BookingSort; filters: BookingFilters } {
  const fallback = { view: 'all' as BookingView, sort: 'attention' as BookingSort, filters: { ...emptyBookingFilters } };
  try {
    const value = JSON.parse(raw ?? 'null');
    if (!value || typeof value !== 'object') return fallback;
    const filters = Object.fromEntries(Object.entries(emptyBookingFilters).map(([key, initial]) => [key, typeof value.filters?.[key] === 'string' ? value.filters[key] : initial])) as unknown as BookingFilters;
    if (!['requested', 'confirmed'].includes(filters.dateBasis)) filters.dateBasis = 'requested';
    const choices = { salesperson: [...salespeople.map(person => person.id), 'unassigned'], branch: branches.map(branch => branch.id), model: vehicleCatalogue.map(model => model.id), funding: ['Self-funded', 'Finance needed', 'Undecided'], state: ['Recorded', 'Delivered', 'Cancelled'], attention: ['delivery', 'followup', 'missing'] };
    for (const key of Object.keys(choices) as (keyof typeof choices)[]) if (filters[key] && !choices[key].includes(filters[key])) filters[key] = '';
    if (filters.from && !isDateOnly(filters.from)) filters.from = '';
    if (filters.to && !isDateOnly(filters.to)) filters.to = '';
    if (filters.from && filters.to && filters.to < filters.from) { filters.from = ''; filters.to = ''; }

    return { view: bookingViews.some(view => view.value === value.view) ? value.view : 'all', sort: ['attention', 'newest', 'customer'].includes(value.sort) ? value.sort : 'attention', filters };
  } catch { return fallback; }
}
export function filterBookings(records: BookingDocument[], view: BookingView, search: string, filters: BookingFilters, now: Date, currentOwner: string): BookingDocument[] {
  const today = dealerDate(now); const end = dateOffset(today, 6);
  const query = search.trim().toLowerCase(); const digits = query.replace(/\D/g, '');
  return records.filter(record => {
    const active = record.state === 'Recorded';
    const attention = getBookingAttention(record, now);
    if (view === 'drafts') return false;
    if (view === 'mine' && record.salespersonId !== currentOwner) return false;
    if (view === 'attention' && attention.group !== 'Needs attention') return false;
    if (view === 'followups' && (!active || !record.nextAction || record.nextAction.dueAt.slice(0, 10) > today)) return false;
    if (view === 'delivery' && (!active || ![record.requestedDate, record.confirmedPromise?.date].some(date => date && date >= today && date <= end))) return false;
    if (filters.salesperson && (filters.salesperson === 'unassigned' ? !!record.salespersonId : record.salespersonId !== filters.salesperson)) return false;
    if (filters.branch && record.branchId !== filters.branch || filters.model && record.modelId !== filters.model || filters.funding && record.funding !== filters.funding || filters.state && record.state !== filters.state) return false;
    if (filters.attention === 'delivery' && !attention.reasons.some(reason => /delivery|request|promise/.test(reason))) return false;
    if (filters.attention === 'followup' && (!active || !record.nextAction || dealerInstant(record.nextAction.dueAt) > now.getTime())) return false;
    if (filters.attention === 'missing' && (!active || record.salespersonId && record.nextAction)) return false;
    const date = filters.dateBasis === 'confirmed' ? record.confirmedPromise?.date : record.requestedDate;
    if ((filters.from || filters.to) && (!date || filters.from && date < filters.from || filters.to && date > filters.to)) return false;
    return !query || [record.customerName, record.mobile, record.email, record.number, vehicleName(record.modelId), record.variant, record.colour, salespersonName(record.salespersonId)].some(value => value.toLowerCase().includes(query)) || !!digits && digits.length >= 3 && record.mobile.replace(/\D/g, '').includes(digits);
  });
}
export function sortBookings(records: BookingDocument[], sort: BookingSort, now: Date): BookingDocument[] {
  return [...records].sort((a, b) => sort === 'attention' ? compareAttention(a, b, now) : sort === 'newest' ? Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.number.localeCompare(b.number) : a.customerName.localeCompare(b.customerName) || a.number.localeCompare(b.number));
}
