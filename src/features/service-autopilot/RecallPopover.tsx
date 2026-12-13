import { Popover } from '@mui/material';
import { CalendarPlus, Settings, ShieldAlert, X } from 'lucide-react';
import type { VehicleRecall, VehicleSoftwareUpdate } from '../../../packages/service-autopilot-contracts/src/index';
import { recallHours, severityLabel, shortDate } from './customerPresentation';

const ACTION: Record<string, string> = { replace: 'Replace', inspect: 'Inspect', repair: 'Repair' };

export type CampaignPopoverProps = {
  kind: 'recall' | 'software' | null;
  anchorEl: HTMLElement | null;
  recalls: VehicleRecall[];
  updates: VehicleSoftwareUpdate[];
  onClose: () => void;
  /** Opens booking with this work already listed. */
  onBook: () => void;
  bookDisabled: string;
};

/** Recall / ECU update details, modelled on the job card alert popovers: what, how serious, what parts and labour. */
export default function CampaignPopover({ kind, anchorEl, recalls, updates, onClose, onBook, bookDisabled }: CampaignPopoverProps) {
  const open = !!kind && !!anchorEl;
  return <Popover open={open} anchorEl={anchorEl} onClose={onClose} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    slotProps={{ paper: { className: 'sa-c360-pop', role: 'dialog', 'aria-label': kind === 'recall' ? 'Recall details' : 'Software update details' } }}>
    <header className={`sa-c360-pop-head sa-c360-pop-head--${kind === 'recall' ? 'danger' : 'ok'}`}>
      {kind === 'recall' ? <ShieldAlert size={16} aria-hidden="true" /> : <Settings size={16} aria-hidden="true" />}
      <h3>{kind === 'recall' ? (recalls.length > 1 ? `${recalls.length} open recalls` : 'Open recall') : (updates.length > 1 ? `${updates.length} software updates` : 'Software update')}</h3>
      <button type="button" className="sa-c360-icon" aria-label="Close" onClick={onClose}><X size={14} /></button>
    </header>
    <div className="sa-c360-pop-body">
      {kind === 'recall' && recalls.map(r => { const hours = recallHours(r); return <article key={r.id} className="sa-c360-pop-item">
        <p className="sa-c360-pop-title"><strong>{r.name}</strong><span className={`sa-c360-pill sa-c360-pill--${r.severity === 'safety-critical' ? 'danger' : 'warn'}`}>{severityLabel(r.severity)}</span></p>
        <p className="sa-c360-muted">{r.code} · issued {shortDate(r.issuedOn)} · free of charge{hours ? ` · ~${hours} h` : ''}</p>
        {r.description && <p>{r.description}</p>}
        {(r.parts.length > 0 || r.labour.length > 0) && <table className="sa-c360-pop-table"><tbody>
          {r.parts.map(p => <tr key={`p-${p.partNumber}-${p.name}`}><td>{ACTION[p.action] ?? p.action}</td><td>{p.name}<small>{p.partNumber}</small></td><td>×{p.qty}</td></tr>)}
          {r.labour.map(l => <tr key={`l-${l.code}-${l.name}`}><td>Labour</td><td>{l.name}<small>{l.code}</small></td><td>{l.hours} h</td></tr>)}
        </tbody></table>}
      </article>; })}
      {kind === 'software' && updates.map(u => <article key={u.id} className="sa-c360-pop-item">
        <p className="sa-c360-pop-title"><strong>{u.ecuType}</strong><span className="sa-c360-pop-version">{u.currentVersion} → <b>{u.nextVersion}</b></span></p>
        {u.description && <p>{u.description}</p>}
      </article>)}
    </div>
    <footer className="sa-c360-pop-foot">
      <span className="sa-c360-muted">{bookDisabled || 'Included in the booking'}</span>
      <button type="button" className="btn btn--primary" disabled={!!bookDisabled} onClick={onBook}><CalendarPlus size={14} aria-hidden="true" />Book this work</button>
    </footer>
  </Popover>;
}
