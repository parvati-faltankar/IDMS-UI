import { applyCommittedPoImpact, businessDate, quantity, quantityText, type PartsDocument } from '../parts-purchase-requisition-1/partsDomain';

export type PartsPurchaseOrderStatus = 'Open' | 'Expired' | 'Cancelled' | 'Closed';
export type ReceiptProgressStatus = 'Not Received' | 'Partially Received' | 'Fully Received' | 'Closed for Receipt';
export type InvoiceProgressStatus = 'Not Invoiced' | 'Partially Invoiced' | 'Fully Invoiced' | 'Closed for Invoice';
export type PartsPurchaseOrderLineStatus = 'Open' | 'Partially Received' | 'Fully Received' | 'Partially Invoiced' | 'Fully Invoiced' | 'Cancelled' | 'Closed' | 'Expired';
export type PartsPurchaseOrderOrigin = 'Manual' | 'PR-derived';
export type PartsPurchaseOrderAction = 'view' | 'create' | 'edit' | 'cancel' | 'close' | 'delete-line' | 'attachment-view' | 'attachment-add' | 'attachment-remove' | 'history' | 'print' | 'export';

export interface PartsPurchaseOrderContext {
  userId: string;
  userName: string;
  organisationId: string;
  organisationName: string;
  branchId: string;
  branchName: string;
  grants: PartsPurchaseOrderAction[];
  published: boolean;
}

export interface PurchaseRequisitionSourceLink {
  documentId: string;
  documentNumber: string;
  documentVersion: number;
  lineId: string;
  lineVersion: number;
  requestedQty: string;
  pendingQtyAtSelection: string;
  supplierReference: string;
  branchId: string;
}

export interface ReceiptProgressReference {
  receiptId: string;
  receiptNumber: string;
  quantity: string;
  supplierInvoiceQuantity?: string;
  damagedQty?: string;
  shortageQty?: string;
  excessQty?: string;
  inspectionQty?: string;
  holdQty?: string;
  rejectedQty?: string;
  returnRecommendedQty?: string;
  pendingDecisionQty?: string;
  returnedQty?: string;
}

export interface InvoiceProgressReference { invoiceId: string; invoiceNumber: string; quantity: string }

export interface PartsPurchaseOrderLineInput {
  id: string;
  origin: PartsPurchaseOrderOrigin;
  source?: PurchaseRequisitionSourceLink;
  productCode: string;
  uom: string;
  orderQty: string;
  purchaseRate: string;
  discountPercent: string;
  discountAmount: string;
  priority: string;
  requirementDate: string;
  shipToLocation: string;
  remarks: string;
}

export interface PartsPurchaseOrderInput {
  supplierId: string;
  department: string;
  priority: string;
  requirementDate: string;
  validTillDate: string;
  referenceNumber: string;
  paymentMode: string;
  paymentMethod: string;
  paymentTerm: string;
  deliveryLocation: string;
  shipToLocation: string;
  deliveryDate: string;
  shippingTerms: string;
  shippingMethod: string;
  shippingInstruction: string;
  transporter: string;
  insuranceProvider: string;
  insuranceContactName: string;
  insuranceContactNumber: string;
  insurancePolicyNumber: string;
  insuranceAddress: string;
  remarks: string;
  lines: PartsPurchaseOrderLineInput[];
}

export interface PartsPurchaseOrderLine extends PartsPurchaseOrderLineInput {
  sequence: number;
  productName: string;
  description: string;
  hsnSac: string;
  uomPrecision: number;
  taxRate: string;
  grossAmount: string;
  taxableAmount: string;
  taxAmount: string;
  lineAmount: string;
  lineCharges: string;
  cancelledQty: string;
  receivedQty: string;
  pendingReceiptQty: string;
  invoicedQty: string;
  pendingInvoiceQty: string;
  closedQty: string;
  status: PartsPurchaseOrderLineStatus;
  version: number;
  deleted: boolean;
  receiptReferences: ReceiptProgressReference[];
  invoiceReferences: InvoiceProgressReference[];
}

