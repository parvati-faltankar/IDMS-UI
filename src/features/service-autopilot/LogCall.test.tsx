import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Customer360, OperationalContext } from '../../../packages/service-autopilot-contracts/src/index';
import { OperationsContext } from './OperationsContext';
import { LogCallContent } from './LogCallDrawer';
import { buildCallLog, callbackOptions, callLogIssues, callLogSummary, CALL_OUTCOMES, formatWhen, parsePreferredTime, retrySuggestion, type CallLogArgs } from './callLogPayload';

const NOW = '2026-12-10T03:30:00.000Z'; // 09:00 IST
const ops = { dealerId: 'demo-dealer', outletId: 'demo-outlet', synthetic: true, authentication: 'none', employees: [], businessDate: '2026-12-10', operationalNow: NOW } as unknown as OperationalContext;
const data = { customer: { id: 'c1', displayName: 'Synthetic Isha 000007', preferredContactTime: '10:00–12:00 Asia/Kolkata' }, selectedVehicleId: 'v1', businessDate: '2026-12-10',
  context: { vehicle: { registration: 'MH12AB1234' }, ownership: { customerId: 'c1' } },
  opportunities: [{ id: 'n1', recordVersion: 3, opportunityType: 'FUTURE_ADVICE', title: 'Brake pads' }, { id: 'n2', recordVersion: 5, opportunityType: 'FUTURE_ADVICE', title: 'Wipers' }] } as unknown as Customer360;
const base: CallLogArgs = { operations: ops, actorId: 'cre-1', data, context: { ownershipId: 'o1', sourceFingerprint: 'a'.repeat(64), operationalNow: NOW }, outcome: 'connected', channel: 'call', internalReview: false,
  occurredAt: NOW, response: 'Will think about it', selectedIds: ['n1', 'n2'], needResponses: {}, callbackAt: null, retryLabel: null };

