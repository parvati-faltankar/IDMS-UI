import { describe, expect, it, vi } from 'vitest';
import { blankPoInput, blankPoLine, createPoDocument, inputFromPo, partsPurchaseOrderContext as context } from './partsPurchaseOrderDomain';
import { getPartsPurchaseOrderSources } from './partsPurchaseOrderSources';
import { addPoRequisition, changePoEntryLine, displayPoEntryLine, groupPoEntryLines, isPoEntryLineComplete, isUntouchedPoLine, matchPoRequisitions, mayAddPoManual, removePoRequisition, summarizePoRequisition, type PoRequisitionSummary } from './partsPurchaseOrderEntry';
import { handleGridLastCellTab } from '../../components/common/gridKeyboard';
import { blankInput, blankLine, createDocument, demoContext, type PartsSources } from '../parts-purchase-requisition-1/partsDomain';

const now = '2026-10-28T10:00:00.000Z';
const data = () => { const source = getPartsPurchaseOrderSources(); return { ...source, policy: { ...source.policy }, financialYearOpen: () => true, periodOpen: () => true }; };
const summary = (id = 'PR1'): PoRequisitionSummary => {
  const source = data(); const product = source.products[0];
  return { id, number: id, supplierReference: '', requesterName: 'Buyer', createdAt: now, documentDate: '2026-10-28', branchId: context.branchId, status: 'Open', version: 3, lines: [1, 2].map((n) => ({ documentId: id, documentNumber: id, documentVersion: 3, lineId: `${id}-${n}`, lineVersion: n + 1, productCode: product.code, productName: product.name, uom: product.uoms[0].name, requestedQty: '20', pendingQty: String(5 + n), priority: 'Critical', requirementDate: '', supplierReference: '', branchId: context.branchId })) };
};
const valid = () => { const source = data(); const product = source.products[0]; return { ...blankPoInput(), supplierId: product.supplierIds[0], lines: [{ ...blankPoLine(), productCode: product.code, uom: product.uoms[0].name, orderQty: '1', purchaseRate: '0' }] }; };

