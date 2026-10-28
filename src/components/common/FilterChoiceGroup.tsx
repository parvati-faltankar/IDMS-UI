import type React from 'react';
import { Check, Search } from 'lucide-react';
import { cn } from '../../utils/classNames';

export type FilterChoiceOption = {
  value: string;
  label: string;
  helper?: string;
};

function getFilterChoiceId(idPrefix: string, sectionId: string, value: string): string {
  const normalizedValue = value || 'all';

  return `${idPrefix}-${sectionId}-${normalizedValue.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`;
}

const FilterChoiceGroup: React.FC<{
  /** Retains the caller's existing DOM ID namespace. */
  idPrefix: string;
  sectionId: string;
  name: string;
  ariaLabel: string;
  options: FilterChoiceOption[];
  selectionMode?: 'single' | 'multiple';
  value?: string;
  values?: string[];
  onChange?: (value: string) => void;
  onValuesChange?: (values: string[]) => void;
  searchValue?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  onSearchChange?: (value: string) => void;
}> = ({
  idPrefix,
  sectionId,
  name,
  ariaLabel,
  options,
  selectionMode = 'single',
  value = '',
  values = [],
  onChange,
  onValuesChange,
  searchValue = '',
  searchPlaceholder = 'Search options',
  emptyLabel = 'No options found.',
  onSearchChange,
}) => {
  const normalizedSearchValue = searchValue.trim().toLowerCase();
  const visibleOptions = normalizedSearchValue
    ? options.filter((option) => option.label.toLowerCase().includes(normalizedSearchValue))
    : options;
  const isMultiple = selectionMode === 'multiple';
  const selectedValues = isMultiple ? values : value ? [value] : [];

  const handleSelectOption = (optionValue: string) => {
    if (!isMultiple) {
      onChange?.(optionValue);
      return;
    }

    if (!optionValue) {
      onValuesChange?.([]);
      return;
    }

    const nextValues = selectedValues.includes(optionValue)
      ? selectedValues.filter((selectedValue) => selectedValue !== optionValue)
      : [...selectedValues, optionValue];

    onValuesChange?.(nextValues);
  };

  return (
    <div className="enterprise-filter-dialog__choice-stack">
      {onSearchChange && (
        <label className="enterprise-filter-dialog__search">
          <Search size={16} className="enterprise-filter-dialog__search-icon" aria-hidden="true" />
          <input
            type="search"
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            className="enterprise-filter-dialog__search-input"
          />
        </label>
      )}

      <div className="enterprise-filter-dialog__choice-list" role={isMultiple ? 'group' : 'radiogroup'} aria-label={ariaLabel}>
        {visibleOptions.map((option) => {
          const isSelected = option.value ? selectedValues.includes(option.value) : selectedValues.length === 0;
          const optionId = getFilterChoiceId(idPrefix, sectionId, option.value);

          return (
            <label
              key={option.value || 'all'}
              htmlFor={optionId}
              className={cn(
                'enterprise-filter-dialog__choice',
                isSelected && 'enterprise-filter-dialog__choice--selected'
              )}
            >
              <input
                id={optionId}
                type={isMultiple ? 'checkbox' : 'radio'}
                name={name}
                value={option.value}
                checked={isSelected}
                onChange={() => handleSelectOption(option.value)}
                className="enterprise-filter-dialog__choice-input"
              />
              <span className="enterprise-filter-dialog__choice-control" aria-hidden="true">
                <Check size={13} />
              </span>
              <span className="enterprise-filter-dialog__choice-copy">
                <span className="enterprise-filter-dialog__choice-title">{option.label}</span>
                {option.helper && <span className="enterprise-filter-dialog__choice-helper">{option.helper}</span>}
              </span>
            </label>
          );
        })}

        {visibleOptions.length === 0 && (
          <div className="enterprise-filter-dialog__no-results">{emptyLabel}</div>
        )}
      </div>
    </div>
  );
};

export default FilterChoiceGroup;
