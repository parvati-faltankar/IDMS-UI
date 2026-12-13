import { useRef, useState } from 'react';
import { Button, TextField } from '@mui/material';
import AppDialog from '../../components/app/AppDialog';
import type { DoNotDisturbReason } from '../../../packages/service-autopilot-contracts/src/index';
import { setDoNotDisturb } from './api/crmClient';
import { OperationError } from './api/transport';
import { useOperations } from './OperationsContext';
import { creName } from './crePresentation';
import { displayDate } from './WorkspacePresentation';
import { DND_REASONS, dndReasonLabel, type DoNotDisturbDialogProps } from './customerDialogs.types';

const REMARK_MAX = 500;
export const DND_UNSUPPORTED_MESSAGE = 'Do not disturb needs the latest backend. Ask your admin to update it.';

type ContentProps = Omit<DoNotDisturbDialogProps, 'open'> & { onPendingChange?: (pending: boolean) => void };

/** Dialog body + footer; rendered inside AppDialog (exported for SSR tests). */
export function DoNotDisturbContent({ onClose, customerId, actorId, current, onSaved, onPendingChange }: ContentProps) {
  const { operations } = useOperations();
  const undo = !!current?.doNotDisturb;
  const [reason, setReason] = useState<DoNotDisturbReason | null>(null), [remark, setRemark] = useState('');
  const [pending, setPending] = useState(false), [error, setError] = useState('');
  const remarkRequired = !undo && reason === 'other';
  const blocked = !actorId ? 'Select your CRE profile first' : '';
  const issue = blocked || (!undo && !reason ? 'Pick a reason' : remarkRequired && !remark.trim() ? 'Add a remark for "Other"' : '');
  const setBusy = (value: boolean) => { setPending(value); onPendingChange?.(value); };

  const confirm = async () => {
    if (issue || pending) return;
    setBusy(true); setError('');
    try {
      const result = await setDoNotDisturb(customerId, { enabled: !undo, actorId, reason: undo ? null : reason, remark: remark.trim() });
      if ('unsupported' in result) { setError(DND_UNSUPPORTED_MESSAGE); return; }
      setBusy(false); onSaved(result.customer); onClose();
    } catch (e) {
      if (e instanceof OperationError && e.status === 409) { setBusy(false); onSaved(); onClose(); return; }
      setError(e instanceof Error && e.message ? e.message : 'Could not save. Please try again.');
    }
    finally { setBusy(false); }
  };

  const recordedBy = current?.recordedBy ? creName(operations?.employees.find(e => e.id === current.recordedBy) ?? { id: current.recordedBy, name: current.recordedBy }) : 'Not recorded';

  return <div style={{ display: 'grid', gap: 16 }}>
    {undo ? <div className="appointment-action-dialog__field">
      <span className="appointment-action-dialog__label">Currently blocked</span>
      <dl className="sa-c360-dlg-facts" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', margin: 0, fontSize: 13 }}>
        <dt className="appointment-action-dialog__hint">Reason</dt><dd style={{ margin: 0 }}>{dndReasonLabel(current?.reason)}</dd>
        {current?.remark && <><dt className="appointment-action-dialog__hint">Remark</dt><dd style={{ margin: 0 }}>{current.remark}</dd></>}
        <dt className="appointment-action-dialog__hint">By</dt><dd style={{ margin: 0 }}>{recordedBy}</dd>
        <dt className="appointment-action-dialog__hint">When</dt><dd style={{ margin: 0 }}>{current?.recordedAt ? displayDate(current.recordedAt, true) : 'Not recorded'}</dd>
      </dl>
    </div> : <div className="appointment-action-dialog__field">
      <span className="appointment-action-dialog__label">Reason <span className="appointment-action-dialog__required">*</span></span>
      <div className="appointment-intake-chip-row appointment-action-dialog__reason-chips" role="group" aria-label="Do not disturb reason">
        {DND_REASONS.map(item => <button key={item.value} type="button" disabled={pending || !!blocked} aria-pressed={reason === item.value}
          className={`appointment-intake-chip${reason === item.value ? ' appointment-intake-chip--selected' : ''}`} onClick={() => setReason(item.value)}>{item.label}</button>)}
      </div>
    </div>}

    <TextField size="small" multiline minRows={3} disabled={pending || !!blocked} required={remarkRequired} value={remark} onChange={e => setRemark(e.target.value)}
      label={remarkRequired ? 'Remark' : 'Remark (optional)'} placeholder={undo ? 'Why can we contact this customer again?' : 'Add any context the team should know.'} slotProps={{ htmlInput: { maxLength: REMARK_MAX } }} />

    {!undo && <span className="appointment-action-dialog__hint">Calls, SMS and WhatsApp to this customer will be blocked until you allow contact again.</span>}
    {error && <span role="alert" className="appointment-action-dialog__hint" style={{ color: '#b42318' }}>{error}</span>}

    <footer className="appointment-action-dialog__footer" style={{ padding: '12px 0 0' }}>
      <span className="appointment-action-dialog__hint">{issue}</span>
      <div className="appointment-action-dialog__actions">
        <Button disabled={pending} onClick={onClose}>Cancel</Button>
        {undo
          ? <Button variant="contained" disabled={pending || !!issue} onClick={() => void confirm()}>{pending ? 'Saving…' : 'Allow contact again'}</Button>
          : <Button variant="contained" color="error" disabled={pending || !!issue} onClick={() => void confirm()}>{pending ? 'Saving…' : 'Turn on do not disturb'}</Button>}
      </div>
    </footer>
  </div>;
}

export function DoNotDisturbDialog(props: DoNotDisturbDialogProps) {
  const { open, onClose, customerName, current } = props;
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const trackPending = (value: boolean) => { pendingRef.current = value; setPending(value); };
  const close = () => { if (!pendingRef.current) onClose(); };
  return <AppDialog open={open} onClose={close} width={480} showCloseButton title={current?.doNotDisturb ? 'Allow contact again' : 'Do not disturb'} description={customerName} disableBackdropClose={pending} disableEscapeClose={pending}>
    {open && <DoNotDisturbContent {...props} onClose={close} onPendingChange={trackPending} />}
  </AppDialog>;
}

export default DoNotDisturbDialog;
