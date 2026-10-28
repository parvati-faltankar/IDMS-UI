import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { cn } from '../../utils/classNames';
import type { AppointmentDocument } from './appointmentCatalogueData';
import {
  APPOINTMENT_TIME_SLOTS,
  combineDateWithTime,
  formatDateValue,
  generateAppointmentDateOptions,
  getSlotCapacityStatus,
} from './appointmentSchedulePicker';

interface AppointmentRescheduleDialogProps {
  appointment: AppointmentDocument | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (appointmentId: string, scheduledAt: string) => void;
}

const AppointmentRescheduleDialog: React.FC<AppointmentRescheduleDialogProps> = ({
  appointment,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const titleId = 'appointment-reschedule-title';
  const [selectedDateValue, setSelectedDateValue] = useState<string | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);

  const dateOptions = useMemo(() => generateAppointmentDateOptions(new Date()), []);

  const { containerRef, handleKeyDown } = useDialogFocusTrap<HTMLDivElement>({ isOpen, onClose });

  // Seed the picker from the appointment's existing slot each time the dialog opens.
  useEffect(() => {
    if (!isOpen || !appointment) {
      return;
    }

    const scheduled = new Date(appointment.scheduledAt);

    if (Number.isNaN(scheduled.getTime())) {
      setSelectedDateValue(null);
      setSelectedTimeSlot(null);
      return;
    }

    const dateValue = formatDateValue(scheduled);
    const timeValue = `${String(scheduled.getHours()).padStart(2, '0')}:${String(scheduled.getMinutes()).padStart(2, '0')}`;

    setSelectedDateValue(dateOptions.some((option) => option.value === dateValue) ? dateValue : dateOptions[0].value);
    setSelectedTimeSlot(APPOINTMENT_TIME_SLOTS.includes(timeValue) ? timeValue : null);
  }, [appointment, dateOptions, isOpen]);

  const canConfirm = Boolean(selectedDateValue && selectedTimeSlot);

  const handleConfirm = () => {
    if (!appointment || !selectedDateValue || !selectedTimeSlot) {
      return;
    }

    onConfirm(appointment.id, combineDateWithTime(selectedDateValue, selectedTimeSlot));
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
        aria-label="Close reschedule dialog"
      />
      <div
        ref={containerRef}
        className="confirmation-dialog__panel appointment-action-dialog__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <header className="appointment-action-dialog__header">
          <div>
            <h2 id={titleId}>Reschedule appointment</h2>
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
            <span className="appointment-action-dialog__label">New date</span>
            <div className="appointment-intake-chip-row" role="group" aria-label="Appointment date">
              {dateOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    'appointment-intake-chip',
                    selectedDateValue === option.value && 'appointment-intake-chip--selected'
                  )}
                  aria-pressed={selectedDateValue === option.value}
                  onClick={() => {
                    setSelectedDateValue(option.value);
                    setSelectedTimeSlot(null);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="appointment-action-dialog__field">
            <span className="appointment-action-dialog__label">New time</span>
            <div className="appointment-intake-chip-row" role="group" aria-label="Appointment time">
              {APPOINTMENT_TIME_SLOTS.map((time) => {
                const capacity = selectedDateValue
                  ? getSlotCapacityStatus(selectedDateValue, time, new Date())
                  : 'full';
                const isFull = capacity === 'full';

                return (
                  <button
                    key={time}
                    type="button"
                    disabled={isFull}
                    className={cn(
                      'appointment-intake-chip',
                      `appointment-intake-chip--${capacity}`,
                      selectedTimeSlot === time && 'appointment-intake-chip--selected'
                    )}
                    aria-pressed={selectedTimeSlot === time}
                    aria-label={`${time}, ${capacity === 'open' ? 'open' : 'filling up'}`}
                    onClick={() => setSelectedTimeSlot(time)}
                  >
                    {time}
                  </button>
                );
              })}
            </div>
            <div className="appointment-intake-schedule__legend" aria-hidden="true">
              <span className="appointment-intake-schedule__legend-item">
                <span className="appointment-intake-schedule__legend-dot appointment-intake-schedule__legend-dot--open" />{' '}
                Open
              </span>
              <span className="appointment-intake-schedule__legend-item">
                <span className="appointment-intake-schedule__legend-dot appointment-intake-schedule__legend-dot--filling" />{' '}
                Filling up
              </span>
              <span className="appointment-intake-schedule__legend-item">
                <span className="appointment-intake-schedule__legend-dot appointment-intake-schedule__legend-dot--full" /> Full
              </span>
            </div>
          </div>
        </div>

        <footer className="appointment-action-dialog__footer">
          <span className="appointment-action-dialog__hint">
            {canConfirm ? 'Customer will be notified of the new slot.' : 'Pick a date and an available time.'}
          </span>
          <div className="appointment-action-dialog__actions">
            <button type="button" className="btn btn--outline" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" disabled={!canConfirm} onClick={handleConfirm}>
              Reschedule
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AppointmentRescheduleDialog;
