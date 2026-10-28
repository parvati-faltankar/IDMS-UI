import React from 'react';
import { cn } from '../../utils/classNames';
import type { AppointmentDocument } from './appointmentCatalogueData';
import type { AppointmentStatus } from './appointmentCatalogueData';
import {
  appointmentDateRangeOptions,
  getAppointmentRangeCounts,
  getAppointmentSlotUtilisation,
  isAppointmentWithinRange,
  type AppointmentDateRangeId,
} from './appointmentSlotCapacity';

/** Lifecycle order, so the chips read left to right the way work progresses. */
const statusFilterOrder: AppointmentStatus[] = ['Scheduled', 'No show', 'Inward', 'Closed', 'Cancelled'];

interface AppointmentScheduleSummaryProps {
  documents: AppointmentDocument[];
  activeRange: AppointmentDateRangeId;
  onRangeChange: (range: AppointmentDateRangeId) => void;
  activeStatus: AppointmentStatus | null;
  onStatusChange: (status: AppointmentStatus | null) => void;
  now?: Date;
}

const AppointmentScheduleSummary: React.FC<AppointmentScheduleSummaryProps> = ({
  documents,
  activeRange,
  onRangeChange,
  activeStatus,
  onStatusChange,
  now = new Date(),
}) => {
  const rangeCounts = getAppointmentRangeCounts(documents, now);
  const slots = getAppointmentSlotUtilisation(documents, now, now);
  const totalBooked = slots.reduce((sum, slot) => sum + slot.booked, 0);
  const totalCapacity = slots.reduce((sum, slot) => sum + slot.capacity, 0);
  const totalAvailable = Math.max(totalCapacity - totalBooked, 0);

  const rangeDocuments = documents.filter((document) => isAppointmentWithinRange(document.scheduledAt, activeRange, now));
  const statusCounts = statusFilterOrder.map((status) => ({
    status,
    count: rangeDocuments.filter((document) => document.status === status).length,
  }));

  return (
    <div className="appointment-schedule-summary">
      <div className="appointment-schedule-summary__range-row">
        <div className="appointment-schedule-summary__ranges" role="group" aria-label="Appointment date range">
          {appointmentDateRangeOptions.map((option) => {
            const isActive = option.id === activeRange;

            return (
              <button
                key={option.id}
                type="button"
                className={cn(
                  'appointment-schedule-summary__range',
                  isActive && 'appointment-schedule-summary__range--active'
                )}
                aria-pressed={isActive}
                onClick={() => onRangeChange(option.id)}
              >
                {option.label}
                <span className="appointment-schedule-summary__range-count">{rangeCounts[option.id]}</span>
              </button>
            );
          })}
        </div>

        {/* Ambient context, not a control — so it reads as a figure on this line
            rather than owning a band and a disclosure toggle of its own. */}
        <p className="appointment-schedule-summary__capacity-inline">
          <strong>{totalBooked}</strong> booked
          <span aria-hidden="true"> / </span>
          <strong>{totalAvailable}</strong> free today
        </p>
      </div>

      <div className="appointment-schedule-summary__statuses" role="group" aria-label="Filter by appointment status">
        {statusCounts.map(({ status, count }) => {
          const isActive = activeStatus === status;

          return (
            <button
              key={status}
              type="button"
              className={cn(
                'appointment-schedule-summary__status',
                `appointment-schedule-summary__status--${status.toLowerCase().replace(/\s+/g, '-')}`,
                isActive && 'appointment-schedule-summary__status--active'
              )}
              aria-pressed={isActive}
              onClick={() => onStatusChange(isActive ? null : status)}
            >
              <span className="appointment-schedule-summary__status-dot" aria-hidden="true" />
              {status}
              <span className="appointment-schedule-summary__status-count">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default AppointmentScheduleSummary;
