import { Download, Settings, X } from 'lucide-react';
import React, { useId, useRef, useState } from 'react';
import { useAnchoredPopoverEffects } from '../../hooks/useAnchoredPopoverEffects';
import type { HexUpdateInfo } from './vehicleInspectionCatalogueData';

interface HexUpdatePopoverProps {
  info: HexUpdateInfo;
  children: React.ReactNode;
}

export function HexUpdatePopover({ info, children }: HexUpdatePopoverProps) {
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
    <span ref={wrapperRef} className="vehicle-inspection-hex-update-popover-wrapper">
      <span
        ref={triggerRef}
        className="vehicle-inspection-hex-update-popover-trigger"
        onClick={openPopover}
      >
        {children}
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="vehicle-inspection-hex-update-popover"
          style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${position.width}px` }}
        >
          <span className="vehicle-inspection-hex-update-popover__header">
            <span className="vehicle-inspection-hex-update-popover__icon">
              <Settings size={14} aria-hidden="true" />
            </span>
            <span className="vehicle-inspection-hex-update-popover__title">Hex update</span>
            <button
              type="button"
              className="vehicle-inspection-hex-update-popover__close"
              onClick={handleClose}
              aria-label="Close hex update details"
            >
              <X size={14} />
            </button>
          </span>

          <span className="vehicle-inspection-hex-update-popover__meta">
            <span className="vehicle-inspection-hex-update-popover__ecu-type">ECU type: {info.ecuType}</span>
            <span className="vehicle-inspection-hex-update-popover__version">
              Current {info.currentVersion} → {info.nextVersion}
            </span>
          </span>

          <button
            type="button"
            className="vehicle-inspection-hex-update-popover__flash-button"
            aria-disabled="true"
            title="Flash procedure download coming soon"
          >
            <Download size={13} aria-hidden="true" /> Download flash procedure
          </button>

          <span className="vehicle-inspection-hex-update-popover__section">
            <span className="vehicle-inspection-hex-update-popover__section-title">Description</span>
            <span className="vehicle-inspection-hex-update-popover__description">{info.description}</span>
          </span>

          <span className="vehicle-inspection-hex-update-popover__actions">
            <button type="button" className="vehicle-inspection-hex-update-popover__acknowledge-button" onClick={handleClose}>
              Acknowledge update
            </button>
            <button type="button" className="vehicle-inspection-hex-update-popover__skip-button" onClick={handleClose}>
              Skip for now
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