export interface SupplierSnapshot {
  id: string;
  name: string;
  contactName: string;
  contactNumber: string;
  email: string;
  gstin: string;
  address: string;
}

export interface PartsPurchaseOrderDocument extends Omit<PartsPurchaseOrderInput, 'lines'> {
  id: string;
  number: string;
  documentDate: string;
  status: PartsPurchaseOrderStatus;
  receiptProgress: ReceiptProgressStatus;
  invoiceProgress: InvoiceProgressStatus;
  creationMode: 'Direct' | 'Purchase Requisition-based';
  supplierSnapshot: SupplierSnapshot;
  placeOfSupply: string;
  currency: 'INR';
  exchangeRate: '1';
  organisationId: string;
  organisationName: string;
  branchId: string;
  branchName: string;
  buyerId: string;
  buyerName: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  version: number;
  attachmentCount: number;
  lines: PartsPurchaseOrderLine[];
  cancelReason?: string;
  closeReason?: string;
}

export interface PartsPurchaseOrderAudit {
  id: string;
  documentId: string;
  action: string;
  actor: string;
  at: string;
  before: PartsPurchaseOrderDocument | null;
  after: PartsPurchaseOrderDocument;
  reason?: string;
}

export interface PartsPurchaseOrderAttachment {
  id: string;
  documentId: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  uploadedAt: string;
  uploadedBy: string;
}

export interface PartsPurchaseOrderProduct {
  code: string;
  name: string;
  description: string;
  hsnSac: string;
  uoms: Array<{ name: string; precision: number }>;
  taxRate: string;
  defaultRate: string;
  supplierIds: string[];
  availableQty: string;
}

export interface PartsPurchaseOrderSupplier extends SupplierSnapshot { placeOfSupply: string; productIds: string[] }
export interface LookupOption { value: string; label: string }

export interface PartsPurchaseOrderSources {
  suppliers: PartsPurchaseOrderSupplier[];
  products: PartsPurchaseOrderProduct[];
  departments: LookupOption[];
  priorities: string[];
  paymentModes: LookupOption[];
  paymentMethods: LookupOption[];
  paymentTerms: LookupOption[];
  locations: LookupOption[];
  shippingTerms: LookupOption[];
  shippingMethods: LookupOption[];
  transporters: LookupOption[];
  insuranceProviders: Array<LookupOption & { addresses: LookupOption[] }>;
  cancelReasons: LookupOption[];
  financialYearOpen: (date: string) => boolean;
  periodOpen: (date: string) => boolean;
}

export interface PartsPurchaseOrderError { field: string; message: string }
export class PartsPurchaseOrderDomainError extends Error {
  issues: PartsPurchaseOrderError[];
  constructor(issues: PartsPurchaseOrderError[]) { super(issues[0]?.message ?? 'Action failed.'); this.issues = issues; }
}

export const partsPurchaseOrderContext: PartsPurchaseOrderContext = {
  userId: 'demo-manager', userName: 'Vikram Singh', organisationId: 'demo-org', organisationName: 'HQ Organisation', branchId: 'demo-branch', branchName: 'Central Parts Branch', published: true,
  grants: ['view', 'create', 'edit', 'cancel', 'close', 'delete-line', 'attachment-view', 'attachment-add', 'attachment-remove', 'history', 'print', 'export'],
};

export function requirePoGrant(context: PartsPurchaseOrderContext, action: PartsPurchaseOrderAction, document?: PartsPurchaseOrderDocument) {
  if (!context.published || !context.grants.includes(action) || document && (document.organisationId !== context.organisationId || document.branchId !== context.branchId)) {
    throw new PartsPurchaseOrderDomainError([{ field: 'access', message: 'You do not have access to this Part Purchase Order action.' }]);
  }
}

