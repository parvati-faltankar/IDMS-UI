export type PartsStatus = 'Open' | 'Partially Ordered' | 'Fully Ordered' | 'Closed' | 'Cancelled' | 'Expired';
export type PartsLineStatus = 'Open' | 'Partially Ordered' | 'Fully Ordered' | 'Cancelled' | 'Closed' | 'Expired';
export type PartsAction = 'view' | 'create' | 'edit' | 'cancel' | 'correct' | 'close' | 'delete-line' | 'attachment-view' | 'attachment-add' | 'attachment-remove' | 'history' | 'print' | 'export';
export type PartsPersona = 'Requester' | 'Buyer' | 'Manager' | 'View only';

export interface PartsContext {
  userId: string;
  userName: string;
  organisationId: string;
  organisationName: string;
  branchId: string;
  branchName: string;
  persona: PartsPersona;
  grants: PartsAction[];
  published: boolean;
  demo: boolean;
}

export interface PartsLineInput {
  id: string;
  productCode: string;
  uom: string;
  requestedQty: string;
  description: string;
  requirementDate: string;
  priority: string;
  preferredSupplier: string;
  costCenter: string;
  project: string;
  remarks: string;
}

export interface PartsInput {
  department: string;
  costCenter: string;
  project: string;
  priority: string;
  requirementDate: string;
  validTillDate: string;
  supplierReference: string;
  referenceNumber: string;
  remarks: string;
  lines: PartsLineInput[];
}

export interface PartsLine extends PartsLineInput {
  sequence: number;
  productName: string;
  productType: string;
  uomPrecision?: number;
  orderedQty: string;
  cancelledQty: string;
  pendingQty: string;
  status: PartsLineStatus;
  version: number;
  deleted: boolean;
  poReferences: Array<{ poId: string; poLineId: string; revision: number; quantity: string }>;
}

export interface PartsDocument extends Omit<PartsInput, 'lines'> {
  id: string;
  number: string;
  documentDate: string;
  status: PartsStatus;
  organisationId: string;
  organisationName: string;
  branchId: string;
  branchName: string;
  requesterId: string;
  requesterName: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  version: number;
  attachmentCount?: number;
  lines: PartsLine[];
  closeReason?: string;
  cancelReason?: string;
}

export interface PartsAudit {
  id: string;
  documentId: string;
  action: string;
  actor: string;
  at: string;
  before: PartsDocument | null;
  after: PartsDocument;
  reason?: string;
}

export interface PartsAttachment {
  id: string;
  documentId: string;
  lineId?: string;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  uploadedAt?: string;
  uploadedBy?: string;
}

export interface PartsProduct {
  code: string;
  name: string;
  description: string;
  type: string;
  uoms: Array<{ name: string; precision: number }>;
}

export interface PartsLookupOption {
  value: string;
  label: string;
}

export interface PartsSources {
  products: PartsProduct[];
  departments: PartsLookupOption[];
  costCenters: PartsLookupOption[];
  projects: PartsLookupOption[];
  suppliers: PartsLookupOption[];
  activePriorities: string[];
  financialYearOpen: (date: string) => boolean;
  periodOpen: (date: string) => boolean;
  duplicateLinesBlocked: boolean;
  requireCancelReason: boolean;
}

export interface PartsError { field: string; message: string }
export class PartsDomainError extends Error {
  issues: PartsError[];
  constructor(issues: PartsError[]) { super(issues[0]?.message ?? 'Action failed.'); this.issues = issues; }
}

export const DEMO_GRANTS: Record<PartsPersona, PartsAction[]> = {
  Requester: ['view', 'create', 'edit', 'cancel', 'correct', 'delete-line', 'attachment-view', 'attachment-add', 'attachment-remove', 'history', 'print', 'export'],
  Buyer: ['view', 'create', 'edit', 'cancel', 'correct', 'delete-line', 'attachment-view', 'attachment-add', 'attachment-remove', 'history', 'print', 'export'],
  Manager: ['view', 'create', 'edit', 'cancel', 'correct', 'close', 'delete-line', 'attachment-view', 'attachment-add', 'attachment-remove', 'history', 'print', 'export'],
  'View only': ['view'],
};

