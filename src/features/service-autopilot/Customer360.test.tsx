import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { ActivityResult, Customer360, CustomerContract, UnifiedOpportunity } from '../../../packages/service-autopilot-contracts/src/index';
import { activeAppointment, ageOn, callScript, campaignAlerts, campaignWork, channelStates, contractCards, customerAlerts, customerNotes, daysUntilAnnual, dueWords, initials, keyDates, leadStage, npsTone, offerName, personalRows, recallHours, scriptText, slotWords, vehicleCampaigns } from './customerPresentation';
import CustomerWorkPanel, { needValue } from './CustomerWorkPanel';
import CustomerProfileRail from './CustomerProfileRail';

const BD = '2026-12-10';
const emptyActivity: ActivityResult = { interactions: [], tasks: [], appointments: [], history: [], nextCommitment: null, limitations: [] };

it('Sprint 6.0 derives age, yearly occasions, initials and NPS tone', () => {
  expect(ageOn('1990-12-11', BD)).toBe(35);
  expect(ageOn('1990-12-10', BD)).toBe(36);
  expect(ageOn(null, BD)).toBeNull();
  expect(daysUntilAnnual('1988-12-15', BD)).toBe(5);
  expect(daysUntilAnnual('1988-12-01', BD)).toBe(356);
  expect(initials('Asha Kulkarni')).toBe('AK');
  expect([npsTone(10), npsTone(8), npsTone(6)]).toEqual(['promoter', 'passive', 'detractor']);
});

it('Sprint 6.0 personal rows hide missing data instead of showing placeholders', () => {
  expect(personalRows(null, BD, {})).toEqual([]);
  const rows = personalRows({ gender: 'female', dateOfBirth: '1990-05-04', maritalStatus: 'married', anniversaryDate: '2015-12-20', relations: [], feedback: [] }, BD, { email: 'a@example.in', city: 'Kothrud, Pune' });
  expect(rows.map(r => r.label)).toEqual(['Gender', 'Age', 'Marital status', 'Anniversary', 'Email', 'City']);
  expect(rows[1]!.value).toBe('36 yrs · 4 May');
});

it('Sprint 6.0 lead stage is derived from real records, never stored', () => {
  const opportunities = [{ lifecycle: 'OPEN' }] as Pick<UnifiedOpportunity, 'lifecycle'>[];
  expect(leadStage(null, opportunities, 'v1')).toBe(0);
  expect(leadStage({ ...emptyActivity, interactions: [{ id: 'i' }] as never }, opportunities, 'v1')).toBe(1);
  expect(leadStage({ ...emptyActivity, tasks: [{ id: 't', status: 'OPEN' }] as never }, opportunities, 'v1')).toBe(2);
  const appointment = { id: 'a', status: 'CONFIRMED', vehicleId: 'v1', startsAt: '2026-12-11T04:30:00Z' };
  expect(leadStage({ ...emptyActivity, appointments: [appointment] as never }, opportunities, 'v1')).toBe(3);
  expect(activeAppointment({ appointments: [appointment] as never }, 'v2')).toBeNull();
  expect(leadStage(emptyActivity, [{ lifecycle: 'COMPLETED' }, { lifecycle: 'DECLINED' }] as never, 'v1')).toBe(4);
});

it('Sprint 6.0 alerts surface risk before the pitch and hide restriction noise under DND', () => {
  const summary = { outreachAllowed: false, signals: [{ code: 'UNRESOLVED_COMPLAINT', current: true }, { code: 'CONTACT_RESTRICTION', current: true }] } as never;
  const alerts = customerAlerts(summary, [{ status: 'OPEN' }], [{ date: '2026-11-01', score: 5, jobCardNumber: null }], false);
  expect(alerts.map(a => a.label)).toEqual(['Open complaint', 'Low NPS (5)', 'Contact restricted']);
  expect(customerAlerts(summary, [], null, true).map(a => a.key)).not.toContain('restricted');
});

it('Sprint 6.0 channels explain why they are unavailable', () => {
  const allowed = [{ channel: 'call', purpose: 'service', permission: 'allowed' }, { channel: 'sms', purpose: 'service', permission: 'denied' }] as never;
  const states = channelStates(allowed, null, { mobile: '+91 98200 11111', email: null }, false);
  expect(states.map(s => [s.channel, s.allowed, s.reason])).toEqual([
    ['call', true, ''], ['sms', false, 'Customer said no to this channel'], ['whatsapp', false, 'Permission not confirmed'], ['email', false, 'No email on record']]);
  expect(channelStates(allowed, { doNotDisturb: true }, { mobile: '+91 98200 11111', email: 'a@b.in' }, false).every(s => !s.allowed && s.reason === 'Do not disturb is on')).toBe(true);
  expect(channelStates(allowed, null, { mobile: 'DEMO-1', email: null }, true)[0]!.reason).toBe('Demo contact · not callable');
});

