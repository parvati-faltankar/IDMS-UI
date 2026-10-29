import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PartsReceiptCatalogueContent from './PartsReceiptCatalogueContent';
import PartsReceiptLines from './PartsReceiptLines';
import { receiptContext, receiptLookups, receiptToday, sampleReceiptRecords } from './partsReceiptData';
import { previewPolicy, receiptLineComplete } from './partsReceiptDomain';

describe('Receipt non-browser presentation', () => {
  const records = () => sampleReceiptRecords();
  const noop = () => undefined;
  it('renders actual Cards separately from the table rather than a cosmetic toggle', () => {
    const shared = { records: records(), sort: { key: 'receiptDate' as const, direction: 'desc' as const }, onSort: noop, onView: noop, onEdit: noop };
    const table = renderToStaticMarkup(createElement(PartsReceiptCatalogueContent, { ...shared, mode: 'list' }));
    const cards = renderToStaticMarkup(createElement(PartsReceiptCatalogueContent, { ...shared, mode: 'grid' }));
    expect(table).toContain('<table'); expect(table).not.toContain('<article'); expect(cards).toContain('<article'); expect(cards).not.toContain('<table'); expect(cards).toContain('Sample — no committed receipt');
    expect(table).toContain('Receipt Date'); expect(table).not.toContain('PR Date'); expect(table).toContain('Total Received Qty');
  });
  it('renders source commercial fields read-only and accepted quantity editable', () => {
    const input = records()[0].input; const lookups = receiptLookups(true);
    const html = renderToStaticMarkup(createElement(PartsReceiptLines, { input, lookups, policy: previewPolicy, editable: true, busy: false, canAdd: true, manualAllowed: true, issues: [], collapsed: {}, onToggle: noop, onChange: noop, onAdd: noop, onDelete: noop, onDetails: noop, onPreview: noop, onIncomplete: noop, complete: (line) => receiptLineComplete(line, input, previewPolicy, lookups, receiptContext, receiptToday()), register: noop }));
    const inputs = html.match(/<input[^>]*>/g) ?? [];
    expect(inputs.find((item) => item.includes('Accepted Received Qty'))).not.toContain('readOnly');
    expect(inputs.find((item) => item.includes('PO Rate Reference'))).toMatch(/readOnly|readonly/);
    expect(html).toContain('SAMPLE-PO-001'); expect(html).toContain('Receipt line details');
  });
  it('locks all editing for final or cancelled sample presentations', () => {
    const input = records()[2].input; const lookups = receiptLookups(true);
    const html = renderToStaticMarkup(createElement(PartsReceiptLines, { input, lookups, policy: previewPolicy, editable: false, busy: false, canAdd: false, manualAllowed: false, issues: [], collapsed: {}, onToggle: noop, onChange: noop, onAdd: noop, onDelete: noop, onDetails: noop, onPreview: noop, onIncomplete: noop, complete: () => false, register: noop }));
    expect(html).not.toContain('Add line'); const inputs = html.match(/<input[^>]*>/g) ?? []; expect(inputs.every((item) => /readOnly|readonly/.test(item))).toBe(true);
  });
});
