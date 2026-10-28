import { CheckCircle2, ChevronDown, ChevronRight, Circle } from 'lucide-react';
import React from 'react';
import { cn } from '../../../utils/classNames';

export type MasterFormAccordionSectionState = 'default' | 'complete' | 'error' | 'partial';

type MasterFormAccordionSectionProps = {
  title: string;
  titlePrefix?: React.ReactNode;
  description?: string;
  summary?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  state?: MasterFormAccordionSectionState;
  stateLabel?: string;
  statePresentation?: 'dot' | 'label' | 'icon';
  hideAccentBorder?: boolean;
};

const STATE_ACCENT_CLASS: Record<MasterFormAccordionSectionState, string> = {
  default: 'master-form-accordion-section--state-default',
  complete: 'master-form-accordion-section--state-complete',
  error: 'master-form-accordion-section--state-error',
  partial: 'master-form-accordion-section--state-partial',
};

export function MasterFormAccordionSection({
  title,
  titlePrefix,
  description,
  summary,
  actions,
  children,
  defaultOpen = false,
  open,
  onToggle,
  state = 'default',
  stateLabel,
  statePresentation = 'dot',
  hideAccentBorder = false,
}: MasterFormAccordionSectionProps) {
  const isControlled = typeof open === 'boolean';
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const isOpen = isControlled ? open : internalOpen;
  const isCompact = statePresentation === 'icon';

  const handleToggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <section
      className={cn(
        'master-form-accordion-section',
        STATE_ACCENT_CLASS[state],
        isCompact && 'master-form-accordion-section--no-margin',
        isOpen && 'master-form-accordion-section--open'
      )}
    >
      <div
        className={cn(
          'master-form-accordion-section__accent',
          hideAccentBorder && 'master-form-accordion-section__accent--flat',
          !hideAccentBorder && isOpen && 'master-form-accordion-section__accent--open'
        )}
      >
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={isOpen}
          className={cn(
            'master-form-accordion-section__header',
            isOpen && 'master-form-accordion-section__header--open',
            'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-primary)]'
          )}
        >
          <div className="master-form-accordion-section__body-wrap">
            <div className="master-form-accordion-section__title-row">
              {titlePrefix}
              {statePresentation === 'icon' && (
                <span
                  aria-hidden={stateLabel ? undefined : true}
                  aria-label={stateLabel}
                  role={stateLabel ? 'img' : undefined}
                  title={stateLabel}
                  className={cn(
                    'master-form-accordion-section__state-icon',
                    state === 'complete' && 'master-form-accordion-section__state-icon--complete'
                  )}
                >
                  {state === 'complete' ? (
                    <CheckCircle2 size={16} fill="#16a34a" color="var(--color-surface)" />
                  ) : (
                    <Circle size={16} />
                  )}
                </span>
              )}
              <h2
                className={cn(
                  'master-form-accordion-section__title',
                  isCompact && 'master-form-accordion-section__title--compact'
                )}
              >
                {title}
              </h2>
              {state !== 'default' && statePresentation === 'label' && (
                <span title={stateLabel} className="master-form-accordion-section__state-label">
                  {stateLabel ?? state}
                </span>
              )}
              {state !== 'default' && statePresentation === 'dot' && (
                <span
                  aria-hidden={stateLabel ? undefined : true}
                  aria-label={stateLabel}
                  role={stateLabel ? 'img' : undefined}
                  title={stateLabel}
                  className="master-form-accordion-section__state-dot"
                />
              )}
              {isCompact && !isOpen && summary && (
                <div className="master-form-accordion-section__summary-inline">{summary}</div>
              )}
            </div>
            {description && <p className="master-form-accordion-section__description">{description}</p>}
            {!isCompact && !isOpen && summary && (
              <div className="master-form-accordion-section__summary">{summary}</div>
            )}
          </div>
          <div className="master-form-accordion-section__actions-wrap">
            {actions}
            {isCompact ? (
              <span
                aria-hidden="true"
                className={cn(
                  'master-form-accordion-section__chevron-plain',
                  isOpen && 'master-form-accordion-section__chevron-plain--open'
                )}
              >
                <ChevronRight size={18} />
              </span>
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  'master-form-accordion-section__chevron-badge',
                  isOpen && 'master-form-accordion-section__chevron-badge--open'
                )}
              >
                <ChevronDown size={16} />
              </span>
            )}
          </div>
        </button>
      </div>
      {isOpen && <div className="master-form-accordion-section__body">{children}</div>}
    </section>
  );
}
