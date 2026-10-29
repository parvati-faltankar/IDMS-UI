import { afterEach, describe, expect, it, vi } from 'vitest';
import { blankReceipt, changeReceiptProduct, eligibleReceiptPo, importReceiptPo, manualReceiptAllowed, previewPolicy, receiptGroups, receiptLineComplete, receiptTotals, refreshReceiptSources, removeReceiptRows, staleReceiptSources, validateReceipt, type ReceiptInput, type ReceiptPolicy } from './partsReceiptDomain';
import { findReceiptPos, readReceiptCatalogue, readReceiptPos, readReceiptRecord, receiptContext, receiptLookups, receiptToday, sampleReceiptRecords, validateReceiptAttempt } from './partsReceiptData';
import { emptyReceiptFilters, queryReceiptCatalogue, receiptFilterError } from './partsReceiptCatalogue';
import { partsPurchaseOrderRepository } from '../part-purchase-order/partsPurchaseOrderRepository';
import { partsPurchaseOrderContext } from '../part-purchase-order/partsPurchaseOrderDomain';
import { handleGridLastCellTab } from '../../components/common/gridKeyboard';
import { menuStructure } from '../../components/common/appShellShared';
import { defaultMenuItemRouteByKey, migrateMenuConfiguration } from '../../utils/menuBuilderNavigation';
import { convertLevel1ToMenuConfig } from '../../utils/menuInitialization';
import { reorderSections, validateMenuConfig } from '../../utils/menuBuilderUtils';
import { installReceiptNavigationGuard, confirmReceiptNavigation, consumeReceiptNavigation } from './partsReceiptNavigation';