it('Sprint 6.0 call script is personalised, highlights variables and reads naturally', () => {
  const script = callScript({ customer: 'Asha', cre: 'Alia', dealer: 'the service centre', vehicle: 'Aria 1.2 Petrol', occasion: null, risk: true, slots: ['today at 10:00 am', 'today at 11:00 am'],
    needs: [{ title: 'Paid service', due: '5 days late', value: '₹4,999', contract: false, offerPrice: null }, { title: 'AMC service plan enrolment', due: 'Today', value: '₹500', contract: true, offerPrice: '₹500' }] });
  const text = scriptText(script);
  expect(script.map(b => b.title)).toEqual(['Greeting', 'Acknowledge first', 'Why I am calling', 'Offer', 'Close']);
  expect(text).toContain('Your Paid service is 5 days overdue, estimated at ₹4,999.');
  expect(text).toContain('you are also eligible for AMC service plan (₹500). It protects you');
  expect(text).toContain('today at 10:00 am or 11:00 am');
  expect(script[0]!.lines[1]).toContainEqual({ v: 'Alia' });
  expect([dueWords('Today'), dueWords('In 3 days'), dueWords('—')]).toEqual(['due today', 'due in 3 days', 'due soon']);
  expect(offerName('Extended warranty enrolment')).toBe('Extended warranty');
  expect(slotWords(['today at 4:00 pm', 'tomorrow at 10:00 am'])).toBe('today at 4:00 pm or tomorrow at 10:00 am');
  expect(scriptText(callScript({ customer: 'A', cre: 'B', dealer: 'C', vehicle: 'car', needs: [], slots: [], occasion: null, risk: false }))).toContain('how your car is running');
});

it('Sprint 6.0 contract cards, renewal link and key dates', () => {
  const contract = { id: 'c1', vehicleId: 'v1', productId: 'p-amc', contractNumber: 'CNT-1', status: 'ACTIVE', validFrom: '2025-12-01', validThrough: '2027-01-20', amountPaise: 2709700 } as CustomerContract;
  const old = { ...contract, id: 'c0', contractNumber: 'CNT-0', status: 'EXPIRED', validFrom: '2023-01-01', validThrough: '2024-01-01' } as CustomerContract;
  const renewal = { id: 'o1', opportunityType: 'CONTRACT', sourceType: 'CUSTOMER_CONTRACT', sourceId: 'c1', productId: 'p-amc', lifecycle: 'OPEN' } as UnifiedOpportunity;
  const cards = contractCards([old, contract], [{ id: 'p-amc', name: 'AMC plan', category: 'AMC' }], [renewal], BD, 'v1');
  expect(cards.map(c => [c.number, c.state, c.daysLeft, c.renewalOpportunityId])).toEqual([['CNT-1', 'active', 41, 'o1'], ['CNT-0', 'expired', null, 'o1']]);
  const dates = keyDates({ serviceDue: '2026-12-05', contracts: cards, personal: { gender: null, dateOfBirth: '1980-12-12', maritalStatus: null, anniversaryDate: null, relations: [], feedback: [] }, businessDate: BD });
  expect(dates.map(d => [d.key, d.days, d.tone])).toEqual([['service', -5, 'late'], ['cover', 41, 'soon'], ['birthday', 2, 'warm']]);
});

it('Sprint 6.0 notes come from real interactions and callbacks, newest first', () => {
  const notes = customerNotes({ interactions: [{ id: 'i1', channel: 'call', status: 'connected', response: 'Will come Saturday', notes: '', occurredAt: '2026-12-01T05:00:00Z', actorId: 'cre' }] as never,
    tasks: [{ id: 't1', status: 'OPEN', commitmentEvidence: 'Call after 6 pm', notes: '', createdAt: '2026-12-05T05:00:00Z', actorId: 'cre' }] as never });
  expect(notes.map(n => [n.id, n.text])).toEqual([['t1', 'Call after 6 pm'], ['i1', 'Will come Saturday']]);
  expect(customerNotes(null)).toEqual([]);
});

it('Sprint 6.0 need value shows Free for free service instead of ₹0', () => {
  expect(needValue({ opportunity: { opportunityType: 'SERVICE', serviceType: 'FREE', estimatedValuePaise: 0 } as never, value: '₹0' })).toBe('Free');
  expect(needValue({ opportunity: { opportunityType: 'CONTRACT', estimatedValuePaise: null } as never, value: 'Unavailable' })).toBe('—');
});

