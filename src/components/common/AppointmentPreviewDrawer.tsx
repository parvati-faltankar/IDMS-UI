import type React from 'react';
import SideDrawer from './SideDrawer';
import StatusBadge from './StatusBadge';
import { cn } from '../../utils/classNames';
import { formatDateTime } from '../../utils/dateFormat';
import type { AppointmentDocument } from '../../pages/appointment/appointmentCatalogueData';

interface AppointmentPreviewDrawerProps {
  appointment: AppointmentDocument | null;
  isOpen: boolean;
  onClose: () => void;
}

interface PreviewField {
  label: string;
  value: React.ReactNode;
  wide?: boolean;
}

function getReadableValue(value: string | number | undefined | null, fallback = '-'): string {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  return String(value);
}

const appointmentOdometerFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

function formatOdometer(value: number | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? appointmentOdometerFormatter.format(value) : '-';
}

const AppointmentPreviewDrawer: React.FC<AppointmentPreviewDrawerProps> = ({ appointment, isOpen, onClose }) => {
  if (!appointment) {
    return null;
  }

  const scheduledAt = formatDateTime(appointment.scheduledAt);
  const createdAt = formatDateTime(appointment.createdAt);
  const drawerSubtitle = `${appointment.customerName} - ${appointment.vehicleRegistration}`;

  const vehicleFields: PreviewField[] = [
    { label: 'Vehicle Registration', value: getReadableValue(appointment.vehicleRegistration) },
    { label: 'Model', value: getReadableValue(appointment.vehicleModel) },
    { label: 'Variant', value: getReadableValue(appointment.vehicleVariant) },
    { label: 'Colour', value: getReadableValue(appointment.vehicleColor) },
    { label: 'Year', value: getReadableValue(appointment.vehicleYear) },
    { label: 'Fuel', value: getReadableValue(appointment.vehicleFuel) },
    { label: 'Engine No.', value: getReadableValue(appointment.engineNumber) },
    { label: 'VIN', value: getReadableValue(appointment.vin) },
    { label: 'Odometer', value: formatOdometer(appointment.odometer) },
  ];

  const customerFields: PreviewField[] = [
    { label: 'Customer', value: getReadableValue(appointment.customerName) },
    { label: 'Mobile Number', value: getReadableValue(appointment.mobileNumber) },
    { label: 'Customer Code', value: getReadableValue(appointment.customerCode) },
  ];

  const serviceFields: PreviewField[] = [
    { label: 'Service Type', value: getReadableValue(appointment.serviceType) },
    { label: 'Service Bay', value: getReadableValue(appointment.serviceBay) },
    { label: 'Service Advisor', value: getReadableValue(appointment.serviceAdvisor) },
    { label: 'Scheduled Date', value: scheduledAt.dateLabel },
    { label: 'Scheduled Time', value: scheduledAt.timeLabel },
    { label: 'Created On', value: `${createdAt.dateLabel}, ${createdAt.timeLabel}` },
  ];

  const hasCustomerVoice = Boolean(
    appointment.concern ||
      appointment.customerVoiceText ||
      (appointment.customerVoiceItems && appointment.customerVoiceItems.length > 0)
  );

  const hasLogistics = appointment.handoverMode === 'pickup-drop';
  const tripTypeLabels: Record<string, string> = {
    'pickup-only': 'Pickup only',
    'dropoff-only': 'Drop-off only',
    both: 'Both',
  };
  const logisticsFields: PreviewField[] = hasLogistics
    ? [
        { label: 'Trip Type', value: getReadableValue(appointment.tripType ? tripTypeLabels[appointment.tripType] : undefined) },
        { label: 'Pickup Address', value: getReadableValue(appointment.pickupAddress) },
        { label: 'Pickup Time', value: getReadableValue(appointment.pickupTime) },
        { label: 'Drop-off Address', value: getReadableValue(appointment.dropoffAddress) },
        { label: 'Driver Contact', value: getReadableValue(appointment.driverContactNumber) },
        {
          label: 'Fee',
          value:
            typeof appointment.tripFeeAmount === 'number'
              ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
                  appointment.tripFeeAmount
                )
              : '-',
        },
      ]
    : [];

  return (
    <SideDrawer
      isOpen={isOpen}
      title="Appointment Preview"
      subtitle={drawerSubtitle}
      onClose={onClose}
      panelClassName="side-drawer__panel--transaction-preview"
      contentClassName="transaction-preview-drawer__content"
    >
      <div className="transaction-preview">
        <div className="transaction-preview__sheet">
          <section className="transaction-preview__hero">
            <div className="transaction-preview__hero-top">
              <div className="transaction-preview__hero-copy">
                <div className="transaction-preview__eyebrow">Appointment</div>
                <div className="transaction-preview__number">{appointment.number}</div>
                <div className="transaction-preview__hero-subtitle">{drawerSubtitle}</div>
              </div>

              <div className="transaction-preview__hero-meta">
                <StatusBadge
                  kind="appointment-status"
                  value={appointment.status}
                  className="transaction-preview__hero-badge"
                />
              </div>
            </div>

            <div className="transaction-preview__metrics" aria-label="Appointment summary metrics">
              <div className="transaction-preview__metric">
                <span className="transaction-preview__metric-label">Status</span>
                <span className="transaction-preview__metric-value">
                  <StatusBadge kind="appointment-status" value={appointment.status} className="transaction-preview__metric-badge" />
                </span>
              </div>
              <div className="transaction-preview__metric">
                <span className="transaction-preview__metric-label">Scheduled</span>
                <span className="transaction-preview__metric-value">
                  {scheduledAt.dateLabel}, {scheduledAt.timeLabel}
                </span>
              </div>
              <div className="transaction-preview__metric">
                <span className="transaction-preview__metric-label">Service Type</span>
                <span className="transaction-preview__metric-value">{getReadableValue(appointment.serviceType)}</span>
              </div>
              <div className="transaction-preview__metric">
                <span className="transaction-preview__metric-label">Service Bay</span>
                <span className="transaction-preview__metric-value">{getReadableValue(appointment.serviceBay)}</span>
              </div>
            </div>
          </section>

          <div className="transaction-preview__grid">
            <section className="transaction-preview__section">
              <div className="transaction-preview__section-header">
                <div className="transaction-preview__section-title">Customer</div>
                <span className="transaction-preview__section-count">{customerFields.length}</span>
              </div>
              <div className="transaction-preview__field-grid">
                {customerFields.map((field) => (
                  <div className="transaction-preview__field" key={field.label}>
                    <span className="transaction-preview__label">{field.label}</span>
                    <span className="transaction-preview__value">{field.value}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="transaction-preview__section transaction-preview__section--full">
              <div className="transaction-preview__section-header">
                <div className="transaction-preview__section-title">Vehicle</div>
                <span className="transaction-preview__section-count">{vehicleFields.length}</span>
              </div>
              <div className="transaction-preview__field-grid">
                {vehicleFields.map((field) => (
                  <div className="transaction-preview__field" key={field.label}>
                    <span className="transaction-preview__label">{field.label}</span>
                    <span className="transaction-preview__value">{field.value}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="transaction-preview__section transaction-preview__section--full">
              <div className="transaction-preview__section-header">
                <div className="transaction-preview__section-title">Service Details</div>
                <span className="transaction-preview__section-count">{serviceFields.length}</span>
              </div>
              <div className="transaction-preview__field-grid">
                {serviceFields.map((field) => (
                  <div className="transaction-preview__field" key={field.label}>
                    <span className="transaction-preview__label">{field.label}</span>
                    <span className="transaction-preview__value">{field.value}</span>
                  </div>
                ))}
              </div>
            </section>

            {hasLogistics && (
              <section className="transaction-preview__section transaction-preview__section--full">
                <div className="transaction-preview__section-header">
                  <div className="transaction-preview__section-title">Pickup &amp; Drop</div>
                  <span className="transaction-preview__section-count">{logisticsFields.length}</span>
                </div>
                <div className="transaction-preview__field-grid">
                  {logisticsFields.map((field) => (
                    <div className="transaction-preview__field" key={field.label}>
                      <span className="transaction-preview__label">{field.label}</span>
                      <span className="transaction-preview__value">{field.value}</span>
                    </div>
                  ))}
                  {appointment.driverNotes && (
                    <div className="transaction-preview__field transaction-preview__field--wide">
                      <span className="transaction-preview__label">Driver Notes</span>
                      <span className="transaction-preview__value">{appointment.driverNotes}</span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {hasCustomerVoice && (
              <section className="transaction-preview__section transaction-preview__section--full">
                <div className="transaction-preview__section-header">
                  <div className="transaction-preview__section-title">Concern &amp; Customer Voice</div>
                </div>
                <div className="transaction-preview__field-grid">
                  {appointment.concern && (
                    <div className="transaction-preview__field transaction-preview__field--wide">
                      <span className="transaction-preview__label">Concern</span>
                      <span className="transaction-preview__value">{appointment.concern}</span>
                    </div>
                  )}

                  {appointment.customerVoiceItems && appointment.customerVoiceItems.length > 0 && (
                    <div className="transaction-preview__field transaction-preview__field--wide">
                      <span className="transaction-preview__label">Customer Voice Items</span>
                      <span className="transaction-preview__value">
                        <ul className={cn('appointment-preview__voice-list')}>
                          {appointment.customerVoiceItems.map((item) => (
                            <li key={item.id}>
                              <strong>{item.name}</strong>
                              <span> - {item.groupLabel}</span>
                              {item.remark && <span> ({item.remark})</span>}
                            </li>
                          ))}
                        </ul>
                      </span>
                    </div>
                  )}

                  {appointment.customerVoiceText && (
                    <div className="transaction-preview__field transaction-preview__field--wide">
                      <span className="transaction-preview__label">Customer Voice Notes</span>
                      <span className="transaction-preview__value">{appointment.customerVoiceText}</span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </SideDrawer>
  );
};

export default AppointmentPreviewDrawer;
