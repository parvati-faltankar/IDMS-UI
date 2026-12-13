import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Tooltip } from '@mui/material';
import { ArrowLeft, ArrowRight, RefreshCw, X } from 'lucide-react';
import type { ActivityResult, AiLanguage, Customer360, UnifiedOpportunity } from '../../../packages/service-autopilot-contracts/src/index';
import AppDrawer from '../../components/app/AppDrawer';
import { creName } from './crePresentation';
import { cleanBusinessText, customerName, opportunityName, opportunityView, recommendationSelection } from './businessPresentation';
import { useProductWindows } from './useBusinessEvidence';
import { RequestGate } from './api/requestGate';
import { loadCustomer360 } from './api/businessClient';
import { loadActivity, loadCalendar } from './api/engagementClient';
import { ResultState } from './OpportunityWorkspace';
import { useOperations } from './OperationsContext';
import { generateAi } from './api/aiClient';
import GrowthBackLink from './GrowthBackLink';
import { nextCustomer, queueOrigin } from './queueNavigation';
import { customerBadge, relativeDue } from './OpportunityPresentation';
import { languageLabel, useVehicleDetails } from './TodayWorklist';
import CustomerProfileRail from './CustomerProfileRail';
import CustomerWorkPanel, { type AiScript, type NeedView } from './CustomerWorkPanel';
import CustomerActionRail, { type RailSection } from './CustomerActionRail';
import { BookAppointmentDialog } from './BookAppointmentDialog';
import { DoNotDisturbDialog } from './DoNotDisturbDialog';
import { LogCallDrawer } from './LogCallDrawer';
import CampaignPopover from './RecallPopover';
import { activeAppointment, callScript, campaignAlerts, campaignWork, channelStates, contractCards, customerAlerts, customerNotes, daysUntilAnnual, keyDates, leadStage, vehicleCampaigns, type ScriptNeed } from './customerPresentation';

export const isolatedSelection = (ids: string[], opportunities: UnifiedOpportunity[], vehicleId: string) => ids.filter(id => opportunities.some(o => o.id === id && o.vehicleId === vehicleId));
export const opportunityTitle = opportunityName;
const sameScope = (loaded: { customerId: string; data: Customer360 }, customerId: string, vehicleId: string | null) => loaded.customerId === customerId && (!vehicleId || loaded.data.selectedVehicleId === vehicleId);
type Panel = 'log' | 'book' | 'dnd' | 'evidence' | null;
const AI_LANGUAGES: readonly AiLanguage[] = ['English', 'Hindi', 'Marathi'];
const OPEN_LIFECYCLES = new Set(['OPEN', 'MONITORING', 'REVIEW', 'IN_PROGRESS', 'DEFERRED']);
const istTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });

