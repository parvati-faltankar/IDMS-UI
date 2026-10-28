import { AlertTriangle, X } from 'lucide-react';
import React, { useId, useRef, useState } from 'react';
import { useAnchoredPopoverEffects } from '../../hooks/useAnchoredPopoverEffects';
import { VEHICLE_INSPECTION_PRIORITY_DELAY_REASON_OPTIONS, type VehicleInspectionPriorityDelayReason } from './vehicleInspectionCatalogueData';
import { Select } from '../../components/common/FormControls';

interface PriorityDelayReasonPopoverProps {
  deltaLabel: string;
  slaHours: number;
  delayReason: VehicleInspectionPriorityDelayReason | undefined;
  onSelect: (reason: VehicleInspectionPriorityDelayReason) => void;
  children: React.ReactNode;
}

export function PriorityDelayReasonPopover({
  deltaLabel,
  slaHours,
  delayReason,
  onSelect,
  children,
}: PriorityDelayReasonPopoverProps) {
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
    <span ref={wrapperRef} className="vehicle-inspection-priority-delay-popover-wrapper">
      <span ref={triggerRef} className="vehicle-inspection-priority-delay-popover-trigger" onClick={openPopover}>
        {children}
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="vehicle-inspection-priority-delay-popover"
          style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${position.width}px` }}
        >
          <span className="vehicle-inspection-priority-delay-popover__header">
            <span className="vehicle-inspection-priority-delay-popover__icon">
              <AlertTriangle size={14} aria-hidden="true" />
            </span>
            <span className="vehicle-inspection-priority-delay-popover__title">Priority SLA breached</span>
            <button
              type="button"
              className="vehicle-inspection-priority-delay-popover__close"
              onClick={handleClose}
              aria-label="Close SLA delay reason picker"
            >
              <X size={14} />
            </button>
          </span>

          <span className="vehicle-inspection-priority-delay-popover__note">
            This priority vehicle inspection missed its {slaHours}h target to reach Ready for Invoice ({deltaLabel}).
          </span>

          <span className="vehicle-inspection-priority-delay-popover__field">
            <span className="vehicle-inspection-priority-delay-popover__field-label">Delay reason</span>
            <Select
              value={delayReason ?? ''}
              onChange={(event) => onSelect(event.target.value as VehicleInspectionPriorityDelayReason)}
              options={[{ value: '', label: 'Select reason' }, ...VEHICLE_INSPECTION_PRIORITY_DELAY_REASON_OPTIONS]}
            />
          </span>
        </span>
      )}
    </span>
  );
}