describe('Parts PO create selection and grouping', () => {
  it('imports every pending line and its exact revision without changing headers or source data', () => {
    const source = summary(); const original = JSON.stringify(source); const input = { ...blankPoInput(), department: 'Retain', priority: 'Critical' };
    const result = addPoRequisition(input, source, context, data());
    expect(result.lines.map((line) => line.orderQty)).toEqual(['6', '7']);
    expect(result.lines.map((line) => line.source?.lineVersion)).toEqual([2, 3]);
    expect(result.lines.every((line) => line.priority === 'Critical' && line.source?.documentVersion === 3)).toBe(true);
    expect(new Set(result.lines.map((line) => line.id)).size).toBe(2);
    expect(result.department).toBe('Retain'); expect(result.priority).toBe('Critical'); expect(input.lines).toHaveLength(1); expect(JSON.stringify(source)).toBe(original);
  });
  it('replaces only the untouched initial placeholder and retains manual edits', () => {
    const input = valid(); const result = addPoRequisition(input, summary(), context, data());
    expect(result.lines[0]).toBe(input.lines[0]); expect(result.lines).toHaveLength(3);
    expect(isUntouchedPoLine({ ...blankPoLine(), purchaseRate: '0' })).toBe(false);
  });
  it.each(['multiple', 'manual', 'not-allowed', 'strict', 'branch', 'status', 'period', 'duplicate', 'access'] as const)('rejects %s without modifying existing input', (policy) => {
    const source = data(); let input = valid(); const next = summary();
    if (policy === 'multiple') { source.policy.multiplePrs = false; input = addPoRequisition(input, summary('Existing'), context, source); }
    if (policy === 'manual') source.policy.manualWithPr = false;
    if (policy === 'not-allowed') source.policy.prSelection = 'Not Allowed';
    if (policy === 'strict') { source.policy.strictSupplierReferences = true; next.supplierReference = 'other'; }
    if (policy === 'branch') next.branchId = 'other';
    if (policy === 'status') next.status = 'Closed';
    if (policy === 'period') source.periodOpen = () => false;
    if (policy === 'duplicate') input = addPoRequisition(input, next, context, source);
    const original = JSON.stringify(input);
    expect(() => addPoRequisition(input, next, policy === 'access' ? { ...context, grants: [] } : context, source)).toThrow();
    expect(JSON.stringify(input)).toBe(original);
  });
  it('removes only the unsaved selected group and restores a manual placeholder when empty', () => {
    const first = addPoRequisition(blankPoInput(), summary('First'), context, data());
    const both = addPoRequisition(first, summary('Second'), context, data());
    expect(removePoRequisition(both, 'First', null, context, data()).lines).toEqual(both.lines.slice(2));
    const empty = removePoRequisition(first, 'First', null, context, data()); expect(empty.lines).toHaveLength(1); expect(isUntouchedPoLine(empty.lines[0])).toBe(true);
  });
  it('protects saved source groups with the release hold', () => {
    const input = addPoRequisition(blankPoInput(), summary(), context, data());
    const saved = { lines: input.lines } as unknown as Parameters<typeof removePoRequisition>[2];
    expect(() => removePoRequisition(input, 'PR1', saved, context, data())).toThrow('release');
  });
  it('preserves source group order and puts manual lines last', () => {
    const manual = valid().lines[0]; const first = addPoRequisition(blankPoInput(), summary('First'), context, data()); const both = addPoRequisition(first, summary('Second'), context, data());
    expect(groupPoEntryLines([manual, ...both.lines]).map((group) => group.id)).toEqual(['pr:First', 'pr:Second', 'manual']);
  });
  it('limits suggestions to six and search to eight; excludes already selected PRs', () => {
    const all = Array.from({ length: 12 }, (_, n) => summary(`PR${n}`));
    expect(matchPoRequisitions(all, blankPoInput(), data(), '')).toHaveLength(6);
    expect(matchPoRequisitions(all, blankPoInput(), data(), 'buyer')).toHaveLength(8);
    const selected = addPoRequisition(blankPoInput(), all[0], context, data());
    expect(matchPoRequisitions(all, selected, data(), 'PR').some((item) => item.id === 'PR0')).toBe(false);
    expect(matchPoRequisitions(all, blankPoInput(), data(), all[0].lines[0].productName)).toHaveLength(8);
  });
  it('keeps manual entry consistent with required and mixed-line policies', () => {
    const source = data(); source.policy.prSelection = 'Required'; source.policy.manualWithPr = false;
    expect(mayAddPoManual(blankPoInput(), context, source)).toBe(false);
    source.policy.prSelection = 'Optional'; expect(mayAddPoManual(blankPoInput(), context, source)).toBe(true);
    const selected = addPoRequisition(blankPoInput(), summary(), context, source); expect(mayAddPoManual(selected, context, source)).toBe(false);
  });
  it('accepts zero rates for completeness and rejects missing rate, invalid quantity and UOM precision', () => {
    const input = valid(); expect(isPoEntryLineComplete(input.lines[0], input, data(), '2026-10-28')).toBe(true);
    for (const change of [{ purchaseRate: '' }, { orderQty: '0' }, { orderQty: '1.1234567' }]) expect(isPoEntryLineComplete({ ...input.lines[0], ...change }, input, data(), '2026-10-28')).toBe(false);
  });
  it('uses exclusive discounts and product provider defaults', () => {
    const source = data(); const line = { ...valid().lines[0], discountAmount: '2' };
    expect(changePoEntryLine(line, 'discountPercent', '5', source).discountAmount).toBe('');
    expect(changePoEntryLine({ ...line, discountPercent: '5' }, 'discountAmount', '1', source).discountPercent).toBe('');
    expect(changePoEntryLine(blankPoLine(), 'productCode', source.products[0].code, source)).toMatchObject({ uom: source.products[0].uoms[0].name, purchaseRate: source.products[0].defaultRate });
  });
  it('keeps saved snapshots independent of changed product masters', () => {
    const source = data(); const saved = createPoDocument('PO', 'PPO1', valid(), context, source, now); const entered = inputFromPo(saved);
    const changed = { ...source, products: source.products.map((product) => ({ ...product, name: 'Changed', taxRate: '99' })) };
    expect(displayPoEntryLine(entered.lines[0], saved, changed)).toBe(saved.lines[0]);
  });
  it('adds by Tab only at the last displayed row and accepts zero rates', () => {
    const input = valid(); const add = vi.fn(); const incomplete = vi.fn(); const event = { key: 'Tab', shiftKey: false, defaultPrevented: false, preventDefault: vi.fn() };
    handleGridLastCellTab({ event, line: input.lines[0], lineIndex: 0, lines: input.lines, canAddLine: true, isLineComplete: (line) => isPoEntryLineComplete(line, input, data(), '2026-10-28'), onAddLine: add, onIncompleteLine: incomplete }); expect(add).toHaveBeenCalledOnce();
    handleGridLastCellTab({ event, line: blankPoLine(), lineIndex: 0, lines: input.lines, canAddLine: true, isLineComplete: () => false, onAddLine: add, onIncompleteLine: incomplete }); expect(incomplete).toHaveBeenCalledOnce();
    handleGridLastCellTab({ event, line: input.lines[0], lineIndex: 0, lines: [...input.lines, blankPoLine()], canAddLine: true, isLineComplete: () => true, onAddLine: add }); expect(add).toHaveBeenCalledOnce();
  });
  it('summarizes only scoped pending source lines in an open period', () => {
    const po = data(); const product = po.products[0];
    const pr: PartsSources = { products: [{ ...product, type: 'Spare Part' }], departments: [], costCenters: [], projects: [], activePriorities: ['Critical'], duplicateLinesBlocked: true, requireCancelReason: true, suppliers: [], financialYearOpen: () => true, periodOpen: () => true };
    const document = createDocument('PR', 'PR1', { ...blankInput(), lines: [{ ...blankLine(), description: product.description, productCode: product.code, uom: product.uoms[0].name, requestedQty: '10' }] }, demoContext('Manager'), pr, now);
    expect(summarizePoRequisition(document, context, po)?.lines[0].pendingQty).toBe('10');
    expect(summarizePoRequisition({ ...document, branchId: 'elsewhere' }, context, po)).toBeNull();
    expect(summarizePoRequisition({ ...document, status: 'Closed' }, context, po)).toBeNull();
    expect(summarizePoRequisition({ ...document, lines: document.lines.map((line) => ({ ...line, pendingQty: '0' })) }, context, po)).toBeNull();
    expect(summarizePoRequisition(document, context, { ...po, periodOpen: () => false })).toBeNull();
  });
});
