import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Textarea } from '../../components/common/FormControls';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { cn } from '../../utils/classNames';
import type { AppointmentDocument } from './appointmentCatalogueData';

export const appointmentCancelReasons: string[] = [
  'Customer request',
  'Vehicle not available',
  'Rescheduled elsewhere',
  'Duplicate booking',
  'Workshop capacity',
  'Customer unreachable',
  'Other',
];

interface AppointmentCancelDialogProps {
  appointment: AppointmentDocument | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (appointmentId: string, reason: string, remark: string) => void;
}

const AppointmentCancelDialog: React.FC<AppointmentCancelDialogProps> = ({
  appointment,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const titleId = 'appointment-cancel-title';
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [remark, setRemark] = useState('');

  const { containerRef, handleKeyDown } = useDialogFocusTrap<HTMLDivElement>({ isOpen, onClose });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setSelectedReason(null);
    setRemark('');
  }, [appointment?.id, isOpen]);

  const handleConfirm = () => {
    if (!appointment || !selectedReason) {
      return;
    }

    onConfirm(appointment.id, selectedReason, remark.trim());
  };

  return (
    <div
      className={cn('confirmation-dialog appointment-action-dialog', isOpen && 'confirmation-dialog--open')}
      aria-hidden={!isOpen}
    >
      <button
        type="button"
        className="confirmation-dialog__backdrop"
        onClick={onClose}
        tabIndex={isOpen ? 0 : -1}
        aria-label="Close cancellation dialog"
      />
      <div
        ref={containerRef}
        className="confirmation-dialog__panel appointment-action-dialog__panel appointment-action-dialog__panel--narrow"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <header className="appointment-action-dialog__header">
          <div>
            <h2 id={titleId}>Cancel appointment</h2>
            {appointment && (
              <p className="appointment-action-dialog__subtitle">
                {appointment.number} · {appointment.vehicleRegistration} · {appointment.customerName}
              </p>
            )}
          </div>
          <button type="button" className="appointment-action-dialog__close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>

        <div className="appointment-action-dialog__body">
          <div className="appointment-action-dialog__field">
            <span className="appointment-action-dialog__label">
              Cancellation reason <span className="appointment-action-dialog__required">*</span>
            </span>
            <div
              className="appointment-intake-chip-row appointment-action-dialog__reason-chips"
              role="group"
              aria-label="Cancellation reason"
            >
              {appointmentCancelReasons.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className={cn(
                    'appointment-intake-chip',
                    selectedReason === reason && 'appointment-intake-chip--selected'
                  )}
                  aria-pressed={selectedReason === reason}
                  onClick={() => setSelectedReason(reason)}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div className="appointment-action-dialog__field">
            <label className="appointment-action-dialog__label" htmlFor="appointment-cancel-remark">
              Remark (optional)
            </label>
            <Textarea
              id="appointment-cancel-remark"
              rows={3}
              value={remark}
              placeholder="Add any context the workshop should know."
              onChange={(event) => setRemark(event.target.value)}
            />
          </div>
        </div>

        <footer className="appointment-action-dialog__footer appointment-action-dialog__footer--stacked">
          <button
            type="button"
            className="appointment-action-dialog__confirm appointment-action-dialog__confirm--danger"
            disabled={!selectedReason}
            onClick={handleConfirm}
          >
            Cancel appointment
          </button>
        </footer>
      </div>
    </div>
  );
};

export default AppointmentCancelDialog;