export function demoContext(persona: PartsPersona = 'Requester'): PartsContext {
  const names: Record<PartsPersona, string> = { Requester: 'Aarav Sharma', Buyer: 'Priya Nair', Manager: 'Vikram Singh', 'View only': 'Neha Rao' };
  return { userId: `demo-${persona.toLowerCase().replace(/\s+/g, '-')}`, userName: names[persona], organisationId: 'demo-org', organisationName: 'HQ Organisation', branchId: 'demo-branch', branchName: 'Central Parts Branch', persona, grants: [...DEMO_GRANTS[persona]], published: true, demo: true };
}

export function requireGrant(context: PartsContext, action: PartsAction, document?: PartsDocument) {
  if (!context.published || !context.grants.includes(action) || (document && (document.organisationId !== context.organisationId || document.branchId !== context.branchId))) {
    throw new PartsDomainError([{ field: 'access', message: 'You do not have access to this Part Purchase Requisition action.' }]);
  }
}

const SCALE = 1_000_000;
export function businessDate(now: string): string {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function quantity(value: string): number {
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value.trim())) return NaN;
  const result = Number(value);
  return Number.isSafeInteger(Math.round(result * SCALE)) ? Math.round(result * SCALE) : NaN;
}
export function quantityText(value: number): string {
  return (value / SCALE).toFixed(6).replace(/\.?0+$/, '') || '0';
}
export function validUomPrecision(value: string, precision: number): boolean {
  const decimalPlaces = value.trim().split('.')[1]?.length ?? 0;
  return Number.isFinite(quantity(value)) && decimalPlaces <= precision;
}
export function linePending(line: Pick<PartsLine, 'requestedQty' | 'orderedQty' | 'cancelledQty'>): number {
  return quantity(line.requestedQty) - quantity(line.orderedQty) - quantity(line.cancelledQty);
}
export function totals(document: PartsDocument) {
  const active = document.lines.filter((line) => !line.deleted);
  const requested = active.reduce((n, line) => n + quantity(line.requestedQty), 0);
  const ordered = active.reduce((n, line) => n + quantity(line.orderedQty), 0);
  const cancelled = active.reduce((n, line) => n + quantity(line.cancelledQty), 0);
  return { requested: quantityText(requested), ordered: quantityText(ordered), cancelled: quantityText(cancelled), pending: quantityText(requested - ordered - cancelled) };
}

export function deriveLine(line: PartsLine): PartsLine {
  const ordered = quantity(line.orderedQty);
  const cancelled = quantity(line.cancelledQty);
  const pending = linePending(line);
  if (!Number.isFinite(pending) || pending < 0) throw new PartsDomainError([{ field: `lines.${line.id}.pendingQty`, message: 'Pending Quantity cannot be negative.' }]);
  const status: PartsLineStatus = pending === 0
    ? (ordered > 0 ? (cancelled > 0 ? 'Partially Ordered' : 'Fully Ordered') : 'Cancelled')
    : ordered > 0 ? 'Partially Ordered' : 'Open';
  return { ...line, pendingQty: quantityText(pending), status };
}

export function deriveDocument(document: PartsDocument): PartsDocument {
  const lines = document.lines.map((line) => line.deleted ? line : deriveLine(line));
  const next = { ...document, lines };
  if (['Closed', 'Cancelled', 'Expired'].includes(next.status)) return next;
  const amount = totals(next);
  const ordered = quantity(amount.ordered);
  const cancelled = quantity(amount.cancelled);
  const pending = quantity(amount.pending);
  const status: PartsStatus = ordered === 0 ? 'Open' : pending > 0 || cancelled > 0 ? 'Partially Ordered' : 'Closed';
  return { ...next, status };
}

