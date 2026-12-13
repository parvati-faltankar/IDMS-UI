import type { Appointment, ContactPreference, Customer, Customer360, DoNotDisturbReason } from '../../../packages/service-autopilot-contracts/src/index';

/** Book appointment dialog (Customer screen). Saves through the existing reviewed-engagement API. */
export interface BookAppointmentDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called after a successful save; the page refreshes the customer and activity. */
  onSaved: () => void;
  /** Current customer data for the selected vehicle. */
  data: Customer360;
  /** Needs selected on the page; eligible service/advice ones start linked. */
  selectedIds: string[];
  /** From Calendar deep links (?bookSlot=&bookDate=). */
  initialSlot?: string;
  initialDate?: string;
  /** An active (CONFIRMED/ARRIVED) appointment for this vehicle, if any: the dialog shows it and offers Reschedule instead of a new booking. */
  existingAppointment: Appointment | null;
  /** Do-not-disturb is on: the dialog starts in "Customer called us" mode because outbound contact is blocked. */
  doNotDisturb: boolean;
  /** Refresh callback for the existing appointment's Reschedule/Cancel actions. */
  onChanged: () => void;
  /** Recall / ECU software work for this vehicle, shown in "Work to be done" and sent as concerns text (removable per row). */
  extraWork?: WorkItem[];
  /** The customer has an open callback task: saves use the callback purpose (the backend holds unsolicited service outreach until it is due). */
  openCallback?: boolean;
}

/** Non-opportunity work carried into a booking (open recalls, pending ECU updates). */
export interface WorkItem {
  id: string;
  kind: 'recall' | 'software';
  /** One line, e.g. "Recall R-2026-014 · Airbag inflator replacement". Sent verbatim in booking concerns. */
  label: string;
  /** Short secondary text, e.g. "Safety-critical · Free" or "EMS v2.14 → v2.18". */
  detail: string;
  /** Estimated labour hours when known. */
  hours: number | null;
}

/** "Log call" drawer: one-screen outcome capture with a live summary and a single Save. */
export interface LogCallDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Called after a successful save; the page refreshes. */
  onSaved: () => void;
  data: Customer360;
  /** Needs selected on the page; they get per-need outcome chips when the call connected. */
  selectedIds: string[];
  /** Display titles for needs, keyed by opportunity id (the page's capitalised names). */
  needTitles: Record<string, string>;
  /** Internal review customers: classification internal_review, no booking shortcut. */
  internalReview: boolean;
  /** Customer agreed to book: the page closes this drawer and opens Book appointment. */
  onBook: () => void;
  /** Wrong number: the page closes this drawer and opens the DND dialog. */
  onWrongNumber: () => void;
  /** Reports an in-flight save so the page can block closing / navigation. */
  onPending?: (pending: boolean) => void;
  /** The customer has an open callback task: this call honours it (purpose callback). */
  openCallback?: boolean;
}

export const DND_REASONS: { value: DoNotDisturbReason; label: string }[] = [
  { value: 'asked_not_to_call', label: 'Asked not to be called' },
  { value: 'sold_vehicle', label: 'Sold the vehicle' },
  { value: 'wrong_number', label: 'Wrong number' },
  { value: 'moved_away', label: 'Moved away' },
  { value: 'complaint_escalation', label: 'Complaint escalation' },
  { value: 'other', label: 'Other' },
];
export const dndReasonLabel = (value: DoNotDisturbReason | null | undefined) => DND_REASONS.find(item => item.value === value)?.label ?? 'Not recorded';

/** Do-not-disturb dialog. When `current?.doNotDisturb` is true it is the "Allow contact again" (undo) form. */
export interface DoNotDisturbDialogProps {
  open: boolean;
  onClose: () => void;
  customerId: string;
  customerName: string;
  actorId: string;
  current: ContactPreference | null;
  /** Called after a successful save (with the updated customer), or without one when someone else already changed it (409). */
  onSaved: (customer?: Customer) => void;
}
