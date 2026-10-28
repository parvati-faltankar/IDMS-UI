import { Repeat, X } from 'lucide-react';
import React, { useId, useRef, useState } from 'react';
import { useAnchoredPopoverEffects } from '../../hooks/useAnchoredPopoverEffects';
import { formatDate } from '../../utils/dateFormat';
import type { RepeatVisitInfo } from './customerProfileData';

interface RepeatVisitPopoverProps {
  info: RepeatVisitInfo;
  children: React.ReactNode;
}

function formatOdometer(value: number): string {
  return `${value.toLocaleString('en-IN')} km`;
}

export function RepeatVisitPopover({ info, children }: RepeatVisitPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();
  const [position, setPosition] = useState({ top: 0, left: 0, width: 414 });

  const openPopover = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  useAnchoredPopoverEffects({ open, width: 414, triggerRef, wrapperRef, setPosition, setOpen });


  const match = info.state === 'matched' ? info.match : null;
  const dealerPillLabel = match
    ? match.isSameDealer
      ? `Same dealer — ${match.dealerName} (${match.dealerCode})`
      : `Different dealer — ${match.dealerName} (${match.dealerCode})`
    : null;
  const previousVehicleInspectionNumber = info.state === 'matched' ? info.match.previousVehicleInspectionNumber : info.previousVehicleInspectionNumber;

  return (
    <span ref={wrapperRef} className="vehicle-inspection-repeat-popover-wrapper">
      <span
        ref={triggerRef}
        className="vehicle-inspection-repeat-popover-trigger"
        onClick={openPopover}
      >
        {children}
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="vehicle-inspection-repeat-popover"
          style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${position.width}px` }}
        >
          <span className="vehicle-inspection-repeat-popover__header">
            <span className="vehicle-inspection-repeat-popover__icon">
              <Repeat size={14} aria-hidden="true" />
            </span>
            <span className="vehicle-inspection-repeat-popover__title">Repeat visit</span>
            <button
              type="button"
              className="vehicle-inspection-repeat-popover__close"
              onClick={handleClose}
              aria-label="Close repeat visit details"
            >
              <X size={14} />
            </button>
          </span>

          <span className="vehicle-inspection-repeat-popover__previous-card">
            <span className="vehicle-inspection-repeat-popover__previous-card-header">
              <span className="vehicle-inspection-repeat-popover__previous-card-label">Previous vehicle inspection</span>
              {match && (
                <span className="vehicle-inspection-repeat-popover__previous-card-date">
                  {formatDate(match.previousVisitDate)}
                </span>
              )}
            </span>
            <span className="vehicle-inspection-repeat-popover__previous-card-number">{previousVehicleInspectionNumber}</span>
            {match ? (
              <>
                <span className="vehicle-inspection-repeat-popover__dealer-pill">{dealerPillLabel}</span>
                <span className="vehicle-inspection-repeat-popover__detail-grid">
                  <span className="vehicle-inspection-repeat-popover__detail-label">Advisor</span>
                  <span className="vehicle-inspection-repeat-popover__detail-value">
                    {match.advisorName} · {match.advisorPhone}
                  </span>
                  <span className="vehicle-inspection-repeat-popover__detail-label">Odometer then</span>
                  <span className="vehicle-inspection-repeat-popover__detail-value">{formatOdometer(match.odometerThen)}</span>
                </span>
              </>
            ) : (
              <span className="vehicle-inspection-repeat-popover__unmatched-note">
                Full match details are not on file for this visit yet.
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