const lookups = () => receiptLookups(true);
const po = async () => { const result = await readReceiptPos(true); if (result.kind !== 'available') throw new Error(result.reason); return result.data[0]; };
const sourced = async (): Promise<ReceiptInput> => importReceiptPo(blankReceipt(receiptToday()), await po(), receiptContext, lookups(), previewPolicy);
const valid = () => { const input = blankReceipt(receiptToday()); const data = lookups(); const product = data.products[0]; input.supplierId = product.supplierIds[0]; input.location = data.locations[0].value; input.lines = [{ ...changeReceiptProduct(input.lines[0], product.code, data), receivedQty: '2', location: input.location }]; return input; };
const validate = (input: ReceiptInput, policy: ReceiptPolicy = previewPolicy) => validateReceipt(input, policy, lookups(), receiptContext, receiptToday());
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('Parts Receipt source selection', () => {
  it('imports eligible partially received PO lines with blank accepted quantity, exact source identity and no source impact', async () => {
    const source = await po(); const before = JSON.stringify(source); const input = blankReceipt(receiptToday());
    const result = importReceiptPo(input, source, receiptContext, lookups(), previewPolicy);
    expect(result.creationMode).toBe('Purchase Order-based'); expect(result.lines).toHaveLength(1); expect(result.lines[0].receivedQty).toBe('');
    expect(result.lines[0].source).toMatchObject({ documentId: source.id, lineId: source.lines[0].id, documentVersion: source.version, lineVersion: source.lines[0].version, pending: '8', received: '2' });
    expect(result.supplierId).toBe(source.supplierId); expect(JSON.stringify(source)).toBe(before); expect(input.lines[0].productCode).toBe('');
  });
  it('imports every eligible line and excludes deleted/final/nonpending lines', async () => {
    const source = await po(); const first = source.lines[0]; source.lines = [first, { ...first, id: 'second' }, { ...first, id: 'deleted', deleted: true }, { ...first, id: 'done', status: 'Fully Received', pendingReceiptQty: '0' }];
    expect(importReceiptPo(blankReceipt(receiptToday()), source, receiptContext, lookups(), previewPolicy).lines.map((line) => line.source?.lineId)).toEqual([first.id, 'second']);
  });
  it.each(['supplier', 'branch', 'place', 'multiple', 'mixed', 'disabled', 'duplicate'] as const)('rejects %s incompatibility without modifying input', async (caseName) => {
    const source = await po(); let input = blankReceipt(receiptToday()); const policy = { ...previewPolicy };
    if (caseName === 'supplier') input.supplierId = 'another';
    if (caseName === 'branch') source.branchId = 'another';
    if (caseName === 'place') { input = await sourced(); source.id = 'another'; source.placeOfSupply = 'Different'; }
    if (caseName === 'multiple') { input = await sourced(); source.id = 'another'; policy.multiple = false; }
    if (caseName === 'mixed') { input = valid(); policy.mixed = false; }
    if (caseName === 'disabled') policy.po = false;
    if (caseName === 'duplicate') input = await sourced();
    const original = JSON.stringify(input); expect(() => importReceiptPo(input, source, receiptContext, lookups(), policy)).toThrow(); expect(JSON.stringify(input)).toBe(original);
  });
  it.each(['Cancelled', 'Closed', 'Expired'] as const)('rejects %s sources', async (status) => { const source = await po(); source.status = status; expect(eligibleReceiptPo(source, receiptContext, lookups())).toBe(false); });
  it('rejects fully received headers independently of document status and checks fiscal eligibility', async () => {
    const source = await po(); source.receiptProgress = 'Fully Received'; expect(eligibleReceiptPo(source, receiptContext, lookups())).toBe(false);
    source.receiptProgress = 'Partially Received'; expect(eligibleReceiptPo(source, receiptContext, { ...lookups(), fiscalOpen: () => false })).toBe(false);
  });
  it('keeps manual input, groups sources first and removes only one intended group', async () => {
    const input = valid(); const source = await po(); const first = importReceiptPo(input, source, receiptContext, lookups(), previewPolicy); const second = { ...source, id: 'another', number: 'Another PO' };
    const result = importReceiptPo(first, second, receiptContext, lookups(), previewPolicy); expect(result.lines[0]).toBe(input.lines[0]);
    expect(receiptGroups(result.lines).map((group) => group.id)).toEqual([source.id, 'another', 'manual']);
    const removed = removeReceiptRows(result, (line) => line.source?.documentId === source.id, previewPolicy); expect(removed.lines.map((line) => line.id)).toEqual(result.lines.filter((line) => line.source?.documentId !== source.id).map((line) => line.id));
  });
  it('retains PO mode and source requirement after the last source is removed', async () => {
    const input = await sourced(); const result = removeReceiptRows(input, () => true, previewPolicy); expect(result.creationMode).toBe('Purchase Order-based'); expect(result.lines).toHaveLength(1); expect(validate(result).issues.some((issue) => issue.field === 'source')).toBe(true);
  });
  it('revalidates stale versions and refreshes references without reducing user quantity or deleting invalid lines', async () => {
    const input = await sourced(); input.lines[0].receivedQty = '7'; const source = await po(); source.version++; source.lines[0].pendingReceiptQty = '4';
    expect(staleReceiptSources(input, [source], receiptContext, lookups())).toHaveLength(1);
    const refreshed = refreshReceiptSources(input, [source], receiptContext, lookups()); expect(refreshed.input.lines[0].receivedQty).toBe('7'); expect(refreshed.input.lines[0].source?.pending).toBe('4'); expect(validate(refreshed.input).issues.some((issue) => issue.field.endsWith('.receivedQty'))).toBe(true);
    expect(refreshReceiptSources(input, [], receiptContext, lookups()).issues).toHaveLength(1); expect(refreshReceiptSources(input, [], receiptContext, lookups()).input.lines).toHaveLength(1);
  });
  it('excludes selected sources and searches Parts identifiers', async () => {
    const source = await po(); expect(findReceiptPos([source], blankReceipt(receiptToday()), lookups(), source.lines[0].productName)).toHaveLength(1);
    expect(findReceiptPos([source], await sourced(), lookups(), '')).toHaveLength(0);
    const copies = Array.from({ length: 12 }, (_, n) => ({ ...source, id: `copy-${n}` })); expect(findReceiptPos(copies, blankReceipt(receiptToday()), lookups(), '')).toHaveLength(6); expect(findReceiptPos(copies, blankReceipt(receiptToday()), lookups(), 'sample')).toHaveLength(8);
  });
});
describe('Receipt field validation and quantities', () => {
  it('completes a direct line without rate or optional supplier invoice quantity', () => { const input = valid(); expect(validate(input).issues).toEqual([]); expect(receiptLineComplete(input.lines[0], input, previewPolicy, lookups(), receiptContext, receiptToday())).toBe(true); });
  it.each(['', '0', '-1', 'NaN', '1e3', '2.1234567'])('rejects invalid accepted quantity %s', (quantity) => { const input = valid(); input.lines[0].receivedQty = quantity; expect(validate(input).issues.some((issue) => issue.field.endsWith('.receivedQty'))).toBe(true); });
  it('blocks accepted quantity above current pending', async () => { const input = await sourced(); input.lines[0].receivedQty = '9'; expect(validate(input).issues.some((issue) => issue.message.includes('pending'))).toBe(true); });
  it('compares pending caps exactly even beyond binary integer precision', async () => { const input = await sourced(); input.lines[0].receivedQty = '9007199254740993'; input.lines[0].source!.pending = '9007199254740992'; expect(validate(input).issues.some((issue) => issue.message.includes('pending'))).toBe(true); });
  it('requires invoice number/date pairing and applies the one-year date boundary', () => {
    const input = valid(); input.supplierInvoiceNumber = 'INV'; expect(validate(input).issues.some((issue) => issue.field === 'supplierInvoiceNumber')).toBe(true);
    input.supplierInvoiceDate = '2000-01-01'; expect(validate(input).issues.some((issue) => issue.field === 'supplierInvoiceDate')).toBe(true);
    input.supplierInvoiceDate = receiptToday(); expect(validate(input).issues).toEqual([]); expect(validate(input).unresolved.some((value) => value.includes('uniqueness'))).toBe(true);
  });
  it('validates real calendar dates', () => { const input = valid(); input.receiptDate = '2026-02-30'; expect(validate(input).issues.some((issue) => issue.field === 'receiptDate')).toBe(true); });
  it('requires reason for positive damage and applies both nonadditive caps', () => {
    const input = valid(); input.lines[0].damageQty = '1'; expect(validate(input).issues.some((issue) => issue.field.endsWith('.damageReason'))).toBe(true);
    input.lines[0].damageReason = 'sample-cosmetic'; expect(validate(input).issues).toEqual([]); expect(receiptTotals(input.lines).received).toBe('2');
    input.lines[0].supplierInvoiceQty = '0'; expect(validate(input, { ...previewPolicy, supplierInvoiceQuantity: true }).issues.some((issue) => issue.field.endsWith('.damageQty'))).toBe(true);
    input.lines[0].supplierInvoiceQty = ''; input.lines[0].damageQty = '3'; expect(validate(input).issues.some((issue) => issue.field.endsWith('.damageQty'))).toBe(true);
  });
  it('requires tracking only for products with an explicit tracking policy; real policy remains unresolved', () => {
    const input = valid(); const data = lookups(); data.products[0].tracking = 'batch'; expect(validateReceipt(input, previewPolicy, data, receiptContext, receiptToday()).issues.some((issue) => issue.field.endsWith('.tracking'))).toBe(true);
    const unknown = receiptLookups(false); expect(validateReceipt(input, previewPolicy, unknown, receiptContext, receiptToday()).unresolved.some((value) => value.includes('tracking'))).toBe(true);
  });
  it('respects independent direct/mixed/storage policies and missing providers', () => {
    const input = valid(); expect(manualReceiptAllowed(input, { ...previewPolicy, direct: false })).toBe(false);
    expect(validate(input, { ...previewPolicy, direct: false, storageRequired: true }).issues.map((issue) => issue.field)).toContain('storage');
    expect(validateReceipt(input, previewPolicy, receiptLookups(false), receiptContext, receiptToday()).unresolved.some((value) => value.includes('fiscal'))).toBe(true);
  });
  it('aggregates decimal strings without binary artifacts and excludes removed rows', () => { const input = valid(); const first = { ...input.lines[0], receivedQty: '0.1' }; const second = { ...first, id: 'second', receivedQty: '0.2' }; expect(receiptTotals([first, second]).received).toBe('0.3'); expect(receiptTotals([first]).count).toBe(1); expect(receiptTotals([]).received).toBe('0'); });
  it('excludes soft-deleted evidence from active groups, validation and totals', () => { const input = valid(); const deleted = { ...input.lines[0], id: 'deleted', receivedQty: '99', evidence: { status: 'Removed', deleted: true, auditReference: 'sample-deleted', version: 1 } }; input.lines.push(deleted); expect(receiptTotals(input.lines).received).toBe('2'); expect(receiptGroups(input.lines)[0].lines).toHaveLength(1); expect(validate(input).issues).toEqual([]); });
  it('traverses displayed group order and blocks incomplete last-row Tab', () => {
    const input = valid(); const add = vi.fn(); const incomplete = vi.fn(); const event = { key: 'Tab', shiftKey: false, defaultPrevented: false, preventDefault: vi.fn() };
    handleGridLastCellTab({ event, line: input.lines[0], lineIndex: 0, lines: input.lines, canAddLine: true, isLineComplete: () => false, onAddLine: add, onIncompleteLine: incomplete }); expect(incomplete).toHaveBeenCalledOnce(); expect(add).not.toHaveBeenCalled();
    handleGridLastCellTab({ event, line: input.lines[0], lineIndex: 0, lines: input.lines, canAddLine: true, isLineComplete: () => true, onAddLine: add }); expect(add).toHaveBeenCalledOnce();
  });
});
describe('Preview isolation and unconditional Save blocker', () => {
  it('blocks production entry to samples, catalogue and PO providers', async () => { vi.stubEnv('DEV', false); expect(sampleReceiptRecords()).toEqual([]); expect((await readReceiptCatalogue(true)).kind).toBe('unavailable'); expect((await readReceiptPos(true)).kind).toBe('unavailable'); expect((await readReceiptRecord(true, 'sample-receipt-1')).kind).toBe('unavailable'); });
  it('distinguishes missing storage from available sample records and missing record IDs', async () => {
    expect((await readReceiptCatalogue(false)).kind).toBe('unavailable'); const result = await readReceiptCatalogue(true); expect(result.kind).toBe('available');
    expect((await readReceiptRecord(true, 'missing')).kind).toBe('unavailable'); expect((await readReceiptRecord(false, 'sample-receipt-1')).kind).toBe('unavailable');
  });
  it('sample reads are isolated clones; edits never change future reads', async () => { const first = sampleReceiptRecords(); first[0].input.lines[0].receivedQty = '999'; expect(sampleReceiptRecords()[0].input.lines[0].receivedQty).toBe('3'); const source = await po(); source.lines[0].pendingReceiptQty = '1'; expect((await po()).lines[0].pendingReceiptQty).toBe('8'); });
  it('valid and repeated Save attempts remain blocked without invoking a PO command or opening storage', async () => {
    const execute = vi.spyOn(partsPurchaseOrderRepository, 'execute').mockRejectedValue(new Error('must not be called'));
    const open = vi.fn(() => { throw new Error('Storage must not be opened'); }); vi.stubGlobal('indexedDB', { open });
    for (let index = 0; index < 2; index++) { const result = await validateReceiptAttempt(valid(), true, receiptToday()); expect(result.kind).toBe('blocked'); expect(result.issues).toEqual([]); expect(result.unresolved.some((value) => value.includes('Save is unavailable'))).toBe(true); }
    expect(execute).not.toHaveBeenCalled(); expect(open).not.toHaveBeenCalled();
  });
  it('Save preserves source failures as unresolved and detects stale source data', async () => {
    const input = await sourced(); const unavailable = await validateReceiptAttempt(input, true, receiptToday(), async () => ({ kind: 'unavailable', reason: 'Offline' })); expect(unavailable.unresolved).toContain('Offline');
    const stale = await po(); stale.version++; expect((await validateReceiptAttempt(input, true, receiptToday(), async () => ({ kind: 'available', data: [stale] }))).issues.some((issue) => issue.message.includes('Source changed'))).toBe(true);
  });
  it('actual PO source access performs only one readonly getAll and never seeds data', async () => {
    const source = await po(); const getAll = vi.fn(() => { const request: { result: unknown; onsuccess?: () => void } = { result: [source] }; queueMicrotask(() => request.onsuccess?.()); return request; });
    const transaction = vi.fn(() => ({ objectStore: () => ({ getAll }) })); const close = vi.fn(); const db = { transaction, close };
    vi.stubGlobal('indexedDB', { open: () => { const request: { result: unknown; onsuccess?: () => void } = { result: db }; queueMicrotask(() => request.onsuccess?.()); return request; } });
    expect(await partsPurchaseOrderRepository.readReceiptSources(partsPurchaseOrderContext)).toHaveLength(1); expect(transaction).toHaveBeenCalledWith('partsPoDocuments', 'readonly'); expect(transaction).toHaveBeenCalledTimes(1); expect(getAll).toHaveBeenCalledOnce(); expect(close).toHaveBeenCalledOnce();
  });
  it('guards navigation without draft persistence and clears registration on unmount', () => { const check = vi.fn(() => false); const remove = installReceiptNavigationGuard(check); expect(confirmReceiptNavigation()).toBe(false); remove(); expect(confirmReceiptNavigation()).toBe(true); expect(consumeReceiptNavigation()).toBe(false); });
});
describe('Catalogue and navigation contracts', () => {
  it('introduces no new default-menu validation failures; old section-index assumptions predate Receipt', () => {
    const beforeReceipt = menuStructure.map((section) => ({ ...section, level2: section.level2.map((group) => ({ ...group, level3: group.level3?.filter((item) => item.key !== 'part-purchase-receipt') })) }));
    const before = convertLevel1ToMenuConfig(beforeReceipt); const after = convertLevel1ToMenuConfig(menuStructure);
    expect(validateMenuConfig(after).errors.map((error) => error.message)).toEqual(validateMenuConfig(before).errors.map((error) => error.message));
    expect(reorderSections(before, ['section-1', 'section-0']).sections[0].label).toBe(reorderSections(after, ['section-1', 'section-0']).sections[0].label);
  });
  it('searches receipt/source/product fields and filters date, mode and dependency references', () => {
    const records = sampleReceiptRecords(); const sort = { key: 'receiptDate' as const, direction: 'desc' as const };
    expect(queryReceiptCatalogue(records, 'SAMPLE-PREC-001', emptyReceiptFilters, null, sort)).toHaveLength(1);
    expect(queryReceiptCatalogue(records, '', { ...emptyReceiptFilters, mode: 'Direct' }, null, sort)).toHaveLength(1);
    expect(queryReceiptCatalogue(records, '', { ...emptyReceiptFilters, linked: 'invoice' }, null, sort)).toHaveLength(1);
    expect(receiptFilterError({ ...emptyReceiptFilters, receiptFrom: '2026-11-01', receiptTo: '2026-10-01' })).toBeTruthy();
  });
  it('defaults equal Receipt Dates to latest Created Date-Time', () => { const records = sampleReceiptRecords().slice(0, 2); records[0].createdAt = '2026-10-28T08:00:00Z'; records[1].createdAt = '2026-10-28T10:00:00Z'; expect(queryReceiptCatalogue(records, '', emptyReceiptFilters, null, { key: 'receiptDate', direction: 'desc' })[0].id).toBe(records[1].id); });
  it('registers the item after Parts PO and merges it into customized menus exactly once', () => {
    const section = menuStructure.find((item) => item.label === 'Spare Parts')!; const procurement = section.level2.find((item) => item.label === 'Procurement')!;
    expect(procurement.level3!.map((item) => item.key).slice(-2)).toEqual(['part-purchase-order', 'part-purchase-receipt']); expect(defaultMenuItemRouteByKey['part-purchase-receipt']).toBe('/part-purchase-receipt');
    const original = { sections: [{ label: 'Spare Parts', level2Groups: [{ label: 'Procurement', items: [{ key: 'part-purchase-order', label: 'Custom PO', route: '/part-purchase-order' }] }] }] };
    const once = migrateMenuConfiguration(original)!; const twice = migrateMenuConfiguration(once)!;
    const items = twice.sections.find((item) => item.label === 'Spare Parts')!.level2Groups.find((item) => item.label === 'Procurement')!.items;
    expect(items.filter((item) => item.key === 'part-purchase-receipt')).toHaveLength(1); expect(items.find((item) => item.key === 'part-purchase-order')?.label).toBe('Custom PO');
  });
  it('relocates stray Receipt menu entries and removes duplicate Receipt items without resetting other items', () => {
    const receipt = { key: 'part-purchase-receipt', label: 'Part Purchase Receipt' };
    const result = migrateMenuConfiguration({ sections: [{ label: 'Other', level2Groups: [{ label: 'Other', items: [receipt, { key: 'keep-me', label: 'Keep Me', route: '/keep' }] }] }, { label: 'Spare Parts', level2Groups: [{ label: 'Procurement', items: [receipt, receipt] }] }] })!;
    const entries = result.sections.flatMap((section) => section.level2Groups.flatMap((group) => group.items.filter((item) => item.key === receipt.key).map(() => `${section.label}/${group.label}`)));
    expect(entries).toEqual(['Spare Parts/Procurement']); expect(result.sections.find((item) => item.label === 'Other')!.level2Groups[0].items[0].key).toBe('keep-me');
  });
  it('resolves both real Receipt route modules without mounting or launching an app', async () => { expect(typeof (await import('./PartsPurchaseReceiptCataloguePage')).default).toBe('function'); expect(typeof (await import('./PartsPurchaseReceiptDocumentPage')).default).toBe('function'); });
});
