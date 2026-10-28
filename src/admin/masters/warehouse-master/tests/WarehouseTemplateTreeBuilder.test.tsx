import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { WarehouseTemplateTreeBuilder } from '../components/WarehouseTemplateTreeBuilder';
import type { WarehouseTemplateTreeNode } from '../components/warehouseTemplateSetup.types';

type ButtonProps = {
  children?: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  'aria-label'?: string;
};

function buttons(node: React.ReactNode): React.ReactElement<ButtonProps>[] {
  const found: React.ReactElement<ButtonProps>[] = [];
  React.Children.forEach(node, (child) => {
    if (!React.isValidElement<ButtonProps>(child)) return;
    if (child.type === 'button') found.push(child);
    found.push(...buttons(child.props.children));
  });
  return found;
}

const zone = {
  id: 'zone-1', name: 'Zone One', code: 'Z01', levelName: 'Zone', status: 'Draft',
  children: [{ id: 'bin-1', name: 'Bin One', code: 'B01', levelName: 'BIN', status: 'Active', children: [] }],
} as unknown as WarehouseTemplateTreeNode;

function props() {
  return {
    warehouseName: 'Main Warehouse', warehouseCode: 'WH01', nodes: [zone],
    expandedIds: new Set(['root', zone.id]),
    onToggle: vi.fn(), onAdd: vi.fn(), onEdit: vi.fn(), onBulk: vi.fn(),
  };
}

describe('WarehouseTemplateTreeBuilder', () => {
  it('shows the warehouse, expanded levels, codes, and status', () => {
    const html = renderToStaticMarkup(<WarehouseTemplateTreeBuilder {...props()} />);
    for (const text of ['Main Warehouse', 'WH01', 'Zone One', 'Z01', 'Bin One', 'B01', 'Draft', 'Active']) {
      expect(html).toContain(text);
    }
  });

  it('respects controlled root and child expansion', () => {
    const input = props();
    const collapsedRoot = renderToStaticMarkup(<WarehouseTemplateTreeBuilder {...input} expandedIds={new Set()} />);
    expect(collapsedRoot).toContain('Main Warehouse');
    expect(collapsedRoot).not.toContain('Zone One');
    const collapsedZone = renderToStaticMarkup(<WarehouseTemplateTreeBuilder {...input} expandedIds={new Set(['root'])} />);
    expect(collapsedZone).toContain('Zone One');
    expect(collapsedZone).not.toContain('Bin One');
  });

  it('passes the existing root and node ids to action callbacks', () => {
    const input = props();
    const actions = buttons(WarehouseTemplateTreeBuilder(input));
    const click = (label: string) => {
      const action = actions.find((button) => button.props['aria-label'] === label);
      expect(action, label).toBeDefined();
      action!.props.onClick!();
    };
    click('Collapse Main Warehouse');
    click('Add level under Main Warehouse');
    click('Bulk add levels under Main Warehouse');
    click('Collapse Zone One');
    click('Add level under Zone One');
    click('Bulk add levels under Zone One');
    click('Edit Zone One');
    expect(input.onToggle.mock.calls).toEqual([['root'], [zone.id]]);
    expect(input.onAdd.mock.calls).toEqual([['root'], [zone.id]]);
    expect(input.onBulk.mock.calls).toEqual([['root'], [zone.id]]);
    expect(input.onEdit).toHaveBeenCalledWith(zone.id);
  });

  it('honors root action guards and omits bulk actions when no callback exists', () => {
    const input = props();
    const actions = buttons(WarehouseTemplateTreeBuilder({ ...input, rootCanAdd: false, rootCanBulk: false }));
    expect(actions.find((button) => button.props['aria-label'] === 'Add level under Main Warehouse')?.props.disabled).toBe(true);
    expect(actions.find((button) => button.props['aria-label'] === 'Bulk add levels under Main Warehouse')?.props.disabled).toBe(true);
    const html = renderToStaticMarkup(<WarehouseTemplateTreeBuilder {...input} onBulk={undefined} nodes={[]} />);
    expect(html).not.toContain('Bulk');
    expect(html).toContain('No levels configured.');
  });
});
