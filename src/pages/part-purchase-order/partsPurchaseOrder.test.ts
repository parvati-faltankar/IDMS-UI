import { describe, expect, it } from 'vitest';
import { createEmptyCatalogueViewCriteria, type CatalogueViewDefinition } from '../../utils/catalogueViews';
import { blankPoInput, blankPoLine, createPoDocument, editPoDocument, inputFromPo, partsPurchaseOrderContext, poTotals, validatePoInput, type PartsPurchaseOrderContext, type PartsPurchaseOrderInput, type PartsPurchaseOrderSources } from './partsPurchaseOrderDomain';
import { partsPurchaseOrderDemoPolicy } from './partsPurchaseOrderPolicy';
import { emptyPoFilters, poFilterDateError, projectPo, queryPoRows, type PoCatalogueQuery } from './partsPurchaseOrderCatalogue';
import { nextPoSequence, partsPurchaseOrderRepository, poCommandSignature, validatePoCommandAccess, validatePoSourceClaim, type PartsPurchaseOrderCommand } from './partsPurchaseOrderRepository';
import { applyCommittedPoImpact, blankInput as blankPrInput, blankLine as blankPrLine, createDocument as createPrDocument, demoContext as prContext, type PartsSources } from '../parts-purchase-requisition-1/partsDomain';
import { createPoId } from './partsPurchaseOrderId';

const now = '2026-10-28T10:00:00.000Z';
const sources = (): PartsPurchaseOrderSources => ({
  policy: { ...partsPurchaseOrderDemoPolicy },
  suppliers: [{ id: 'SUP', name: 'Original Supplier', contactName: 'Contact', contactNumber: '123', email: 'supplier@example.test', gstin: 'GST', address: 'Original address', placeOfSupply: 'State', productIds: ['PART'] }],
  products: [{ code: 'PART', name: 'Part', description: 'Original part', hsnSac: '8708', uoms: [{ name: 'Piece', precision: 0 }, { name: 'Litre', precision: 3 }], taxRate: '18', defaultRate: '10.00', supplierIds: ['SUP'], availableQty: '20' }],
  departments: [{ value: 'Parts', label: 'Parts' }], priorities: ['High'], paymentModes: [], paymentMethods: [], paymentTerms: [], locations: [{ value: 'Branch', label: 'Branch' }], shippingTerms: [], shippingMethods: [], transporters: [], insuranceProviders: [], cancelReasons: [], financialYearOpen: () => true, periodOpen: () => true,
});
const context = (): PartsPurchaseOrderContext => ({ ...partsPurchaseOrderContext, grants: [...partsPurchaseOrderContext.grants] });
const input = (): PartsPurchaseOrderInput => ({ ...blankPoInput(), supplierId: 'SUP', lines: [{ ...blankPoLine(), id: 'line', productCode: 'PART', uom: 'Piece', orderQty: '10', purchaseRate: '10.00' }] });
const sourced = (documentId = 'PR-1', lineId = 'PR-L1') => ({ ...input().lines[0], origin: 'PR-derived' as const, source: { documentId, documentNumber: documentId, documentVersion: 1, lineId, lineVersion: 1, requestedQty: '20', pendingQtyAtSelection: '20', supplierReference: 'SUP', branchId: 'demo-branch' } });
const saved = (id = 'PO-1') => createPoDocument(id, `PPO-2026-${id}`, input(), context(), sources(), now);
const view: CatalogueViewDefinition = { id: 'all', name: 'All', kind: 'system', entityKey: 'part-purchase-order', criteria: createEmptyCatalogueViewCriteria(), sort: null };
const query = (overrides: Partial<PoCatalogueQuery> = {}): PoCatalogueQuery => ({ search: '', filters: { ...emptyPoFilters }, insight: 'all', view, views: [view], currentUser: context().userName, sort: { key: 'documentDate', direction: 'desc' }, today: '2026-10-28', ...overrides });
const issues = (value: PartsPurchaseOrderInput, supplied = sources()) => validatePoInput(value, supplied, '2026-10-28');

