import { useMemo } from 'react';
import type { ReactNode } from 'react';
import CatalogueFieldDisplaySettings from './CatalogueFieldDisplaySettings';
import type { CatalogueDisplayField } from './CatalogueFieldDisplaySettings';
import { cn } from '../../utils/classNames';

export interface CatalogueSplitViewShellProps<TItem extends { id: string }> {
  rows: TItem[];
  fields: CatalogueDisplayField<TItem>[];
  selectedFieldIds: string[];
  onSelectedFieldIdsChange: (ids: string[]) => void;
  activeItemId: string | null;
  onSelectItem: (id: string) => void;
  maxFields: number;
  listLabel: string;
  children: ReactNode;
}

/** Controlled list/frame only; callers retain selection state, preview and domain actions. */
export default function CatalogueSplitViewShell<TItem extends { id: string }>({
  rows, fields, selectedFieldIds, onSelectedFieldIdsChange,
  activeItemId, onSelectItem, maxFields, listLabel, children,
}: CatalogueSplitViewShellProps<TItem>) {
  const selectedFields = useMemo(
    () => fields.filter((field) => selectedFieldIds.includes(field.id)),
    [fields, selectedFieldIds]
  );

  return (
    <div className="catalogue-split-view">
      <div className="catalogue-split-view__list" aria-label={listLabel}>
        <div className="catalogue-split-view__list-header">
          <span>{selectedFieldIds.length} fields</span>
          <CatalogueFieldDisplaySettings
            title="Compact List Fields"
            fields={fields}
            selectedFieldIds={selectedFieldIds}
            maxFields={maxFields}
            onChange={onSelectedFieldIdsChange}
          />
        </div>

        {rows.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectItem(item.id)}
            className={cn('catalogue-split-view__item', activeItemId === item.id && 'catalogue-split-view__item--active')}
            aria-pressed={activeItemId === item.id}
          >
            <span className="catalogue-split-view__field-grid">
              {selectedFields.map((field) => (
                <span key={field.id} className="catalogue-split-view__field-row">
                  <span className="catalogue-split-view__field-label">{field.label}</span>
                  <span className={cn('catalogue-split-view__field-value', field.id === 'number' && 'catalogue-split-view__field-value--title')}>
                    {field.render(item)}
                  </span>
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
      <div className="catalogue-split-view__preview" aria-live="polite">
        {children}
      </div>
    </div>
  );
}
