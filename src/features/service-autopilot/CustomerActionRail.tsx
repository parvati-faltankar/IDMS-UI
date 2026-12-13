import type { ReactNode } from 'react';
import { Tooltip } from '@mui/material';
import { CalendarPlus, ChevronDown, Mail, MessageCircle, MessageSquare, Phone, Plus, StickyNote } from 'lucide-react';
import type { ActivityResult, Complaint, Customer360, FutureAdvice, Interaction } from '../../../packages/service-autopilot-contracts/src/index';
import { cleanBusinessText, inr } from './businessPresentation';
import { businessLabel } from './WorkspacePresentation';
import { RecordActions } from './OperationalActivity';
import { NpsFace } from './CustomerProfileRail';
import { channelHref, shortDate, type ChannelState, type NoteItem } from './customerPresentation';

export type RailSection = 'complaints' | 'advice' | 'activity' | 'history' | 'notes';
const ICON = { call: Phone, sms: MessageSquare, whatsapp: MessageCircle, email: Mail } as const;
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
const dateIst = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });

function Accordion({ id, title, count, tone, open, onToggle, children }: { id: RailSection; title: string; count: number; tone?: 'danger' | 'warn' | 'info'; open: boolean; onToggle: (id: RailSection) => void; children: ReactNode }) {
  return <section className={`sa-c360-acc ${open ? 'is-open' : ''}`} id={`sa-c360-${id}`}>
    <button type="button" className="sa-c360-acc-head" aria-expanded={open} aria-controls={`sa-c360-${id}-body`} onClick={() => onToggle(id)}>
      <span>{title} <span className={`sa-c360-count ${tone ? `sa-c360-count--${tone}` : ''}`}>{count}</span></span>
      <span className="sa-c360-muted">{open ? 'Close' : 'View'} <ChevronDown size={14} aria-hidden="true" /></span>
    </button>
    {open && <div className="sa-c360-acc-body" id={`sa-c360-${id}-body`}>{children}</div>}
  </section>;
}

export type ActionRailProps = {
  data: Customer360;
  activity: ActivityResult | null;
  activityError: string;
  channels: ChannelState[];
  mobile: string | null;
  email: string | null;
  language: string;
  nameFor: (employeeId: string) => string;
  followUpLabel: string;
  followUpDisabled: string;
  bookDisabled: string;
  onFollowUp: () => void;
  onBook: () => void;
  open: RailSection | null;
  onOpen: (section: RailSection) => void;
  complaints: Complaint[];
  advice: FutureAdvice[];
  notes: NoteItem[];
  onChanged: () => void;
  historyPage: number;
  onHistoryPage: (page: number) => void;
};

function interactionLine(i: Interaction) {
  return `${businessLabel(i.channel)} · ${businessLabel(i.status)}${i.response ? ` · ${i.response}` : ''}`;
}

