/** Vehicle sales demo only. Operational milestones are read-only snapshots. */
export type BookingState = 'Recorded' | 'Delivered' | 'Cancelled';
export type FundingPreference = '' | 'Self-funded' | 'Finance needed' | 'Undecided';
export type AssistanceChoice = '' | 'Yes' | 'No' | 'Undecided';
export type MilestoneState = 'Complete' | 'Pending' | 'Unknown' | 'Not required';
export interface BookingAction { title: string; ownerId: string; dueAt: string }
export interface BookingActivity { id: string; at: string; text: string }
export interface BookingPayment { amount: number; method: string; date: string; reference: string }
export interface BookingFormData {
  customerId: string; enquiryReference: string; customerName: string; mobile: string; email: string;
  salespersonId: string; branchId: string; modelId: string; variant: string; colour: string;
  funding: FundingPreference; exchange: AssistanceChoice; deliveryChoice: '' | 'date' | 'undecided';
  requestedDate: string; tentativeDate: string; instruction: string;
  paymentEnabled: boolean; paymentAmount: string; paymentMethod: string; paymentDate: string; paymentReference: string;
  actionTitle: string; actionOwnerId: string; actionDueAt: string;
}
export interface BookingDocument {
  id: string; number: string; createdAt: string; state: BookingState;
  customerId: string; enquiryReference: string; customerName: string; mobile: string; email: string;
  salespersonId: string; branchId: string; modelId: string; variant: string; colour: string; estimate: number;
  funding: Exclude<FundingPreference, ''>; exchange: Exclude<AssistanceChoice, ''>;
  requestedDate?: string; tentativeDate?: string; instruction: string; payment?: BookingPayment;
  confirmedPromise?: { date: string; source: string; updatedAt: string };
  dependencies: { name: string; state: MilestoneState; source: string; updatedAt: string }[];
  nextAction?: BookingAction; activities: BookingActivity[];
}
export interface BookingDraft { id: string; savedAt: string; step: number; data: BookingFormData }
export interface BookingDemoState { version: 1; initializedAt: string; records: BookingDocument[]; drafts: BookingDraft[] }
export const DEMO_SALESPERSON_ID = 'sales-1';
export const salespeople = [
  { id: 'sales-1', name: 'Alex Kumar' }, { id: 'sales-2', name: 'Neha Desai' },
  { id: 'sales-3', name: 'Rohan Mehta' }, { id: 'sales-4', name: 'Priya Shah' },
  { id: 'sales-5', name: 'Arjun Rao' }, { id: 'sales-6', name: 'Meera Iyer' },
];
export const branches = [{ id: 'pune', name: 'Pune Central' }, { id: 'mumbai', name: 'Mumbai West' }];
export const vehicleCatalogue = [
  { id: 'nexon', name: 'Nexon', variants: ['Smart', 'Creative'], colours: ['White', 'Red', 'Grey'], base: 850000 },
  { id: 'harrier', name: 'Harrier', variants: ['Pure', 'Adventure'], colours: ['White', 'Black', 'Grey'], base: 1550000 },
  { id: 'safari', name: 'Safari', variants: ['Smart', 'Accomplished'], colours: ['White', 'Blue', 'Black'], base: 1650000 },
  { id: 'punch', name: 'Punch', variants: ['Pure', 'Adventure'], colours: ['White', 'Orange', 'Grey'], base: 650000 },
  { id: 'altroz', name: 'Altroz', variants: ['XM', 'XZ'], colours: ['White', 'Red', 'Blue'], base: 750000 },
  { id: 'tiago', name: 'Tiago', variants: ['XT', 'XZ'], colours: ['White', 'Red', 'Grey'], base: 550000 },
  { id: 'tigor', name: 'Tigor', variants: ['XM', 'XZ'], colours: ['White', 'Blue', 'Grey'], base: 650000 },
  { id: 'nexon-ev', name: 'Nexon EV', variants: ['Creative', 'Empowered'], colours: ['White', 'Blue', 'Grey'], base: 1450000 },
];
export const salespersonName = (id: string) => salespeople.find(person => person.id === id)?.name ?? 'Unassigned';
export const branchName = (id: string) => branches.find(branch => branch.id === id)?.name ?? 'Unassigned';
export const vehicleName = (id: string) => vehicleCatalogue.find(model => model.id === id)?.name ?? 'Vehicle not selected';
export function estimateVehicle(modelId: string, variant: string): number {
  const model = vehicleCatalogue.find(item => item.id === modelId);
  return model ? model.base + Math.max(0, model.variants.indexOf(variant)) * 100000 : 0;
}
export const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const dealerFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
export function dealerDate(now = new Date()): string {
  const parts = dealerFormatter.formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
}
export function dateOffset(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00+05:30`);
  value.setUTCDate(value.getUTCDate() + days);
  return dealerDate(value);
}
export function nextWorkingTime(now = new Date()): string {
  let date = dateOffset(dealerDate(now), 1);
  while ([0, 6].includes(new Date(`${date}T12:00:00+05:30`).getUTCDay())) date = dateOffset(date, 1);
  return `${date}T10:00`;
}
export const dealerInstant = (value: string) => new Date(value.length === 16 ? `${value}:00+05:30` : value).getTime();
export const isDealerTime = (value: string) => /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) && Number.isFinite(dealerInstant(value));
export function displayDate(value?: string): string {
  if (!value) return 'Not decided';
  const date = new Date(value.length === 10 ? `${value}T12:00:00+05:30` : value.length === 16 ? `${value}:00+05:30` : value);
  if (!Number.isFinite(date.getTime())) return 'Unknown date';
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', ...(value.length > 10 ? { hour: 'numeric', minute: '2-digit' } : {}) }).format(date);
}
export function suggestAction(data: Pick<BookingFormData, 'funding' | 'exchange' | 'deliveryChoice'>): string {
  let action = data.funding === 'Finance needed' ? 'Arrange finance discussion' : data.exchange === 'Yes' ? 'Arrange exchange discussion' : 'Schedule customer update';
  if (data.deliveryChoice === 'undecided') action = action === 'Schedule customer update' ? 'Establish delivery requirement' : `${action} and establish delivery requirement`;
  return action;
}
export function emptyBookingForm(now = new Date()): BookingFormData {
  return {
    customerId: '', enquiryReference: '', customerName: '', mobile: '', email: '', salespersonId: DEMO_SALESPERSON_ID,
    branchId: 'pune', modelId: '', variant: '', colour: '', funding: '', exchange: '', deliveryChoice: '', requestedDate: '',
    tentativeDate: '', instruction: '', paymentEnabled: false, paymentAmount: '', paymentMethod: '', paymentDate: dealerDate(now), paymentReference: '',
    actionTitle: 'Schedule customer update', actionOwnerId: DEMO_SALESPERSON_ID, actionDueAt: nextWorkingTime(now),
  };
}
export function createDemoState(now = new Date()): BookingDemoState {
  const today = dealerDate(now);
  const firstNames = ['Aarav', 'Diya', 'Kabir', 'Ananya', 'Ishaan', 'Riya', 'Vivaan', 'Sara', 'Aditya', 'Tara'];
  const lastNames = ['Patel', 'Sharma', 'Rao', 'Shah', 'Verma', 'Iyer', 'Mehta', 'Desai', 'Nair', 'Singh'];
  const records = Array.from({ length: 100 }, (_, i): BookingDocument => {
    const model = vehicleCatalogue[i % vehicleCatalogue.length];
    const variant = model.variants[i % model.variants.length];
    const createdAt = `${dateOffset(today, -(i % 28 + 4))}T09:00:00+05:30`;
    const terminal = i >= 90;
    const promised = i < 25;
    const nextAction: BookingAction | undefined = terminal || (i >= 45 && i < 55) ? undefined : {
      title: i < 25 ? 'Check allocation and update customer' : i < 45 ? 'Call back with booking update' : 'Schedule customer update',
      ownerId: salespeople[i % salespeople.length].id,
      dueAt: `${dateOffset(today, i < 45 ? -(i % 3 + 1) : i < 70 ? 0 : i % 7 + 1)}T${i >= 55 && i < 70 ? '17:00' : '10:00'}`,
    };
    return {
      id: `sales-booking-${i + 1}`, number: `BKG-${today.slice(0, 4)}-${String(i + 1).padStart(5, '0')}`,
      createdAt, state: i >= 95 ? 'Cancelled' : i >= 90 ? 'Delivered' : 'Recorded',
      customerId: `demo-customer-${i + 1}`, enquiryReference: `ENQ-DEMO-${String(i + 1).padStart(3, '0')}`,
      customerName: `${firstNames[i % 10]} ${lastNames[Math.floor(i / 10)]}`, mobile: String(9000000000 + i),
      email: `buyer${i + 1}@example.invalid`, salespersonId: i >= 45 && i < 50 ? '' : salespeople[i % salespeople.length].id,
      branchId: branches[i % branches.length].id, modelId: model.id, variant, colour: model.colours[i % model.colours.length], estimate: estimateVehicle(model.id, variant),
      funding: i % 3 === 0 ? 'Finance needed' : i % 3 === 1 ? 'Self-funded' : 'Undecided', exchange: i % 4 === 0 ? 'Yes' : 'No',
      requestedDate: i % 9 === 0 && !promised ? undefined : dateOffset(today, i < 10 ? -2 : i < 25 ? i % 3 : i % 14),
      tentativeDate: !promised && i % 4 === 0 ? dateOffset(today, i % 14 + 3) : undefined,
      instruction: i % 7 === 0 ? 'Customer prefers an afternoon update.' : '',
      payment: i % 3 === 0 ? undefined : { amount: 11000, method: i % 2 ? 'UPI' : 'Cash', date: dealerDate(new Date(createdAt)), reference: `DEMO-PAY-${i + 1}` },
      confirmedPromise: promised ? { date: dateOffset(today, i < 10 ? -(i % 3 + 1) : i % 3), source: 'Demo logistics confirmation', updatedAt: createdAt } : undefined,
      dependencies: [
        { name: 'Allocation', state: i < 25 ? i % 2 ? 'Pending' : 'Unknown' : i < 70 ? 'Complete' : 'Unknown', source: 'Demo allocation snapshot', updatedAt: createdAt },
        { name: 'Finance', state: i % 3 === 0 ? i < 25 ? 'Pending' : 'Complete' : 'Not required', source: 'Demo finance snapshot', updatedAt: createdAt },
        { name: 'Payment verification', state: i < 25 ? 'Unknown' : i < 70 ? 'Complete' : 'Unknown', source: 'Demo accounts snapshot', updatedAt: createdAt },
      ], nextAction, activities: [{ id: `seed-${i}`, at: createdAt, text: 'Demo booking recorded. Operational information is a read-only sample.' }],
    };
  });
  return { version: 1, initializedAt: now.toISOString(), records, drafts: [] };
}