const MONEY_SCALE = 100;
const PERCENT_SCALE = 100;
function scaled(value: string, scale: number, decimals: number): number {
  if (!new RegExp(`^(?:0|[1-9]\\d*)(?:\\.\\d{1,${decimals}})?$`).test(value.trim())) return NaN;
  const result = Math.round(Number(value) * scale);
  return Number.isSafeInteger(result) ? result : NaN;
}
export function money(value: string): number { return scaled(value, MONEY_SCALE, 2); }
export function moneyText(value: number): string { return (value / MONEY_SCALE).toFixed(2); }
export function percent(value: string): number { return scaled(value, PERCENT_SCALE, 2); }

export function blankPoLine(): PartsPurchaseOrderLineInput {
  return { id: crypto.randomUUID(), origin: 'Manual', productCode: '', uom: '', orderQty: '', purchaseRate: '', discountPercent: '', discountAmount: '', priority: '', requirementDate: '', shipToLocation: '', remarks: '' };
}

export function blankPoInput(): PartsPurchaseOrderInput {
  return { supplierId: '', department: '', priority: '', requirementDate: '', validTillDate: '', referenceNumber: '', paymentMode: '', paymentMethod: '', paymentTerm: '', deliveryLocation: '', shipToLocation: '', deliveryDate: '', shippingTerms: '', shippingMethod: '', shippingInstruction: '', transporter: '', insuranceProvider: '', insuranceContactName: '', insuranceContactNumber: '', insurancePolicyNumber: '', insuranceAddress: '', remarks: '', lines: [blankPoLine()] };
}

export function derivePoLine(input: PartsPurchaseOrderLineInput, product: PartsPurchaseOrderProduct, previous?: PartsPurchaseOrderLine): PartsPurchaseOrderLine {
  const ordered = quantity(input.orderQty);
  const rate = money(input.purchaseRate);
  const gross = Number.isFinite(ordered) && Number.isFinite(rate) ? Math.round(ordered * rate / 1_000_000) : 0;
  const enteredDiscount = input.discountAmount ? money(input.discountAmount) : 0;
  const enteredPercent = input.discountPercent ? percent(input.discountPercent) : 0;
  const discount = input.discountAmount ? enteredDiscount : Math.round(gross * enteredPercent / 10_000);
  const taxable = Math.max(0, gross - discount);
  const tax = Math.round(taxable * percent(product.taxRate) / 10_000);
  const cancelled = previous?.cancelledQty ?? '0';
  const received = previous?.receivedQty ?? '0';
  const invoiced = previous?.invoicedQty ?? '0';
  const closed = previous?.closedQty ?? '0';
  const pendingReceipt = Math.max(0, ordered - quantity(cancelled) - quantity(received) - quantity(closed));
  const pendingInvoice = Math.max(0, ordered - quantity(cancelled) - quantity(invoiced) - quantity(closed));
  let status: PartsPurchaseOrderLineStatus = 'Open';
  if (previous?.status === 'Cancelled' || previous?.status === 'Closed' || previous?.status === 'Expired') status = previous.status;
  else if (quantity(received) > 0) status = pendingReceipt === 0 ? 'Fully Received' : 'Partially Received';
  else if (quantity(invoiced) > 0) status = pendingInvoice === 0 ? 'Fully Invoiced' : 'Partially Invoiced';
  return { ...input, sequence: previous?.sequence ?? 0, productName: product.name, description: product.description, hsnSac: product.hsnSac, uomPrecision: product.uoms.find((item) => item.name === input.uom)?.precision ?? 0, taxRate: product.taxRate, grossAmount: moneyText(gross), taxableAmount: moneyText(taxable), taxAmount: moneyText(tax), lineAmount: moneyText(taxable + tax), lineCharges: '0.00', cancelledQty: cancelled, receivedQty: received, pendingReceiptQty: quantityText(pendingReceipt), invoicedQty: invoiced, pendingInvoiceQty: quantityText(pendingInvoice), closedQty: closed, status, version: previous ? previous.version + 1 : 1, deleted: previous?.deleted ?? false, receiptReferences: previous?.receiptReferences ?? [], invoiceReferences: previous?.invoiceReferences ?? [] };
}

