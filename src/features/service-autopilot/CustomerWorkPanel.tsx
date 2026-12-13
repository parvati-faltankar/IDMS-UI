import { useState } from 'react';
import { Tooltip } from '@mui/material';
import { AlertTriangle, BellOff, CalendarClock, ChevronDown, Copy, Info, Loader2, Settings, ShieldAlert, Sparkles } from 'lucide-react';
import type { ContactPreference, UnifiedOpportunity } from '../../../packages/service-autopilot-contracts/src/index';
import { inr } from './businessPresentation';
import { relativeDue } from './OpportunityPresentation';
import { dndReasonLabel, type WorkItem } from './customerDialogs.types';
import { LEAD_STEPS, daysLabel, scriptText, shortDate, type CampaignAlert, type ContractCard, type CustomerAlert, type KeyDate, type ScriptBlock } from './customerPresentation';

// "Due now"/"Upcoming" already show as the relative due label; only exceptions get a pill.
const QUIET_URGENCY = new Set(['Due now', 'Upcoming']);
export const needValue = (n: Pick<NeedView, 'opportunity' | 'value'>) => {
  const free = n.opportunity.opportunityType === 'SERVICE' && n.opportunity.serviceType === 'FREE';
  if (free && !n.opportunity.estimatedValuePaise) return 'Free';
  return n.value === 'Unavailable' ? '—' : n.value;
};
export type NeedView = { opportunity: UnifiedOpportunity; title: string; reason: string; urgency: string; internal: boolean; value: string; due: string | null };

export type AiScript = { language: string; text: string; pending: boolean; error: string };
export type WorkPanelProps = {
  campaignAlerts: CampaignAlert[];
  onCampaign: (kind: CampaignAlert['key'], anchor: HTMLElement) => void;
  alerts: CustomerAlert[];
  onAlert: (alert: CustomerAlert) => void;
  stage: number;
  dnd: ContactPreference | null;
  dndBy: string;
  dndDisabled: boolean;
  onDnd: () => void;
  script: ScriptBlock[];
  /** Customer's preferred language label ("Hindi"); '' when unknown. */
  language: string;
  /** Languages the AI can write in. */
  languages: readonly string[];
  aiDisabled: string;
  aiScript: AiScript | null;
  onAiLanguage: (language: string) => void;
  onAiBack: () => void;
  campaignWork: WorkItem[];
  workOff: string[];
  onWorkToggle: (id: string, on: boolean) => void;
  needs: NeedView[];
  selected: string[];
  selectionDisabled: boolean;
  onToggle: (id: string, on: boolean) => void;
  onEvidence: (id: string) => void;
  businessDate: string;
  staleRequest: boolean;
  keyDates: KeyDate[];
  contracts: ContractCard[];
  onRenew: (opportunityId: string) => void;
};

function Segments({ line }: { line: ScriptBlock['lines'][number] }) {
  return <>{line.map((s, i) => typeof s === 'string' ? <span key={i}>{s}</span> : <mark key={i}>{s.v}</mark>)}</>;
}

