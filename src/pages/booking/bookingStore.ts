import { useEffect, useState } from 'react';
import { createDemoState, emptyBookingForm, isDealerTime, vehicleCatalogue } from './bookingCatalogueData';
import type { BookingDemoState, BookingDocument, BookingDraft, BookingFormData } from './bookingCatalogueData';
import { isDateOnly } from './bookingLogic';
export const BOOKING_STORAGE_KEY = 'vehicle-booking-demo:v1';
type JsonObject = Record<string, unknown>;
const object = (value: unknown): value is JsonObject => !!value && typeof value === 'object' && !Array.isArray(value);
const strings = (value: JsonObject, keys: string[]) => keys.every(key => typeof value[key] === 'string');
const instant = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
export function isBookingForm(value: unknown): value is BookingFormData {
  if (!object(value)) return false;
  return Object.entries(emptyBookingForm()).every(([key, example]) => typeof value[key] === typeof example)
    && ['', 'Self-funded', 'Finance needed', 'Undecided'].includes(String(value.funding))
    && ['', 'Yes', 'No', 'Undecided'].includes(String(value.exchange))
    && ['', 'date', 'undecided'].includes(String(value.deliveryChoice));
}
function isBooking(value: unknown): value is BookingDocument {
  if (!object(value) || !strings(value, ['id', 'number', 'createdAt', 'customerId', 'enquiryReference', 'customerName', 'mobile', 'email', 'salespersonId', 'branchId', 'modelId', 'variant', 'colour', 'funding', 'exchange', 'instruction'])) return false;
  const model = vehicleCatalogue.find(model => model.id === value.modelId);
  if (!model || !model.variants.includes(String(value.variant)) || !model.colours.includes(String(value.colour))) return false;
  if (!['Recorded', 'Delivered', 'Cancelled'].includes(String(value.state)) || !['Self-funded', 'Finance needed', 'Undecided'].includes(String(value.funding)) || !['Yes', 'No', 'Undecided'].includes(String(value.exchange)) || typeof value.estimate !== 'number' || !Number.isFinite(value.estimate) || value.estimate < 0 || !instant(value.createdAt)) return false;
  if (['requestedDate', 'tentativeDate'].some(key => value[key] !== undefined && (typeof value[key] !== 'string' || !isDateOnly(value[key] as string)))) return false;
  if (value.confirmedPromise !== undefined && (!object(value.confirmedPromise) || !strings(value.confirmedPromise, ['date', 'source', 'updatedAt']) || !isDateOnly(String(value.confirmedPromise.date)) || !instant(value.confirmedPromise.updatedAt))) return false;
  if (value.payment !== undefined && (!object(value.payment) || !strings(value.payment, ['method', 'date', 'reference']) || !isDateOnly(String(value.payment.date)) || typeof value.payment.amount !== 'number' || !Number.isFinite(value.payment.amount) || value.payment.amount <= 0)) return false;
  if (value.nextAction !== undefined && (!object(value.nextAction) || !strings(value.nextAction, ['title', 'ownerId', 'dueAt']) || !isDealerTime(String(value.nextAction.dueAt)) || !isDateOnly(String(value.nextAction.dueAt).slice(0, 10)) || !instant(`${value.nextAction.dueAt}:00+05:30`))) return false;
  return Array.isArray(value.dependencies) && value.dependencies.every(item => object(item) && strings(item, ['name', 'source', 'updatedAt']) && instant(item.updatedAt) && ['Complete', 'Pending', 'Unknown', 'Not required'].includes(String(item.state)))
    && Array.isArray(value.activities) && value.activities.every(item => object(item) && strings(item, ['id', 'at', 'text']) && instant(item.at));
}
export function parseBookingState(raw: string): BookingDemoState | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!object(value) || value.version !== 1 || !instant(value.initializedAt) || !Array.isArray(value.records) || !value.records.every(isBooking) || !Array.isArray(value.drafts)) return null;
    if (new Set(value.records.map(record => record.id)).size !== value.records.length || new Set(value.records.map(record => record.number)).size !== value.records.length) return null;
    if (!value.drafts.every(draft => object(draft) && typeof draft.id === 'string' && instant(draft.savedAt) && Number.isInteger(draft.step) && Number(draft.step) >= 1 && Number(draft.step) <= 4 && isBookingForm(draft.data))) return null;
    if (new Set(value.drafts.map(draft => (draft as BookingDraft).id)).size !== value.drafts.length) return null;
    return value as unknown as BookingDemoState;
  } catch { return null; }
}
let sessionFallback: BookingDemoState | undefined;
function initialState(): { state: BookingDemoState; notice: string } {
  try {
    const raw = localStorage.getItem(BOOKING_STORAGE_KEY);
    if (raw) {
      const saved = parseBookingState(raw);
      if (saved) return { state: saved, notice: '' };
      return { state: sessionFallback ?? createDemoState(), notice: 'Stored Booking demo data was invalid. A fresh demo has been loaded.' };
    }
    return { state: sessionFallback ?? createDemoState(), notice: '' };
  } catch { return { state: sessionFallback ?? createDemoState(), notice: 'Browser storage is unavailable. Changes are kept for this application session only.' }; }
}
export function useBookingStore() {
  const [initial] = useState(initialState);
  const [state, setState] = useState(initial.state);
  const [notice, setNotice] = useState(initial.notice);
  useEffect(() => {
    sessionFallback = state;
    let failureTimer: number | undefined;
    try { localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(state)); }
    catch { failureTimer = window.setTimeout(() => setNotice('Could not save to this browser. Changes are kept for this application session only.'), 0); }
    return () => { if (failureTimer !== undefined) window.clearTimeout(failureTimer); };
  }, [state]);
  return { state, setState, notice, setNotice };
}
