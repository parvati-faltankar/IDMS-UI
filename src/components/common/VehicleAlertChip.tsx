import type React from 'react';
import { AlertTriangle, CalendarClock, Repeat, Settings, ShieldCheck, type LucideIcon } from 'lucide-react';
import { cn } from '../../utils/classNames';

export type VehicleAlertTone = 'danger' | 'warning' | 'success' | 'repeat' | 'future-advise' | 'vas';

/**
 * Canonical vehicle-alert kinds. Each maps to a fixed tone + icon so a recall
 * looks the same on every screen that surfaces one.
 */
export type VehicleAlertKind = 'recall' | 'repeat' | 'hex-update' | 'future-advise' | 'vas' | 'custom';

const alertKindPresets: Record<Exclude<VehicleAlertKind, 'custom'>, { tone: VehicleAlertTone; icon: LucideIcon; label: string }> = {
  recall: { tone: 'danger', icon: AlertTriangle, label: 'Recall' },
  repeat: { tone: 'repeat', icon: Repeat, label: 'Repeat' },
  'hex-update': { tone: 'success', icon: Settings, label: 'Hex update' },
  'future-advise': { tone: 'future-advise', icon: CalendarClock, label: 'Future advise' },
  vas: { tone: 'vas', icon: ShieldCheck, label: 'VAS' },
};

interface VehicleAlertChipProps {
  kind: VehicleAlertKind;
  /** Overrides the preset label; required when kind is 'custom'. */
  label?: string;
  /** Overrides the preset tone; required when kind is 'custom'. */
  tone?: VehicleAlertTone;
  icon?: LucideIcon;
  count?: number;
  title?: string;
  /**
   * Supplying a handler renders a button. Without one the chip renders as a span,
   * so it can sit inside an existing interactive row without nesting buttons.
   */
  onClick?: () => void;
  className?: string;
}

const VehicleAlertChip: React.FC<VehicleAlertChipProps> = ({
  kind,
  label,
  tone,
  icon,
  count,
  title,
  onClick,
  className,
}) => {
  const preset = kind === 'custom' ? null : alertKindPresets[kind];
  const resolvedTone = tone ?? preset?.tone ?? 'warning';
  const resolvedLabel = label ?? preset?.label ?? '';
  const ChipIcon = icon ?? preset?.icon ?? AlertTriangle;

  const content = (
    <>
      <ChipIcon size={13} aria-hidden="true" />
      {resolvedLabel}
      {count != null && <span className="alert-chip__count">{count}</span>}
    </>
  );

  const chipClassName = cn('alert-chip', `alert-chip--${resolvedTone}`, className);

  if (!onClick) {
    return (
      <span className={chipClassName} title={title}>
        {content}
      </span>
    );
  }

  return (
    <button type="button" className={chipClassName} onClick={onClick} title={title}>
      {content}
    </button>
  );
};

export default VehicleAlertChip;
