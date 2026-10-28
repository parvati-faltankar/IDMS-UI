import type React from 'react';

// Keep existing HTML semantics and presentation separate for compatibility.
export interface ToggleProps { checked: boolean; onChange: (v: boolean) => void; activeColor?: string; }
export const Toggle: React.FC<ToggleProps> = ({ checked, onChange, activeColor = '#2563EB' }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    style={{
      width: '44px', height: '24px', borderRadius: '12px',
      background: checked ? activeColor : '#D1D5DB',
      border: 'none', cursor: 'pointer', position: 'relative',
      transition: 'background 0.2s', flexShrink: 0,
    }}
  >
    <span style={{
      position: 'absolute', top: '2px',
      left: checked ? '22px' : '2px', width: '20px', height: '20px',
      borderRadius: '50%', background: 'white',
      boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
      transition: 'left 0.2s',
    }} />
  </button>
);

export interface LabeledSwitchProps {
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
  size?: 'sm' | 'md';
}
export const LabeledSwitch: React.FC<LabeledSwitchProps> = ({ value, onChange, disabled, label, description, size = 'md' }) => {
  const w = size === 'sm' ? 32 : 40;
  const h = size === 'sm' ? 18 : 22;
  const d = size === 'sm' ? 12 : 16;
  return (
    <div style={{ display: 'flex', alignItems: label ? 'flex-start' : 'center', gap: '10px' }}>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        disabled={disabled}
        onClick={() => !disabled && onChange(!value)}
        style={{
          flexShrink: 0, width: w, height: h, borderRadius: 9999,
          background: value ? 'var(--color-primary)' : 'var(--color-border)',
          border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
          position: 'relative', transition: 'background 0.2s', padding: 0,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <span style={{
          position: 'absolute', top: (h - d) / 2, left: value ? w - d - (h - d) / 2 : (h - d) / 2,
          width: d, height: d, borderRadius: '50%', background: 'white',
          transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        }} />
      </button>
      {label && (
        <div>
          <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text)' }}>{label}</div>
          {description && <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', lineHeight: 1.4 }}>{description}</div>}
        </div>
      )}
    </div>
  );
};

export interface CheckboxSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  indicatorClassName: string;
}

/** Compose inside the caller's existing label; the fragment adds no DOM wrapper. */
export function CheckboxSwitch({ checked, onChange, indicatorClassName }: CheckboxSwitchProps) {
  return (
    <>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className={indicatorClassName} aria-hidden="true" />
    </>
  );
}
