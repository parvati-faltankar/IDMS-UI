import React from 'react';
import { cn } from '../../utils/classNames';

type RequisitionStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Cancelled';
type RequisitionPriority = 'Low' | 'Medium' | 'High' | 'Critical';
type LineStatus = 'Open' | 'Partially Cancelled' | 'Partially Ordered' | 'Fully Ordered' | 'Closed' | 'Cancelled' | 'Expired';
type PartsRequisitionStatus = 'Open' | 'Partially Ordered' | 'Fully Ordered' | 'Closed' | 'Cancelled' | 'Expired';
type PartsPurchaseOrderStatus = 'Open' | 'Closed' | 'Cancelled' | 'Expired' | 'Not Received' | 'Partially Received' | 'Fully Received' | 'Closed for Receipt' | 'Not Invoiced' | 'Partially Invoiced' | 'Fully Invoiced' | 'Closed for Invoice';
type LabourLineStatus = '' | 'Awaiting' | 'Started' | 'Paused' | 'Completed';
type AppointmentStatus = 'Scheduled' | 'No show' | 'Inward' | 'Closed' | 'Cancelled';

type BadgeKind = 'requisition-status' | 'parts-requisition-status' | 'parts-purchase-order-status' | 'priority' | 'line-status' | 'labour-status' | 'appointment-status';
type BadgeValue = RequisitionStatus | PartsRequisitionStatus | PartsPurchaseOrderStatus | RequisitionPriority | LineStatus | LabourLineStatus | AppointmentStatus;

function getBadgeModifier(kind: BadgeKind, value: BadgeValue): string {
  if (kind === 'appointment-status') {
    switch (value) {
      case 'Scheduled':
        return 'brand-badge--info';
      case 'No show':
        return 'brand-badge--rejected';
      case 'Inward':
        return 'brand-badge--pending';
      case 'Closed':
        return 'brand-badge--approved';
      case 'Cancelled':
        return 'brand-badge--cancelled';
      default:
        return 'brand-badge--draft';
    }
  }

  if (kind === 'priority') {
    switch (value) {
      case 'Critical':
        return 'brand-badge--priority-critical';
      case 'High':
        return 'brand-badge--priority-high';
      case 'Medium':
        return 'brand-badge--priority-medium';
      default:
        return 'brand-badge--priority-low';
    }
  }

  if (kind === 'parts-requisition-status') {
    switch (value) {
      case 'Open':
        return 'brand-badge--info';
      case 'Partially Ordered':
        return 'brand-badge--pending';
      case 'Fully Ordered':
      case 'Closed':
        return 'brand-badge--approved';
      case 'Cancelled':
        return 'brand-badge--cancelled';
      case 'Expired':
        return 'brand-badge--rejected';
      default:
        return 'brand-badge--draft';
    }
  }

  if (kind === 'parts-purchase-order-status') {
    switch (value) {
      case 'Open':
      case 'Partially Received':
      case 'Partially Invoiced':
        return value === 'Open' ? 'brand-badge--info' : 'brand-badge--pending';
      case 'Fully Received':
      case 'Fully Invoiced':
      case 'Closed':
      case 'Closed for Receipt':
      case 'Closed for Invoice':
        return 'brand-badge--approved';
      case 'Cancelled':
        return 'brand-badge--cancelled';
      case 'Expired':
        return 'brand-badge--rejected';
      default:
        return 'brand-badge--draft';
    }
  }

  if (kind === 'line-status') {
    switch (value) {
      case 'Fully Ordered':
      case 'Closed':
        return 'brand-badge--approved';
      case 'Partially Ordered':
        return 'brand-badge--pending';
      case 'Partially Cancelled':
        return 'brand-badge--priority-high';
      case 'Cancelled':
        return 'brand-badge--cancelled';
      case 'Expired':
        return 'brand-badge--rejected';
      default:
        return 'brand-badge--draft';
    }
  }

  if (kind === 'labour-status') {
    switch (value) {
      case 'Started':
        return 'brand-badge--pending';
      case 'Paused':
        return 'brand-badge--priority-high';
      case 'Completed':
        return 'brand-badge--approved';
      default:
        return 'brand-badge--draft';
    }
  }

  switch (value) {
    case 'Approved':
      return 'brand-badge--approved';
    case 'Pending Approval':
      return 'brand-badge--pending';
    case 'Rejected':
      return 'brand-badge--rejected';
    case 'Cancelled':
      return 'brand-badge--cancelled';
    default:
      return 'brand-badge--draft';
  }
}

interface StatusBadgeProps {
  kind: BadgeKind;
  value: BadgeValue;
  className?: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ kind, value, className }) => (
  <span className={cn('brand-badge', getBadgeModifier(kind, value), className)}>{value}</span>
);

export default StatusBadge;