describe('Parts PO published policy and creation', () => {
  it.each(['Required', 'Optional', 'Not Allowed'] as const)('enforces %s for manual-only entry', (policy) => {
    const data = sources(); data.policy.prSelection = policy;
    expect(issues(input(), data).some((error) => error.field === 'source')).toBe(policy === 'Required');
  });
  it.each(['Required', 'Optional', 'Not Allowed'] as const)('enforces %s for sourced entry', (policy) => {
    const data = sources(); data.policy.prSelection = policy;
    expect(issues({ ...input(), lines: [sourced()] }, data).some((error) => error.field === 'source')).toBe(policy === 'Not Allowed');
  });
  it('rejects unpublished and absent policy rather than assuming Optional', () => {
    const data = sources(); data.policy.published = false;
    expect(issues(input(), data)[0].field).toBe('configuration');
    expect(issues(input(), { ...data, policy: undefined as unknown as typeof data.policy })[0].field).toBe('configuration');
  });
  it.each([true, false])('enforces multiple PRs = %s', (multiplePrs) => {
    const data = sources(); data.policy.multiplePrs = multiplePrs;
    const value = { ...input(), lines: [sourced(), { ...sourced('PR-2'), id: 'second' }] };
    expect(issues(value, data).some((error) => error.field === 'source')).toBe(!multiplePrs);
  });
  it.each([true, false])('enforces manual-with-PR = %s without comparing manual branch', (manualWithPr) => {
    const data = sources(); data.policy.manualWithPr = manualWithPr;
    const value = { ...input(), lines: [sourced(), { ...sourced('PR-2'), id: 'second' }, { ...input().lines[0], id: 'manual' }] };
    expect(issues(value, data).length).toBe(manualWithPr ? 0 : 1);
  });
  it('rejects source branch mismatch and forged line origin', () => {
    const second = { ...sourced('PR-2'), id: 'second' }; second.source.branchId = 'other';
    expect(issues({ ...input(), lines: [sourced(), second] })).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'source' })]));
    expect(issues({ ...input(), lines: [{ ...sourced(), origin: 'Manual' }] }).some((error) => error.field.endsWith('origin'))).toBe(true);
  });
  it('allows mixed informational Supplier references unless strict mode is published', () => {
    const line = sourced(); line.source.supplierReference = 'OTHER';
    expect(issues({ ...input(), lines: [line] })).toEqual([]);
    const data = sources(); data.policy.strictSupplierReferences = true;
    expect(issues({ ...input(), lines: [line] }, data).some((error) => error.field === 'source')).toBe(true);
  });
  it('requires an explicitly permitted direct or source path', () => {
    const actor = context(); actor.grants = actor.grants.filter((grant) => grant !== 'create-direct');
    expect(() => createPoDocument('id', 'number', input(), actor, sources(), now)).toThrow('access');
    actor.grants = actor.grants.filter((grant) => grant !== 'source-pr');
    expect(() => createPoDocument('id', 'number', { ...input(), lines: [sourced()] }, actor, sources(), now)).toThrow('access');
  });
});

