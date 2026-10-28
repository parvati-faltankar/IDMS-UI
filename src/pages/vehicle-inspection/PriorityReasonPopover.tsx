import { Check, X } from 'lucide-react';
import React, { useId, useRef, useState } from 'react';
import { useAnchoredPopoverEffects } from '../../hooks/useAnchoredPopoverEffects';
import { VEHICLE_INSPECTION_PRIORITY_REASON_OPTIONS, type VehicleInspectionPriorityReason } from './vehicleInspectionCatalogueData';
import { cn } from '../../utils/classNames';

interface PriorityReasonPopoverProps {
  reason: VehicleInspectionPriorityReason | undefined;
  onSelect: (reason: VehicleInspectionPriorityReason) => void;
  onClear: () => void;
  children: React.ReactNode;
}

export function PriorityReasonPopover({ reason, onSelect, onClear, children }: PriorityReasonPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();
  const [position, setPosition] = useState({ top: 0, left: 0, width: 400 });

  const openPopover = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  useAnchoredPopoverEffects({ open, width: 400, triggerRef, wrapperRef, setPosition, setOpen });


  return (
    <span ref={wrapperRef} className="vehicle-inspection-priority-reason-popover-wrapper">
      <span ref={triggerRef} className="vehicle-inspection-priority-reason-popover-trigger" onClick={openPopover}>
        {children}
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="vehicle-inspection-priority-reason-popover"
          style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${position.width}px` }}
        >
          <span className="vehicle-inspection-priority-reason-popover__header">
            <span className="vehicle-inspection-priority-reason-popover__title">Priority reason</span>
            <button
              type="button"
              className="vehicle-inspection-priority-reason-popover__close"
              onClick={handleClose}
              aria-label="Close priority reason picker"
            >
              <X size={14} />
            </button>
          </span>

          <span className="vehicle-inspection-priority-reason-popover__grid">
            {VEHICLE_INSPECTION_PRIORITY_REASON_OPTIONS.map((option) => {
              const isActive = reason === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  className={cn(
                    'vehicle-inspection-priority-reason-popover__chip',
                    isActive && 'vehicle-inspection-priority-reason-popover__chip--active'
                  )}
                  onClick={() => {
                    onSelect(option.value);
                    handleClose();
                  }}
                >
                  {isActive && <Check size={12} aria-hidden="true" />}
                  {option.label}
                </button>
              );
            })}
          </span>

          <button
            type="button"
            className="vehicle-inspection-priority-reason-popover__clear-button"
            disabled={!reason}
            onClick={() => {
              onClear();
              handleClose();
            }}
          >
            Clear reason
          </button>
        </span>
      )}
    </span>
  );
}