export default function Customer360Page() {
  const { actorId, operations } = useOperations(), navigate = useNavigate();
  const requestGate = useRef(new RequestGate()), nextRequest = useRef<AbortController | null>(null), autoBooked = useRef('');
  const { customerId = '' } = useParams(); const [params, setParams] = useSearchParams();
  const vehicleId = params.get('vehicleId'); const page = Number(params.get('historyPage') ?? 1); const key = JSON.stringify([customerId, vehicleId, page]);
  const [loaded, setLoaded] = useState<{ key: string; customerId: string; data: Customer360 } | null>(null), [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const [selection, setSelection] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] });
  const [panel, setPanel] = useState<Panel>(null), [pending, setPending] = useState(false), [evidenceId, setEvidenceId] = useState('');
  const [saved, setSaved] = useState(false), [nextBusy, setNextBusy] = useState(false), [nextMessage, setNextMessage] = useState('');
  const [activity, setActivity] = useState<{ key: string; scope: string; data: ActivityResult } | null>(null), [activityError, setActivityError] = useState('');
  const [openSlots, setOpenSlots] = useState<string[]>([]), [railOpen, setRailOpen] = useState<RailSection | null>(null);
  const products = useProductWindows();
  const requestedOpportunity = params.get('opportunityId');
  const origin = queueOrigin(params.get('queue'));
  const draftOpen = panel === 'log' || panel === 'book';
  const [workOff, setWorkOff] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] }), [campaign, setCampaign] = useState<{ kind: 'recall' | 'software'; anchor: HTMLElement } | null>(null);
  const [aiScript, setAiScript] = useState<(AiScript & { key: string }) | null>(null), aiRequest = useRef<AbortController | null>(null);

  useEffect(() => { const controller = new AbortController(), current = requestGate.current.begin(); setLoaded(previous => previous && sameScope(previous, customerId, vehicleId) ? previous : null); setError(''); void loadCustomer360(customerId, vehicleId, page, controller.signal).then(data => { if (!controller.signal.aborted && current()) { const scope = JSON.stringify([customerId, data.selectedVehicleId]); setLoaded({ key, customerId, data }); setSelection(previous => previous.key === scope ? { key: scope, ids: previous.ids.filter(id => data.opportunities.some(o => o.id === id && o.vehicleId === data.selectedVehicleId)) } : { key: scope, ids: recommendationSelection(data, requestedOpportunity, vehicleId) }); } }).catch((failure: unknown) => { if (!controller.signal.aborted && current()) setError(failure instanceof Error ? failure.message : 'Customer information could not be loaded.'); }); return () => controller.abort(); }, [customerId, vehicleId, page, key, revision, requestedOpportunity]);
  useEffect(() => { setSaved(false); setNextMessage(''); setNextBusy(false); setPanel(null); setRailOpen(null); setCampaign(null); setAiScript(null); aiRequest.current?.abort(); nextRequest.current?.abort(); return () => { nextRequest.current?.abort(); aiRequest.current?.abort(); }; }, [customerId, vehicleId, actorId]);
  // A history page or refresh keeps the current customer/vehicle on screen; ticks, work toggles and AI drafts belong to customer + vehicle, not the page.
  const data = loaded && sameScope(loaded, customerId, vehicleId) ? loaded.data : null, scope = JSON.stringify([customerId, data?.selectedVehicleId ?? vehicleId]);
  const ids = selection.key === scope ? selection.ids : [], off = workOff.key === scope ? workOff.ids : [];
  useEffect(() => { if (data?.selectedVehicleId && !vehicleId) { const next = new URLSearchParams(params); next.set('vehicleId', data.selectedVehicleId); setParams(next, { replace: true }); } }, [data, vehicleId, params, setParams]);

  const selectedVehicleId = data?.selectedVehicleId ?? null, activityKey = JSON.stringify([customerId, selectedVehicleId, revision]), activityScope = JSON.stringify([customerId, selectedVehicleId]);
  useEffect(() => { if (!data) return; const controller = new AbortController(); setActivityError(''); void loadActivity(customerId, selectedVehicleId, controller.signal).then(value => { if (!controller.signal.aborted) setActivity({ key: activityKey, scope: activityScope, data: value }); }).catch((failure: unknown) => { if (!controller.signal.aborted) { setActivity(null); setActivityError(failure instanceof Error ? failure.message : 'Activity unavailable.'); } }); return () => controller.abort(); }, [customerId, selectedVehicleId, activityKey, activityScope, data]);
  // While activity reloads after a save, keep the previous one so an existing appointment is never forgotten mid-refresh.
  const currentActivity = activity?.scope === activityScope ? activity.data : null, activityReady = !!currentActivity || !!activityError;

  // Two real open slots for the script's close ("Shall I book? Tomorrow 10:00 or 11:00").
  useEffect(() => { if (!operations || !actorId) { setOpenSlots([]); return; } const controller = new AbortController(); void loadCalendar(operations.businessDate, 2, actorId, controller.signal).then(calendar => { if (controller.signal.aborted) return;
    setOpenSlots(calendar.slots.filter(s => s.active && s.remaining > 0 && s.startsAt > operations.operationalNow).slice(0, 2).map(s => `${s.date === operations.businessDate ? 'today' : 'tomorrow'} at ${istTime(s.startsAt)}`)); }).catch(() => { if (!controller.signal.aborted) setOpenSlots([]); }); return () => controller.abort(); }, [operations, actorId, revision]);

  const internal = !!data?.opportunities.some(o => o.actionClass === 'INTERNAL_ESCALATION');
  // Calendar deep link (?bookSlot=&bookDate=) opens the booking dialog once per customer/vehicle.
  const bookSlot = params.get('bookSlot'), bookKey = JSON.stringify([customerId, vehicleId, bookSlot]);
  useEffect(() => { if (!data || !activityReady || !bookSlot || internal || autoBooked.current === bookKey) return; autoBooked.current = bookKey; setPanel('book'); }, [data, activityReady, bookSlot, internal, bookKey]);

  const vehicles = useVehicleDetails(customerId ? [customerId] : [], revision);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  async function advance() { if (!origin || !actorId || nextBusy || draftOpen) return; const controller = new AbortController(); nextRequest.current = controller; setNextBusy(true); setNextMessage(''); try { const to = await nextCustomer(origin, customerId, Number(params.get('queueAt') ?? 0), actorId, controller.signal); if (!controller.signal.aborted) { if (to) navigate(to); else setNextMessage('No next customer in this list. Return to your worklist to continue.'); } } catch (failure) { if (!controller.signal.aborted) setNextMessage(failure instanceof Error ? failure.message : 'Could not refresh your queue. Please retry.'); } finally { if (!controller.signal.aborted) setNextBusy(false); } }
  const switchVehicle = (target: string) => { const next = new URLSearchParams(params); next.set('vehicleId', target); next.delete('historyPage'); next.delete('opportunityId'); next.delete('intent'); next.delete('bookSlot'); next.delete('bookDate'); setLoaded(null); setSelection({ key: '', ids: [] }); setParams(next); };
  const dropDeepLink = () => { if (!params.has('bookSlot') && !params.has('bookDate')) return; const next = new URLSearchParams(params); next.delete('bookSlot'); next.delete('bookDate'); setParams(next, { replace: true }); };
  const onSaved = () => { setPanel(null); setSaved(true); dropDeepLink(); refresh(); };
  const toggle = (id: string, on: boolean) => setSelection({ key: scope, ids: on ? [...new Set([...ids, id])] : ids.filter(value => value !== id) });
  const addAndScroll = (id: string) => { toggle(id, true); document.querySelector('.sa-c360-script')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const openRail = (section: RailSection) => { setRailOpen(current => current === section ? null : section); };
  const jumpRail = (section: RailSection) => { setRailOpen(section); setTimeout(() => document.getElementById(`sa-c360-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); };

  const view = useMemo(() => {
    if (!data) return null;
    const name = customerName(data.customer.displayName), summary = data.commercial.summary;
    const primary = data.contacts.find(c => c.primary) ?? data.contacts[0], personal = data.customer.personal ?? null, preference = data.customer.contactPreference ?? null;
    const vehicleIndex = Math.max(0, data.portfolio.findIndex(item => item.vehicle.id === data.selectedVehicleId));
    const modelName = vehicles.get(customerId)?.find(v => v.id === data.selectedVehicleId)?.model ?? null;
    // The complaint is surfaced once (alert chip + "Acknowledge first" script block), so needs keep their real names here.
    const needSource = { ...data.commercial, summary: null };
    const needs: NeedView[] = data.opportunities.map(opportunity => { const v = opportunityView(opportunity, data.businessDate, products, needSource); return { opportunity, title: v.title.charAt(0).toUpperCase() + v.title.slice(1), reason: cleanBusinessText(v.reason), urgency: v.urgency, internal: v.internal, value: v.value, due: opportunity.dueDate }; });
    const open = needs.filter(n => OPEN_LIFECYCLES.has(n.opportunity.lifecycle));
    const scriptNeeds: ScriptNeed[] = (ids.length ? needs.filter(n => ids.includes(n.opportunity.id)) : open.slice(0, 3)).map(n => ({ title: n.title, due: relativeDue(n.due, data.businessDate).label, value: n.value === 'Unavailable' ? null : n.value, contract: n.opportunity.opportunityType === 'CONTRACT', offerPrice: n.value === 'Unavailable' ? null : n.value }));
    const complaints = [...data.commercial.complaints].sort((a, b) => Number(a.status === 'RESOLVED') - Number(b.status === 'RESOLVED') || b.raisedOn.localeCompare(a.raisedOn));
    const alerts = customerAlerts(summary, complaints, personal?.feedback, !!preference?.doNotDisturb);
    const birthday = daysUntilAnnual(personal?.dateOfBirth, data.businessDate), anniversary = daysUntilAnnual(personal?.anniversaryDate, data.businessDate);
    const occasion = birthday !== null && birthday <= 7 ? (birthday === 0 ? 'wishing you a very happy birthday' : 'wishing you a happy birthday in advance') : anniversary !== null && anniversary <= 7 ? (anniversary === 0 ? 'wishing you a very happy anniversary' : 'wishing you a happy anniversary in advance') : null;
    const cre = creName(operations?.employees.find(e => e.id === actorId));
    const contracts = contractCards(data.commercial.contracts, products, data.opportunities, data.businessDate, data.selectedVehicleId);
    const serviceDue = open.find(n => n.opportunity.opportunityType === 'SERVICE' && n.due)?.due ?? null;
    const demo = !!primary?.mobile && /DEMO|TEST|SYNTHETIC/i.test(primary.mobile);
    const campaigns = vehicleCampaigns(data.context?.vehicle.id === data.selectedVehicleId ? data.context?.vehicle : null);
    const work = campaignWork(campaigns.recalls, campaigns.updates);
    const scriptCampaigns = { recalls: campaigns.recalls.filter(r => !off.includes(`recall:${r.id}`)), updates: campaigns.updates.filter(u => !off.includes(`software:${u.id}`)) };
    return {
      scriptIds: ids.length ? ids : open.slice(0, 3).map(n => n.opportunity.id),
      name, primary, preference, vehicleIndex, modelName, needs, alerts, contracts, campaigns, work, scriptCampaigns,
      campaignChips: campaignAlerts(campaigns.recalls, campaigns.updates), needTitles: Object.fromEntries(needs.map(n => [n.opportunity.id, n.title])) as Record<string, string>,
      badge: customerBadge({ summary, knownValuePaise: summary?.knownValuePaise ?? 0 }),
      script: callScript({ customer: name, cre, dealer: 'the service centre', vehicle: modelName ?? data.context?.vehicle.registration ?? 'vehicle', needs: scriptNeeds, slots: openSlots, occasion, risk: alerts.some(a => a.key === 'complaint'), campaigns: scriptCampaigns }),
      dates: keyDates({ serviceDue, contracts, personal, businessDate: data.businessDate }),
      channels: channelStates(data.permissions, preference, { mobile: primary?.mobile ?? null, email: primary?.email ?? null }, demo),
      complaints, advice: data.commercial.advice.filter(a => a.fulfilmentStatus === 'OPEN' && (!data.selectedVehicleId || a.vehicleId === data.selectedVehicleId)),
      stale: !!requestedOpportunity && !data.opportunities.some(o => o.id === requestedOpportunity && o.vehicleId === data.selectedVehicleId),
    };
  }, [data, ids, off, products, vehicles, customerId, operations, actorId, openSlots, requestedOpportunity]);

  // AI script in another language: billable, so it runs only on a language click; the result replaces the script in place.
  const aiKey = JSON.stringify([scope, ids, off]), currentAi = aiScript?.key === aiKey ? aiScript : null;
  useEffect(() => { aiRequest.current?.abort(); }, [aiKey]);
  async function writeIn(language: string) {
    if (!data || !operations || !actorId || !view) return;
    const lang = AI_LANGUAGES.find(l => l === language); if (!lang || lang === 'English') return;
    aiRequest.current?.abort(); const controller = new AbortController(); aiRequest.current = controller;
    setAiScript({ key: aiKey, language: lang, text: '', pending: true, error: '' });
    const recall = view.scriptCampaigns.recalls[0], update = view.scriptCampaigns.updates[0];
    const objective = ['Phone call script for the CRE to read out.', recall ? `Open the call with the free ${recall.severity === 'safety-critical' ? 'safety ' : ''}recall ${recall.code} (${recall.name}).` : '', update ? `Mention the free ${update.ecuType} software update.` : ''].filter(Boolean).join(' ').slice(0, 200);
    try {
      const result = await generateAi({ dealerId: operations.dealerId, outletId: operations.outletId, mode: 'planning', actorId, customerId: data.customer.id, vehicleId: data.selectedVehicleId, opportunityIds: view.scriptIds,
        objective, language: lang, channel: 'call', purpose: 'service', classification: internal ? 'internal_review' : 'outbound', response: '', question: '', recentContext: [] }, controller.signal);
      if (controller.signal.aborted) return;
      const text = (result.proposal?.communicationDraft ?? '').trim();
      setAiScript({ key: aiKey, language: lang, text, pending: false, error: text ? '' : (result.message || 'AI could not write the script right now.') });
    } catch (failure) { if (!controller.signal.aborted) setAiScript({ key: aiKey, language: lang, text: '', pending: false, error: failure instanceof Error ? failure.message : 'AI could not write the script right now.' }); }
  }
  const aiBack = () => { aiRequest.current?.abort(); setAiScript(null); };

  const nameFor = (id: string) => creName(operations?.employees.find(e => e.id === id));
  const ownershipOk = !!data?.context?.ownership && data.context.ownership.customerId === data.customer.id;
  const followUpDisabled = !actorId ? 'Select your CRE profile first' : !ownershipOk ? 'Vehicle ownership is not verified yet' : '';
  const hasOpenCallback = !!currentActivity?.tasks.some(t => t.status === 'OPEN' && t.type === 'CALLBACK' && (!data || t.customerId === data.customer.id));
  const aiDisabled = !actorId ? 'Select your CRE profile first' : '';
  const bookDisabled = internal ? 'Internal review comes first, so booking is paused' : followUpDisabled;
  const evidence = data?.opportunities.find(o => o.id === evidenceId) ?? null, evidenceView = evidence && data ? opportunityView(evidence, data.businessDate, products, { ...data.commercial, summary: null }) : null;
  const backLabel = origin?.includes('/today') ? 'Today' : 'worklist';

  return <main className="sa-workspace sa-c360" aria-busy={!data && !error}>
    <div className="sa-c360-bar">
      <span className="sa-c360-bar-left"><GrowthBackLink /><Link to={origin ?? '/service-autopilot/customers'} className="sa-c360-back"><ArrowLeft size={15} aria-hidden="true" />Back to {backLabel}</Link></span>
      <span className="sa-c360-bar-right">
        <Tooltip title="Refresh customer" arrow><span><button type="button" className="sa-c360-icon" aria-label="Refresh customer" disabled={draftOpen} onClick={refresh}><RefreshCw size={15} /></button></span></Tooltip>
        {origin && <button type="button" className="btn btn--secondary sa-c360-next" disabled={!actorId || nextBusy || draftOpen} onClick={() => void advance()}>{nextBusy ? 'Finding next…' : 'Next customer'}<ArrowRight size={15} aria-hidden="true" /></button>}
      </span>
    </div>
    <ResultState loading={!data && !error} error={error} empty={false} retry={refresh} />
    {saved && <Alert severity="success" className="sa-c360-toast" action={<span>{origin && <Button size="small" disabled={nextBusy || draftOpen} onClick={() => void advance()}>Next customer</Button>}<button type="button" className="sa-c360-icon" aria-label="Dismiss" onClick={() => setSaved(false)}><X size={14} /></button></span>}>Saved. The customer record is up to date.</Alert>}
    {nextMessage && <Alert severity="info" className="sa-c360-toast">{nextMessage}</Alert>}
    {data && view && <div className="sa-c360-grid">
      <CustomerProfileRail data={data} badge={view.badge} modelName={view.modelName} vehicleIndex={view.vehicleIndex} switchDisabled={draftOpen}
        onVehicle={step => { const list = data.portfolio; if (list.length > 1) switchVehicle(list[(view.vehicleIndex + step + list.length) % list.length]!.vehicle.id); }}
        onOpenHistory={() => jumpRail('history')} />
      <CustomerWorkPanel campaignAlerts={view.campaignChips} onCampaign={(kind, anchor) => setCampaign({ kind, anchor })} alerts={view.alerts} onAlert={alert => { if (alert.target) jumpRail(alert.target); }}
        stage={leadStage(currentActivity, data.opportunities, data.selectedVehicleId)} dnd={view.preference} dndBy={view.preference ? nameFor(view.preference.recordedBy) : ''} dndDisabled={!actorId || draftOpen} onDnd={() => setPanel('dnd')}
        script={view.script} language={languageLabel(data.customer.preferredLanguage)} languages={AI_LANGUAGES} aiDisabled={aiDisabled} aiScript={currentAi} onAiLanguage={language => void writeIn(language)} onAiBack={aiBack}
        campaignWork={view.work} workOff={off} onWorkToggle={(id, on) => setWorkOff({ key: scope, ids: on ? off.filter(value => value !== id) : [...new Set([...off, id])] })}
        needs={view.needs} selected={ids} selectionDisabled={draftOpen} onToggle={toggle} onEvidence={id => { setEvidenceId(id); setPanel('evidence'); }}
        businessDate={data.businessDate} staleRequest={view.stale} keyDates={view.dates} contracts={view.contracts} onRenew={addAndScroll} />
      <CustomerActionRail data={data} activity={currentActivity} activityError={activityError} channels={view.channels} mobile={view.primary?.mobile ?? null} email={view.primary?.email ?? null}
        language={languageLabel(data.customer.preferredLanguage)} nameFor={nameFor} followUpLabel={internal ? 'Internal review' : 'Log call'} followUpDisabled={followUpDisabled} bookDisabled={bookDisabled}
        onFollowUp={() => setPanel('log')} onBook={() => setPanel('book')} open={railOpen} onOpen={openRail}
        complaints={view.complaints} advice={view.advice} notes={customerNotes(currentActivity)} onChanged={refresh}
        historyPage={page} onHistoryPage={value => { const next = new URLSearchParams(params); next.set('historyPage', String(value)); setParams(next); }} />
    </div>}

    {data && view && <LogCallDrawer open={panel === 'log'} onClose={() => { if (!pending) setPanel(null); }} onSaved={onSaved} data={data} selectedIds={ids} needTitles={view.needTitles}
      internalReview={internal} openCallback={hasOpenCallback} onBook={() => { setSaved(true); refresh(); setPanel(internal ? null : 'book'); }} onWrongNumber={() => setPanel('dnd')} onPending={setPending} />}
    {data && <BookAppointmentDialog open={panel === 'book' && !internal} onClose={() => { setPanel(null); dropDeepLink(); }} onSaved={onSaved} data={data} selectedIds={ids}
      initialSlot={params.get('bookSlot') ?? undefined} initialDate={params.get('bookDate') ?? undefined}
      existingAppointment={activeAppointment(currentActivity, data.selectedVehicleId)} doNotDisturb={!!data.customer.contactPreference?.doNotDisturb} onChanged={refresh}
      extraWork={view?.work.filter(w => !off.includes(w.id)) ?? []} openCallback={hasOpenCallback} />}
    {data && view && <CampaignPopover kind={campaign?.kind ?? null} anchorEl={campaign?.anchor ?? null} recalls={view.campaigns.recalls} updates={view.campaigns.updates} onClose={() => setCampaign(null)}
      bookDisabled={bookDisabled} onBook={() => { setCampaign(null); setWorkOff({ key: scope, ids: off.filter(id => !id.startsWith(`${campaign?.kind}:`)) }); setPanel('book'); }} />}
    {data && <DoNotDisturbDialog open={panel === 'dnd'} onClose={() => setPanel(null)} customerId={data.customer.id} customerName={view?.name ?? ''} actorId={actorId}
      current={data.customer.contactPreference ?? null} onSaved={() => { setPanel(null); refresh(); }} />}
    {evidence && evidenceView && panel === 'evidence' && <AppDrawer open onClose={() => setPanel(null)} width={480}>
      <section className="sa-c360-drawer" aria-label="Need details">
        <header><h2>{evidenceView.title}</h2><button type="button" className="sa-c360-icon" aria-label="Close" onClick={() => setPanel(null)}><X size={16} /></button></header>
        <p>{cleanBusinessText(evidenceView.reason)}</p>
        <dl className="sa-c360-facts">
          {([['Urgency', evidenceView.urgency], ['Due', evidenceView.deadline], ['Value', evidenceView.value === 'Unavailable' ? 'Not priced yet' : evidenceView.value], ['Status', evidenceView.status], ['Contact', evidenceView.permission], ['Next step', evidenceView.action]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {evidence.missingInformation.length > 0 && <><h3>Still missing</h3><ul className="sa-c360-list">{evidence.missingInformation.map(item => <li key={item}>{cleanBusinessText(item.replace(/_/g, ' '))}</li>)}</ul></>}
        {evidence.evidence.length > 0 && <details><summary>Source records ({evidence.evidence.length})</summary><ul className="sa-c360-list sa-c360-muted">{evidence.evidence.map(item => <li key={item}>{cleanBusinessText(item.replace(/[:_-]+/g, ' '))}</li>)}</ul></details>}
      </section>
    </AppDrawer>}
  </main>;
}