export function poTotals(document: Pick<PartsPurchaseOrderDocument, 'lines'>) {
  const active = document.lines.filter((line) => !line.deleted);
  const sumQty = (key: 'orderQty' | 'cancelledQty' | 'receivedQty' | 'pendingReceiptQty' | 'invoicedQty' | 'pendingInvoiceQty') => quantityText(active.reduce((total, line) => total + quantity(line[key]), 0));
  const sumMoney = (key: 'grossAmount' | 'taxableAmount' | 'taxAmount' | 'lineAmount') => moneyText(active.reduce((total, line) => total + money(line[key]), 0));
  const discount = active.reduce((total, line) => total + money(line.grossAmount) - money(line.taxableAmount), 0);
  return { ordered: sumQty('orderQty'), cancelled: sumQty('cancelledQty'), received: sumQty('receivedQty'), pendingReceipt: sumQty('pendingReceiptQty'), invoiced: sumQty('invoicedQty'), pendingInvoice: sumQty('pendingInvoiceQty'), subtotal: sumMoney('grossAmount'), discount: moneyText(discount), taxable: sumMoney('taxableAmount'), tax: sumMoney('taxAmount'), charges: '0.00', grandTotal: sumMoney('lineAmount') };
}

export function derivePoProgress(lines: PartsPurchaseOrderLine[]): Pick<PartsPurchaseOrderDocument, 'receiptProgress' | 'invoiceProgress'> {
  const active = lines.filter((line) => !line.deleted);
  const received = active.reduce((n, line) => n + quantity(line.receivedQty), 0);
  const pendingReceipt = active.reduce((n, line) => n + quantity(line.pendingReceiptQty), 0);
  const invoiced = active.reduce((n, line) => n + quantity(line.invoicedQty), 0);
  const pendingInvoice = active.reduce((n, line) => n + quantity(line.pendingInvoiceQty), 0);
  return {
    receiptProgress: received === 0 ? 'Not Received' : pendingReceipt === 0 ? 'Fully Received' : 'Partially Received',
    invoiceProgress: invoiced === 0 ? 'Not Invoiced' : pendingInvoice === 0 ? 'Fully Invoiced' : 'Partially Invoiced',
  };
}

