import type { PartsPurchaseOrderDocument, PartsPurchaseOrderLine } from '../part-purchase-order/partsPurchaseOrderDomain';
import { createPoId } from '../part-purchase-order/partsPurchaseOrderId';

export const RECEIPT_ROUTE = '/part-purchase-receipt';
export const COMMIT_HOLD = 'Receipt Save is unavailable until verified receipt persistence, PO event reconciliation, accepted-stock ownership/idempotency and atomic audit integrations are connected. No receipt or stock/source update was created.';
export type Availability<T> = { kind: 'available'; data: T } | { kind: 'unavailable'; reason: string };
export type ReceiptMode = 'Direct' | 'Purchase Order-based';
export type ReceiptStatus = 'Saved' | 'Finalized' | 'Cancelled';
export type Option = { value: string; label: string };
export interface ReceiptPolicy {
  direct: boolean; po: boolean; multiple: boolean; mixed: boolean; damage: boolean; lineLocation: boolean;
  storageRequired: boolean; descriptionEditable: boolean; supplierInvoiceQuantity: boolean; damageEvidenceRequired: boolean; duplicates: boolean;
}
// Preview controls are independent of runtime grants. This module has no commit capability.
export const previewPolicy: ReceiptPolicy = { direct: true, po: true, multiple: true, mixed: true, damage: true, lineLocation: true, storageRequired: false, descriptionEditable: false, supplierInvoiceQuantity: false, damageEvidenceRequired: false, duplicates: true };
export interface ReceiptProduct { code: string; name: string; description: string; type?: string; uoms: Array<{ name: string; precision: number }>; supplierIds: string[]; tracking: 'unknown' | 'none' | 'batch' | 'serial'; }
export interface ReceiptLookups {
  suppliers: Array<{ id: string; name: string; address: string; contact: string; placeOfSupply: string }>;
  products: ReceiptProduct[]; locations: Option[]; storage: Option[]; departments: Option[]; transporters: Option[]; insurers: Option[]; damageReasons: Option[];
  fiscalOpen?: (date: string) => boolean;
}
export interface ReceiptSource {
  documentId: string; number: string; documentVersion: number; lineId: string; lineVersion: number;
  supplierId: string; branchId: string; placeOfSupply: string; ordered: string; received: string; pending: string;
  requested?: string; cancelled: string;
}
export interface ReceiptCommercial { rate?: string; discount?: string; tax?: string; amount?: string; currency?: string; }
export interface ReceiptLineEvidence {
  status: string; version: number; auditReference: string; deleted: boolean; cancellationReason?: string;
  stockReference?: string; invoiceReference?: string; returnRequestReference?: string; returnReference?: string;
  invoiced?: string; invoiceRemaining?: string; inspectionHold?: string; inspectionRejected?: string; inspectionQuantity?: string; inspectionReturnRecommended?: string; inspectionPendingDecision?: string; returned?: string;
}
export interface ReceiptLine {
  id: string; sequence: number; origin: 'Manual' | 'PO-derived'; source?: ReceiptSource;
  productCode: string; productName: string; description: string; productType?: string; uom: string; precision?: number;
  receivedQty: string; damageQty: string; damageReason: string; supplierInvoiceQty: string;
  location: string; storage: string; tracking: string; remarks: string; commercial: ReceiptCommercial; evidence?: ReceiptLineEvidence;
}
export interface ReceiptInput {
  creationMode: ReceiptMode; supplierId: string; supplierSnapshot?: ReceiptLookups['suppliers'][number]; receiptDate: string; location: string; storage: string; department: string;
  supplierInvoiceNumber: string; supplierInvoiceDate: string; challan: string; dispatch: string; transporter: string; vehicle: string; insuranceProvider: string; insuranceDetails: string; remarks: string;
  lines: ReceiptLine[];
}
export interface ReceiptRecord {
  id: string; number: string; documentDate: string; status: ReceiptStatus; postingStatus: string; locked: boolean;
  organisation: string; branch: string; createdBy: string; createdAt: string; updatedBy: string; updatedAt: string; version: number; auditReference: string; cancellationReason?: string;
  input: ReceiptInput; history: Array<{ id: string; at: string; actor: string; action: string; before: string; after: string; reason?: string }>;
}
export interface ReceiptContext { organisationId: string; branchId: string; organisation: string; branch: string; actor: string; }
export interface ReceiptIssue { field: string; message: string; }
export interface ReceiptValidation { issues: ReceiptIssue[]; unresolved: string[]; }
export const blankReceiptLine = (sequence = 1): ReceiptLine => ({ id: createPoId(), sequence, origin: 'Manual', productCode: '', productName: '', description: '', uom: '', receivedQty: '', damageQty: '', damageReason: '', supplierInvoiceQty: '', location: '', storage: '', tracking: '', remarks: '', commercial: {} });
export const blankReceipt = (date: string, creationMode: ReceiptMode = 'Direct'): ReceiptInput => ({ creationMode, supplierId: '', receiptDate: date, location: '', storage: '', department: '', supplierInvoiceNumber: '', supplierInvoiceDate: '', challan: '', dispatch: '', transporter: '', vehicle: '', insuranceProvider: '', insuranceDetails: '', remarks: '', lines: [blankReceiptLine()] });
export const untouchedReceiptLine = (line: ReceiptLine, location = '') => !line.source && ![line.productCode, line.receivedQty, line.damageQty, line.damageReason, line.supplierInvoiceQty, line.storage, line.tracking, line.remarks, line.description].some(Boolean) && (!line.location || line.location === location);
export function receiptGroups(lines: ReceiptLine[]) {
  const groups = new Map<string, { id: string; number: string; sourceId?: string; lines: ReceiptLine[] }>();
  for (const line of lines.filter((item) => !item.evidence?.deleted)) { const id = line.source?.documentId ?? 'manual'; if (!groups.has(id)) groups.set(id, { id, number: line.source?.number ?? 'Manual line items', sourceId: line.source?.documentId, lines: [] }); groups.get(id)!.lines.push(line); }
  return [...groups.values()].sort((a, b) => Number(!a.sourceId) - Number(!b.sourceId));
}
export const eligiblePoLine = (line: PartsPurchaseOrderLine) => !line.deleted && !['Cancelled', 'Closed', 'Expired', 'Fully Received'].includes(line.status) && Number.isFinite(Number(line.pendingReceiptQty)) && Number(line.pendingReceiptQty) > 0;
const eligibleReceiptLines = (po: PartsPurchaseOrderDocument, lookups: ReceiptLookups) => po.lines.filter((line) => eligiblePoLine(line) && lookups.products.some((product) => product.code === line.productCode && product.supplierIds.includes(po.supplierId) && product.uoms.some((uom) => uom.name === line.uom)));
export function eligibleReceiptPo(po: PartsPurchaseOrderDocument, context: ReceiptContext, lookups: ReceiptLookups) {
  return po.organisationId === context.organisationId && po.branchId === context.branchId && po.status === 'Open' && !['Fully Received', 'Closed for Receipt'].includes(po.receiptProgress) && (!lookups.fiscalOpen || lookups.fiscalOpen(po.documentDate)) && eligibleReceiptLines(po, lookups).length > 0;
}
export const receiptPoRevision = (po: PartsPurchaseOrderDocument) => JSON.stringify([po.id, po.version, po.status, po.receiptProgress, po.organisationId, po.branchId, po.supplierId, po.placeOfSupply, po.documentDate, po.lines.filter(eligiblePoLine).map((line) => [line.id, line.version, line.productCode, line.uom, line.orderQty, line.receivedQty, line.pendingReceiptQty])]);
export function importReceiptPo(input: ReceiptInput, po: PartsPurchaseOrderDocument, context: ReceiptContext, lookups: ReceiptLookups, policy: ReceiptPolicy): ReceiptInput {
  if (!policy.po || !eligibleReceiptPo(po, context, lookups)) throw new Error('This Purchase Order is unavailable or ineligible for receipt.');
  const sources = input.lines.filter((line) => line.source);
  if (sources.some((line) => line.source!.documentId === po.id)) throw new Error('This Purchase Order is already selected.');
  if (!policy.multiple && sources.length) throw new Error('Multiple Purchase Order selection is not allowed.');
  if (input.supplierId && input.supplierId !== po.supplierId) throw new Error('All selected Purchase Orders and manual entries must use the same Supplier.');
  if (sources.some((line) => line.source!.placeOfSupply !== po.placeOfSupply)) throw new Error('Selected Purchase Orders have different Place of Supply.');
  if (!policy.mixed && input.lines.some((line) => !line.source && !untouchedReceiptLine(line, input.location))) throw new Error('Manual lines are not permitted in PO-based receipt.');
  const base = input.lines.length === 1 && untouchedReceiptLine(input.lines[0], input.location) ? [] : input.lines;
  const imported: ReceiptLine[] = eligibleReceiptLines(po, lookups).map((line, index) => ({ ...blankReceiptLine(Math.max(0, ...base.map((item) => item.sequence)) + index + 1), origin: 'PO-derived', productCode: line.productCode, productName: line.productName, description: line.description, uom: line.uom, precision: line.uomPrecision, productType: lookups.products.find((item) => item.code === line.productCode)?.type, location: input.location,
    source: { documentId: po.id, number: po.number, documentVersion: po.version, lineId: line.id, lineVersion: line.version, supplierId: po.supplierId, branchId: po.branchId, placeOfSupply: po.placeOfSupply, ordered: line.orderQty, received: line.receivedQty, pending: line.pendingReceiptQty, requested: line.source?.requestedQty, cancelled: line.cancelledQty },
    commercial: { rate: line.purchaseRate, discount: line.discountPercent ? `${line.discountPercent}%` : line.discountAmount, tax: `${line.taxRate}% / ${line.taxAmount}`, amount: line.lineAmount, currency: po.currency },
  }));
  return { ...input, creationMode: 'Purchase Order-based', supplierId: po.supplierId, supplierSnapshot: { id: po.supplierSnapshot.id, name: po.supplierSnapshot.name, address: po.supplierSnapshot.address, contact: [po.supplierSnapshot.contactName, po.supplierSnapshot.contactNumber, po.supplierSnapshot.email].filter(Boolean).join(' · '), placeOfSupply: po.placeOfSupply }, lines: [...base, ...imported] };
}
export const manualReceiptAllowed = (input: ReceiptInput, policy: ReceiptPolicy) => input.creationMode === 'Direct' ? policy.direct : policy.po && policy.mixed;
export function removeReceiptRows(input: ReceiptInput, predicate: (line: ReceiptLine) => boolean, policy: ReceiptPolicy): ReceiptInput {
  const lines = input.lines.filter((line) => !predicate(line));
  return { ...input, lines: !lines.length && manualReceiptAllowed(input, policy) ? [{ ...blankReceiptLine(), location: input.location }] : lines };
}
export function changeReceiptProduct(line: ReceiptLine, code: string, lookups: ReceiptLookups): ReceiptLine {
  if (line.source) return line;
  const product = lookups.products.find((item) => item.code === code);
  return { ...line, productCode: code, productName: product?.name ?? '', description: product?.description ?? '', productType: product?.type, uom: product?.uoms[0]?.name ?? '', precision: product?.uoms[0]?.precision, tracking: '', commercial: {} };
}
const decimal = (value: string) => /^(?:\d+)(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value));
function exceeds(value: string, limit: string) {
  if (!decimal(value) || !decimal(limit)) return false;
  const scale = Math.max(value.split('.')[1]?.length ?? 0, limit.split('.')[1]?.length ?? 0);
  const units = (text: string) => { const [whole, fraction = ''] = text.split('.'); return BigInt(whole + fraction.padEnd(scale, '0')); };
  return units(value) > units(limit);
}
export function validateReceipt(input: ReceiptInput, policy: ReceiptPolicy, lookups: ReceiptLookups, context: ReceiptContext, documentDate: string): ReceiptValidation {
  input = { ...input, lines: input.lines.filter((line) => !line.evidence?.deleted) };
  const issues: ReceiptIssue[] = []; const unresolved = new Set<string>(['Runtime configuration, scoped grants and active-master eligibility are not verified.', 'Accepted custody, stock ownership/event uniqueness, source reconciliation and atomic audit services are not connected.']);
  const error = (field: string, message: string) => issues.push({ field, message });
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!validDate(input.receiptDate)) error('receiptDate', 'Receipt Date is required and must be valid.');
  if (!input.supplierId || !lookups.suppliers.some((item) => item.id === input.supplierId)) error('supplierId', 'Select an available Supplier.');
  if (!input.location || !lookups.locations.some((item) => item.value === input.location)) error('location', 'Receiving Location is required and must be available.');
  if (policy.storageRequired && !input.storage) error('storage', 'Storage Location is required.');
  for (const [key, values] of [['storage', lookups.storage], ['department', lookups.departments], ['transporter', lookups.transporters], ['insuranceProvider', lookups.insurers]] as const) if (input[key] && !values.some((item) => item.value === input[key])) error(key, 'Select an available lookup value.');
  if (!lookups.fiscalOpen) unresolved.add('Receipt fiscal/date policy and parent fiscal eligibility require the owning provider.');
  else if (!lookups.fiscalOpen(documentDate)) error('receiptDate', 'Document financial year or period is not open in the preview policy.');
  if (Boolean(input.supplierInvoiceNumber.trim()) !== Boolean(input.supplierInvoiceDate)) error('supplierInvoiceNumber', 'Supplier Invoice Number and Date must be entered together.');
  if (input.supplierInvoiceDate) {
    const lower = new Date(`${documentDate}T00:00:00Z`); lower.setUTCFullYear(lower.getUTCFullYear() - 1);
    if (!validDate(input.supplierInvoiceDate) || input.supplierInvoiceDate > documentDate || input.supplierInvoiceDate < lower.toISOString().slice(0, 10)) error('supplierInvoiceDate', 'Supplier Invoice Date must be on or before Document Date and no more than one year old.');
    unresolved.add('Supplier invoice uniqueness and configured reference format/length require the owning provider.');
  }
  if ([input.challan, input.dispatch, input.vehicle, input.insuranceDetails, input.remarks].some(Boolean)) unresolved.add('Configured reference formats and text lengths are not published.');
  const sourced = input.lines.filter((line) => line.source);
  if (input.creationMode === 'Direct' && (!policy.direct || sourced.length)) error('source', 'Direct receipt is disabled or contains invalid source linkage.');
  if (input.creationMode === 'Purchase Order-based' && (!policy.po || !sourced.length)) error('source', 'At least one eligible PO-derived line is required in PO-based receipt.');
  if (!policy.multiple && new Set(sourced.map((line) => line.source!.documentId)).size > 1) error('source', 'Multiple Purchase Orders are not allowed.');
  if (!policy.mixed && sourced.length && input.lines.some((line) => !line.source)) error('source', 'Manual lines are not permitted with PO sources.');
  if (new Set(sourced.map((line) => line.source!.placeOfSupply)).size > 1) error('source', 'Selected Purchase Orders have different Place of Supply.');
  if (!input.lines.length) error('lines', 'At least one active line is required.');
  const duplicates = new Set<string>();
  for (const line of input.lines) {
    const prefix = `lines.${line.id}.`; const product = lookups.products.find((item) => item.code === line.productCode); const uom = product?.uoms.find((item) => item.name === line.uom);
    if (!line.productCode || !product || product && input.supplierId && !product.supplierIds.includes(input.supplierId)) error(prefix + 'productCode', 'Select an available Product permitted for this Supplier.');
    if (!line.uom || !uom) error(prefix + 'uom', 'Select a valid Product UOM.');
    const precision = line.source ? line.precision : uom?.precision;
    if (!decimal(line.receivedQty) || Number(line.receivedQty) <= 0 || precision === undefined || (line.receivedQty.split('.')[1]?.length ?? 0) > precision) error(prefix + 'receivedQty', 'Enter positive accepted Received Qty within Product/UOM precision.');
    if (line.source) {
      const source = line.source;
      if (line.origin !== 'PO-derived' || !source.documentId || !source.lineId || source.supplierId !== input.supplierId || source.branchId !== context.branchId) error(prefix + 'productCode', 'Source identity, Supplier or branch is incompatible.');
      if (!decimal(source.pending) || exceeds(line.receivedQty, source.pending)) error(prefix + 'receivedQty', 'Received Qty cannot exceed current pending receivable quantity.');
    } else if (line.origin !== 'Manual') error(prefix + 'productCode', 'Manual line cannot carry a source-derived origin.');
    if (line.damageQty && (!policy.damage || !decimal(line.damageQty) || exceeds(line.damageQty, line.receivedQty) || line.supplierInvoiceQty && exceeds(line.damageQty, line.supplierInvoiceQty))) error(prefix + 'damageQty', 'Damage Qty must be nonnegative and within Received Qty and captured Supplier Invoice Qty.');
    if (Number(line.damageQty) > 0 && !line.damageReason) error(prefix + 'damageReason', 'Damage Reason is required.');
    if (line.damageReason && !lookups.damageReasons.some((item) => item.value === line.damageReason)) error(prefix + 'damageReason', 'Select an available Damage Reason.');
    if (Number(line.damageQty) > 0 && policy.damageEvidenceRequired) unresolved.add('Required damaged-item evidence cannot be supplied until separate attachment contracts are connected.');
    if (line.supplierInvoiceQty && (!policy.supplierInvoiceQuantity || !decimal(line.supplierInvoiceQty) || (line.supplierInvoiceQty.split('.')[1]?.length ?? 0) > (precision ?? 0))) error(prefix + 'supplierInvoiceQty', 'Supplier Invoice Qty capture is unavailable or its precision is invalid.');
    if (policy.lineLocation && (!line.location || !lookups.locations.some((item) => item.value === line.location))) error(prefix + 'location', 'Select an available Line Receiving Location.');
    if (line.storage && !lookups.storage.some((item) => item.value === line.storage)) error(prefix + 'storage', 'Select an available Storage Location.');
    if (policy.storageRequired && !line.storage && !input.storage) error(prefix + 'storage', 'Storage Location is required.');
    if (product?.tracking === 'unknown') unresolved.add('Product tracking requirements and registry uniqueness are unverified.');
    if (product && ['batch', 'serial'].includes(product.tracking) && !line.tracking.trim()) error(prefix + 'tracking', 'Batch / Serial details are required for this Product.');
    if (line.tracking) unresolved.add('Tracking identities require the authoritative registry and UOM validation.');
    if (line.remarks) unresolved.add('Configured line text lengths are not published.');
    const key = `${line.source?.documentId ?? 'manual'}|${line.source?.lineId ?? line.productCode}|${line.uom}`;
    if (policy.duplicates && duplicates.has(key)) error(prefix + 'productCode', 'Duplicate Product/UOM/source line is not allowed.'); duplicates.add(key);
  }
  return { issues, unresolved: [...unresolved] };
}
export const receiptLineComplete = (line: ReceiptLine, input: ReceiptInput, policy: ReceiptPolicy, lookups: ReceiptLookups, context: ReceiptContext, date: string) => !validateReceipt({ ...input, lines: [line] }, policy, lookups, context, date).issues.some((issue) => issue.field.startsWith('lines.'));
export function receiptTotals(lines: ReceiptLine[]) {
  lines = lines.filter((line) => !line.evidence?.deleted);
  const sum = (field: 'receivedQty' | 'damageQty') => {
    // Decimal string arithmetic avoids hidden binary rounding or silent precision changes.
    const values = lines.map((line) => line[field]).filter(decimal); const scale = Math.max(0, ...values.map((value) => value.split('.')[1]?.length ?? 0));
    const total = values.reduce((sum, value) => { const [whole, fraction = ''] = value.split('.'); return sum + BigInt(whole + fraction.padEnd(scale, '0')); }, 0n).toString().padStart(scale + 1, '0');
    return scale ? `${total.slice(0, -scale)}.${total.slice(-scale)}`.replace(/\.?0+$/, '') : total;
  };
  return { received: sum('receivedQty'), damage: sum('damageQty'), count: lines.length };
}
export function refreshReceiptSources(input: ReceiptInput, documents: PartsPurchaseOrderDocument[], context: ReceiptContext, lookups: ReceiptLookups): { input: ReceiptInput; issues: ReceiptIssue[] } {
  const issues: ReceiptIssue[] = [];
  const lines = input.lines.map((line) => {
    if (!line.source) return line;
    const po = documents.find((item) => item.id === line.source!.documentId); const current = po?.lines.find((item) => item.id === line.source!.lineId);
    if (!po || !current || !eligibleReceiptPo(po, context, lookups) || !eligiblePoLine(current) || current.productCode !== line.productCode || current.uom !== line.uom || po.supplierId !== input.supplierId || po.placeOfSupply !== line.source.placeOfSupply) { issues.push({ field: `lines.${line.id}.receivedQty`, message: 'Source is no longer eligible. Review or remove this line; entered values were retained.' }); return line; }
    return { ...line, source: { ...line.source, documentVersion: po.version, lineVersion: current.version, ordered: current.orderQty, received: current.receivedQty, pending: current.pendingReceiptQty } };
  });
  return { input: { ...input, lines }, issues };
}
export function staleReceiptSources(input: ReceiptInput, documents: PartsPurchaseOrderDocument[], context: ReceiptContext, lookups: ReceiptLookups): ReceiptIssue[] {
  return input.lines.flatMap((line) => {
    if (!line.source) return [];
    const po = documents.find((item) => item.id === line.source!.documentId); const current = po?.lines.find((item) => item.id === line.source!.lineId);
    return !po || !current || !eligibleReceiptPo(po, context, lookups) || !eligiblePoLine(current) || po.version !== line.source.documentVersion || current.version !== line.source.lineVersion || current.pendingReceiptQty !== line.source.pending || current.productCode !== line.productCode || current.uom !== line.uom || po.supplierId !== line.source.supplierId || po.placeOfSupply !== line.source.placeOfSupply ? [{ field: `lines.${line.id}.receivedQty`, message: 'Source changed. Refresh sources and review quantities before validation.' }] : [];
  });
}
