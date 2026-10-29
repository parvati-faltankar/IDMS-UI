import { businessDate } from '../parts-purchase-requisition-1/partsDomain';
import { createPoDocument, blankPoInput, blankPoLine, partsPurchaseOrderContext, type PartsPurchaseOrderDocument } from '../part-purchase-order/partsPurchaseOrderDomain';
import { getPartsPurchaseOrderSources } from '../part-purchase-order/partsPurchaseOrderSources';
import { partsPurchaseOrderRepository } from '../part-purchase-order/partsPurchaseOrderRepository';
import { blankReceipt, changeReceiptProduct, importReceiptPo, previewPolicy, eligibleReceiptPo, COMMIT_HOLD, type Availability, type ReceiptContext, type ReceiptInput, type ReceiptIssue, type ReceiptLookups, type ReceiptRecord, validateReceipt, staleReceiptSources } from './partsReceiptDomain';

export const receiptToday = () => businessDate(new Date().toISOString());
export const receiptContext: ReceiptContext = { organisationId: partsPurchaseOrderContext.organisationId, branchId: partsPurchaseOrderContext.branchId, organisation: partsPurchaseOrderContext.organisationName, branch: partsPurchaseOrderContext.branchName, actor: partsPurchaseOrderContext.userName };
export function receiptLookups(sample: boolean): ReceiptLookups {
  const source = getPartsPurchaseOrderSources();
  return {
    suppliers: source.suppliers.map((supplier) => ({ id: supplier.id, name: supplier.name, address: supplier.address, contact: [supplier.contactName, supplier.contactNumber, supplier.email].join(' · '), placeOfSupply: supplier.placeOfSupply })),
    products: source.products.map((product, index) => ({ code: product.code, name: product.name, description: product.description, uoms: product.uoms.map((uom) => ({ ...uom })), supplierIds: [...product.supplierIds], tracking: sample ? index === 1 ? 'batch' as const : 'none' as const : 'unknown' as const, type: sample ? 'Sample Spare Part' : undefined })),
    locations: source.locations, storage: sample ? [{ value: 'sample-bin-a', label: 'Sample bin A' }] : [], departments: source.departments, transporters: source.transporters, insurers: source.insuranceProviders.map(({ value, label }) => ({ value, label })),
    damageReasons: sample ? [{ value: 'sample-cosmetic', label: 'Sample cosmetic damage annotation' }] : [],
    fiscalOpen: sample ? (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date.slice(0, 4) === receiptToday().slice(0, 4) : undefined,
  };
}

function buildSamplePos(): PartsPurchaseOrderDocument[] {
  const sources = getPartsPurchaseOrderSources(); const product = sources.products[0]; const date = receiptToday();
  return [1, 2, 3].map((n) => {
    const chosen = n === 3 ? sources.products.find((item) => item.supplierIds[0] !== product.supplierIds[0]) ?? product : product;
    const input = { ...blankPoInput(), supplierId: chosen.supplierIds[0], lines: [{ ...blankPoLine(), id: `sample-po-${n}-line-1`, productCode: chosen.code, uom: chosen.uoms[0].name, purchaseRate: chosen.defaultRate, orderQty: '10' }] };
    const document = createPoDocument(`sample-po-${n}`, `SAMPLE-PO-00${n}`, input, partsPurchaseOrderContext, sources, `${date}T09:00:00.000Z`);
    if (n === 1) { document.lines[0].receivedQty = '2'; document.lines[0].pendingReceiptQty = '8'; document.lines[0].status = 'Partially Received'; document.receiptProgress = 'Partially Received'; }
    return document;
  });
}
let fixtures: { pos: PartsPurchaseOrderDocument[]; records: ReceiptRecord[] } | undefined;
function samples() {
  if (fixtures) return fixtures;
  const pos = buildSamplePos(); const lookups = receiptLookups(true); const today = receiptToday();
  const based = importReceiptPo(blankReceipt(today), pos[0], receiptContext, lookups, previewPolicy);
  based.location = lookups.locations[0].value; based.lines = based.lines.map((line) => ({ ...line, receivedQty: '3', damageQty: '1', damageReason: 'sample-cosmetic', location: based.location }));
  const direct = blankReceipt(today); direct.supplierId = lookups.suppliers[0].id; direct.location = lookups.locations[0].value; direct.supplierSnapshot = { ...lookups.suppliers[0] };
  direct.lines = [{ ...changeReceiptProduct(direct.lines[0], lookups.products[0].code, lookups), location: direct.location, receivedQty: '2' }];
  const records: ReceiptRecord[] = [0, 1, 2, 3].map((n) => {
    const input = structuredClone(n === 1 ? direct : based);
    input.lines = input.lines.map((line) => ({ ...line, id: `sample-receipt-${n + 1}-line-${line.sequence}`, evidence: { status: n === 3 ? 'Cancelled' : n === 2 ? 'Locked' : 'Active', version: 1, auditReference: `sample-line-audit-${n + 1}`, deleted: false, ...(n === 2 ? { stockReference: 'Sample stock reference (no actual event)', invoiceReference: 'Sample invoice reference', invoiced: '1', inspectionQuantity: '3', inspectionHold: '0' } : {}), ...(n === 3 ? { cancellationReason: 'Sample governed cancellation evidence' } : {}) } }));
    return { id: `sample-receipt-${n + 1}`, number: `SAMPLE-PREC-00${n + 1}`, documentDate: today, status: n === 3 ? 'Cancelled' : n === 2 ? 'Finalized' : 'Saved', postingStatus: n === 2 ? 'Sample posted evidence — no event' : 'Sample only — no posting', locked: n >= 2, organisation: receiptContext.organisation, branch: receiptContext.branch, createdBy: 'Sample Receiver', createdAt: `${today}T09:00:00Z`, updatedBy: 'Sample Receiver', updatedAt: `${today}T09:00:00Z`, version: 1, auditReference: `sample-audit-${n + 1}`, cancellationReason: n === 3 ? 'Sample cancellation only; no reversal occurred' : undefined, input, history: [{ id: `sample-audit-${n + 1}`, at: `${today}T09:00:00Z`, actor: 'Sample Receiver', action: 'Sample evidence', before: 'No sample record', after: 'In-memory sample layout; no receipt was committed', reason: 'Development presentation fixture' }] };
  });
  fixtures = { pos, records }; return fixtures;
}
export function sampleReceiptRecords(): ReceiptRecord[] { return import.meta.env.DEV ? structuredClone(samples().records) : []; }
export async function readReceiptCatalogue(sample: boolean): Promise<Availability<ReceiptRecord[]>> {
  if (!import.meta.env.DEV) return { kind: 'unavailable', reason: 'Part Purchase Receipt is unavailable in production until its services and runtime grants are configured.' };
  return sample ? { kind: 'available', data: sampleReceiptRecords() } : { kind: 'unavailable', reason: 'Receipt storage is not connected. No committed Receipt data is available. Use Sample preview to review layouts, or New to validate unsaved input.' };
}
export async function readReceiptRecord(sample: boolean, id: string): Promise<Availability<ReceiptRecord>> {
  const result = await readReceiptCatalogue(sample);
  if (result.kind === 'unavailable') return result;
  const record = result.data.find((item) => item.id === id);
  return record ? { kind: 'available', data: record } : { kind: 'unavailable', reason: 'This Receipt is unavailable. A missing record cannot be opened as New.' };
}
export async function readReceiptPos(sample: boolean): Promise<Availability<PartsPurchaseOrderDocument[]>> {
  if (!import.meta.env.DEV) return { kind: 'unavailable', reason: 'Parts Receipt source access is unavailable in production.' };
  if (sample) return { kind: 'available', data: structuredClone(samples().pos) };
  try { return { kind: 'available', data: await partsPurchaseOrderRepository.readReceiptSources(partsPurchaseOrderContext) }; }
  catch (error) { return { kind: 'unavailable', reason: error instanceof Error ? error.message : 'Parts PO lookup failed. Retry.' }; }
}
export function findReceiptPos(documents: PartsPurchaseOrderDocument[], input: ReceiptInput, lookups: ReceiptLookups, search: string) {
  const selected = new Set(input.lines.flatMap((line) => line.source ? [line.source.documentId] : [])); const term = search.trim().toLowerCase();
  return documents.filter((po) => !selected.has(po.id) && eligibleReceiptPo(po, receiptContext, lookups) && (!term || [po.number, po.supplierSnapshot.name, po.buyerName, ...po.lines.flatMap((line) => [line.productCode, line.productName])].some((value) => value.toLowerCase().includes(term)))).slice(0, term ? 8 : 6);
}
/** Validation-only outcome: intentionally no successful commit variant or write dependency. */
export async function validateReceiptAttempt(input: ReceiptInput, sample: boolean, documentDate: string, readSources = readReceiptPos): Promise<{ kind: 'blocked'; issues: ReceiptIssue[]; unresolved: string[] }> {
  const lookups = receiptLookups(sample); const result = validateReceipt(input, previewPolicy, lookups, receiptContext, documentDate);
  if (input.lines.some((line) => line.source)) {
    const sources = await readSources(sample);
    if (sources.kind === 'available') result.issues.push(...staleReceiptSources(input, sources.data, receiptContext, lookups));
    else result.unresolved.push(sources.reason);
  }
  return { kind: 'blocked', issues: result.issues, unresolved: [...result.unresolved, COMMIT_HOLD] };
}
