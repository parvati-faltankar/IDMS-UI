import { X } from 'lucide-react';
import React, { useId, useRef, useState } from 'react';
import { useAnchoredPopoverEffects } from '../../hooks/useAnchoredPopoverEffects';
import { Select } from '../../components/common/FormControls';

const recallDeclineReasonOptions = [
  { value: '', label: 'Select reason' },
  { value: 'Customer declined', label: 'Customer declined' },
  { value: 'Not applicable to this vehicle', label: 'Not applicable to this vehicle' },
  { value: 'Already addressed elsewhere', label: 'Already addressed elsewhere' },
  { value: 'Will address at next visit', label: 'Will address at next visit' },
  { value: 'Other', label: 'Other' },
];

interface RecallDeclineReasonPopoverProps {
  onSelect: (reason: string) => void;
  children: React.ReactNode;
}

export function RecallDeclineReasonPopover({ onSelect, children }: RecallDeclineReasonPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();
  const [position, setPosition] = useState({ top: 0, left: 0, width: 360 });

  const openPopover = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  useAnchoredPopoverEffects({ open, width: 360, triggerRef, wrapperRef, setPosition, setOpen });


  return (
    <span ref={wrapperRef} className="vehicle-inspection-recall-decline-popover-wrapper">
      <span ref={triggerRef} className="vehicle-inspection-recall-decline-popover-trigger" onClick={openPopover}>
        {children}
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="vehicle-inspection-recall-decline-popover"
          style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${position.width}px` }}
        >
          <span className="vehicle-inspection-recall-decline-popover__header">
            <span className="vehicle-inspection-recall-decline-popover__title">Decline recall</span>
            <button
              type="button"
              className="vehicle-inspection-recall-decline-popover__close"
              onClick={handleClose}
              aria-label="Close decline reason picker"
            >
              <X size={14} />
            </button>
          </span>

          <span className="vehicle-inspection-recall-decline-popover__field">
            <span className="vehicle-inspection-recall-decline-popover__field-label">Decline reason</span>
            <Select
              value=""
              onChange={(event) => {
                onSelect(event.target.value);
                handleClose();
              }}
              options={recallDeclineReasonOptions}
            />
          </span>
        </span>
      )}
    </span>
  );
}