export function validateInput(input: PartsInput, sources: PartsSources, date: string): PartsError[] {
  const errors: PartsError[] = [];
  if (!sources.financialYearOpen(date) || !sources.periodOpen(date)) {
    return [{ field: 'documentDate', message: 'Document Date is not allowed because financial year or period validation failed.' }];
  }
  if (input.requirementDate && input.requirementDate < date) errors.push({ field: 'requirementDate', message: 'Requirement Date cannot be earlier than Document Date.' });
  if (input.validTillDate && input.validTillDate < date) errors.push({ field: 'validTillDate', message: 'Valid Till Date cannot be earlier than Document Date.' });
  if (input.remarks.length > 500) errors.push({ field: 'remarks', message: 'Remarks exceed the allowed character limit.' });
  if (input.department && !sources.departments.some((option) => option.value === input.department)) errors.push({ field: 'department', message: 'Selected department is inactive or not allowed.' });
  if (input.costCenter && !sources.costCenters.some((option) => option.value === input.costCenter)) errors.push({ field: 'costCenter', message: 'Selected cost center is inactive or not allowed.' });
  if (input.project && !sources.projects.some((option) => option.value === input.project)) errors.push({ field: 'project', message: 'Selected project is inactive or not allowed.' });
  if (input.supplierReference && !sources.suppliers.some((option) => option.value === input.supplierReference)) errors.push({ field: 'supplierReference', message: 'Selected supplier reference is inactive or not allowed.' });
  if (input.priority && !sources.activePriorities.includes(input.priority)) errors.push({ field: 'priority', message: 'Selected priority is inactive or not allowed.' });
  if (!input.lines.length) errors.push({ field: 'lines', message: 'At least one active line item is required.' });
  const seen = new Set<string>();
  const seenIds = new Set<string>();
  for (const line of input.lines) {
    const prefix = `lines.${line.id}`;
    if (!line.id || seenIds.has(line.id)) errors.push({ field: `${prefix}.id`, message: 'Line identity must be unique.' });
    seenIds.add(line.id);
    const product = sources.products.find((option) => option.code === line.productCode);
    if (!line.productCode) errors.push({ field: `${prefix}.productCode`, message: 'Product is required.' });
    else if (!product) errors.push({ field: `${prefix}.productCode`, message: 'Selected product is inactive or not allowed.' });
    if (!line.uom) errors.push({ field: `${prefix}.uom`, message: 'UOM is required.' });
    else if (product && !product.uoms.some((uom) => uom.name === line.uom)) errors.push({ field: `${prefix}.uom`, message: 'Selected UOM is not valid for this product.' });
    const amount = quantity(line.requestedQty);
    if (!line.requestedQty) errors.push({ field: `${prefix}.requestedQty`, message: 'Requested Quantity is required.' });
    else if (!Number.isFinite(amount) || amount <= 0) errors.push({ field: `${prefix}.requestedQty`, message: 'Requested Quantity must be greater than zero.' });
    const uom = product?.uoms.find((option) => option.name === line.uom);
    if (uom && line.requestedQty.includes('.') && line.requestedQty.split('.')[1].length > uom.precision) errors.push({ field: `${prefix}.requestedQty`, message: 'Requested Quantity format is invalid for the selected UOM.' });
    if (sources.duplicateLinesBlocked && line.productCode && line.uom) {
      const key = `${line.productCode}:${line.uom}`;
      if (seen.has(key)) errors.push({ field: `${prefix}.productCode`, message: 'Duplicate product line is not allowed.' });
      seen.add(key);
    }
    if (line.requirementDate && line.requirementDate < date) errors.push({ field: `${prefix}.requirementDate`, message: 'Line Requirement Date is invalid.' });
    if (line.priority && !sources.activePriorities.includes(line.priority)) errors.push({ field: `${prefix}.priority`, message: 'Selected line priority is inactive or not allowed.' });
    if (line.remarks.length > 500) errors.push({ field: `${prefix}.remarks`, message: 'Line remarks exceed the allowed character limit.' });
    if (line.preferredSupplier && !sources.suppliers.some((option) => option.value === line.preferredSupplier)) errors.push({ field: `${prefix}.preferredSupplier`, message: 'Selected preferred supplier is inactive or not allowed.' });
    if (line.costCenter && !sources.costCenters.some((option) => option.value === line.costCenter)) errors.push({ field: `${prefix}.costCenter`, message: 'Selected cost center is inactive or not allowed.' });
    if (line.project && !sources.projects.some((option) => option.value === line.project)) errors.push({ field: `${prefix}.project`, message: 'Selected project is inactive or not allowed.' });
    if (product && line.description !== product.description) errors.push({ field: `${prefix}.description`, message: 'Product Description override is not enabled for this document type.' });
  }
  return errors;
}

