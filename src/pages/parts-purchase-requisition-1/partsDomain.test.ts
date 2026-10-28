import { describe, expect, it } from 'vitest';
import { applyCommittedPoImpact, blankInput, createDocument, demoContext, deriveDocument, deriveLine, editDocument, quantityText, totals, validateInput, type CommittedPoImpact, type PartsInput, type PartsSources } from './partsDomain';

const sources: PartsSources = {
  products: [{ code: 'PART-1', name: 'Brake pad', description: 'Brake pad', type: 'Spare Part', uoms: [{ name: 'Piece', precision: 0 }] }],
  departments: [{ value: 'Parts', label: 'Parts' }], costCenters: [{ value: 'CC-PARTS', label: 'Parts Operations' }], projects: [{ value: 'PRJ-PARTS', label: 'Parts Project' }], suppliers: [{ value: 'SUP-PARTS', label: 'Parts Supplier' }],
  activePriorities: ['High'], financialYearOpen: () => true, periodOpen: () => true, duplicateLinesBlocked: true, requireCancelReason: true,
};
const line = (id = 'line-1', qty = '10') => ({ id, productCode: 'PART-1', uom: 'Piece', requestedQty: qty, description: 'Brake pad', requirementDate: '', priority: '', preferredSupplier: '', costCenter: '', project: '', remarks: '' });
const input = (): PartsInput => ({ ...blankInput(), lines: [line()] });
const context = demoContext();
const saved = () => createDocument('doc-1', 'PPR-2026-10001', input(), context, sources, '2026-10-26T09:00:00.000Z');
const impact = (effectiveQuantity: string, revision = 1, safeReversal = false): CommittedPoImpact => ({ poId: 'po-1', poLineId: 'po-line-1', revision, effectiveQuantity, committed: true, safeReversal, downstreamBlocked: false });

describe('Parts PR domain invariants', () => {
  it('rejects a closed period before normal form validations', () => {
    const bad = blankInput();
    expect(validateInput(bad, { ...sources, periodOpen: () => false }, '2026-10-26')).toEqual([{ field: 'documentDate', message: expect.any(String) }]);
  });
  it('preserves exact quantities and rejects invalid precision', () => {
    expect(quantityText(1234567)).toBe('1.234567');
    expect(validateInput({ ...input(), lines: [line('x', '1.5')] }, sources, '2026-10-26')).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'lines.x.requestedQty' })]));
    expect(totals(saved())).toMatchObject({ requested: '10', ordered: '0', cancelled: '0', pending: '10' });
  });
  it('requires at least one line and eligible product-UOM pairing', () => {
    expect(validateInput(blankInput(), sources, '2026-10-26').some((error) => error.field === 'lines')).toBe(true);
    expect(validateInput({ ...input(), lines: [{ ...line(), uom: 'Box' }] }, sources, '2026-10-26').some((error) => error.field.endsWith('uom'))).toBe(true);
  });
  it('accepts active lookup values and rejects values outside the supplied masters', () => {
    const valid = { ...input(), department: 'Parts', costCenter: 'CC-PARTS', project: 'PRJ-PARTS', supplierReference: 'SUP-PARTS', lines: [{ ...line(), preferredSupplier: 'SUP-PARTS', costCenter: 'CC-PARTS', project: 'PRJ-PARTS' }] };
    expect(validateInput(valid, sources, '2026-10-26')).toEqual([]);
    expect(validateInput({ ...valid, department: 'INACTIVE' }, sources, '2026-10-26')).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'department' })]));
  });
  it('blocks normal edit of a line with cancellation history', () => {
    const document = saved();
    const cancelled = deriveDocument({ ...document, lines: [deriveLine({ ...document.lines[0], cancelledQty: '2' })] });
    expect(() => editDocument(cancelled, { ...input(), lines: [{ ...line(), requestedQty: '9' }] }, context, sources, '2026-10-26T10:00:00.000Z')).toThrow(/cancelled quantity/);
  });
  it('requires an explicit buyer close grant', () => {
    expect(demoContext('Buyer').grants).not.toContain('close');
    expect(demoContext('Manager').grants).toContain('close');
  });
});

describe('isolated committed PO impact contract', () => {
  it('ignores uncommitted impact and blocks overconsumption', () => {
    expect(() => applyCommittedPoImpact(saved(), 'line-1', { ...impact('5'), committed: false })).toThrow(/committed/);
    expect(() => applyCommittedPoImpact(saved(), 'line-1', impact('11'))).toThrow(/pending quantity/);
  });
  it('moves through partial and full ordering without double applying the same revision', () => {
    const partial = applyCommittedPoImpact(saved(), 'line-1', impact('6'));
    expect(partial.status).toBe('Partially Ordered');
    expect(totals(partial).pending).toBe('4');
    expect(applyCommittedPoImpact(partial, 'line-1', impact('6'))).toBe(partial);
    const full = applyCommittedPoImpact(partial, 'line-1', impact('10', 2));
    expect(full.status).toBe('Closed');
    expect(totals(full).pending).toBe('0');
  });
  it('keeps mixed ordered/cancelled zero-pending demand partially ordered until manual close', () => {
    const document = saved();
    const cancelled = deriveDocument({ ...document, lines: [deriveLine({ ...document.lines[0], cancelledQty: '4' })] });
    const mixed = applyCommittedPoImpact(cancelled, 'line-1', impact('6'));
    expect(mixed.status).toBe('Partially Ordered');
    expect(totals(mixed).pending).toBe('0');
  });
  it('rejects stale/conflicting revisions and unsafe reversals, and allows safe reversal', () => {
    const full = applyCommittedPoImpact(saved(), 'line-1', impact('10', 2));
    expect(() => applyCommittedPoImpact(full, 'line-1', impact('5', 1))).toThrow(/Stale/);
    expect(() => applyCommittedPoImpact(full, 'line-1', impact('8', 2))).toThrow(/Conflicting/);
    expect(() => applyCommittedPoImpact(full, 'line-1', impact('0', 3))).toThrow(/safely reversible/);
    expect(applyCommittedPoImpact(full, 'line-1', impact('0', 3, true)).status).toBe('Open');
    expect(() => applyCommittedPoImpact(full, 'line-1', { ...impact('0', 3, true), downstreamBlocked: true })).toThrow(/safely reversible/);
  });
});