describe('Parts PO input, snapshots and protected state', () => {
  it.each(['supplier', 'product', 'uom', 'lines'])('requires %s before commitment', (field) => {
    const value = input();
    if (field === 'supplier') value.supplierId = '';
    if (field === 'product') value.lines[0].productCode = '';
    if (field === 'uom') value.lines[0].uom = '';
    if (field === 'lines') value.lines = [];
    expect(issues(value).length).toBeGreaterThan(0);
  });
  it.each(['Expired', 'Closed', 'Cancelled'] as const)('rejects normal edits of %s documents', (status) => {
    const document = saved(); document.status = status;
    expect(() => editPoDocument(document, inputFromPo(document), context(), sources(), now)).toThrow('status');
  });
  it('rejects aggregate quantities beyond the exact local range', () => {
    const value = input(); value.lines[0].orderQty = '9007199254'; value.lines[0].purchaseRate = '0.01';
    value.lines.push({ ...value.lines[0], id: 'second' });
    const data = sources(); data.policy.duplicateLinesBlocked = false;
    expect(issues(value, data).some((error) => error.message.includes('Document totals'))).toBe(true);
  });
  it.each(['0', '-1', '1.5', 'invalid'])('rejects invalid Piece quantity %s', (orderQty) => {
    const value = input(); value.lines[0].orderQty = orderQty;
    expect(issues(value).some((error) => error.field.endsWith('orderQty'))).toBe(true);
  });
  it('supports mapped precision and blocks excess current source allowance', () => {
    const value = input(); value.lines[0] = { ...value.lines[0], uom: 'Litre', orderQty: '1.125' };
    expect(issues(value)).toEqual([]);
    const line = sourced(); line.orderQty = '21';
    expect(issues({ ...input(), lines: [line] }).some((error) => error.field.endsWith('orderQty'))).toBe(true);
  });
  it('allows eligible products without Supplier mapping only when configured', () => {
    const data = sources(); data.products[0].supplierIds = [];
    expect(issues(input(), data).some((error) => error.field.endsWith('productCode'))).toBe(true);
    data.policy.supplierMapping = false;
    expect(issues(input(), data)).toEqual([]);
  });
  it('rejects duplicate source keys even when manual duplicates are allowed', () => {
    const data = sources(); data.policy.duplicateLinesBlocked = false;
    expect(issues({ ...input(), lines: [sourced(), { ...sourced(), id: 'second' }] }, data).some((error) => error.message.includes('Duplicate'))).toBe(true);
  });
  it('blocks the fiscal period before other business checks', () => {
    expect(issues(blankPoInput(), { ...sources(), periodOpen: () => false })[0].field).toBe('documentDate');
  });
  it('validates current picklists, date validity, dependencies and text limits', () => {
    const value = { ...input(), department: 'inactive', validTillDate: '2026-02-30', insuranceAddress: 'unmapped', remarks: 'x'.repeat(2001) };
    expect(issues(value)).toEqual(expect.arrayContaining(['department', 'validTillDate', 'insuranceAddress', 'remarks'].map((field) => expect.objectContaining({ field }))));
  });
  it.each([{ purchaseRate: '-1' }, { discountPercent: '101' }, { discountAmount: '1000' }, { discountAmount: '1', discountPercent: '1' }, { purchaseRate: '90071992547409.91' }])('rejects invalid commercial inputs %j', (changes) => {
    const value = input(); Object.assign(value.lines[0], changes);
    expect(issues(value).length).toBeGreaterThan(0);
  });
  it('computes exact local fixture totals and ignores injected derived fields', () => {
    const value = input(); Object.assign(value, { status: 'Closed', currency: 'USD' }); Object.assign(value.lines[0], { receivedQty: '9', lineAmount: '0', deleted: true });
    const document = createPoDocument('id', 'number', value, context(), sources(), now);
    expect(document.status).toBe('Open'); expect(document.currency).toBe('INR');
    expect(document.lines[0]).toMatchObject({ receivedQty: '0', lineAmount: '118.00', deleted: false });
    expect(poTotals(document).grandTotal).toBe('118.00');
  });
  it('preserves the historical Supplier snapshot on unrelated edit', () => {
    const document = saved(); const data = sources(); data.suppliers[0].name = 'Master renamed'; data.suppliers[0].address = 'Master changed';
    const edited = editPoDocument(document, { ...inputFromPo(document), remarks: 'new note' }, context(), data, now);
    expect(edited.supplierSnapshot).toEqual(document.supplierSnapshot);
  });
  it('preserves saved creation mode even for historical manual-only records', () => {
    const document = saved(); document.creationMode = 'Purchase Requisition-based';
    expect(editPoDocument(document, inputFromPo(document), context(), sources(), now).creationMode).toBe('Purchase Requisition-based');
  });
  it('protects source identity, creation mode and saved PR reductions', () => {
    const document = createPoDocument('id', 'number', { ...input(), lines: [sourced()] }, context(), sources(), now);
    const value = inputFromPo(document); value.lines[0].source!.lineId = 'forged';
    expect(() => editPoDocument(document, value, context(), sources(), now)).toThrow('source identity');
    const reduced = inputFromPo(document); reduced.lines[0].orderQty = '5';
    expect(() => editPoDocument(document, reduced, context(), sources(), now)).toThrow('source release');
  });
  it('preserves processed line values and both progress dimensions during header-only edit', () => {
    const document = saved(); document.lines[0].receivedQty = '3'; document.lines[0].status = 'Partially Received'; document.receiptProgress = 'Partially Received';
    const edited = editPoDocument(document, { ...inputFromPo(document), remarks: 'note' }, context(), sources(), now);
    expect(edited.lines[0]).toEqual(document.lines[0]); expect(edited.receiptProgress).toBe(document.receiptProgress); expect(edited.invoiceProgress).toBe(document.invoiceProgress);
    const bad = inputFromPo(document); bad.lines[0].discountPercent = '1';
    expect(() => editPoDocument(document, bad, context(), sources(), now)).toThrow('protected');
  });
  it('does not restore deleted lines or remove saved lines through generic edit', () => {
    const document = saved(); const second = { ...document.lines[0], id: 'deleted', sequence: 2, deleted: true }; document.lines.push(second);
    const value = inputFromPo(document); value.lines.push({ ...value.lines[0], id: 'deleted' });
    const data = sources(); data.policy.duplicateLinesBlocked = false;
    expect(() => editPoDocument(document, value, context(), data, now)).toThrow('restored');
    const addition = inputFromPo(document); addition.lines.push({ ...addition.lines[0], id: 'new-line' });
    expect(editPoDocument(document, addition, context(), data, now).lines.find((line) => line.id === 'new-line')?.sequence).toBe(3);
    expect(() => editPoDocument(saved(), { ...input(), lines: [{ ...input().lines[0], id: 'replacement' }] }, context(), sources(), now)).toThrow('Delete line');
  });
});

