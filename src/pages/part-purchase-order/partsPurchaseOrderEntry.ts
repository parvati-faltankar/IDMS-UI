import { quantity, type PartsDocument, type PartsStatus } from '../parts-purchase-requisition-1/partsDomain';
import { blankPoLine, derivePoLine, money, percent, requirePoGrant, requirePoPolicy, validatePoInput, type PartsPurchaseOrderContext, type PartsPurchaseOrderDocument, type PartsPurchaseOrderInput, type PartsPurchaseOrderLineInput, type PartsPurchaseOrderSources } from './partsPurchaseOrderDomain';
import { partsPurchaseOrderHolds } from './partsPurchaseOrderPolicy';
import type { EligiblePurchaseRequisitionLine } from './partsPurchaseOrderRepository';

export interface PoRequisitionSummary {
  id: string;
  number: string;
  supplierReference: string;
  requesterName: string;
  createdAt: string;
  documentDate: string;
  branchId: string;
  status: PartsStatus;
  version: number;
  lines: EligiblePurchaseRequisitionLine[];
}

export interface PoEntryGroup {
  id: string;
  sourceId: string | null;
  number: string;
  lines: PartsPurchaseOrderLineInput[];
}

export function summarizePoRequisition(document: PartsDocument, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources): PoRequisitionSummary | null {
  if (document.organisationId !== context.organisationId || document.branchId !== context.branchId
    || !['Open', 'Partially Ordered'].includes(document.status)
    || !sources.financialYearOpen(document.documentDate) || !sources.periodOpen(document.documentDate)) return null;
  const lines = document.lines.filter((line) => !line.deleted && quantity(line.pendingQty) > 0
    && !['Cancelled', 'Closed', 'Expired'].includes(line.status)
    && sources.products.some((product) => product.code === line.productCode && product.uoms.some((uom) => uom.name === line.uom)))
    .map((line): EligiblePurchaseRequisitionLine => ({ documentId: document.id, documentNumber: document.number, documentVersion: document.version, lineId: line.id, lineVersion: line.version, productCode: line.productCode, productName: line.productName, uom: line.uom, requestedQty: line.requestedQty, pendingQty: line.pendingQty, priority: line.priority, requirementDate: line.requirementDate, supplierReference: document.supplierReference, branchId: document.branchId }));
  return lines.length ? { id: document.id, number: document.number, supplierReference: document.supplierReference, requesterName: document.requesterName, createdAt: document.createdAt, documentDate: document.documentDate, branchId: document.branchId, status: document.status, version: document.version, lines } : null;
}

export function groupPoEntryLines(lines: PartsPurchaseOrderLineInput[]): PoEntryGroup[] {
  const groups = new Map<string, PoEntryGroup>();
  for (const line of lines) {
    const id = line.source ? `pr:${line.source.documentId}` : 'manual';
    if (!groups.has(id)) groups.set(id, { id, sourceId: line.source?.documentId ?? null, number: line.source?.documentNumber ?? 'Manual line items', lines: [] });
    groups.get(id)!.lines.push(line);
  }
  return [...groups.values()].sort((a, b) => Number(a.sourceId === null) - Number(b.sourceId === null));
}

export function isUntouchedPoLine(line: PartsPurchaseOrderLineInput, headerShipTo = '') {
  return !line.source && line.origin === 'Manual' && (!line.shipToLocation || line.shipToLocation === headerShipTo)
    && ['productCode', 'uom', 'orderQty', 'purchaseRate', 'discountPercent', 'discountAmount', 'priority', 'requirementDate', 'remarks'].every((key) => !line[key as keyof PartsPurchaseOrderLineInput]);
}

export function mayAddPoManual(input: PartsPurchaseOrderInput, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources) {
  return context.grants.includes('create-direct') && (sources.policy.prSelection !== 'Required' || sources.policy.manualWithPr)
    && (!input.lines.some((line) => line.source) || sources.policy.manualWithPr);
}

export function compatiblePoRequisition(summary: PoRequisitionSummary, input: PartsPurchaseOrderInput, sources: PartsPurchaseOrderSources): PoRequisitionSummary {
  return { ...summary, lines: summary.lines.filter((line) => sources.products.some((product) => product.code === line.productCode && (!input.supplierId || !sources.policy.supplierMapping || product.supplierIds.includes(input.supplierId)))) };
}

export function matchPoRequisitions(summaries: PoRequisitionSummary[], input: PartsPurchaseOrderInput, sources: PartsPurchaseOrderSources, search: string) {
  const selected = new Set(input.lines.flatMap((line) => line.source ? [line.source.documentId] : []));
  if (!sources.policy.multiplePrs && selected.size) return [];
  const term = search.trim().toLowerCase();
  return summaries.map((summary) => compatiblePoRequisition(summary, input, sources)).filter((summary) => !selected.has(summary.id) && summary.lines.length
    && (!term || [summary.number, summary.supplierReference, sources.suppliers.find((supplier) => supplier.id === summary.supplierReference)?.name ?? '', summary.requesterName, ...summary.lines.flatMap((line) => [line.productCode, line.productName])].some((value) => value.toLowerCase().includes(term)))).slice(0, term ? 8 : 6);
}