export function createDocument(id: string, number: string, input: PartsInput, context: PartsContext, sources: PartsSources, now: string): PartsDocument {
  requireGrant(context, 'create');
  const date = businessDate(now);
  const errors = validateInput(input, sources, date);
  if (errors.length) throw new PartsDomainError(errors);
  const lines = input.lines.map((line, index) => {
    const product = sources.products.find((option) => option.code === line.productCode)!;
    return deriveLine({ ...line, sequence: index + 1, productName: product.name, productType: product.type, uomPrecision: product.uoms.find((uom) => uom.name === line.uom)?.precision, orderedQty: '0', cancelledQty: '0', pendingQty: line.requestedQty, status: 'Open' as const, version: 1, deleted: false, poReferences: [] });
  });
  return { ...pickHeaderInput(input), id, number, documentDate: date, status: 'Open', organisationId: context.organisationId, organisationName: context.organisationName, branchId: context.branchId, branchName: context.branchName, requesterId: context.userId, requesterName: context.userName, createdBy: context.userName, createdAt: now, updatedBy: context.userName, updatedAt: now, version: 1, attachmentCount: 0, lines };
}

export function editDocument(document: PartsDocument, input: PartsInput, context: PartsContext, sources: PartsSources, now: string): PartsDocument {
  requireGrant(context, 'edit', document);
  if (document.status !== 'Open' || document.lines.some((line) => !line.deleted && quantity(line.orderedQty) > 0)) throw new PartsDomainError([{ field: 'status', message: 'Purchase Requisition cannot be edited because ordering has started.' }]);
  const errors = validateInput(input, sources, document.documentDate);
  if (errors.length) throw new PartsDomainError(errors);
  const originals = new Map(document.lines.map((line) => [line.id, line]));
  let nextSequence = Math.max(0, ...document.lines.map((item) => item.sequence));
  const activeLines: PartsLine[] = input.lines.map((line) => {
    const old = originals.get(line.id);
    if (old?.deleted) throw new PartsDomainError([{ field: `lines.${line.id}`, message: 'Deleted lines cannot be restored. Add a new line if demand is still required.' }]);
    if (old && quantity(old.cancelledQty) > 0) {
      if (Object.keys(pickLineInput(old)).some((key) => line[key as keyof PartsLineInput] !== old[key as keyof PartsLineInput])) throw new PartsDomainError([{ field: `lines.${line.id}`, message: 'This line cannot be edited because it contains cancelled quantity. Use cancellation correction first.' }]);
      return old;
    }
    const product = sources.products.find((option) => option.code === line.productCode)!;
    return deriveLine({ ...line, sequence: old?.sequence ?? ++nextSequence, productName: product.name, productType: product.type, uomPrecision: product.uoms.find((uom) => uom.name === line.uom)?.precision, orderedQty: old?.orderedQty ?? '0', cancelledQty: old?.cancelledQty ?? '0', pendingQty: line.requestedQty, status: 'Open', version: old ? old.version + 1 : 1, deleted: false, poReferences: old?.poReferences ?? [] });
  });
  const removed = document.lines.filter((line) => !line.deleted && !input.lines.some((item) => item.id === line.id));
  if (removed.length) throw new PartsDomainError([{ field: 'lines', message: 'Use Delete line with a reason to remove a saved line.' }]);
  return deriveDocument({ ...document, ...pickHeaderInput(input), lines: [...activeLines, ...document.lines.filter((line) => line.deleted)], version: document.version + 1, updatedBy: context.userName, updatedAt: now });
}

