import { Check, CheckCircle2, Clock, FileText, Lightbulb, RotateCcw, Shield, ShieldCheck, Truck, Wrench, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { useAnchoredPopoverEffects } from '../../hooks/useAnchoredPopoverEffects';
import type { VasActiveContractItem, VasIconKey, VasOfferItem, VasRenewalItem } from './vehicleInspectionCatalogueData';
import { formatCustomerProfileAmount } from './customerProfileData';
import { cn } from '../../utils/classNames';

const VAS_ICONS: Record<VasIconKey, LucideIcon> = {
  shield: Shield,
  truck: Truck,
  wrench: Wrench,
};

type VasTabId = 'renewals' | 'opportunity' | 'active';

function getVasExpiryStatus(expiryDateIso: string) {
  const diffMs = new Date(expiryDateIso).getTime() - Date.now();
  const days = Math.max(0, Math.round(Math.abs(diffMs) / (24 * 60 * 60 * 1000)));
  const isExpired = diffMs < 0;

  return {
    isExpired,
    label: isExpired ? `Expired ${days} day${days === 1 ? '' : 's'} ago` : `Expires in ${days} day${days === 1 ? '' : 's'}`,
  };
}

interface ValueAddServicesPopoverProps {
  renewals: VasRenewalItem[];
  offers: VasOfferItem[];
  activeContracts: VasActiveContractItem[];
  jobTotal: number;
  currency: string;
  onResolve: (id: string) => void;
  children: React.ReactNode;
}

export function ValueAddServicesPopover({
  renewals,
  offers,
  activeContracts,
  jobTotal,
  currency,
  onResolve,
  children,
}: ValueAddServicesPopoverProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<VasTabId>('renewals');
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();
  const [position, setPosition] = useState({ top: 0, left: 0, width: 480 });

  const openPopover = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  // Fixed priority order: an expiring renewal is more urgent to a service advisor than an
  // unsold upsell opportunity, which in turn deserves more attention than a contract that's
  // already active and needs nothing from anyone right now.
  const tabDefs: Array<{ id: VasTabId; label: string; icon: LucideIcon; count: number }> = [
    { id: 'renewals', label: 'Renewals', icon: RotateCcw, count: renewals.length },
    { id: 'opportunity', label: 'Opportunity', icon: Wrench, count: offers.length },
    { id: 'active', label: 'Active', icon: CheckCircle2, count: activeContracts.length },
  ];
  const populatedTabs = tabDefs.filter((tab) => tab.count > 0);
  const showTabs = populatedTabs.length > 1;
  const soleTab = populatedTabs.length === 1 ? populatedTabs[0] : null;

  // Land on the highest-priority populated tab each time the popover is opened fresh.
  useEffect(() => {
    if (open && populatedTabs.length > 0) {
      setActiveTab(populatedTabs[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // If the tab currently in view empties out mid-session (e.g. the last renewal was just
  // resolved), hop to the next populated tab automatically instead of showing a dead end.
  useEffect(() => {
    if (populatedTabs.length === 0) {
      return;
    }
    if (!populatedTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(populatedTabs[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, renewals.length, offers.length, activeContracts.length]);

  useAnchoredPopoverEffects({ open, width: 480, triggerRef, wrapperRef, setPosition, setOpen });


  const renderRenewalCard = (item: VasRenewalItem) => {
    const ItemIcon = VAS_ICONS[item.icon];
    const expiryStatus = getVasExpiryStatus(item.expiryDate);

    return (
      <div key={item.id} className="vehicle-inspection-vas-popover__card">
        <div className="vehicle-inspection-vas-popover__card-top">
          <span className="vehicle-inspection-vas-popover__card-icon">
            <ItemIcon size={15} aria-hidden="true" />
          </span>
          <span className="vehicle-inspection-vas-popover__card-heading">
            <span className="vehicle-inspection-vas-popover__card-name">{item.name}</span>
            <span className="vehicle-inspection-vas-popover__card-description">{item.description}</span>
          </span>
          <span
            className={cn(
              'vehicle-inspection-vas-popover__card-expiry',
              expiryStatus.isExpired
                ? 'vehicle-inspection-vas-popover__card-expiry--expired'
                : 'vehicle-inspection-vas-popover__card-expiry--expiring'
            )}
          >
            {expiryStatus.label}
          </span>
        </div>

        <span className="vehicle-inspection-vas-popover__card-price">Renews at {item.price}</span>

        <div className="vehicle-inspection-vas-popover__card-actions">
          <button
            type="button"
            className="vehicle-inspection-vas-popover__action-button"
            onClick={() => onResolve(item.id)}
          >
            <Check size={12} aria-hidden="true" /> Log renewed
          </button>
          <button
            type="button"
            className="vehicle-inspection-vas-popover__action-button"
            onClick={() => onResolve(item.id)}
          >
            <X size={12} aria-hidden="true" /> Not interested
          </button>
          <button type="button" className="vehicle-inspection-vas-popover__action-button" onClick={handleClose}>
            <Clock size={12} aria-hidden="true" /> Remind me later
          </button>
        </div>
      </div>
    );
  };

  const renderOfferCard = (item: VasOfferItem) => {
    const ItemIcon = VAS_ICONS[item.icon];
    const estimatedCoverage = jobTotal * item.coveragePercent;

    return (
      <div key={item.id} className="vehicle-inspection-vas-popover__card">
        <div className="vehicle-inspection-vas-popover__card-top">
          <span className="vehicle-inspection-vas-popover__card-icon">
            <ItemIcon size={15} aria-hidden="true" />
          </span>
          <span className="vehicle-inspection-vas-popover__card-heading">
            <span className="vehicle-inspection-vas-popover__card-name">{item.name}</span>
            <span className="vehicle-inspection-vas-popover__card-description">{item.description}</span>
          </span>
        </div>

        <div className="vehicle-inspection-vas-popover__insight">
          <span className="vehicle-inspection-vas-popover__insight-icon">
            <Lightbulb size={13} aria-hidden="true" />
          </span>
          <span className="vehicle-inspection-vas-popover__insight-copy">
            <span className="vehicle-inspection-vas-popover__insight-text">
              This job costs {formatCustomerProfileAmount(jobTotal, currency)} — a comparable {item.name} plan would
              typically have covered about {formatCustomerProfileAmount(estimatedCoverage, currency)} of it.
            </span>
            <span className="vehicle-inspection-vas-popover__insight-disclaimer">
              Estimate based on typical plan terms — not a quote.
            </span>
          </span>
        </div>

        <span className="vehicle-inspection-vas-popover__card-price">Plans start at {item.startingPrice}</span>

        <div className="vehicle-inspection-vas-popover__card-actions">
          <button
            type="button"
            className="vehicle-inspection-vas-popover__action-button vehicle-inspection-vas-popover__action-button--primary"
            aria-disabled="true"
            title="Quote generation coming soon"
          >
            <FileText size={12} aria-hidden="true" /> Start quote
          </button>
          <button
            type="button"
            className="vehicle-inspection-vas-popover__action-button"
            onClick={() => onResolve(item.id)}
          >
            <X size={12} aria-hidden="true" /> Not interested
          </button>
          <button type="button" className="vehicle-inspection-vas-popover__action-button" onClick={handleClose}>
            <Clock size={12} aria-hidden="true" /> Remind me later
          </button>
        </div>
      </div>
    );
  };

  const renderActiveCard = (item: VasActiveContractItem) => {
    const ItemIcon = VAS_ICONS[item.icon];

    return (
      <div key={item.id} className="vehicle-inspection-vas-popover__card">
        <div className="vehicle-inspection-vas-popover__card-top">
          <span className="vehicle-inspection-vas-popover__card-icon">
            <ItemIcon size={15} aria-hidden="true" />
          </span>
          <span className="vehicle-inspection-vas-popover__card-heading">
            <span className="vehicle-inspection-vas-popover__card-name">{item.name}</span>
            <span className="vehicle-inspection-vas-popover__card-description">{item.description}</span>
          </span>
        </div>

        <span className="vehicle-inspection-vas-popover__card-price">
          {item.validity} · {item.price}
        </span>
      </div>
    );
  };

  return (
    <span ref={wrapperRef} className="vehicle-inspection-vas-popover-wrapper">
      <span ref={triggerRef} className="vehicle-inspection-vas-popover-trigger" onClick={openPopover}>
        {children}
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="vehicle-inspection-vas-popover"
          style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${position.width}px` }}
        >
          <span className="vehicle-inspection-vas-popover__header">
            <span className="vehicle-inspection-vas-popover__icon">
              <ShieldCheck size={14} aria-hidden="true" />
            </span>
            <span className="vehicle-inspection-vas-popover__title">Value Added Services</span>
            <button
              type="button"
              className="vehicle-inspection-vas-popover__close"
              onClick={handleClose}
              aria-label="Close value add services details"
            >
              <X size={14} />
            </button>
          </span>

          {populatedTabs.length === 0 && (
            <span className="vehicle-inspection-vas-popover__empty">All value add services have been reviewed.</span>
          )}

          {showTabs && (
            <div className="vehicle-inspection-vas-popover__tabs" role="tablist" aria-label="Value add service categories">
              {populatedTabs.map((tab) => {
                const TabIcon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={cn('vehicle-inspection-vas-popover__tab', activeTab === tab.id && 'vehicle-inspection-vas-popover__tab--active')}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <TabIcon size={13} aria-hidden="true" />
                    {tab.label}
                    <span className="vehicle-inspection-vas-popover__tab-count">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {soleTab && (
            <span className="vehicle-inspection-vas-popover__section-title">
              <soleTab.icon size={12} aria-hidden="true" /> {soleTab.label}
            </span>
          )}

          {(showTabs ? activeTab === 'renewals' : soleTab?.id === 'renewals') && renewals.length > 0 && (
            <span className="vehicle-inspection-vas-popover__section-list">{renewals.map(renderRenewalCard)}</span>
          )}

          {(showTabs ? activeTab === 'opportunity' : soleTab?.id === 'opportunity') && offers.length > 0 && (
            <span className="vehicle-inspection-vas-popover__section-list">{offers.map(renderOfferCard)}</span>
          )}

          {(showTabs ? activeTab === 'active' : soleTab?.id === 'active') && activeContracts.length > 0 && (
            <span className="vehicle-inspection-vas-popover__section-list">{activeContracts.map(renderActiveCard)}</span>
          )}
        </span>
      )}
    </span>
  );
}
