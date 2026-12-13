import { isActivityResult, isCalendarResult, isEngagementResult, isOperationalContext,
  type AppointmentCommand, type ReviewedEngagement, type TaskCommand } from '../../../../packages/service-autopilot-contracts/src/index';
export { OperationError } from './transport';
import { requestJson } from './transport';
export async function operationRequest<T>(path: string, guard: (v: unknown) => v is T, body?: unknown, signal?: AbortSignal): Promise<T> {
  const result = await requestJson(`/operations${path}`, body, signal);
  if (!guard(result)) throw new Error('The backend returned an invalid operational response. Refresh and retry.');
  return result;
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
export interface DraftContext { sourceFingerprint: string; ownershipId: string | null; operationalNow: string }
export const isDraftContext = (v: unknown): v is DraftContext => object(v) && typeof v.sourceFingerprint === 'string' && /^[a-f0-9]{64}$/.test(v.sourceFingerprint)
  && (v.ownershipId === null || typeof v.ownershipId === 'string') && typeof v.operationalNow === 'string';
export const loadOperations = (signal?: AbortSignal) => operationRequest('/context', isOperationalContext, undefined, signal);
export const loadDraftContext = (customerId: string, vehicleId: string | null, signal?: AbortSignal) => operationRequest(`/draft-context?${new URLSearchParams({ customerId, ...(vehicleId ? { vehicleId } : {}) })}`, isDraftContext, undefined, signal);
export const loadActivity = (customerId: string, vehicleId: string | null, signal?: AbortSignal) => operationRequest(`/activity?${new URLSearchParams({ customerId, ...(vehicleId ? { vehicleId } : {}) })}`, isActivityResult, undefined, signal);
export const civilAddDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const loadCalendar = (from: string, days: number, actorId: string, signal?: AbortSignal) => operationRequest(`/calendar?${new URLSearchParams({ from, to: civilAddDays(from, days), actorId })}`, isCalendarResult, undefined, signal);
export const saveEngagement = (v: ReviewedEngagement) => operationRequest('/engagements', isEngagementResult, v);
export const appointmentAction = (id: string, v: AppointmentCommand) => operationRequest(`/appointments/${encodeURIComponent(id)}/actions`, (r): r is { appointment: Record<string, unknown>; replacement: Record<string, unknown> | null } => object(r) && object(r.appointment) && typeof r.appointment.id === 'string', v);
export const taskAction = (id: string, v: TaskCommand) => operationRequest(`/tasks/${encodeURIComponent(id)}/actions`, (r): r is { task: Record<string, unknown> } => object(r) && object(r.task) && typeof r.task.id === 'string', v);
