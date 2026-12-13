import { Tooltip } from '@mui/material';
import { ChevronLeft, ChevronRight, Frown, Info, Meh, Phone, Smile } from 'lucide-react';
import type { Customer360 } from '../../../packages/service-autopilot-contracts/src/index';
import { contactLabel, customerName } from './businessPresentation';
import { type Badge } from './OpportunityPresentation';
import { languageLabel } from './TodayWorklist';
import { initials, latestFeedback, npsTone, personalRows, shortDate, type NpsTone } from './customerPresentation';

const FACE: Record<NpsTone, typeof Smile> = { promoter: Smile, passive: Meh, detractor: Frown };
export function NpsFace({ score, date }: { score: number; date?: string }) {
  const tone = npsTone(score), Icon = FACE[tone];
  return <Tooltip title={`NPS ${score}/10${date ? ` · ${shortDate(date)}` : ''}`} arrow><span className={`sa-c360-nps sa-c360-nps--${tone}`} aria-label={`NPS ${score} out of 10`}><Icon size={18} aria-hidden="true" /></span></Tooltip>;
}
const telHref = (mobile: string) => `tel:${mobile.replace(/[^\d+]/g, '')}`;
const callable = (mobile: string | null | undefined) => !!mobile && !/DEMO|TEST|SYNTHETIC/i.test(mobile);

export type ProfileRailProps = {
  data: Customer360;
  badge: Badge | null;
  modelName: string | null;
  vehicleIndex: number;
  switchDisabled: boolean;
  onVehicle: (step: -1 | 1) => void;
  onOpenHistory: () => void;
};

export default function CustomerProfileRail({ data, badge, modelName, vehicleIndex, switchDisabled, onVehicle, onOpenHistory }: ProfileRailProps) {
  const name = customerName(data.customer.displayName), primary = data.contacts.find(c => c.primary) ?? data.contacts[0];
  const personal = data.customer.personal ?? null, vehicle = data.context?.vehicle ?? data.portfolio[vehicleIndex]?.vehicle ?? null;
  const reading = [...(data.context?.readings ?? [])].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
  const address = data.addresses[0];
  const demoText = (v: string | null | undefined) => !v || /\.invalid$|service-demo|fictional|demo city/i.test(v) ? null : v;
  const rows = personalRows(personal, data.businessDate, { email: demoText(primary?.email), secondMobile: primary?.alternateMobile && callable(primary.alternateMobile) ? primary.alternateMobile : null, city: address ? demoText([address.locality, address.city].filter(Boolean).join(', ')) : null });
  const feedback = latestFeedback(personal?.feedback);
  const count = data.portfolio.length;
  return <aside className="sa-c360-rail sa-c360-profile" aria-label="Customer profile">
    <section className="sa-c360-card sa-c360-identity">
      {badge && <Tooltip title={badge.reason} arrow><span className={`sa-opp-badge sa-opp-badge--${badge.kind} sa-c360-identity-badge`}>{badge.label}</span></Tooltip>}
      <span className="sa-c360-avatar" aria-hidden="true">{initials(name)}</span>
      <h1>{name}</h1>
      {data.customer.externalReference && !/^(SYN|DEMO)/i.test(data.customer.externalReference) && <small className="sa-c360-muted">Customer ID {data.customer.externalReference}</small>}
      {primary?.mobile && (callable(primary.mobile)
        ? <a className="sa-c360-phone" href={telHref(primary.mobile)}><Phone size={14} aria-hidden="true" />{primary.mobile}</a>
        : <span className="sa-c360-phone is-muted"><Phone size={14} aria-hidden="true" />{contactLabel(primary.mobile)}</span>)}
      <div className="sa-c360-chips">
        {data.customer.preferredLanguage && <span className="sa-c360-chip">{languageLabel(data.customer.preferredLanguage)}</span>}
        {data.customer.preferredContactTime && <span className="sa-c360-chip">Best time · {data.customer.preferredContactTime.replace(/\s*Asia\/Kolkata/i, '').replace(/-/g, '–')}</span>}
      </div>
    </section>

    <section className="sa-c360-card" aria-label="Vehicle details">
      <header className="sa-c360-card-head"><h2>Vehicle</h2>
        {count > 1 && <span className="sa-c360-switch"><button type="button" aria-label="Previous vehicle" disabled={switchDisabled} onClick={() => onVehicle(-1)}><ChevronLeft size={16} /></button><small>{vehicleIndex + 1}/{count}</small><button type="button" aria-label="Next vehicle" disabled={switchDisabled} onClick={() => onVehicle(1)}><ChevronRight size={16} /></button></span>}
      </header>
      {vehicle ? <dl className="sa-c360-facts">
        <div><dt>Registration</dt><dd className="sa-c360-strong">{vehicle.registration ?? '—'}</dd></div>
        {modelName && <div><dt>Model</dt><dd>{modelName}</dd></div>}
        {vehicle.modelYear && <div><dt>Model year</dt><dd>{vehicle.modelYear}</dd></div>}
        {vehicle.purchaseDate && <div><dt>Purchased</dt><dd>{shortDate(vehicle.purchaseDate)}</dd></div>}
        {reading && <div><dt>Last odometer</dt><dd>{reading.km.toLocaleString('en-IN')} km</dd></div>}
      </dl> : <p className="sa-c360-muted">No verified vehicle yet.</p>}
      {data.history.total > 0 && <button type="button" className="sa-c360-link" onClick={onOpenHistory}>Service history ({data.history.total})</button>}
    </section>

    {rows.length > 0 && <section className="sa-c360-card" aria-label="Customer details"><h2>Customer details</h2>
      <dl className="sa-c360-facts">{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
    </section>}

    {feedback.length > 0 && <section className="sa-c360-card sa-c360-nps-row" aria-label="NPS score">
      <h2>NPS <Tooltip title="Latest visit on the left" arrow><Info size={13} className="sa-c360-info" aria-label="Latest visit on the left" /></Tooltip></h2>
      <span className="sa-c360-faces">{feedback.map(f => <NpsFace key={`${f.date}-${f.jobCardNumber ?? ''}`} score={f.score} date={f.date} />)}</span>
    </section>}

    {(personal?.relations.length ?? 0) > 0 && <section className="sa-c360-card" aria-label="Relations"><h2>Relations</h2>
      <ul className="sa-c360-relations">{personal!.relations.map(r => <li key={`${r.name}-${r.label}`}>
        <span><strong>{r.name}</strong> <em>{r.label}</em></span>
        {r.mobile && (callable(r.mobile) ? <a href={telHref(r.mobile)}>{r.mobile}</a> : <small className="sa-c360-muted">{contactLabel(r.mobile)}</small>)}
      </li>)}</ul>
    </section>}
  </aside>;
}