const panelProps = { onCampaign: () => undefined, onAlert: () => undefined, dndBy: 'Alia', dndDisabled: false, onDnd: () => undefined, languages: ['English', 'Hindi', 'Marathi'] as const,
  aiDisabled: '', onAiLanguage: () => undefined, onAiBack: () => undefined, workOff: [] as string[], onWorkToggle: () => undefined, selectionDisabled: false, onToggle: () => undefined,
  onEvidence: () => undefined, businessDate: BD, staleRequest: false, keyDates: [], contracts: [], onRenew: () => undefined };
const baseScript = callScript({ customer: 'Asha', cre: 'Alia', dealer: 'the service centre', vehicle: 'Aria', needs: [], slots: [], occasion: null, risk: false });

it('Sprint 6.0 work panel renders chips, script and DND state without evidence dumps', () => {
  const opportunity = { id: 'o1', opportunityType: 'CONTRACT', lifecycle: 'OPEN', estimatedValuePaise: 50000, dueDate: BD } as UnifiedOpportunity;
  const html = renderToStaticMarkup(<CustomerWorkPanel {...panelProps} campaignAlerts={[]} campaignWork={[]} alerts={[{ key: 'complaint', label: 'Open complaint', tone: 'danger', target: 'complaints' }]} stage={1}
    dnd={{ doNotDisturb: true, reason: 'sold_vehicle', remark: 'Sold in Nov', recordedBy: 'cre', recordedAt: '2026-12-10T05:00:00Z', previousPermissions: [], history: [] }}
    script={baseScript} language="Hindi" aiScript={null}
    needs={[{ opportunity, title: 'AMC service plan enrolment', reason: 'Window open', urgency: 'Due now', internal: false, value: '₹500', due: BD }]} selected={['o1']} />);
  expect(html).toContain('Open complaint');
  expect(html).toContain('aria-checked="true"');
  expect(html).toContain('Sold the vehicle');
  expect(html).toMatch(/Hindi<small>prefers<\/small>/);
  expect(html).toMatch(/>Today</);
  expect(html).not.toContain('>Due now<');
  expect(html).not.toContain('View evidence');
  expect(html).not.toContain('Personalise with AI');
});

const RECALL = { id: 'r1', code: 'R-2026-014', name: 'Airbag inflator replacement', severity: 'safety-critical' as const, issuedOn: '2026-08-01', description: 'Replace the driver airbag inflator.', status: 'open' as const,
  parts: [{ name: 'Airbag inflator', partNumber: 'AB-1', qty: 1, action: 'replace' as const }], labour: [{ name: 'Replace inflator', code: 'L-1', hours: 1.2 }, { name: 'Diagnostics', code: 'L-2', hours: 0.3 }] };
const UPDATE = { id: 'u1', ecuType: 'EMS', currentVersion: 'v2.14', nextVersion: 'v2.18', description: 'Idle stability fix.', status: 'pending' as const };

it('Sprint 6.1 vehicle campaigns: open recalls first, pending updates, tolerant of old records', () => {
  const compliance = { ...RECALL, id: 'r0', code: 'R-2025-100', severity: 'compliance' as const, issuedOn: '2025-01-01' };
  const { recalls, updates } = vehicleCampaigns({ recalls: [compliance, RECALL, { ...RECALL, id: 'r2', status: 'completed' }], softwareUpdates: [UPDATE, { ...UPDATE, id: 'u2', status: 'done' }] });
  expect(recalls.map(r => r.id)).toEqual(['r1', 'r0']);
  expect(updates.map(u => u.id)).toEqual(['u1']);
  expect(vehicleCampaigns(null)).toEqual({ recalls: [], updates: [] });
  expect(vehicleCampaigns({ recalls: 'bad' as never, softwareUpdates: [{} as never] })).toEqual({ recalls: [], updates: [] });
  expect(recallHours(RECALL)).toBe(1.5);
  expect(campaignAlerts([RECALL], [UPDATE]).map(a => [a.key, a.label, a.tone])).toEqual([['recall', 'Recall', 'danger'], ['software', 'Software update', 'ok']]);
  expect(campaignAlerts([], [])).toEqual([]);
  expect(campaignWork([RECALL], [UPDATE])).toEqual([
    { id: 'recall:r1', kind: 'recall', label: 'Recall R-2026-014 · Airbag inflator replacement', detail: 'Safety-critical · Free', hours: 1.5 },
    { id: 'software:u1', kind: 'software', label: 'ECU update EMS v2.14 → v2.18', detail: 'Software update · Free', hours: null }]);
});

