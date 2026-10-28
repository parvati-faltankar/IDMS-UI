import type { CSSProperties } from 'react';

export interface TagSelectProps {
  options: string[];
  selected: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
  placeholder?: string;
  /** Preserves the two existing supplier control presentations. */
  variant?: 'compact' | 'rounded';
}

const compactStyles: Record<'container' | 'tag' | 'remove' | 'select', CSSProperties> = {
  container: {
    display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '8px',
    border: '1px solid var(--color-border)', borderRadius: '8px',
    background: 'var(--color-surface)', minHeight: '42px', alignItems: 'flex-start',
  },
  tag: {
    display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px',
    background: 'color-mix(in srgb, var(--color-primary) 12%, var(--color-surface))',
    color: 'var(--color-primary)', fontSize: '11px', fontWeight: 600, borderRadius: '4px',
  },
  remove: {
    background: 'none', border: 'none', cursor: 'pointer', color: 'inherit',
    padding: '0 1px', lineHeight: 1,
  },
  select: {
    border: 'none', outline: 'none', background: 'transparent', fontSize: '11px',
    color: 'var(--color-text-muted)', cursor: 'pointer', padding: '2px 0',
  },
};

const roundedStyles: Record<'container' | 'tag' | 'remove' | 'select', CSSProperties> = {
  container: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px',
    padding: '5px 8px', minHeight: '38px',
    border: '1px solid var(--color-border)', borderRadius: '8px',
    background: 'var(--color-surface)', boxSizing: 'border-box',
  },
  tag: {
    display: 'inline-flex', alignItems: 'center', gap: '4px',
    padding: '2px 8px', borderRadius: '9999px', flexShrink: 0,
    background: '#EFF6FF', color: '#1D4ED8', fontSize: '12px', fontWeight: 500,
  },
  remove: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: '14px', height: '14px', borderRadius: '50%',
    border: 'none', background: 'transparent', cursor: 'pointer',
    color: '#1D4ED8', fontSize: '14px', padding: 0, lineHeight: 1,
  },
  select: {
    flex: '1 1 140px', minWidth: '120px',
    border: 'none', outline: 'none', background: 'transparent',
    color: 'var(--color-text)', fontSize: '13px', cursor: 'pointer', padding: '2px 0',
  },
};

export default function TagSelect({
  options, selected, onChange, disabled, placeholder, variant = 'compact',
}: TagSelectProps) {
  const rounded = variant === 'rounded';
  const styles = rounded ? roundedStyles : compactStyles;

  return (
    <div style={rounded ? {
      ...styles.container,
      background: disabled ? 'var(--color-surface-subtle)' : 'var(--color-surface)',
    } : styles.container}>
      {selected.map((value) => (
        <span key={value} style={styles.tag}>
          {value}
          {!disabled && (
            <button
              type="button"
              onClick={() => onChange(selected.filter((item) => item !== value))}
              style={styles.remove}
            >
              ×
            </button>
          )}
        </span>
      ))}
      {!disabled && (
        <select
          value=""
          onChange={(event) => {
            const value = event.target.value;
            if (value && !selected.includes(value)) onChange([...selected, value]);
          }}
          style={rounded ? {
            ...styles.select,
            color: selected.length === 0 ? 'var(--color-text-muted)' : 'var(--color-text)',
          } : styles.select}
        >
          <option value="">{placeholder ?? (rounded ? 'Select to add…' : '+ Add…')}</option>
          {options.filter((option) => !selected.includes(option)).map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      )}
      {rounded && disabled && selected.length === 0 && (
        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>—</span>
      )}
    </div>
  );
}