export default function CustomerWorkPanel(props: WorkPanelProps) {
  const { campaignAlerts, onCampaign, alerts, onAlert, stage, dnd, dndBy, dndDisabled, onDnd, script, language, languages, aiDisabled, aiScript, onAiLanguage, onAiBack,
    campaignWork, workOff, onWorkToggle, needs, selected, selectionDisabled, onToggle, onEvidence, businessDate, staleRequest, keyDates, contracts, onRenew } = props;
  const [tab, setTab] = useState<'active' | 'expired'>('active'), [copied, setCopied] = useState(false);
  const dndOn = !!dnd?.doNotDisturb;
  const active = contracts.filter(c => c.state === 'active' || c.state === 'pending'), expired = contracts.filter(c => c.state === 'expired' || c.state === 'cancelled');
  const shown = tab === 'active' ? active : expired;
  const expiring = active.some(c => c.daysLeft !== null && c.daysLeft <= 60);
  const [comingOpen, setComingOpen] = useState<boolean | null>(null), coming = comingOpen ?? (keyDates.length > 0 || expiring);
  const showingAi = !!aiScript && !aiScript.pending && !aiScript.error && !!aiScript.text;
  const copy = () => { void navigator.clipboard?.writeText(showingAi ? aiScript!.text : scriptText(script)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => undefined); };
  const chosenNeeds = selected.length, chosenWork = campaignWork.filter(w => !workOff.includes(w.id)).length;
  return <section className="sa-c360-work" aria-label="Call workspace">
    <section className={`sa-c360-card sa-c360-status ${dndOn ? 'is-dnd' : ''}`} aria-label="Lead stage and alerts">
      <div className="sa-c360-status-row">
        <ol className="sa-c360-steps" aria-label="Lead stage">{LEAD_STEPS.map((step, i) => <li key={step} className={i < stage ? 'is-done' : i === stage ? 'is-current' : ''} aria-current={i === stage ? 'step' : undefined}>{step}</li>)}</ol>
        <Tooltip title={dndDisabled ? 'Select your CRE profile first' : dndOn ? 'Allow contact again' : 'Stop all outbound contact'} arrow>
          <span><button type="button" role="switch" aria-checked={dndOn} className={`sa-c360-dnd ${dndOn ? 'is-on' : ''}`} disabled={dndDisabled} onClick={onDnd}><BellOff size={14} aria-hidden="true" />Do not disturb<span className="sa-c360-dnd-track" aria-hidden="true"><span /></span></button></span>
        </Tooltip>
      </div>
      {(campaignAlerts.length > 0 || alerts.length > 0) && <div className="sa-c360-alerts" role="note" aria-label="Before you call">
        {campaignAlerts.map(a => <button type="button" key={a.key} className={`sa-c360-alert sa-c360-alert--${a.tone}`} aria-haspopup="dialog" onClick={e => onCampaign(a.key, e.currentTarget)}>
          {a.key === 'recall' ? <ShieldAlert size={13} aria-hidden="true" /> : <Settings size={13} aria-hidden="true" />}{a.label}</button>)}
        {alerts.map(a => <button type="button" key={a.key} className={`sa-c360-alert sa-c360-alert--${a.tone}`} disabled={!a.target} onClick={() => onAlert(a)}><AlertTriangle size={13} aria-hidden="true" />{a.label}</button>)}
      </div>}
      {dndOn && <p className="sa-c360-dnd-note"><BellOff size={14} aria-hidden="true" /><strong>Do not disturb</strong> · {dndReasonLabel(dnd!.reason)}{dnd!.remark ? ` · “${dnd!.remark}”` : ''} · by {dndBy}, {shortDate(dnd!.recordedAt)}</p>}
    </section>

    <section className="sa-c360-card sa-c360-needs" aria-label="Why we are calling">
      <header className="sa-c360-card-head"><h2>Why we’re calling <span className="sa-c360-count">{needs.length + campaignWork.length}</span></h2><span className="sa-c360-muted">{chosenNeeds + chosenWork} in the script</span></header>
      {staleRequest && <p className="sa-c360-warn" role="alert">The need you opened is no longer open for this vehicle. Review the current ones below.</p>}
      {!needs.length && !campaignWork.length && <p className="sa-c360-muted">No open needs for this vehicle.</p>}
      <ul className="sa-c360-need-list">
        {campaignWork.map(w => { const on = !workOff.includes(w.id); return <li key={w.id} className={`sa-c360-need sa-c360-need--${w.kind} ${on ? 'is-selected' : ''}`}>
          <label><input type="checkbox" disabled={selectionDisabled} checked={on} onChange={e => onWorkToggle(w.id, e.target.checked)} />
            {w.kind === 'recall' ? <ShieldAlert size={14} className="sa-c360-need-icon" aria-hidden="true" /> : <Settings size={14} className="sa-c360-need-icon" aria-hidden="true" />}
            <span className="sa-c360-need-title">{w.label}</span></label>
          <span className="sa-c360-need-meta"><span className={`sa-c360-pill sa-c360-pill--${w.kind === 'recall' ? 'danger' : 'ok'}`}>{w.kind === 'recall' ? 'Recall' : 'Software'}</span><strong>Free</strong></span>
        </li>; })}
        {needs.map(n => {
          const due = relativeDue(n.due, businessDate), on = selected.includes(n.opportunity.id);
          return <li key={n.opportunity.id} id={`need-${n.opportunity.id}`} className={`sa-c360-need ${on ? 'is-selected' : ''}`}>
            <label><input type="checkbox" disabled={selectionDisabled} checked={on} onChange={e => onToggle(n.opportunity.id, e.target.checked)} />
              <Tooltip title={n.reason} arrow placement="top-start"><span className="sa-c360-need-title">{n.title}</span></Tooltip></label>
            <span className="sa-c360-need-meta">
              {!QUIET_URGENCY.has(n.urgency) && <span className={`sa-c360-pill sa-c360-pill--${n.internal ? 'danger' : n.urgency === 'Overdue' ? 'warn' : 'muted'}`}>{n.urgency}</span>}
              {n.due && <span className={`sa-opp-due ${due.tone ? `is-${due.tone}` : ''}`}>{due.label}</span>}
              <strong>{needValue(n)}</strong>
              <Tooltip title="Why this need" arrow><button type="button" className="sa-c360-icon" aria-label={`Details for ${n.title}`} onClick={() => onEvidence(n.opportunity.id)}><Info size={14} /></button></Tooltip>
            </span>
          </li>;
        })}
      </ul>
    </section>

    <section className="sa-c360-card sa-c360-script" aria-label="Call script">
      <header className="sa-c360-script-head"><h2><Sparkles size={16} aria-hidden="true" />Call script</h2>
        <span className="sa-c360-lang" role="group" aria-label="Script language">
          {['English', ...languages.filter(l => l !== 'English')].map(l => { const current = (aiScript?.language ?? 'English') === l, preferred = l === language;
            return <Tooltip key={l} title={l === 'English' ? 'Rules-based script · free' : aiDisabled || `Write this script in ${l} with AI · runs only when you click`} arrow>
              <span><button type="button" className={`sa-c360-lang-chip ${current ? 'is-on' : ''}`} aria-pressed={current} disabled={l !== 'English' && (!!aiDisabled || !!aiScript?.pending)}
                onClick={() => { if (l === 'English') onAiBack(); else onAiLanguage(l); }}>{l}{preferred && <small>prefers</small>}</button></span>
            </Tooltip>; })}
        </span>
        <Tooltip title={copied ? 'Copied' : 'Copy script'} arrow><button type="button" className="sa-c360-icon" aria-label="Copy script" onClick={copy}><Copy size={14} /></button></Tooltip>
      </header>
      {aiScript?.pending && <p className="sa-c360-ai-state" role="status"><Loader2 size={14} className="sa-c360-spin" aria-hidden="true" />Writing in {aiScript.language}…</p>}
      {aiScript?.error && <p className="sa-c360-warn" role="alert">{aiScript.error} <button type="button" className="sa-c360-link" onClick={onAiBack}>Use the English script</button></p>}
      {showingAi ? <div className="sa-c360-script-body sa-c360-script-ai" lang={aiScript!.language === 'Hindi' ? 'hi' : aiScript!.language === 'Marathi' ? 'mr' : 'en'}>{aiScript!.text.split(/\n+/).filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}</div>
        : <div className="sa-c360-script-body">{script.map(block => <div key={block.title} className={`sa-c360-script-block ${block.title === 'Safety first' ? 'is-safety' : ''}`}><h3>{block.title}</h3>{block.lines.map((line, i) => <p key={i}><Segments line={line} /></p>)}</div>)}</div>}
      <small className="sa-c360-muted sa-c360-provenance">{showingAi ? <>AI draft in {aiScript!.language} · check it before reading it out · <button type="button" className="sa-c360-link" onClick={onAiBack}>Back to English</button></> : 'Built from the items ticked above · edit freely while you talk'}</small>
    </section>

    {(keyDates.length > 0 || contracts.length > 0) && <section className={`sa-c360-card sa-c360-coming ${coming ? 'is-open' : ''}`} aria-label="Coming up and contracts">
      <button type="button" className="sa-c360-coming-head" aria-expanded={coming} onClick={() => setComingOpen(!coming)}>
        <h2>Coming up & contracts</h2>
        <span className="sa-c360-muted">{[keyDates.length ? `${keyDates.length} date${keyDates.length > 1 ? 's' : ''} soon` : '', contracts.length ? `${active.length} active · ${expired.length} expired` : ''].filter(Boolean).join(' · ')}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {coming && <>
        {keyDates.length > 0 && <div className="sa-c360-dates" aria-label="Key dates">{keyDates.map(d => <div key={d.key} className={`sa-c360-date sa-c360-date--${d.tone}`}>
          <span><CalendarClock size={14} aria-hidden="true" />{d.label}</span><strong>{daysLabel(d.days)}</strong><small>{shortDate(d.date, d.key === 'service' || d.key === 'cover')}</small>
        </div>)}</div>}
        {contracts.length > 0 && <div className="sa-c360-contracts">
          <span className="sa-c360-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'active'} onClick={() => setTab('active')}>Active <span>{active.length}</span></button>
            <button type="button" role="tab" aria-selected={tab === 'expired'} onClick={() => setTab('expired')}>Expired <span>{expired.length}</span></button>
          </span>
          {!shown.length ? <p className="sa-c360-muted">{tab === 'active' ? 'No active contracts.' : 'No expired contracts.'}</p>
            : <div className="sa-c360-contract-grid">{shown.map(c => <article key={c.id} className="sa-c360-contract">
              <header><small>#{c.number}</small><span className={`sa-c360-pill sa-c360-pill--${c.state === 'active' ? 'ok' : c.state === 'pending' ? 'info' : 'muted'}`}>{c.state === 'active' ? 'Active' : c.state === 'pending' ? 'Starts soon' : c.state === 'expired' ? 'Expired' : 'Cancelled'}</span></header>
              <h3>{c.name}</h3>
              <dl><div><dt>From</dt><dd>{shortDate(c.from)}</dd></div><div><dt>Till</dt><dd>{shortDate(c.till)}{c.daysLeft !== null && c.daysLeft <= 60 && <em className="sa-c360-late">Ends in {c.daysLeft} days</em>}</dd></div></dl>
              <footer><span>{c.amountPaise !== null ? <><strong>{inr(c.amountPaise)}</strong><small>incl. taxes</small></> : <small className="sa-c360-muted">Amount not recorded</small>}</span>
                {c.renewalOpportunityId && <button type="button" className="btn btn--primary sa-c360-renew" disabled={selectionDisabled} onClick={() => onRenew(c.renewalOpportunityId!)}>Renew</button>}</footer>
            </article>)}</div>}
        </div>}
      </>}
    </section>}
  </section>;
}
