import type { CSSProperties, ReactNode } from 'react';
import { ChevronDown, ChevronRight, Pencil, Plus, Rows3 } from 'lucide-react';
import type { WarehouseTemplateTreeNode } from './warehouseTemplateSetup.types';
import { WarehouseStatusBadge } from './WarehouseStatusBadge';

interface WarehouseTemplateTreeBuilderProps {
  warehouseName: string;
  warehouseCode: string;
  nodes: readonly WarehouseTemplateTreeNode[];
  expandedIds: ReadonlySet<string>;
  onToggle: (nodeId: string) => void;
  onAdd: (parentId: string) => void;
  onEdit: (nodeId: string) => void;
  onBulk?: (parentId: string) => void;
  rootCanAdd?: boolean;
  rootCanBulk?: boolean;
}

const listStyle: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 };
const rowStyle: CSSProperties = {
  display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '10px 12px',
  border: '1px solid var(--color-border)', borderRadius: 8,
  background: 'var(--color-surface)', color: 'var(--color-text)',
};
const buttonStyle: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
  minWidth: 32, minHeight: 32, padding: '4px 8px', borderRadius: 6,
  border: '1px solid var(--color-border)', background: 'var(--color-surface)',
  color: 'var(--color-text)', cursor: 'pointer', fontSize: 12,
};
const childListStyle: CSSProperties = {
  ...listStyle, marginLeft: 16, paddingLeft: 12, borderLeft: '1px solid var(--color-border)',
};

export function WarehouseTemplateTreeBuilder({
  warehouseName, warehouseCode, nodes, expandedIds, onToggle, onAdd, onEdit, onBulk,
  rootCanAdd = true, rootCanBulk = true,
}: WarehouseTemplateTreeBuilderProps) {
  function renderNode(node: WarehouseTemplateTreeNode): ReactNode {
    const expanded = expandedIds.has(node.id);
    return (
      <li key={node.id} style={{ paddingTop: 8 }}>
        <div style={rowStyle}>
          {node.children.length > 0 ? (
            <button type="button" style={buttonStyle} aria-expanded={expanded}
              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`}
              onClick={() => onToggle(node.id)}>
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : <span aria-hidden="true" style={{ width: 32 }} />}
          <div style={{ flex: '1 1 140px', minWidth: 0, overflowWrap: 'anywhere' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{node.name}</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
              {node.code}{node.levelName ? ` · ${node.levelName}` : ''}
            </div>
          </div>
          <WarehouseStatusBadge status={node.status} size="sm" />
          <button type="button" style={buttonStyle} aria-label={`Add level under ${node.name}`}
            onClick={() => onAdd(node.id)}><Plus size={14} /> Add</button>
          {onBulk && (
            <button type="button" style={buttonStyle} aria-label={`Bulk add levels under ${node.name}`}
              onClick={() => onBulk(node.id)}><Rows3 size={14} /> Bulk</button>
          )}
          <button type="button" style={buttonStyle} aria-label={`Edit ${node.name}`}
            onClick={() => onEdit(node.id)}><Pencil size={14} /> Edit</button>
        </div>
        {expanded && node.children.length > 0 && (
          <ul style={childListStyle}>{node.children.map(renderNode)}</ul>
        )}
      </li>
    );
  }

  const rootExpanded = expandedIds.has('root');
  return (
    <ul aria-label="Warehouse level hierarchy" style={listStyle} data-testid="warehouse-template-tree">
      <li>
        <div style={rowStyle}>
          <button type="button" style={buttonStyle} aria-expanded={rootExpanded}
            aria-label={`${rootExpanded ? 'Collapse' : 'Expand'} ${warehouseName}`}
            onClick={() => onToggle('root')}>
            {rootExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          <div style={{ flex: '1 1 140px', minWidth: 0, overflowWrap: 'anywhere' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{warehouseName}</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{warehouseCode}</div>
          </div>
          <button type="button" style={{ ...buttonStyle, opacity: rootCanAdd ? 1 : 0.5 }}
            disabled={!rootCanAdd} aria-label={`Add level under ${warehouseName}`}
            onClick={() => onAdd('root')}><Plus size={14} /> Add level</button>
          {onBulk && (
            <button type="button" style={{ ...buttonStyle, opacity: rootCanBulk ? 1 : 0.5 }}
              disabled={!rootCanBulk} aria-label={`Bulk add levels under ${warehouseName}`}
              onClick={() => onBulk('root')}><Rows3 size={14} /> Bulk</button>
          )}
        </div>
        {rootExpanded && (
          <ul style={childListStyle}>
            {nodes.length > 0 ? nodes.map(renderNode) : (
              <li style={{ padding: 12, fontSize: 13, color: 'var(--color-text-muted)' }}>
                No levels configured.
              </li>
            )}
          </ul>
        )}
      </li>
    </ul>
  );
}