describe('Parts PO catalogue query', () => {
  it('sorts numeric balances and amounts numerically with stable tie breaks', () => {
    const documents = ['2', '10', '3'].map((qty, index) => { const value = input(); value.lines[0].orderQty = qty; return projectPo(createPoDocument(String(index), String(index), value, context(), sources(), now)); });
    expect(queryPoRows(documents, query({ sort: { key: 'ordered', direction: 'asc' } })).items.map((row) => row.totals.ordered)).toEqual(['2', '3', '10']);
  });
  it('keeps insight counts scoped before applying the selected insight', () => {
    const first = saved(); const second = saved('second'); second.status = 'Closed'; second.supplierSnapshot = { ...second.supplierSnapshot, name: 'Other' };
    const result = queryPoRows([first, second].map(projectPo), query({ search: 'Original', insight: 'open' }));
    expect(result.counts.all).toBe(1); expect(result.counts.open).toBe(1); expect(result.total).toBe(1);
  });
  it('ignores deleted product matches and keeps source reference search', () => {
    const document = saved(); document.lines.push({ ...document.lines[0], id: 'deleted', productName: 'DeletedOnly', deleted: true });
    expect(queryPoRows([projectPo(document)], query({ search: 'DeletedOnly' })).total).toBe(0);
    document.lines[0].source = sourced().source;
    expect(queryPoRows([projectPo(document)], query({ search: 'PR-1' })).total).toBe(1);
  });
  it('returns all matching records for PR-style incremental rendering without page truncation', () => {
    const rows = Array.from({ length: 145 }, (_, index) => projectPo(saved(String(index))));
    const result = queryPoRows(rows, query());
    expect(result.total).toBe(145); expect(result.items).toHaveLength(145);
    expect(queryPoRows([], query()).items).toEqual([]);
    expect(queryPoRows(rows, query({ filters: { ...emptyPoFilters, status: 'Cancelled' } })).items).toEqual([]);
  });
  it('applies saved owner/status/date criteria with current filters', () => {
    const document = saved(); document.buyerName = 'Other buyer';
    const mine = { ...view, criteria: { ...view.criteria, ownerScope: 'me' as const } };
    expect(queryPoRows([projectPo(document)], query({ view: mine })).total).toBe(0);
    expect(queryPoRows([projectPo(saved())], query({ filters: { ...emptyPoFilters, branch: 'other' } })).total).toBe(0);
    expect(poFilterDateError({ ...emptyPoFilters, from: '2026-10-29', to: '2026-10-28' })).not.toBe('');
  });
});