it('Sprint 6.1 script leads with the safety recall, before the complaint and the needs', () => {
  const script = callScript({ customer: 'Asha', cre: 'Alia', dealer: 'the service centre', vehicle: 'Aria', occasion: null, risk: true, slots: [],
    needs: [{ title: 'Paid service', due: 'Today', value: null, contract: false, offerPrice: null }], campaigns: { recalls: [RECALL], updates: [UPDATE] } });
  expect(script.map(b => b.title)).toEqual(['Greeting', 'Safety first', 'Acknowledge first', 'Why I am calling', 'Close']);
  const text = scriptText(script);
  expect(text).toContain('free safety recall: Airbag inflator replacement (R-2026-014). It is done at no cost, in about 1.5 h.');
  expect(text).toContain('also install EMS v2.18');
  const updateOnly = scriptText(callScript({ customer: 'A', cre: 'B', dealer: 'C', vehicle: 'car', needs: [], slots: [], occasion: null, risk: false, campaigns: { recalls: [], updates: [UPDATE] } }));
  expect(updateOnly).toContain('Free campaign work');
  expect(updateOnly).not.toContain('how your car is running');
});

it('Sprint 6.1 work panel pins recall and software rows above needs and shows AI script in place', () => {
  const html = renderToStaticMarkup(<CustomerWorkPanel {...panelProps} campaignAlerts={campaignAlerts([RECALL], [UPDATE])} campaignWork={campaignWork([RECALL], [UPDATE])} workOff={['software:u1']}
    alerts={[]} stage={0} dnd={null} script={baseScript} language="Hindi" aiScript={{ language: 'Hindi', text: 'नमस्ते आशा जी\nआपकी गाड़ी', pending: false, error: '' }} needs={[]} selected={[]} />);
  expect(html.indexOf('Recall R-2026-014')).toBeLessThan(html.indexOf('Call script'));
  expect(html).toContain('1 in the script');
  expect(html).toContain('lang="hi"');
  expect(html).toContain('नमस्ते आशा जी');
  expect(html).toContain('Back to English');
});

it('Sprint 6.0 profile rail hides demo identifiers and empty sections', () => {
  const data = { businessDate: BD, customer: { id: 'demo-customer-1', displayName: 'Synthetic Asha 000001', externalReference: 'SYN-C-000001', preferredLanguage: 'hi', preferredContactTime: '10:00-12:00 Asia/Kolkata', personal: null },
    contacts: [{ id: 'c', primary: true, mobile: 'DEMO-NOT-CALLABLE-1', alternateMobile: null, email: 'customer-1@service-demo.invalid' }], addresses: [{ locality: 'Fictional district', city: 'Demo City' }],
    portfolio: [{ vehicle: { id: 'v1', registration: 'MH 14 HR 1389' }, ownership: { id: 'o' } }], context: { vehicle: { id: 'v1', registration: 'MH 14 HR 1389', modelYear: 2025, purchaseDate: '2026-11-10' }, readings: [] }, history: { items: [], total: 0, page: 1, pageSize: 25 } } as unknown as Customer360;
  const html = renderToStaticMarkup(<MemoryRouter><CustomerProfileRail data={data} badge={null} modelName="Aria 1.2 Petrol" vehicleIndex={0} switchDisabled={false} onVehicle={() => undefined} onOpenHistory={() => undefined} /></MemoryRouter>);
  expect(html).toContain('Asha');
  expect(html).toContain('Aria 1.2 Petrol');
  expect(html).toContain('Best time · 10:00–12:00');
  for (const hidden of ['SYN-C', 'service-demo', 'Fictional', 'Customer details', 'NPS', 'Relations', 'Asia/Kolkata', 'DEMO-NOT-CALLABLE']) expect(html).not.toContain(hidden);
});

it('Sprint 6.0 customer screen files keep clean UTF-8 (no BOM, no mojibake)', () => {
  for (const file of ['Customer360Page.tsx', 'CustomerProfileRail.tsx', 'CustomerWorkPanel.tsx', 'CustomerActionRail.tsx', 'customerPresentation.ts', 'BookAppointmentDialog.tsx', 'DoNotDisturbDialog.tsx', 'bookingPayload.ts', 'customerDialogs.types.ts', 'RecallPopover.tsx']) {
    const text = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    expect(text.includes('﻿'), file).toBe(false);
    expect(/Â|â€/.test(text), file).toBe(false);
  }
});
