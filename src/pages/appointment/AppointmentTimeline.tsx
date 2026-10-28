import type React from 'react';
import { Ban, CalendarClock, ChevronRight, FilePlus2, Phone } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import VehicleAlertChip from '../../components/common/VehicleAlertChip';
import { cn } from '../../utils/classNames';
import type { AppointmentDocument } from './appointmentCatalogueData';
import type { AppointmentDateRangeId } from './appointmentSlotCapacity';
import {
  formatAppointmentClock,
  formatAppointmentRailDate,
  getAppointmentAuditLine,
  getAppointmentContactParts,
  getAppointmentRowActions,
  getAppointmentVehicleLine,
  hasAppointmentRowActions,
} from './appointmentRowDetails';
import { getAppointmentTimelineGroups } from './appointmentTimelineGroups';

interface AppointmentTimelineProps {
  documents: AppointmentDocument[];
  range: AppointmentDateRangeId;
  onView: (id: string) => void;
  onConvertToJobCard: (id: string) => void;
  onReschedule: (id: string) => void;
  onCancel: (id: string) => void;
  now?: Date;
}

const AppointmentTimeline: React.FC<AppointmentTimelineProps> = ({
  documents,
  range,
  onView,
  onConvertToJobCard,
  onReschedule,
  onCancel,
  now = new Date(),
}) => {
  const groups = getAppointmentTimelineGroups(documents, range, now);

  return (
    <div className="appointment-timeline">
      {groups.map((group) => (
        <section className="appointment-timeline__group" key={group.id} aria-label={`${group.title} (${group.items.length})`}>
          {/* Light wayfinding only: a small sentence-case label that parks at the top
              of the viewport while its rows scroll past. No count pill, no rule. */}
          <h3
            className={cn(
              'appointment-timeline__group-label',
              `appointment-timeline__group-label--${group.tone}`
            )}
          >
            {group.title}
            {group.detail && <span className="appointment-timeline__group-detail">{group.detail}</span>}
          </h3>

          <ol className="appointment-timeline__rows">
            {group.items.map((item) => {
              const actions = getAppointmentRowActions(item.status);
              const contact = getAppointmentContactParts(item);
              const railDate = formatAppointmentRailDate(item.scheduledAt, range, now);

              return (
                <li key={item.id}>
                  <article
                    className={cn(
                      'appointment-timeline__row',
                      `appointment-timeline__row--${group.tone}`
                    )}
                    aria-label={`Appointment ${item.number}`}
                    title={getAppointmentAuditLine(item)}
                    onClick={(event) => {
                      // Convenience target for the mouse. Two guards keep it from
                      // hijacking the things a CRE actually does inside the row:
                      // dragging to copy a phone number, and the nested controls.
                      if (window.getSelection()?.toString()) {
                        return;
                      }

                      if ((event.target as HTMLElement).closest('a, button')) {
                        return;
                      }

                      onView(item.id);
                    }}
                  >
                    <div className="appointment-timeline__clock">
                      {railDate && <span className="appointment-timeline__rail-date">{railDate}</span>}
                      <span className="appointment-timeline__clock-time">{formatAppointmentClock(item.scheduledAt)}</span>
                    </div>

                    {/* Not a button: the mobile below is a tel: anchor, and interactive
                        content cannot nest inside a button. The plate is the view control. */}
                    <div className="appointment-timeline__identity">
                      <div className="appointment-timeline__contact">
                        <span className="appointment-timeline__contact-name">{contact.name}</span>

                        {contact.telHref && (
                          <a
                            className="appointment-timeline__contact-tel"
                            href={`tel:${contact.telHref}`}
                            aria-label={`Call ${contact.name}`}
                          >
                            <Phone size={13} aria-hidden="true" />
                            {contact.mobileDisplay}
                          </a>
                        )}

                        {(item.recallCount || item.advisoryCount) && (
                          <span className="appointment-timeline__badges">
                            {item.recallCount ? <VehicleAlertChip kind="recall" count={item.recallCount} /> : null}
                            {item.advisoryCount ? (
                              <VehicleAlertChip kind="future-advise" count={item.advisoryCount} />
                            ) : null}
                          </span>
                        )}
                      </div>

                      {/* Registration is an identifier, not an object worth drawing a
                          fake licence plate around. Monospace is kept because it is
                          what makes two registrations comparable character by character. */}
                      <div className="appointment-timeline__vehicle">
                        <span className="appointment-timeline__registration">{item.vehicleRegistration}</span>
                        <span className="appointment-timeline__line">{getAppointmentVehicleLine(item)}</span>
                      </div>
                    </div>

                    <div className="appointment-timeline__actions">
                      <StatusBadge kind="appointment-status" value={item.status} />

                      {/* Only rendered when there is something to render into it —
                          an empty wrapper would reserve its min-width and leave a
                          dead gutter beside every settled row's status chip. */}
                      {hasAppointmentRowActions(item.status) && (
                      <div className="appointment-timeline__buttons">
                        {actions.canCancel && (
                          <button
                            type="button"
                            className="appointment-timeline__icon-action appointment-timeline__icon-action--danger"
                            onClick={() => onCancel(item.id)}
                            title="Cancel appointment"
                            aria-label={`Cancel appointment ${item.number}`}
                          >
                            <Ban size={15} aria-hidden="true" />
                            {/* Touch has no hover, so the tooltip is unreachable there —
                                the label is revealed by CSS below the phone breakpoint. */}
                            <span className="appointment-timeline__action-label">Cancel</span>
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
                            <span className="appointment-timeline__action-label">Reschedule</span>
                          </button>
                        )}
                        {actions.canConvert && (
                          <button
                            type="button"
                            className="appointment-timeline__action"
                            onClick={() => onConvertToJobCard(item.id)}
                            title="Convert appointment to job card"
                          >
                            <FilePlus2 size={14} aria-hidden="true" />
                            Convert to JC
                          </button>
                        )}
                      </div>
                      )}

                      {/* The row's click handler is mouse-only, so the view action
                          needs a real focusable control for keyboard and screen readers. */}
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
                  </article>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
};

export default AppointmentTimeline;
