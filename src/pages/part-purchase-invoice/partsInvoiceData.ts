import { businessDate } from '../parts-purchase-requisition-1/partsDomain';
import { getPartsPurchaseOrderSources } from '../part-purchase-order/partsPurchaseOrderSources';
import { partsPurchaseOrderContext } from '../part-purchase-order/partsPurchaseOrderDomain';
import { calculateInvoiceSample } from './partsInvoiceCalculation';
import { importInvoiceSource, validateInvoice } from './partsInvoiceDomain';
import { INVOICE_HOLD, invoiceBlank, invoiceBlankLine, type InvoiceContext, type InvoiceInput, type InvoiceLookups, type InvoiceMatching, type InvoiceRecord, type InvoiceSource, type InvoiceSourceLine, type ProviderResult } from './partsInvoiceTypes';

export const invoiceToday = () => businessDate(new Date().toISOString());
export const sampleInvoiceContext: InvoiceContext = { organisationId: 'sample-pi-org', organisation: 'Sample Parts Company', companyId: 'sample-pi-company', branchId: 'sample-pi-branch', branch: 'Sample Parts Branch', actor: 'Sample Invoice Operator' };
export const actualInvoiceContext: InvoiceContext = { organisationId: partsPurchaseOrderContext.organisationId, organisation: partsPurchaseOrderContext.organisationName, branchId: partsPurchaseOrderContext.branchId, branch: partsPurchaseOrderContext.branchName, companyId: partsPurchaseOrderContext.organisationId, actor: partsPurchaseOrderContext.userName };
const unavailable = <T,>(reason: string): ProviderResult<T> => ({ kind: 'unavailable', reason });
const sampleSuppliers = [
  { id: 'sample-pi-supplier-a', name: 'Sample Parts Supplier A', registration: 'SAMPLE-REG-A (not a legal GSTIN)', address: 'Sample address A', contact: 'Sample contact A' },
  { id: 'sample-pi-supplier-b', name: 'Sample Parts Supplier B', registration: 'SAMPLE-REG-B (not a legal GSTIN)', address: 'Sample address B', contact: 'Sample contact B' },
];
export function invoiceLookups(sample: boolean): InvoiceLookups {
  if (sample) return {
    suppliers: { kind: 'available', data: structuredClone(sampleSuppliers) },
    products: { kind: 'available', data: [
      { code: 'SAMPLE-BRAKE', name: 'Sample Brake Kit', description: 'Illustrative Parts item', type: 'Sample Parts', supplierIds: sampleSuppliers.map((supplier) => supplier.id), uoms: [{ name: 'Piece', precision: 0 }], tax: 10 },
      { code: 'SAMPLE-LUBE', name: 'Sample Lubricant', description: 'Illustrative fractional-UOM item', type: 'Sample Consumable', supplierIds: sampleSuppliers.map((supplier) => supplier.id), uoms: [{ name: 'Litre', precision: 3 }], tax: 0 },
    ] },
    businessUnits: { kind: 'available', data: [{ value: 'sample-pi-bu', label: 'Sample Parts Business Unit' }] }, branches: { kind: 'available', data: [{ value: sampleInvoiceContext.branchId, label: sampleInvoiceContext.branch }] }, currencies: { kind: 'available', data: [{ value: 'INR', label: 'INR — illustrative sample only' }] },
  };
  const source = getPartsPurchaseOrderSources();
  return {
    suppliers: { kind: 'available', data: source.suppliers.map((supplier) => ({ id: supplier.id, name: supplier.name, registration: supplier.gstin, address: supplier.address, contact: [supplier.contactName, supplier.contactNumber, supplier.email].join(' · ') })) },
    products: unavailable('Published Invoice Product/UOM, tracking and commercial profiles are unavailable.'), businessUnits: unavailable('Business Unit provider is not connected.'),
    branches: { kind: 'available', data: [{ value: actualInvoiceContext.branchId, label: actualInvoiceContext.branch }] }, currencies: unavailable('Published currency/exchange and Tax context is unavailable.'),
  };
}
function match(kind: InvoiceMatching['kind'], status: InvoiceMatching['status'] = 'passed'): InvoiceMatching {
  return { kind, status, profileId: `SAMPLE-MATCH-${kind}`, revision: 1, summary: status === 'failed' ? 'Illustrative mismatch: supplier billed-price evidence differs from the protected PO rate.' : status === 'warning' ? 'Illustrative warning: review the source-reference annotation.' : status === 'unavailable' ? 'Sample scenario: matching profile is missing.' : `Illustrative ${kind} evidence supplied; this is not live matching verification.`, evidence: [
    { label: 'Supplier evidence', value: status === 'failed' ? 'Sample billed rate 110; PO rate 100' : 'Sample Supplier identity, price and commercial context agree' },
    { label: 'PO evidence', value: 'Sample protected PO Product, UOM and price snapshot' },
    ...(kind === '3-way' ? [{ label: 'Receipt evidence', value: 'Sample accepted-unit ledger; historical PO allocation HIST-PI-1 counted once across aliases' }] : []),
    { label: 'Boundary', value: 'Supplied fixture evidence — quantity limit alone is not a complete matching test' },
  ] };
}
function sourceLine(documentId: string, index = 1): InvoiceSourceLine {
  return { id: `${documentId}-line-${index}`, revision: 1, productCode: index === 2 ? 'SAMPLE-LUBE' : 'SAMPLE-BRAKE', productName: index === 2 ? 'Sample Lubricant' : 'Sample Brake Kit', description: index === 2 ? 'Illustrative fractional-UOM item' : 'Illustrative Parts item', productType: index === 2 ? 'Sample Consumable' : 'Sample Parts', uom: index === 2 ? 'Litre' : 'Piece', precision: index === 2 ? 3 : 0, quantity: '10', alreadyInvoiced: '2', remaining: '6', rate: index === 2 ? '0.00' : '100.00', tax: index === 2 ? 0 : 10, eligible: true, references: { 'Ordered Quantity': '12', 'PO Cancelled Quantity': '0', 'Receipt Received Qty': '8', 'Receipt Already Received Quantity': '8', 'Receipt Supplier Invoice Quantity': '8' } };
}
function makeSource(id: string, type: 'PO' | 'Receipt', index: number): InvoiceSource {
  return { id, number: `SAMPLE-${type.toUpperCase()}-${String(index).padStart(3, '0')}`, type, revision: 1, date: invoiceToday(), organisationId: sampleInvoiceContext.organisationId, businessUnitId: 'sample-pi-bu', branchId: sampleInvoiceContext.branchId, supplier: { ...sampleSuppliers[0] }, currency: 'INR', taxContext: 'SAMPLE-TAX-CONTEXT-A', placeOfSupply: 'Sample jurisdiction A', eligible: true, precedence: { state: 'clear' }, matching: match(type === 'PO' ? '2-way' : '3-way'), lines: [sourceLine(id)] };
}
let sourceFixtures: InvoiceSource[] | undefined;
function sources(): InvoiceSource[] {
  if (sourceFixtures) return sourceFixtures;
  const po = [1, 2, 3, 4].map((n) => makeSource(`sample-pi-po-${n}`, 'PO', n)); po[0].lines.push(sourceLine(po[0].id, 2));
  const blocked = makeSource('sample-pi-po-receipt-required', 'PO', 5); blocked.precedence = { state: 'required', receiptNumber: 'SAMPLE-RECEIPT-001' };
  const unknown = makeSource('sample-pi-po-unknown', 'PO', 6); unknown.precedence.state = 'unknown';
  const receipts = [1, 2, 3, 4].map((n) => makeSource(`sample-pi-receipt-${n}`, 'Receipt', n)); receipts[1].matching = match('3-way', 'warning'); receipts[2].matching = match('3-way', 'failed'); receipts[3].matching = match('3-way', 'unavailable');
  const incompatible = makeSource('sample-pi-receipt-supplier-b', 'Receipt', 5); incompatible.supplier = { ...sampleSuppliers[1] };
  const big = makeSource('sample-pi-po-large', 'PO', 7); big.lines = Array.from({ length: 21 }, (_, index) => ({ ...sourceLine(big.id), id: `${big.id}-line-${index + 1}` }));
  sourceFixtures = [...po, blocked, unknown, big, ...receipts, incompatible]; return sourceFixtures;
}
export async function readInvoiceSources(sample: boolean): Promise<ProviderResult<InvoiceSource[]>> {
  if (!import.meta.env.DEV) return unavailable('Part Purchase Invoice is unavailable in production.');
  if (!sample) return unavailable('Canonical invoiceable balances and Receipt precedence are not connected. Existing PO pending-invoice figures and an unavailable Receipt provider do not prove source eligibility.');
  return { kind: 'available', data: structuredClone(sources()) };
}
let recordFixtures: InvoiceRecord[] | undefined;
export function invoiceSampleRecords(): InvoiceRecord[] {
  if (!import.meta.env.DEV) return [];
  if (!recordFixtures) {
    const lookups = invoiceLookups(true); const today = invoiceToday();
    recordFixtures = [1, 2, 3].map((n) => {
      let input = invoiceBlank(sampleInvoiceContext.branchId, n === 2 ? 'Direct' : n === 1 ? 'Receipt' : 'PO');
      if (n !== 2) {
        const source = sources().find((item) => item.id === (n === 1 ? 'sample-pi-receipt-1' : 'sample-pi-po-2'))!;
        input = importInvoiceSource(input, source, sampleInvoiceContext); input.lines = input.lines.map((line) => ({ ...line, id: `sample-pi-record-${n}-line-${line.sequence}`, quantity: '2' }));
      } else { input.supplierId = sampleSuppliers[0].id; input.businessUnitId = 'sample-pi-bu'; input.currency = 'INR'; input.lines = [{ ...invoiceBlankLine(), id: 'sample-pi-record-2-line-1', productCode: 'SAMPLE-LUBE', uom: 'Litre', description: 'Illustrative fractional-UOM item', productSnapshot: { name: 'Sample Lubricant', type: 'Sample Consumable', precision: 3, tax: 0 }, quantity: '1', rate: '25.00' }]; }
      input.invoiceDate = today; input.supplierInvoiceDate = today; input.supplierInvoiceNumber = `SAMPLE-EXISTING-${n}`;
      const calculated = calculateInvoiceSample(input, lookups, true); if (calculated.kind !== 'available') throw new Error(calculated.reason);
      return { id: `sample-pi-record-${n}`, number: `SAMPLE-PI-00${n}`, documentDate: today, status: 'Invoiced', companyId: sampleInvoiceContext.companyId, organisation: sampleInvoiceContext.organisation, businessUnit: 'Sample Parts Business Unit', branch: sampleInvoiceContext.branch, supplier: { ...sampleSuppliers[0] }, paymentStatus: n === 1 ? 'Sample: unpaid' : n === 2 ? 'Sample: partially paid' : 'Sample: paid', postingStatus: 'Sample evidence only — no actual posting', createdBy: 'Sample Invoice Operator', createdAt: `${today}T${String(n + 8).padStart(2, '0')}:00:00Z`, version: 1, input, amounts: calculated.data, references: { 'Payment Mode': 'Sample downstream reference', 'Payment Method': 'Sample downstream reference', 'Paid Amount': n === 1 ? '0.00' : n === 2 ? '10.00' : '220.00', 'Balance Amount': n === 1 ? '220.00' : n === 2 ? '15.00' : '0.00', 'Technical Posting Status': 'Sample evidence only — no actual posting', 'Tax Adjustment Required': n === 3 ? 'Sample: review requested' : 'Unavailable', 'Commercial Adjustment Required': n === 3 ? 'Sample: review requested' : 'Unavailable', 'Audit Reference': `sample-pi-audit-${n}`, 'Version / Idempotency Key': `Sample version 1 / sample-pi-audit-${n}` }, history: [{ id: `sample-pi-audit-${n}`, at: `${today}T09:00:00Z`, actor: 'Sample Invoice Operator', action: 'Immutable presentation fixture', before: 'No sample snapshot', after: 'In-memory Invoiced snapshot; no business audit or Invoice was committed' }] };
    });
  }
  return structuredClone(recordFixtures);
}
export async function readInvoiceCatalogue(sample: boolean): Promise<ProviderResult<InvoiceRecord[]>> {
  if (!import.meta.env.DEV) return unavailable('Part Purchase Invoice is unavailable until production services and grants are configured.');
  return sample ? { kind: 'available', data: invoiceSampleRecords() } : unavailable('Committed Invoice storage is not connected. Use Sample preview for populated layouts or New for unsaved development input.');
}
export async function readInvoiceRecord(sample: boolean, id: string): Promise<ProviderResult<InvoiceRecord>> {
  const result = await readInvoiceCatalogue(sample); if (result.kind !== 'available') return result;
  const record = result.data.find((item) => item.id === id); return record ? { kind: 'available', data: record } : unavailable('This Invoice is unavailable. A missing record cannot be opened as New.');
}
/** Fixture normalization only. No production uniqueness/race guarantee is claimed. */
export function sampleInvoiceDuplicateKeys(input: InvoiceInput, records: InvoiceRecord[], context: InvoiceContext): string[] {
  const normalized = input.supplierInvoiceNumber.trim().toUpperCase(); if (!normalized) return [];
  const same = records.filter((record) => record.input.supplierId === input.supplierId && record.input.supplierInvoiceNumber.trim().toUpperCase() === normalized);
  return [same.some((record) => record.input.supplierInvoiceDate === input.supplierInvoiceDate) ? 'Sample duplicate key 1 matched: Supplier + invoice number + date.' : '', same.some((record) => record.companyId === context.companyId) ? 'Sample duplicate key 2 matched: Supplier + company + invoice number.' : ''].filter(Boolean);
}
export async function validateInvoiceAttempt(input: InvoiceInput, sample: boolean, documentDate: string, acknowledged: boolean, sourceReader = readInvoiceSources) {
  const context = sample ? sampleInvoiceContext : actualInvoiceContext; const sourceResult = input.sourceType === 'Direct' || !input.sourceType ? { kind: 'available' as const, data: [] } : await sourceReader(sample);
  const result = validateInvoice(input, invoiceLookups(sample), context, documentDate, sample, sourceResult.kind === 'available' ? sourceResult.data : [], acknowledged);
  if (sourceResult.kind !== 'available') result.unresolved.push(sourceResult.reason);
  if (sample) for (const message of sampleInvoiceDuplicateKeys(input, invoiceSampleRecords(), context)) result.errors.push({ field: 'supplierInvoiceNumber', message });
  return { ...result, kind: 'blocked' as const, unresolved: [...result.unresolved, INVOICE_HOLD] };
}