describe('Parts PO command gates and retry identity', () => {
  it('loads the New route module through its real dynamic import without mounting the application', async () => {
    const route = await import('./PartsPurchaseOrderDocumentPage');
    expect(typeof route.default).toBe('function');
  }, 15000);
  it('can generate a version-4 identifier when LAN HTTP has no randomUUID API', () => {
    const provider = { getRandomValues: (bytes: Uint8Array) => bytes.fill(42) } as unknown as Crypto;
    expect(createPoId(provider)).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    expect(new Set(Array.from({ length: 10 }, () => createPoId())).size).toBe(10);
  });
  it('has no default attachment or output grants', () => {
    for (const grant of ['print', 'export', 'attachment-add', 'attachment-remove', 'attachment-view', 'attachment-download']) expect(context().grants).not.toContain(grant);
  });
  it('requires Manager persona and separate Cancel/Close assignment', () => {
    const actor = context(); actor.persona = 'Procurement Buyer';
    expect(() => validatePoCommandAccess(actor, sources(), { id: 'id', type: 'cancel-document' })).toThrow('Procurement Manager');
    actor.persona = 'Procurement Manager'; actor.grants = actor.grants.filter((grant) => grant !== 'close');
    expect(() => validatePoCommandAccess(actor, sources(), { id: 'id', type: 'manual-close' })).toThrow('access');
  });
  it('does not let an audit-only persona use a misassigned write grant', () => {
    const actor = context(); actor.persona = 'Auditor';
    expect(() => validatePoCommandAccess(actor, sources(), { id: 'id', type: 'create' })).toThrow('persona');
  });
  it.each(['cancel-line', 'cancel-document', 'manual-close'] as const)('blocks held %s before opening IndexedDB', async (type) => {
    await expect(partsPurchaseOrderRepository.execute(context(), sources(), { id: 'id', type })).rejects.toThrow(/unavailable/);
  });
  it('blocks attachment operations even when a fixture explicitly grants them', async () => {
    const actor = context(); actor.grants.push('attachment-add');
    await expect(partsPurchaseOrderRepository.execute(actor, sources(), { id: 'id', type: 'attach' })).rejects.toThrow('file policy');
  });
  it('uses semantic payload identity independently of request ID and property ordering', () => {
    const a: PartsPurchaseOrderCommand = { id: 'first', type: 'edit', expectedVersion: 1, input: input() };
    expect(poCommandSignature(a)).toBe(poCommandSignature({ input: a.input, expectedVersion: 1, type: 'edit', id: 'retry' }));
    expect(poCommandSignature(a)).not.toBe(poCommandSignature({ ...a, expectedVersion: 2 }));
  });
  it('allocates a number beyond existing seeds and metadata without renumbering history', () => {
    const numbers = ['PPO-2026-10001', 'PPO-2026-10110', 'PPO-2025-19999'];
    expect(nextPoSequence(numbers, 2026, 0)).toBe(111);
    expect(nextPoSequence(numbers, 2026, 200)).toBe(201);
  });
});