export function validatePoInput(input: PartsPurchaseOrderInput, sources: PartsPurchaseOrderSources, date: string): PartsPurchaseOrderError[] {
  if (!sources.financialYearOpen(date) || !sources.periodOpen(date)) return [{ field: 'documentDate', message: 'Purchase Order cannot be saved in a closed or ineligible financial period.' }];
  const errors: PartsPurchaseOrderError[] = [];
  const supplier = sources.suppliers.find((item) => item.id === input.supplierId);
  if (!supplier) errors.push({ field: 'supplierId', message: 'Select an active, eligible Supplier.' });
  if (input.validTillDate && input.validTillDate < date) errors.push({ field: 'validTillDate', message: 'Valid Till Date cannot be earlier than Document Date.' });
  if (input.shippingInstruction.length > 500) errors.push({ field: 'shippingInstruction', message: 'Shipping Instruction cannot exceed 500 characters.' });
  if (input.insuranceContactName.length > 100) errors.push({ field: 'insuranceContactName', message: 'Insurance Contact Name cannot exceed 100 characters.' });
  if (input.insuranceContactNumber.length > 20) errors.push({ field: 'insuranceContactNumber', message: 'Insurance Contact Number cannot exceed 20 characters.' });
  if (input.insurancePolicyNumber.length > 50 || input.referenceNumber.length > 50) errors.push({ field: 'referenceNumber', message: 'Reference values cannot exceed 50 characters.' });
  if (input.remarks.length > 2000) errors.push({ field: 'remarks', message: 'Remarks cannot exceed 2000 characters.' });
  if (!input.lines.length) errors.push({ field: 'lines', message: 'At least one active line is required.' });
  const activeLines = input.lines.filter((line) => Boolean(line.productCode || line.orderQty || line.purchaseRate || line.source));
  if (!activeLines.length) errors.push({ field: 'lines', message: 'Complete at least one Part Purchase Order line.' });
  const sourceDocuments = new Set<string>();
  activeLines.forEach((line) => {
    const prefix = `lines.${line.id}`;
    const product = sources.products.find((item) => item.code === line.productCode);
    if (!product || supplier && !product.supplierIds.includes(supplier.id)) errors.push({ field: `${prefix}.productCode`, message: 'Selected Product is not eligible for this Supplier.' });
    if (!line.uom || product && !product.uoms.some((item) => item.name === line.uom)) errors.push({ field: `${prefix}.uom`, message: 'Select an eligible Product UOM.' });
    const ordered = quantity(line.orderQty);
    const precision = product?.uoms.find((item) => item.name === line.uom)?.precision ?? 0;
    if (!Number.isFinite(ordered) || ordered <= 0 || (line.orderQty.split('.')[1]?.length ?? 0) > precision) errors.push({ field: `${prefix}.orderQty`, message: 'Enter an eligible positive Ordered Quantity with valid UOM precision.' });
    if (line.source && ordered > quantity(line.source.pendingQtyAtSelection)) errors.push({ field: `${prefix}.orderQty`, message: 'Ordered Quantity exceeds current eligible Purchase Requisition pending quantity.' });
    if (!Number.isFinite(money(line.purchaseRate)) || money(line.purchaseRate) < 0) errors.push({ field: `${prefix}.purchaseRate`, message: 'Enter a valid non-negative Purchase Rate.' });
    if (line.discountPercent && line.discountAmount) errors.push({ field: `${prefix}.discountAmount`, message: 'Use either Discount Percent or Discount Amount, not both.' });
    if (line.discountPercent && (!Number.isFinite(percent(line.discountPercent)) || percent(line.discountPercent) > 10_000)) errors.push({ field: `${prefix}.discountPercent`, message: 'Discount Percent must be between 0 and 100.' });
    if (line.discountAmount && (!Number.isFinite(money(line.discountAmount)) || product && money(line.discountAmount) > money(derivePoLine({ ...line, discountAmount: '', discountPercent: '' }, product).grossAmount))) errors.push({ field: `${prefix}.discountAmount`, message: 'Discount Amount cannot exceed the line gross amount.' });
    if (line.source) sourceDocuments.add(line.source.documentId);
  });
  if (sourceDocuments.size > 1 && activeLines.some((line) => line.source?.branchId !== activeLines.find((item) => item.source)?.source?.branchId)) errors.push({ field: 'source', message: 'Selected Purchase Requisitions are not eligible for this Purchase Order branch.' });
  return errors;
}

export function createPoDocument(id: string, number: string, input: PartsPurchaseOrderInput, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, now: string): PartsPurchaseOrderDocument {
  requirePoGrant(context, 'create');
  const date = businessDate(now);
  const errors = validatePoInput(input, sources, date);
  if (errors.length) throw new PartsPurchaseOrderDomainError(errors);
  const supplier = sources.suppliers.find((item) => item.id === input.supplierId)!;
  const lines = input.lines.filter((line) => Boolean(line.productCode || line.source)).map((line, index) => ({ ...derivePoLine(line, sources.products.find((item) => item.code === line.productCode)!), sequence: index + 1 }));
  const progress = derivePoProgress(lines);
  return { ...input, id, number, documentDate: date, status: 'Open', ...progress, creationMode: lines.some((line) => line.origin === 'PR-derived') ? 'Purchase Requisition-based' : 'Direct', supplierSnapshot: { id: supplier.id, name: supplier.name, contactName: supplier.contactName, contactNumber: supplier.contactNumber, email: supplier.email, gstin: supplier.gstin, address: supplier.address }, placeOfSupply: supplier.placeOfSupply, currency: 'INR', exchangeRate: '1', organisationId: context.organisationId, organisationName: context.organisationName, branchId: context.branchId, branchName: context.branchName, buyerId: context.userId, buyerName: context.userName, createdBy: context.userName, createdAt: now, updatedBy: context.userName, updatedAt: now, version: 1, attachmentCount: 0, lines };
}

