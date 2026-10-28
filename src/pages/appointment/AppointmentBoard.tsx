import type React from 'react';
import { Ban, CalendarClock, ChevronRight, FilePlus2, Phone } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import VehicleAlertChip from '../../components/common/VehicleAlertChip';
import { cn } from '../../utils/classNames';
import type { AppointmentDocument, AppointmentStatus } from './appointmentCatalogueData';
import {
  formatAppointmentClock,
  getAppointmentContactParts,
  getAppointmentDurationLabel,
  getAppointmentRowActions,
  hasAppointmentRowActions,
} from './appointmentRowDetails';

/** Column order follows the appointment lifecycle left to right. */
const boardColumns: AppointmentStatus[] = ['Scheduled', 'No show', 'Inward', 'Closed', 'Cancelled'];

interface AppointmentBoardProps {
  documents: AppointmentDocument[];
  onView: (id: string) => void;
  onConvertToJobCard: (id: string) => void;
  onReschedule: (id: string) => void;
  onCancel: (id: string) => void;
}

function statusToneKey(status: AppointmentStatus): string {
  return status.toLowerCase().replace(/\s+/g, '-');
}

const AppointmentBoard: React.FC<AppointmentBoardProps> = ({
  documents,
  onView,
  onConvertToJobCard,
  onReschedule,
  onCancel,
}) => (
  <div className="appointment-board" aria-label="Appointments board grouped by status">
    {boardColumns.map((status) => {
      const columnItems = documents
        .filter((item) => item.status === status)
        .sort((left, right) => new Date(left.scheduledAt).getTime() - new Date(right.scheduledAt).getTime());
      const toneKey = statusToneKey(status);

      return (
        <section className="appointment-board__column" key={status} aria-label={`${status} appointments`}>
          <header className="appointment-board__column-header">
            <span
              className={cn('appointment-board__column-dot', `appointment-board__column-dot--${toneKey}`)}
              aria-hidden="true"
            />
            <span className="appointment-board__column-title">{status}</span>
            <span className="appointment-board__column-count">{columnItems.length}</span>
          </header>

          {columnItems.length === 0 ? (
            <p className="appointment-board__empty">No appointments.</p>
          ) : (
            <ol className="appointment-board__cards">
              {columnItems.map((item) => {
                const actions = getAppointmentRowActions(item.status);
                const hasActions = hasAppointmentRowActions(item.status);
                const contact = getAppointmentContactParts(item);

                return (
                  <li key={item.id}>
                    <article
                      className={cn('appointment-board-card', `appointment-board-card--${toneKey}`)}
                      aria-label={`Appointment ${item.number}`}
                      onClick={(event) => {
                        // Same guards as the list row: never steal a text selection,
                        // never swallow a click meant for a nested control.
                        if (window.getSelection()?.toString()) {
                          return;
                        }

                        if ((event.target as HTMLElement).closest('a, button')) {
                          return;
                        }

                        onView(item.id);
                      }}
                    >
                      <div className="appointment-board-card__top">
                        <span className="appointment-board-card__time">{formatAppointmentClock(item.scheduledAt)}</span>
                        <span className="appointment-board-card__duration">
                          {getAppointmentDurationLabel(item.serviceType)}
                        </span>
                      </div>

                      {/* Customer leads, as on the list row. Not a button: the tel
                          anchor below cannot nest inside one. */}
                      <div className="appointment-board-card__contact">
                        <span className="appointment-board-card__contact-name">{contact.name}</span>
                        {contact.telHref && (
                          <a
                            className="appointment-board-card__contact-tel"
                            href={`tel:${contact.telHref}`}
                            aria-label={`Call ${contact.name}`}
                          >
                            <Phone size={12} aria-hidden="true" />
                            {contact.mobileDisplay}
                          </a>
                        )}
                      </div>

                      <div className="appointment-board-card__identity">
                        <span className="appointment-timeline__registration">{item.vehicleRegistration}</span>
                        <span className="appointment-board-card__model">{item.vehicleModel}</span>
                      </div>

                      <div className="appointment-board-card__service-row">
                        <span className="appointment-board-card__service">{item.serviceType}</span>
                        <span className="appointment-board-card__advisor">{item.serviceAdvisor || 'Unassigned'}</span>
                      </div>

                      <div className="appointment-board-card__meta">
                        <span className="appointment-board-card__alerts">
                          {item.recallCount ? <VehicleAlertChip kind="recall" count={item.recallCount} /> : null}
                          {item.advisoryCount ? (
                            <VehicleAlertChip kind="future-advise" count={item.advisoryCount} />
                          ) : null}
                        </span>
                        <StatusBadge kind="appointment-status" value={item.status} />
                        {/* Keyboard/AT equivalent of the card click. */}
                        <button
                          type="button"
                          className="appointment-timeline__view"
                          onClick={() => onView(item.id)}
                          title={`View appointment ${item.number}`}
                          aria-label={`View appointment ${item.number}`}
                        >
                          <ChevronRight size={16} aria-hidden="true" />
                        </button>
                      </div>

                      {hasActions && (
                        <div className="appointment-board-card__actions">
                          {actions.canCancel && (
                            <button
                              type="button"
                              className="appointment-timeline__icon-action appointment-timeline__icon-action--danger"
                              onClick={() => onCancel(item.id)}
                              title="Cancel appointment"
                              aria-label={`Cancel appointment ${item.number}`}
                            >
                              <Ban size={15} aria-hidden="true" />
                            </button>
                          )}
                          {actions.canReschedule && (
                            <button
                              type="button"
                              className="appointment-timeline__icon-action appointment-timeline__icon-action--info"
                              onClick={() => onReschedule(item.id)}
                              title="Reschedule appointment"
                              aria-label={`Reschedule appointment ${item.number}`}
                            >
                              <CalendarClock size={15} aria-hidden="true" />
                            </button>
                          )}
                          {actions.canConvert && (
                            <button
                              type="button"
                              className="appointment-timeline__action appointment-board-card__convert"
                              onClick={() => onConvertToJobCard(item.id)}
                              title="Convert appointment to job card"
                            >
                              <FilePlus2 size={14} aria-hidden="true" />
                              Convert to JC
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      );
    })}
  </div>
);

export default AppointmentBoard;