describe('Parts PO source snapshots and existing claims', () => {
  const pr = () => {
    const data: PartsSources = { products: [{ code: 'PART', name: 'Part', description: '', type: 'Spare Part', uoms: [{ name: 'Piece', precision: 0 }] }], departments: [], costCenters: [], projects: [], suppliers: [], activePriorities: [], financialYearOpen: () => true, periodOpen: () => true, duplicateLinesBlocked: true, requireCancelReason: true };
    return createPrDocument('PR-1', 'PR-1', { ...blankPrInput(), lines: [{ ...blankPrLine(), id: 'PR-L1', productCode: 'PART', uom: 'Piece', requestedQty: '20' }] }, prContext('Manager'), data, now);
  };
  const po = () => createPoDocument('PO-1', 'PO-1', { ...input(), lines: [sourced()] }, context(), sources(), now);
  it('rejects stale source document and line revisions', () => {
    const source = pr(); source.version = 2;
    expect(() => validatePoSourceClaim(context(), sources(), source, po().lines[0], 'PO-1', false)).toThrow('changed');
    source.version = 1; source.lines[0].version = 2;
    expect(() => validatePoSourceClaim(context(), sources(), source, po().lines[0], 'PO-1', false)).toThrow('changed');
  });
  it('does not count its own existing claim twice on a permitted increase', () => {
    const source = applyCommittedPoImpact(pr(), 'PR-L1', { poId: 'PO-1', poLineId: 'line', revision: 1, effectiveQuantity: '10', committed: true, safeReversal: false, downstreamBlocked: false });
    const document = po(); document.lines[0].orderQty = '18';
    expect(source.lines[0].pendingQty).toBe('10');
    expect(() => validatePoSourceClaim(context(), sources(), source, document.lines[0], document.id, true, { 'PR-1': { version: source.version, lines: { 'PR-L1': source.lines[0].version } } })).not.toThrow();
    document.lines[0].orderQty = '21';
    expect(() => validatePoSourceClaim(context(), sources(), source, document.lines[0], document.id, true, { 'PR-1': { version: source.version, lines: { 'PR-L1': source.lines[0].version } } })).toThrow('exceeds');
  });
  it('blocks a second competing claim after the first consumed available demand', () => {
    const source = applyCommittedPoImpact(pr(), 'PR-L1', { poId: 'other-po', poLineId: 'other-line', revision: 1, effectiveQuantity: '18', committed: true, safeReversal: false, downstreamBlocked: false });
    const document = po();
    expect(() => validatePoSourceClaim(context(), sources(), source, document.lines[0], document.id, false, { 'PR-1': { version: source.version, lines: { 'PR-L1': source.lines[0].version } } })).toThrow('exceeds');
  });
  it.each(['Cancelled', 'Closed', 'Expired'] as const)('rejects a %s PR without source impact', (status) => {
    const source = pr(); source.status = status;
    expect(() => validatePoSourceClaim(context(), sources(), source, po().lines[0], 'PO-1', false)).toThrow('eligible');
    expect(source.lines[0].orderedQty).toBe('0');
  });
  it('rejects cross-branch, forged identity and closed source fiscal year', () => {
    const source = pr(); source.branchId = 'other';
    expect(() => validatePoSourceClaim(context(), sources(), source, po().lines[0], 'PO-1', false)).toThrow('scope');
    source.branchId = context().branchId;
    const document = po(); document.lines[0].source!.documentNumber = 'forged';
    expect(() => validatePoSourceClaim(context(), sources(), source, document.lines[0], document.id, false)).toThrow('reference');
    expect(() => validatePoSourceClaim(context(), { ...sources(), financialYearOpen: () => false }, source, po().lines[0], 'PO-1', false)).toThrow('financial');
  });
});