export function addPoRequisition(input: PartsPurchaseOrderInput, summary: PoRequisitionSummary, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources): PartsPurchaseOrderInput {
  requirePoGrant(context, 'source-pr'); requirePoPolicy(sources);
  if (sources.policy.prSelection === 'Not Allowed') throw new Error('Purchase Requisition selection is not allowed for this Purchase Order.');
  if (summary.branchId !== context.branchId) throw new Error('This Purchase Requisition is outside your branch.');
  if (!['Open', 'Partially Ordered'].includes(summary.status) || !sources.financialYearOpen(summary.documentDate) || !sources.periodOpen(summary.documentDate)) throw new Error('This Purchase Requisition is no longer eligible.');
  const existing = input.lines.filter((line) => line.source);
  if (existing.some((line) => line.source!.documentId === summary.id)) throw new Error('This Purchase Requisition is already selected.');
  if (!sources.policy.multiplePrs && existing.length) throw new Error('Multiple Purchase Requisitions are not allowed. Your existing selection is unchanged.');
  if (!sources.policy.manualWithPr && input.lines.some((line) => !line.source && !isUntouchedPoLine(line, input.shipToLocation))) throw new Error('Remove direct lines before selecting requisitions; mixed manual lines are not enabled.');
  const compatible = compatiblePoRequisition(summary, input, sources);
  if (compatible.lines.some((line, index, lines) => line.documentId !== summary.id || line.branchId !== context.branchId || line.documentVersion !== summary.version || quantity(line.pendingQty) <= 0 || !Number.isFinite(quantity(line.pendingQty)) || !sources.products.some((product) => product.code === line.productCode && product.uoms.some((uom) => uom.name === line.uom)) || lines.findIndex((item) => item.lineId === line.lineId) !== index)) throw new Error('Requisition lines changed or are invalid. Refresh the selection.');
  if (!compatible.lines.length) throw new Error('This Purchase Requisition has no eligible pending lines for the selected Supplier.');
  if (sources.policy.strictSupplierReferences && input.supplierId && summary.supplierReference && summary.supplierReference !== input.supplierId) throw new Error('This Purchase Requisition does not match the strict Supplier policy.');
  const imported = compatible.lines.map((line): PartsPurchaseOrderLineInput => ({
    ...blankPoLine(), origin: 'PR-derived', productCode: line.productCode, uom: line.uom, orderQty: line.pendingQty,
    purchaseRate: sources.products.find((product) => product.code === line.productCode)?.defaultRate ?? '', priority: line.priority, requirementDate: line.requirementDate, shipToLocation: input.shipToLocation,
    source: { documentId: line.documentId, documentNumber: line.documentNumber, documentVersion: line.documentVersion, lineId: line.lineId, lineVersion: line.lineVersion, requestedQty: line.requestedQty, pendingQtyAtSelection: line.pendingQty, supplierReference: line.supplierReference, branchId: line.branchId },
  }));
  const base = input.lines.length === 1 && isUntouchedPoLine(input.lines[0], input.shipToLocation) ? [] : input.lines;
  return { ...input, lines: [...base, ...imported] };
}

export function removePoRequisition(input: PartsPurchaseOrderInput, sourceId: string, saved: PartsPurchaseOrderDocument | null, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources): PartsPurchaseOrderInput {
  requirePoGrant(context, 'source-pr');
  if (saved?.lines.some((line) => !line.deleted && line.source?.documentId === sourceId)) throw new Error(partsPurchaseOrderHolds.release);
  const remaining = input.lines.filter((line) => line.source?.documentId !== sourceId);
  const result = { ...input, lines: remaining };
  return !remaining.length && mayAddPoManual(result, context, sources) ? { ...result, lines: [{ ...blankPoLine(), shipToLocation: input.shipToLocation }] } : result;
}

export function isPoEntryLineComplete(line: PartsPurchaseOrderLineInput, input: PartsPurchaseOrderInput, sources: PartsPurchaseOrderSources, date: string) {
  return Boolean(line.productCode && line.uom && quantity(line.orderQty) > 0 && Number.isFinite(money(line.purchaseRate)))
    && !validatePoInput({ ...input, lines: [line] }, sources, date).some((issue) => issue.field.startsWith('lines.'));
}

export function changePoEntryLine(line: PartsPurchaseOrderLineInput, field: Exclude<keyof PartsPurchaseOrderLineInput, 'source' | 'origin' | 'id'>, value: string, sources: PartsPurchaseOrderSources): PartsPurchaseOrderLineInput {
  const next = { ...line, [field]: value };
  if (field === 'productCode' && !line.source) {
    const product = sources.products.find((item) => item.code === value);
    next.uom = product?.uoms[0]?.name ?? ''; next.purchaseRate = product?.defaultRate ?? '';
  }
  if (field === 'discountPercent') next.discountAmount = '';
  if (field === 'discountAmount') next.discountPercent = '';
  return next;
}

export function isPoSavedLineLocked(line: PartsPurchaseOrderDocument['lines'][number] | undefined) {
  return Boolean(line && (line.status !== 'Open' || Number(line.cancelledQty) > 0 || Number(line.closedQty) > 0 || Number(line.receivedQty) > 0 || Number(line.invoicedQty) > 0 || line.receiptReferences.length || line.invoiceReferences.length));
}

export function displayPoEntryLine(line: PartsPurchaseOrderLineInput, saved: PartsPurchaseOrderDocument | null, sources: PartsPurchaseOrderSources) {
  const previous = saved?.lines.find((item) => item.id === line.id);
  if (previous && (isPoSavedLineLocked(previous) || (Object.keys(blankPoLine()) as Array<Exclude<keyof PartsPurchaseOrderLineInput, 'source'>>).every((key) => previous[key] === line[key]))) return previous;
  const product = sources.products.find((item) => item.code === line.productCode);
  if (!product || !Number.isFinite(quantity(line.orderQty)) || !Number.isFinite(money(line.purchaseRate)) || !Number.isFinite(percent(line.discountPercent || '0')) || !Number.isFinite(money(line.discountAmount || '0'))) return undefined;
  const derived = derivePoLine(line, product, previous);
  return Number.isFinite(money(derived.lineAmount)) ? derived : undefined;
}