it('outcome chips map to backend statuses', () => {
  expect(CALL_OUTCOMES.map(o => [o.label, o.status])).toEqual([['Connected', 'connected'], ['Call back later', 'connected'], ['No answer', 'no_answer'], ['Busy', 'busy'], ['Switched off', 'unreachable'], ['Wrong number', 'unreachable']]);
});
it('no answer has no follow-up, no booking and only unchanged/discussed dispositions, with the retry written into notes', () => {
  const v = buildCallLog({ ...base, outcome: 'no_answer', response: 'ignored', needResponses: { n1: 'declined' }, retryLabel: 'Today 6:00 pm' });
  expect(v).toMatchObject({ status: 'no_answer', channel: 'call', purpose: 'service', classification: 'outbound', response: '', notes: 'Retry suggested Today 6:00 pm', followUp: null, booking: null, humanApproved: true });
  expect(v.dispositions.every(d => ['unchanged', 'discussed'].includes(d.outcome))).toBe(true);
  expect(buildCallLog({ ...base, outcome: 'busy' }).status).toBe('busy');
  // An open callback task holds 'service' outreach on the backend (FUTURE_CALLBACK_HOLD): honour it with the callback purpose.
  expect(buildCallLog({ ...base, outcome: 'busy' }).purpose).toBe('service');
  expect(buildCallLog({ ...base, outcome: 'busy', openCallback: true }).purpose).toBe('callback');
  expect(buildCallLog({ ...base, outcome: 'switched_off', retryLabel: 'Tomorrow 10:00 am' })).toMatchObject({ status: 'unreachable', notes: 'Retry suggested Tomorrow 10:00 am', followUp: null });
});
it('wrong number is unreachable with the note and no callback', () => {
  expect(buildCallLog({ ...base, outcome: 'wrong_number', retryLabel: 'Today 6:00 pm' })).toMatchObject({ status: 'unreachable', notes: 'Wrong number', followUp: null });
});
it('connected requires a response and maps need chips to dispositions', () => {
  const args = { occurredAt: NOW, operationalNow: NOW, actorId: 'cre-1', callbackAt: null };
  expect(callLogIssues({ ...args, outcome: 'connected', response: ' ' })).toEqual(['Write what the customer said']);
  expect(callLogIssues({ ...args, outcome: null, response: '' })).toEqual(['Pick how the call went']);
  const v = buildCallLog({ ...base, needResponses: { n1: 'interested', n2: 'declined' } });
  expect(v.status).toBe('connected'); expect(v.response).toBe('Will think about it'); expect(v.followUp).toBeNull();
  expect(v.dispositions).toEqual([
    { opportunityId: 'n1', expectedVersion: 3, outcome: 'discussed', evidence: 'Will think about it', permanentScope: 'none', callbackAgreed: false },
    { opportunityId: 'n2', expectedVersion: 5, outcome: 'declined', evidence: 'Will think about it', permanentScope: 'none', callbackAgreed: false }]);
  expect(buildCallLog({ ...base, needResponses: {} }).dispositions.every(d => d.outcome === 'unchanged')).toBe(true);
  expect(callLogIssues({ ...args, outcome: 'connected', response: 'ok' }, v)).toEqual([]);
});
it('call back later creates a CALLBACK for the Not now needs with callbackAgreed rows', () => {
  const callbackAt = '2026-12-11T04:30:00.000Z';
  const v = buildCallLog({ ...base, outcome: 'callback', callbackAt, needResponses: { n1: 'not_now', n2: 'interested' } });
  expect(v.status).toBe('connected');
  expect(v.followUp).toEqual({ type: 'CALLBACK', purpose: 'callback', assignedCreId: 'cre-1', dueAt: callbackAt, commitmentEvidence: 'Will think about it', notes: '', opportunityIds: ['n1'] });
  expect(v.dispositions.find(d => d.opportunityId === 'n1')).toMatchObject({ outcome: 'deferred', callbackAgreed: true });
  expect(v.dispositions.find(d => d.opportunityId === 'n2')).toMatchObject({ outcome: 'discussed', callbackAgreed: false });
  expect(callLogIssues({ occurredAt: NOW, operationalNow: NOW, actorId: 'cre-1', outcome: 'callback', response: 'ok', callbackAt: null })).toEqual(['Pick a callback time']);
  // plain Connected + Not now is a deferral without an agreed callback
  expect(buildCallLog({ ...base, needResponses: { n1: 'not_now' } }).dispositions[0]).toMatchObject({ outcome: 'deferred', callbackAgreed: false });
});
it('internal review never creates a CALLBACK or accepted/declined/deferred rows', () => {
  const v = buildCallLog({ ...base, internalReview: true, outcome: 'callback', callbackAt: '2026-12-11T04:30:00.000Z', response: 'Reviewed history', needResponses: { n1: 'not_now', n2: 'interested' } });
  expect(v).toMatchObject({ classification: 'internal_review', classificationEvidence: 'Reviewed history', followUp: null });
  expect(v.dispositions.every(d => ['unchanged', 'discussed'].includes(d.outcome) && !d.callbackAgreed)).toBe(true);
});
it('call time cannot be in the future', () => {
  expect(callLogIssues({ outcome: 'no_answer', response: '', callbackAt: null, occurredAt: '2026-12-10T03:31:00.000Z', operationalNow: NOW, actorId: 'cre-1' })).toEqual(['The call time cannot be in the future']);
});
it('callbackOptions: today 6 pm only while ahead, then tomorrow and in 2 days, plus the readable preferred time', () => {
  expect(callbackOptions(NOW, null).map(o => o.label)).toEqual(['Today 6:00 pm', 'Tomorrow 10:00 am', 'In 2 days 10:00 am']);
  expect(callbackOptions(NOW, null)[0].at).toBe('2026-12-10T12:30:00.000Z');
  const withPref = callbackOptions(NOW, '10:00–12:00 Asia/Kolkata');
  expect(withPref.map(o => o.label)).toEqual(['Today 10:00 am', 'Today 6:00 pm', 'Tomorrow 10:00 am', 'In 2 days 10:00 am']);
  expect(withPref[0].preferred).toBe(true);
  // 18:00 IST exactly: no "Today 6 pm"; preferred 10:00 rolls to tomorrow and is de-duplicated
  expect(callbackOptions('2026-12-10T12:30:00.000Z', '10:00-12:00').map(o => o.label)).toEqual(['Tomorrow 10:00 am', 'In 2 days 10:00 am']);
  expect(callbackOptions('2026-12-10T12:29:00.000Z', null)[0].label).toBe('Today 6:00 pm');
  expect(callbackOptions('not a date', null)).toEqual([]);
});
it('parsePreferredTime handles ranges, am/pm and free text gracefully', () => {
  expect(parsePreferredTime('10:00–12:00 Asia/Kolkata')).toEqual({ hour: 10, minute: 0 });
  expect(parsePreferredTime('after 5 pm')).toEqual({ hour: 17, minute: 0 });
  expect(parsePreferredTime('Evening')).toEqual({ hour: 18, minute: 0 });
  expect(parsePreferredTime('weekdays 5')).toBeNull(); expect(parsePreferredTime('anytime')).toBeNull(); expect(parsePreferredTime(null)).toBeNull(); expect(parsePreferredTime('25:99')).toBeNull();
});
it('retrySuggestion: today 6 pm when an hour or more ahead, otherwise tomorrow 10 am', () => {
  expect(retrySuggestion(NOW)?.label).toBe('Today 6:00 pm');
  expect(retrySuggestion('2026-12-10T11:30:00.000Z')?.label).toBe('Today 6:00 pm'); // 17:00 IST, exactly 1 h ahead
  expect(retrySuggestion('2026-12-10T11:31:00.000Z')?.label).toBe('Tomorrow 10:00 am');
  expect(retrySuggestion('x')).toBeNull();
  expect(formatWhen('2026-12-14T04:30:00.000Z', NOW)).toBe('Mon 14 Dec 10:00 am');
});
it('callLogSummary reads as one plain line', () => {
  expect(callLogSummary({ outcome: null, updatedNeeds: 0, callbackLabel: null, retryLabel: null })).toBe('Pick how the call went');
  expect(callLogSummary({ outcome: 'no_answer', updatedNeeds: 0, callbackLabel: null, retryLabel: 'Today 6:00 pm' })).toBe('No answer · retry suggested Today 6:00 pm');
  expect(callLogSummary({ outcome: 'callback', updatedNeeds: 2, callbackLabel: 'Tomorrow 10:00 am', retryLabel: null })).toBe('Connected · 2 needs updated · callback Tomorrow 10:00 am');
  expect(callLogSummary({ outcome: 'connected', updatedNeeds: 1, callbackLabel: null, retryLabel: null })).toBe('Connected · 1 need updated');
  expect(callLogSummary({ outcome: 'wrong_number', updatedNeeds: 0, callbackLabel: null, retryLabel: null })).toBe('Wrong number');
});
it('log call drawer body renders outcome chips, a disabled Save with a reason and no review step', () => {
  const html = renderToStaticMarkup(<OperationsContext.Provider value={{ operations: ops, actorId: 'cre-1', setActorId: () => {} }}>
    <LogCallContent onClose={() => {}} onSaved={() => {}} onBook={() => {}} onWrongNumber={() => {}} data={data} selectedIds={['n1']} needTitles={{ n1: 'Brake pads' }} internalReview={false} /></OperationsContext.Provider>);
  for (const label of ['Log call', 'Connected', 'Call back later', 'No answer', 'Busy', 'Switched off', 'Wrong number', 'Not a call?', 'Just now', 'Earlier…']) expect(html).toContain(label);
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Save<\/button>/);
  expect(html).not.toContain('Review');
});