function pickHeaderInput(input: PartsInput): Omit<PartsInput, 'lines'> {
  const { department, costCenter, project, priority, requirementDate, validTillDate, supplierReference, referenceNumber, remarks } = input;
  return { department, costCenter, project, priority, requirementDate, validTillDate, supplierReference, referenceNumber, remarks };
}

export interface CommittedPoImpact {
  poId: string;
  poLineId: string;
  revision: number;
  effectiveQuantity: string;
  committed: boolean;
  safeReversal: boolean;
  downstreamBlocked: boolean;
}

/** Fixture-only until a server can atomically commit PO and PR state. */
export function applyCommittedPoImpact(document: PartsDocument, lineId: string, impact: CommittedPoImpact): PartsDocument {
  if (!impact.committed) throw new PartsDomainError([{ field: 'source', message: 'Only committed Purchase Order impact is accepted.' }]);
  if (document.status === 'Cancelled' || document.status === 'Expired' || document.status === 'Closed' && Boolean(document.closeReason)) throw new PartsDomainError([{ field: 'status', message: 'This requisition cannot accept Purchase Order impact in its current status.' }]);
  const line = document.lines.find((item) => item.id === lineId && !item.deleted);
  if (!line) throw new PartsDomainError([{ field: 'line', message: 'Purchase Requisition line is unavailable.' }]);
  const existing = line.poReferences.find((item) => item.poId === impact.poId && item.poLineId === impact.poLineId);
  if (existing && impact.revision < existing.revision) throw new PartsDomainError([{ field: 'source', message: 'Stale Purchase Order impact revision.' }]);
  if (existing && impact.revision === existing.revision) {
    if (existing.quantity === impact.effectiveQuantity) return document;
    throw new PartsDomainError([{ field: 'source', message: 'Conflicting Purchase Order impact revision.' }]);
  }
  const effective = quantity(impact.effectiveQuantity);
  if (!Number.isFinite(effective) || effective < 0) throw new PartsDomainError([{ field: 'source', message: 'Invalid committed Purchase Order quantity.' }]);
  if (!validUomPrecision(impact.effectiveQuantity, line.uomPrecision ?? 6)) throw new PartsDomainError([{ field: 'source', message: 'Purchase Order quantity exceeds the source UOM precision.' }]);
  const previous = existing ? quantity(existing.quantity) : 0;
  if (document.status === 'Closed' && effective >= previous) throw new PartsDomainError([{ field: 'status', message: 'Closed requisition cannot accept additional Purchase Order impact.' }]);
  if (effective < previous && (!impact.safeReversal || impact.downstreamBlocked)) throw new PartsDomainError([{ field: 'status', message: 'Parent document cannot be reopened because child impact is not safely reversible.' }]);
  const ordered = quantity(line.orderedQty) - previous + effective;
  if (ordered + quantity(line.cancelledQty) > quantity(line.requestedQty)) throw new PartsDomainError([{ field: 'source', message: 'No pending quantity is available for Purchase Order conversion.' }]);
  const references = [...line.poReferences.filter((item) => item !== existing), { poId: impact.poId, poLineId: impact.poLineId, revision: impact.revision, quantity: impact.effectiveQuantity }];
  const changed = deriveLine({ ...line, orderedQty: quantityText(ordered), poReferences: references, version: line.version + 1 });
  return deriveDocument({ ...document, status: 'Open', lines: document.lines.map((item) => item.id === lineId ? changed : item) });
}

export function pickLineInput(line: PartsLine): PartsLineInput {
  const { id, productCode, uom, requestedQty, description, requirementDate, priority, preferredSupplier, costCenter, project, remarks } = line;
  return { id, productCode, uom, requestedQty, description, requirementDate, priority, preferredSupplier, costCenter, project, remarks };
}

export function blankInput(): PartsInput { return { department: '', costCenter: '', project: '', priority: '', requirementDate: '', validTillDate: '', supplierReference: '', referenceNumber: '', remarks: '', lines: [] }; }
export function blankLine(): PartsLineInput { return { id: crypto.randomUUID(), productCode: '', uom: '', requestedQty: '', description: '', requirementDate: '', priority: '', preferredSupplier: '', costCenter: '', project: '', remarks: '' }; }