export default function CustomerActionRail(p: ActionRailProps) {
  const next = p.activity?.nextCommitment ?? null;
  const appointments = [...(p.activity?.appointments ?? [])].sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const tasks = [...(p.activity?.tasks ?? [])].sort((a, b) => b.dueAt.localeCompare(a.dueAt));
  const interactions = p.activity?.interactions ?? [];
  const pastCount = appointments.length + tasks.length + interactions.length;
  const feedbackByJob = new Map((p.data.customer.personal?.feedback ?? []).filter(f => f.jobCardNumber).map(f => [f.jobCardNumber!, f]));
  const openComplaints = p.complaints.filter(c => c.status !== 'RESOLVED').length;
  return <aside className="sa-c360-rail sa-c360-actions" aria-label="Customer actions">
    <section className="sa-c360-card sa-c360-follow">
      {next ? <><h2>Next follow-up</h2><dl className="sa-c360-follow-box"><div><dt>Date</dt><dd>{dateIst(next.dueAt)}</dd></div><div><dt>Time</dt><dd>{time(next.dueAt)}</dd></div><div><dt>Language</dt><dd>{p.language || '—'}</dd></div></dl></>
        : <h2>Contact{p.language ? <small className="sa-c360-muted"> · prefers {p.language}</small> : null}</h2>}
      <div className="sa-c360-channels" aria-label="Contact channels">{p.channels.map(c => {
        const Icon = ICON[c.channel as keyof typeof ICON], target = c.channel === 'email' ? p.email : p.mobile;
        const body = <><span className="sa-c360-channel-icon"><Icon size={16} aria-hidden="true" /></span><small>{c.label}</small></>;
        return <Tooltip key={c.channel} title={c.allowed ? `${c.label} ${target}` : c.reason} arrow>
          {c.allowed && target ? <a className="sa-c360-channel" href={channelHref(c.channel, target)} target={c.channel === 'whatsapp' ? '_blank' : undefined} rel="noreferrer">{body}</a>
            : <span className="sa-c360-channel is-off" aria-disabled="true" aria-label={`${c.label} unavailable: ${c.reason}`}>{body}</span>}
        </Tooltip>;
      })}</div>
      <div className="sa-c360-cta">
        <Tooltip title={p.followUpDisabled} arrow><span><button type="button" className="btn btn--secondary" disabled={!!p.followUpDisabled} onClick={p.onFollowUp}><Plus size={14} aria-hidden="true" />{p.followUpLabel}</button></span></Tooltip>
        <Tooltip title={p.bookDisabled} arrow><span><button type="button" className="btn btn--primary" disabled={!!p.bookDisabled} onClick={p.onBook}><CalendarPlus size={14} aria-hidden="true" />Book appt.</button></span></Tooltip>
      </div>
    </section>

    <div className="sa-c360-card sa-c360-acc-group">
      {p.activityError && <p className="sa-c360-warn">{/pagination|409|too many/i.test(p.activityError) ? 'This customer has a long history. Open the Calendar to see all of it.' : p.activityError}</p>}
      <Accordion id="complaints" title="Complaints" count={p.complaints.length} tone={openComplaints ? 'danger' : undefined} open={p.open === 'complaints'} onToggle={p.onOpen}>
        {!p.complaints.length ? <p className="sa-c360-muted">No complaints on record.</p> : p.complaints.map(c => <article key={c.id} className={`sa-c360-item sa-c360-item--${c.status === 'RESOLVED' ? 'muted' : 'danger'}`}>
          <header><strong>{businessLabel(c.category)}</strong><small>{shortDate(c.raisedOn)}</small><span className={`sa-c360-pill sa-c360-pill--${c.status === 'RESOLVED' ? 'ok' : 'danger'}`}>{businessLabel(c.status)}</span></header>
          <p className="sa-c360-clamp">{cleanBusinessText(c.description)}</p>
        </article>)}
      </Accordion>
      <Accordion id="advice" title="Future advice" count={p.advice.length} tone={p.advice.length ? 'warn' : undefined} open={p.open === 'advice'} onToggle={p.onOpen}>
        {!p.advice.length ? <p className="sa-c360-muted">No open advice from past visits.</p> : p.advice.map(a => <article key={a.id} className="sa-c360-item sa-c360-item--warn">
          <header><strong>{cleanBusinessText(a.component)}</strong><small>{shortDate(a.recordedAt)}</small>{a.quotationPaise !== null && <span className="sa-c360-pill sa-c360-pill--muted">{inr(a.quotationPaise)}</span>}</header>
          <p className="sa-c360-clamp">{cleanBusinessText(a.recommendation)}</p>
          {(a.reviewDate || a.reviewKm) && <small className="sa-c360-muted">Review {[a.reviewDate ? shortDate(a.reviewDate) : '', a.reviewKm ? `${a.reviewKm.toLocaleString('en-IN')} km` : ''].filter(Boolean).join(' or ')}</small>}
        </article>)}
      </Accordion>
      <Accordion id="activity" title="Past activities" count={pastCount} tone="info" open={p.open === 'activity'} onToggle={p.onOpen}>
        {!p.activity && !p.activityError ? <p className="sa-c360-muted">Loading…</p> : !pastCount ? <p className="sa-c360-muted">No calls, callbacks or appointments yet.</p> : <>
          {appointments.map(a => <article key={a.id} className="sa-c360-item sa-c360-item--info">
            <header><small className="sa-c360-kicker">Appointment</small><span className="sa-c360-pill sa-c360-pill--muted">{businessLabel(a.status)}</span></header>
            <strong>{businessLabel(a.serviceType)} service · {dateIst(a.startsAt)}, {time(a.startsAt)}</strong>
            {a.concerns && <p className="sa-c360-clamp">{a.concerns}</p>}
            <RecordActions appointment={a} onChanged={p.onChanged} />
          </article>)}
          {tasks.map(t => <article key={t.id} className="sa-c360-item sa-c360-item--info">
            <header><small className="sa-c360-kicker">Callback</small><span className="sa-c360-pill sa-c360-pill--muted">{businessLabel(t.status)}</span></header>
            <strong>{dateIst(t.dueAt)}, {time(t.dueAt)} · {p.nameFor(t.assignedCreId)}</strong>
            {t.commitmentEvidence && <p className="sa-c360-clamp">{t.commitmentEvidence}</p>}
            <RecordActions task={t} onChanged={p.onChanged} />
          </article>)}
          {interactions.map(i => <article key={i.id} className="sa-c360-item sa-c360-item--info">
            <header><small className="sa-c360-kicker">Interaction</small><small>{dateIst(i.occurredAt)}</small></header>
            <p className="sa-c360-clamp">{interactionLine(i)}</p>
            <small className="sa-c360-muted">by {p.nameFor(i.actorId)}</small>
          </article>)}
        </>}
      </Accordion>
      <Accordion id="history" title="Service history" count={p.data.history.total} open={p.open === 'history'} onToggle={p.onOpen}>
        {!p.data.history.items.length ? <p className="sa-c360-muted">No service visits recorded.</p> : <>
          {p.data.history.items.map(h => { const f = feedbackByJob.get(h.jobCardNumber); return <article key={h.id} className="sa-c360-item">
            <header><strong>{shortDate(h.completedAt ?? h.openedAt)}</strong><small>{businessLabel(h.maintenanceType || h.category)}</small>{f && <NpsFace score={f.score} date={f.date} />}</header>
            <small className="sa-c360-muted">{[h.jobCardNumber, h.odometerKm !== null ? `${h.odometerKm.toLocaleString('en-IN')} km` : '', h.invoicePaise !== null ? inr(h.invoicePaise) : ''].filter(Boolean).join(' · ')}</small>
          </article>; })}
          {p.data.history.total > p.data.history.pageSize && <div className="sa-c360-pager">
            <button type="button" className="sa-c360-link" disabled={p.historyPage <= 1} onClick={() => p.onHistoryPage(p.historyPage - 1)}>Newer</button>
            <small>{p.historyPage} / {Math.ceil(p.data.history.total / p.data.history.pageSize)}</small>
            <button type="button" className="sa-c360-link" disabled={p.historyPage * p.data.history.pageSize >= p.data.history.total} onClick={() => p.onHistoryPage(p.historyPage + 1)}>Older</button>
          </div>}
        </>}
      </Accordion>
      <Accordion id="notes" title="Notes" count={p.notes.length} tone="info" open={p.open === 'notes'} onToggle={p.onOpen}>
        {!p.notes.length ? <p className="sa-c360-muted">No notes yet. Notes you add while recording a call appear here.</p> : p.notes.map(n => <article key={n.id} className="sa-c360-item sa-c360-item--info">
          <small className="sa-c360-kicker"><StickyNote size={12} aria-hidden="true" />{n.title}</small>
          <p className="sa-c360-clamp">{n.text}</p>
          <small className="sa-c360-muted">{dateIst(n.at)}, {time(n.at)} · by <span className="sa-c360-by">{p.nameFor(n.by)}</span></small>
        </article>)}
      </Accordion>
    </div>

  </aside>;
}