export function inputFromPo(document: PartsPurchaseOrderDocument): PartsPurchaseOrderInput {
  const { supplierSnapshot, lines } = document;
  return { supplierId: supplierSnapshot.id, department: document.department, priority: document.priority, requirementDate: document.requirementDate, validTillDate: document.validTillDate, referenceNumber: document.referenceNumber, paymentMode: document.paymentMode, paymentMethod: document.paymentMethod, paymentTerm: document.paymentTerm, deliveryLocation: document.deliveryLocation, shipToLocation: document.shipToLocation, deliveryDate: document.deliveryDate, shippingTerms: document.shippingTerms, shippingMethod: document.shippingMethod, shippingInstruction: document.shippingInstruction, transporter: document.transporter, insuranceProvider: document.insuranceProvider, insuranceContactName: document.insuranceContactName, insuranceContactNumber: document.insuranceContactNumber, insurancePolicyNumber: document.insurancePolicyNumber, insuranceAddress: document.insuranceAddress, remarks: document.remarks, lines: lines.filter((line) => !line.deleted).map((line) => ({ id: line.id, origin: line.origin, source: line.source, productCode: line.productCode, uom: line.uom, orderQty: line.orderQty, purchaseRate: line.purchaseRate, discountPercent: line.discountPercent, discountAmount: line.discountAmount, priority: line.priority, requirementDate: line.requirementDate, shipToLocation: line.shipToLocation, remarks: line.remarks })) };
}

export function editPoDocument(document: PartsPurchaseOrderDocument, input: PartsPurchaseOrderInput, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, now: string): PartsPurchaseOrderDocument {
  requirePoGrant(context, 'edit', document);
  if (document.status !== 'Open') throw new PartsPurchaseOrderDomainError([{ field: 'status', message: 'This Part Purchase Order is not editable in its current status.' }]);
  const errors = validatePoInput(input, sources, document.documentDate);
  if (errors.length) throw new PartsPurchaseOrderDomainError(errors);
  const oldLines = new Map(document.lines.map((line) => [line.id, line]));
  let nextSequence = Math.max(0, ...document.lines.map((line) => line.sequence));
  const lines = input.lines.filter((line) => Boolean(line.productCode || line.source)).map((line) => {
    const old = oldLines.get(line.id);
    if (old && (quantity(old.receivedQty) > 0 || quantity(old.invoicedQty) > 0) && (old.productCode !== line.productCode || old.uom !== line.uom || old.orderQty !== line.orderQty || old.purchaseRate !== line.purchaseRate)) throw new PartsPurchaseOrderDomainError([{ field: `lines.${line.id}`, message: 'Processed line identity, quantity and commercial values are protected.' }]);
    return { ...derivePoLine(line, sources.products.find((item) => item.code === line.productCode)!, old), sequence: old?.sequence ?? ++nextSequence };
  });
  const removed = document.lines.filter((line) => !line.deleted && !lines.some((item) => item.id === line.id));
  if (removed.length) throw new PartsPurchaseOrderDomainError([{ field: 'lines', message: 'Use Delete line with a reason to remove a saved line.' }]);
  const supplier = sources.suppliers.find((item) => item.id === input.supplierId)!;
  return { ...document, ...input, supplierSnapshot: { id: supplier.id, name: supplier.name, contactName: supplier.contactName, contactNumber: supplier.contactNumber, email: supplier.email, gstin: supplier.gstin, address: supplier.address }, placeOfSupply: supplier.placeOfSupply, lines: [...lines, ...document.lines.filter((line) => line.deleted)], ...derivePoProgress(lines), version: document.version + 1, updatedBy: context.userName, updatedAt: now };
}

export function applyPoImpactToPr(document: PartsDocument, lineId: string, poId: string, poLineId: string, revision: number, quantityValue: string, safeReversal: boolean): PartsDocument {
  return applyCommittedPoImpact(document, lineId, { poId, poLineId, revision, effectiveQuantity: quantityValue, committed: true, safeReversal, downstreamBlocked: false });
}
