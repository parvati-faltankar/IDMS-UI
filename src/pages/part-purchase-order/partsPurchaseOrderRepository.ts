import { createPoId } from './partsPurchaseOrderId';
import { applyCommittedPoImpact, quantity, quantityText, type PartsAudit, type PartsDocument } from '../parts-purchase-requisition-1/partsDomain';
import { openPartsProcurementDatabase, PARTS_PO_STORES, PARTS_PR_STORES, requestValue, transactionDone } from '../parts-purchase-requisition-1/partsProcurementDb';
import {
  PartsPurchaseOrderDomainError, createPoDocument, derivePoLine, derivePoProgress, editPoDocument, poTotals, requirePoGrant, requirePoPolicy,
  type PartsPurchaseOrderAttachment, type PartsPurchaseOrderAudit, type PartsPurchaseOrderContext, type PartsPurchaseOrderDocument,
  type PartsPurchaseOrderInput, type PartsPurchaseOrderSources, type PurchaseRequisitionSourceLink,
} from './partsPurchaseOrderDomain';

import { partsPurchaseOrderHolds } from './partsPurchaseOrderPolicy';
import { projectPo, queryPoRows, type PoCatalogueQuery, type PoCatalogueRow } from './partsPurchaseOrderCatalogue';
import { summarizePoRequisition, type PoRequisitionSummary } from './partsPurchaseOrderEntry';

export type PoSourceVersions = Record<string, { version: number; lines: Record<string, number> }>;

export const PARTS_PO_UPDATED_EVENT = 'part-purchase-order:updated';
const SEED_COUNT = 110;
const SEED_VERSION = 1;

export interface PartsPurchaseOrderCommand {
  id: string;
  type: 'create' | 'edit' | 'delete-line' | 'cancel-line' | 'cancel-document' | 'manual-close' | 'attach' | 'remove-attachment';
  documentId?: string;
  expectedVersion?: number;
  expectedLineVersion?: number;
  expectedSources?: PoSourceVersions;
  expectedLines?: Record<string, number>;
  input?: PartsPurchaseOrderInput;
  lineId?: string;
  amount?: string;
  reason?: string;
  remark?: string;
  attachment?: { id: string; name: string; type: string; size: number; blob: Blob };
  initialAttachments?: Array<{ id: string; name: string; type: string; size: number; blob: Blob }>;
  attachmentId?: string;
}

export interface EligiblePurchaseRequisitionLine {
  documentId: string;
  documentNumber: string;
  documentVersion: number;
  lineId: string;
  lineVersion: number;
  productCode: string;
  productName: string;
  uom: string;
  requestedQty: string;
  pendingQty: string;
  priority: string;
  requirementDate: string;
  supplierReference: string;
  branchId: string;
}

function accessible(context: PartsPurchaseOrderContext, document: PartsPurchaseOrderDocument): boolean {
  return context.published && context.grants.includes('view') && document.organisationId === context.organisationId && document.branchId === context.branchId;
}

function requireDocument(document: PartsPurchaseOrderDocument | undefined, context: PartsPurchaseOrderContext): PartsPurchaseOrderDocument {
  if (!document || !accessible(context, document)) throw new PartsPurchaseOrderDomainError([{ field: 'access', message: 'This Part Purchase Order is unavailable or outside your scope.' }]);
  return document;
}

function dateText(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function createSeedDocument(index: number, sources: PartsPurchaseOrderSources, prDocuments: PartsDocument[]): PartsPurchaseOrderDocument {
  const serial = String(index).padStart(3, '0');
  const today = new Date();
  const documentDate = new Date(today);
  documentDate.setDate(documentDate.getDate() - index % 90);
  const supplier = sources.suppliers[index % sources.suppliers.length];
  const eligibleProducts = sources.products.filter((product) => product.supplierIds.includes(supplier.id));
  const product = eligibleProducts[index % eligibleProducts.length] ?? sources.products[index % sources.products.length];
  const sourceDocument = index % 3 === 0 ? prDocuments.find((document) => document.id === `parts-pr-seed-${serial}` && document.lines.some((line) => !line.deleted && quantity(line.orderedQty) > 0)) : undefined;
  const sourceLine = sourceDocument?.lines.find((line) => !line.deleted && quantity(line.orderedQty) > 0);
  const sourceReference = sourceLine?.poReferences[0];
  const id = sourceReference?.poId ?? `parts-po-seed-${serial}`;
  const orderQty = sourceLine?.orderedQty ?? String(2 + index % 18);
  const lineInput = {
    id: sourceReference?.poLineId ?? `${id}-line-1`,
    origin: sourceLine ? 'PR-derived' as const : 'Manual' as const,
    source: sourceDocument && sourceLine ? { documentId: sourceDocument.id, documentNumber: sourceDocument.number, documentVersion: sourceDocument.version, lineId: sourceLine.id, lineVersion: sourceLine.version, requestedQty: sourceLine.requestedQty, pendingQtyAtSelection: quantityText(quantity(sourceLine.pendingQty) + quantity(sourceLine.orderedQty)), supplierReference: sourceDocument.supplierReference, branchId: sourceDocument.branchId } : undefined,
    productCode: sourceLine?.productCode ?? product.code,
    uom: sourceLine?.uom ?? product.uoms[0].name,
    orderQty,
    purchaseRate: product.defaultRate,
    discountPercent: index % 5 === 0 ? '5' : '',
    discountAmount: '', priority: sources.priorities[index % sources.priorities.length], requirementDate: '', shipToLocation: 'Central Parts Branch', remarks: '',
  };
  const effectiveProduct = sources.products.find((item) => item.code === lineInput.productCode) ?? product;
  let line = { ...derivePoLine(lineInput, effectiveProduct), sequence: 1 };
  const progressCase = index % 8;
  const ordered = quantity(orderQty);
  const received = progressCase === 2 ? Math.max(1, Math.floor(ordered / 2_000_000)) * 1_000_000 : progressCase === 3 || progressCase === 7 ? ordered : 0;
  const invoiced = progressCase === 4 ? Math.max(1, Math.floor(ordered / 2_000_000)) * 1_000_000 : progressCase === 5 || progressCase === 7 ? ordered : 0;
  const cancelled = progressCase === 6 ? ordered : 0;
  line = { ...line, receivedQty: quantityText(received), invoicedQty: quantityText(invoiced), cancelledQty: quantityText(cancelled), pendingReceiptQty: quantityText(Math.max(0, ordered - received - cancelled)), pendingInvoiceQty: quantityText(Math.max(0, ordered - invoiced - cancelled)), status: progressCase === 6 ? 'Cancelled' : received ? received === ordered ? 'Fully Received' : 'Partially Received' : invoiced ? invoiced === ordered ? 'Fully Invoiced' : 'Partially Invoiced' : 'Open', receiptReferences: received ? [{ receiptId: `receipt-${serial}`, receiptNumber: `PGR-${today.getFullYear()}-${serial}`, quantity: quantityText(received), supplierInvoiceQuantity: quantityText(received), damagedQty: index % 4 === 0 ? '1' : '0', shortageQty: '0', excessQty: '0', inspectionQty: quantityText(received), holdQty: '0', rejectedQty: '0', returnRecommendedQty: '0', pendingDecisionQty: '0', returnedQty: '0' }] : [], invoiceReferences: invoiced ? [{ invoiceId: `invoice-${serial}`, invoiceNumber: `PINV-${today.getFullYear()}-${serial}`, quantity: quantityText(invoiced) }] : [] };
  const status = progressCase === 1 ? 'Expired' : progressCase === 6 ? 'Cancelled' : progressCase === 7 ? 'Closed' : 'Open';
  const progress = derivePoProgress([line]);
  const createdAt = new Date(documentDate); createdAt.setHours(9 + index % 8, index % 60, 0, 0);
  return {
    supplierId: supplier.id, department: ['Parts', 'Service', 'Workshop', 'Procurement'][index % 4], priority: sources.priorities[index % sources.priorities.length], requirementDate: '', validTillDate: '', referenceNumber: `QUO-${today.getFullYear()}-${4000 + index}`, paymentMode: 'Credit', paymentMethod: 'Bank Transfer', paymentTerm: ['Net 15', 'Net 30', 'Net 45'][index % 3], deliveryLocation: 'Central Parts Branch', shipToLocation: 'Central Parts Branch', deliveryDate: '', shippingTerms: 'Door Delivery', shippingMethod: 'Road Transport', shippingInstruction: '', transporter: 'Supplier Transport', insuranceProvider: '', insuranceContactName: '', insuranceContactNumber: '', insurancePolicyNumber: '', insuranceAddress: '', remarks: `Seeded parts supplier commitment ${serial}.`,
    id, number: `PPO-${today.getFullYear()}-${String(10000 + index)}`, documentDate: dateText(documentDate), status, ...progress, creationMode: sourceLine ? 'Purchase Requisition-based' : 'Direct', supplierSnapshot: { id: supplier.id, name: supplier.name, contactName: supplier.contactName, contactNumber: supplier.contactNumber, email: supplier.email, gstin: supplier.gstin, address: supplier.address }, placeOfSupply: supplier.placeOfSupply, currency: 'INR', exchangeRate: '1', organisationId: 'demo-org', organisationName: 'HQ Organisation', branchId: 'demo-branch', branchName: 'Central Parts Branch', buyerId: 'demo-manager', buyerName: 'Vikram Singh', createdBy: 'Vikram Singh', createdAt: createdAt.toISOString(), updatedBy: 'Vikram Singh', updatedAt: createdAt.toISOString(), version: 1, attachmentCount: 0, lines: [line], cancelReason: status === 'Cancelled' ? 'Supplier unable to fulfil' : undefined, closeReason: status === 'Closed' ? 'Operationally completed fixture' : undefined,
  };
}

async function ensureSeedData(database: IDBDatabase, sources: PartsPurchaseOrderSources): Promise<void> {
  const readTx = database.transaction([PARTS_PO_STORES.meta, PARTS_PO_STORES.documents, PARTS_PR_STORES.documents], 'readonly');
  const [version, keys, prDocuments] = await Promise.all([
    requestValue<number | undefined>(readTx.objectStore(PARTS_PO_STORES.meta).get('seed-version')),
    requestValue<IDBValidKey[]>(readTx.objectStore(PARTS_PO_STORES.documents).getAllKeys()),
    requestValue<PartsDocument[]>(readTx.objectStore(PARTS_PR_STORES.documents).getAll()),
  ]);
  if (version === SEED_VERSION) return;
  const existing = new Set(keys.map(String));
  const seeded = Array.from({ length: SEED_COUNT }, (_, offset) => createSeedDocument(offset + 1, sources, prDocuments));
  const tx = database.transaction([PARTS_PO_STORES.documents, PARTS_PO_STORES.audit, PARTS_PO_STORES.meta], 'readwrite');
  seeded.filter((document) => !existing.has(document.id)).forEach((document) => {
    tx.objectStore(PARTS_PO_STORES.documents).put(document);
    tx.objectStore(PARTS_PO_STORES.audit).put({ id: `${document.id}-created`, documentId: document.id, action: 'create', actor: document.createdBy, at: document.createdAt, before: null, after: document, reason: 'Sample catalogue record' } satisfies PartsPurchaseOrderAudit);
  });
  tx.objectStore(PARTS_PO_STORES.meta).put(SEED_VERSION, 'seed-version');
  await transactionDone(tx);
}

function sourceKey(source: PurchaseRequisitionSourceLink): string { return `${source.documentId}:${source.lineId}`; }

export function validatePoCommandAccess(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, command: PartsPurchaseOrderCommand) {
  requirePoPolicy(sources);
  const action = ({ create: 'create', edit: 'edit', 'delete-line': 'delete-line', 'cancel-line': 'cancel', 'cancel-document': 'cancel', 'manual-close': 'close', attach: 'attachment-add', 'remove-attachment': 'attachment-remove' } as const)[command.type];
  if (!action) throw new Error('Unsupported Purchase Order action.');
  requirePoGrant(context, action);
  const hold = command.type.startsWith('cancel') ? partsPurchaseOrderHolds.cancellation : command.type === 'manual-close' ? partsPurchaseOrderHolds.close : command.type === 'attach' || command.type === 'remove-attachment' || command.initialAttachments?.length ? partsPurchaseOrderHolds.attachment : '';
  if (hold) throw new PartsPurchaseOrderDomainError([{ field: 'action', message: hold }]);
}

export function poCommandSignature(command: PartsPurchaseOrderCommand) {
  // All currently executable commands carry only JSON data. Binary operations remain held.
  const { id: _id, ...payload } = command;
  return JSON.stringify(payload, (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]])) : value);
}

export function nextPoSequence(numbers: string[], year: number, previous: number) {
  const prefix = `PPO-${year}-`;
  return Math.max(10000 + previous, ...numbers.filter((number) => number.startsWith(prefix)).map((number) => Number(number.slice(prefix.length))).filter(Number.isSafeInteger)) - 10000 + 1;
}

async function readCatalogueRows(database: IDBDatabase, context: PartsPurchaseOrderContext): Promise<PoCatalogueRow[]> {
  return new Promise((resolve, reject) => {
    const rows: PoCatalogueRow[] = [];
    const tx = database.transaction(PARTS_PO_STORES.documents, 'readonly');
    const request = tx.objectStore(PARTS_PO_STORES.documents).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const document = cursor.value as PartsPurchaseOrderDocument;
      if (accessible(context, document)) rows.push(projectPo(document));
      cursor.continue();
    };
    tx.oncomplete = () => resolve(rows);
    tx.onerror = () => reject(tx.error ?? new Error('Purchase Orders could not be read.'));
    tx.onabort = tx.onerror;
  });
}

async function sourceSnapshots(tx: IDBTransaction, context: PartsPurchaseOrderContext, document: PartsPurchaseOrderDocument) {
  const versions: PoSourceVersions = {};
  const available: Record<string, string> = {};
  for (const line of document.lines.filter((line) => !line.deleted && line.source)) {
    const source = line.source!;
    const pr = await requestValue<PartsDocument | undefined>(tx.objectStore(PARTS_PR_STORES.documents).get(source.documentId));
    if (!pr || pr.organisationId !== context.organisationId || pr.branchId !== context.branchId) throw new Error('A linked Purchase Requisition is unavailable.');
    const prLine = pr.lines.find((item) => item.id === source.lineId && !item.deleted);
    if (!prLine) throw new Error('A linked Purchase Requisition line is unavailable.');
    versions[pr.id] ??= { version: pr.version, lines: {} };
    versions[pr.id].lines[prLine.id] = prLine.version;
    const own = prLine.poReferences.find((reference) => reference.poId === document.id && reference.poLineId === line.id);
    available[line.id] = quantityText(quantity(prLine.pendingQty) + quantity(own?.quantity ?? '0'));
  }
  return { versions, available };
}

export function validatePoSourceClaim(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, pr: PartsDocument, line: PartsPurchaseOrderDocument['lines'][number], poId: string, previouslyLinked: boolean, expected?: PoSourceVersions) {
  if (pr.organisationId !== context.organisationId || pr.branchId !== context.branchId) throw new Error('Purchase Requisition source is unavailable or outside your scope.');
  const source = line.source;
  if (!source || source.documentId !== pr.id) throw new Error('Purchase Requisition source identity is invalid.');
  const currentLine = pr.lines.find((item) => item.id === source.lineId && !item.deleted);
  if (!currentLine || ['Cancelled', 'Closed', 'Expired'].includes(currentLine.status) || !['Open', 'Partially Ordered', ...(previouslyLinked ? ['Fully Ordered'] : [])].includes(pr.status)) throw new Error('Purchase Requisition source is no longer eligible.');
  if (source.branchId !== pr.branchId || source.documentNumber !== pr.number) throw new Error('Purchase Requisition reference does not match the saved source.');
  if (!sources.financialYearOpen(pr.documentDate) || !sources.periodOpen(pr.documentDate)) throw new Error('The source Purchase Requisition financial year or period is closed.');
  const version = expected?.[pr.id];
  if ((version?.version ?? source.documentVersion) !== pr.version || (version?.lines[source.lineId] ?? source.lineVersion) !== currentLine.version) throw new PartsPurchaseOrderDomainError([{ field: 'source', message: 'The selected Purchase Requisition has changed. Refresh and try again.' }]);
  if (line.productCode !== currentLine.productCode || line.uom !== currentLine.uom) throw new Error('PR-derived Product and UOM must match the source line.');
  const own = currentLine.poReferences.find((reference) => reference.poId === poId && reference.poLineId === line.id);
  const previous = quantity(own?.quantity ?? '0');
  const effective = quantity(line.orderQty) - quantity(line.cancelledQty);
  if (effective < previous) throw new Error(partsPurchaseOrderHolds.release);
  if (effective - previous > quantity(currentLine.pendingQty)) throw new PartsPurchaseOrderDomainError([{ field: `lines.${line.id}.orderQty`, message: 'Ordered Quantity exceeds current eligible Purchase Requisition pending quantity.' }]);
  if (previouslyLinked && !own) throw new Error('The saved PR claim could not be verified. Refresh and reconcile the source.');
}

async function applySourceImpacts(tx: IDBTransaction, context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, before: PartsPurchaseOrderDocument | null, after: PartsPurchaseOrderDocument, expected: PoSourceVersions | undefined) {
  const prior = new Map((before?.lines ?? []).filter((line) => !line.deleted && line.source).map((line) => [sourceKey(line.source!), line]));
  const next = new Map(after.lines.filter((line) => !line.deleted && line.source).map((line) => [sourceKey(line.source!), line]));
  const snapshots = new Map<string, PartsDocument>();
  // Read and validate every source before writing any source. Two lines from one PR
  // share the same initial version rather than conflicting with our own first write.
  for (const line of next.values()) {
    const source = line.source!;
    let pr = snapshots.get(source.documentId);
    if (!pr) {
      pr = await requestValue<PartsDocument | undefined>(tx.objectStore(PARTS_PR_STORES.documents).get(source.documentId));
      if (!pr || pr.organisationId !== context.organisationId || pr.branchId !== context.branchId) throw new Error('Purchase Requisition source is unavailable or outside your scope.');
      snapshots.set(pr.id, pr);
    }
    const oldLine = prior.get(sourceKey(source));
    validatePoSourceClaim(context, sources, pr, line, after.id, Boolean(oldLine), expected);
  }
  for (const [key] of prior) if (!next.has(key)) throw new Error(partsPurchaseOrderHolds.release);
  for (const line of next.values()) {
    const source = line.source!;
    const pr = snapshots.get(source.documentId)!;
    const currentLine = pr.lines.find((item) => item.id === source.lineId)!;
    const own = currentLine.poReferences.find((reference) => reference.poId === after.id && reference.poLineId === line.id);
    const effective = quantityText(quantity(line.orderQty) - quantity(line.cancelledQty));
    if (own?.quantity === effective) continue;
    const changed = applyCommittedPoImpact(pr, source.lineId, { poId: after.id, poLineId: line.id, revision: (own?.revision ?? 0) + 1, effectiveQuantity: effective, committed: true, safeReversal: false, downstreamBlocked: false });
    const touched = { ...changed, version: changed.version + 1, updatedBy: context.userName, updatedAt: after.updatedAt };
    snapshots.set(pr.id, touched);
    tx.objectStore(PARTS_PR_STORES.documents).put(touched);
    tx.objectStore(PARTS_PR_STORES.audit).put({ id: createPoId(), documentId: touched.id, action: 'po-impact', actor: context.userName, at: after.updatedAt, before: pr, after: touched } satisfies PartsAudit);
  }
}

export const partsPurchaseOrderRepository = {
  /** Readonly Receipt preview source; deliberately does not seed or mutate PO data. */
  async readReceiptSources(context: PartsPurchaseOrderContext): Promise<PartsPurchaseOrderDocument[]> {
    requirePoGrant(context, 'view');
    const db = await openPartsProcurementDatabase();
    try {
      const documents = await requestValue<PartsPurchaseOrderDocument[]>(db.transaction(PARTS_PO_STORES.documents, 'readonly').objectStore(PARTS_PO_STORES.documents).getAll());
      return documents.filter((document) => accessible(context, document));
    } finally { db.close(); }
  },
  async query(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, query: PoCatalogueQuery) {
    requirePoGrant(context, 'view');
    const db = await openPartsProcurementDatabase();
    try { await ensureSeedData(db, sources); return queryPoRows(await readCatalogueRows(db, context), query); }
    finally { db.close(); }
  },
  async get(context: PartsPurchaseOrderContext, id: string): Promise<PartsPurchaseOrderDocument | null> {
    requirePoGrant(context, 'view'); const db = await openPartsProcurementDatabase();
    try { const found = await requestValue<PartsPurchaseOrderDocument | undefined>(db.transaction(PARTS_PO_STORES.documents, 'readonly').objectStore(PARTS_PO_STORES.documents).get(id)); return found && accessible(context, found) ? found : null; }
    finally { db.close(); }
  },
  async sourceState(context: PartsPurchaseOrderContext, id: string) {
    requirePoGrant(context, 'source-pr'); const db = await openPartsProcurementDatabase();
    try {
      const tx = db.transaction([PARTS_PO_STORES.documents, PARTS_PR_STORES.documents], 'readonly');
      const document = requireDocument(await requestValue<PartsPurchaseOrderDocument | undefined>(tx.objectStore(PARTS_PO_STORES.documents).get(id)), context);
      return await sourceSnapshots(tx, context, document);
    } finally { db.close(); }
  },
  async history(context: PartsPurchaseOrderContext, id: string): Promise<PartsPurchaseOrderAudit[]> {
    requirePoGrant(context, 'history'); const db = await openPartsProcurementDatabase();
    try {
      const tx = db.transaction([PARTS_PO_STORES.documents, PARTS_PO_STORES.audit], 'readonly');
      requireDocument(await requestValue<PartsPurchaseOrderDocument | undefined>(tx.objectStore(PARTS_PO_STORES.documents).get(id)), context);
      return await requestValue<PartsPurchaseOrderAudit[]>(tx.objectStore(PARTS_PO_STORES.audit).index('documentId').getAll(id));
    } finally { db.close(); }
  },
  async attachments(context: PartsPurchaseOrderContext, _id: string): Promise<PartsPurchaseOrderAttachment[]> {
    requirePoGrant(context, 'attachment-view'); throw new Error(partsPurchaseOrderHolds.attachment);
  },
  async eligibleRequisitions(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, documentId?: string): Promise<PoRequisitionSummary[]> {
    requirePoGrant(context, 'source-pr'); requirePoPolicy(sources);
    if (sources.policy.prSelection === 'Not Allowed') throw new Error('Purchase Requisition selection is not allowed for this Purchase Order.');
    const db = await openPartsProcurementDatabase();
    try {
      const store = db.transaction(PARTS_PR_STORES.documents, 'readonly').objectStore(PARTS_PR_STORES.documents);
      const documents = documentId ? [await requestValue<PartsDocument | undefined>(store.get(documentId))] : await requestValue<PartsDocument[]>(store.getAll());
      return documents.flatMap((document) => { const summary = document && summarizePoRequisition(document, context, sources); return summary ? [summary] : []; });
    } finally { db.close(); }
  },
  async sourceRequisition(context: PartsPurchaseOrderContext, documentId: string): Promise<PartsDocument> {
    requirePoGrant(context, 'source-pr');
    const db = await openPartsProcurementDatabase();
    try {
      const document = await requestValue<PartsDocument | undefined>(db.transaction(PARTS_PR_STORES.documents, 'readonly').objectStore(PARTS_PR_STORES.documents).get(documentId));
      if (!document || document.organisationId !== context.organisationId || document.branchId !== context.branchId) throw new Error('This Purchase Requisition is unavailable or outside your scope.');
      return document;
    } finally { db.close(); }
  },
  async eligibleRequisitionLines(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, documentId?: string): Promise<EligiblePurchaseRequisitionLine[]> {
    requirePoGrant(context, 'source-pr'); requirePoPolicy(sources);
    if (sources.policy.prSelection === 'Not Allowed') throw new Error('Purchase Requisition selection is not allowed for this Purchase Order.');
    const db = await openPartsProcurementDatabase();
    try {
      const documents = await requestValue<PartsDocument[]>(db.transaction(PARTS_PR_STORES.documents, 'readonly').objectStore(PARTS_PR_STORES.documents).getAll());
      return documents.filter((document) => (!documentId || document.id === documentId) && document.organisationId === context.organisationId && document.branchId === context.branchId && ['Open', 'Partially Ordered'].includes(document.status) && sources.financialYearOpen(document.documentDate) && sources.periodOpen(document.documentDate)).flatMap((document) => document.lines.filter((line) => !line.deleted && quantity(line.pendingQty) > 0 && !['Cancelled', 'Closed', 'Expired'].includes(line.status)).map((line) => ({ documentId: document.id, documentNumber: document.number, documentVersion: document.version, lineId: line.id, lineVersion: line.version, productCode: line.productCode, productName: line.productName, uom: line.uom, requestedQty: line.requestedQty, pendingQty: line.pendingQty, priority: line.priority, requirementDate: line.requirementDate, supplierReference: document.supplierReference, branchId: document.branchId })));
    } finally { db.close(); }
  },
  async execute(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, command: PartsPurchaseOrderCommand): Promise<PartsPurchaseOrderDocument> {
    if (!command.id) throw new Error('A command ID is required.');
    validatePoCommandAccess(context, sources, command);
    const signature = poCommandSignature(command);
    const db = await openPartsProcurementDatabase();
    const tx = db.transaction([...Object.values(PARTS_PO_STORES), PARTS_PR_STORES.documents, PARTS_PR_STORES.audit], 'readwrite');
    const done = transactionDone(tx);
    void done.catch(() => undefined);
    try {
      const receipt = await requestValue<{ documentId: string; signature?: string; actorId?: string } | undefined>(tx.objectStore(PARTS_PO_STORES.receipts).get(command.id));
      if (receipt) {
        if (receipt.signature !== signature || receipt.actorId !== context.userId) throw new Error('This submission ID belongs to a different request. Refresh before retrying.');
        const prior = requireDocument(await requestValue<PartsPurchaseOrderDocument | undefined>(tx.objectStore(PARTS_PO_STORES.documents).get(receipt.documentId)), context);
        await done; return prior;
      }
      const old = command.documentId ? requireDocument(await requestValue<PartsPurchaseOrderDocument | undefined>(tx.objectStore(PARTS_PO_STORES.documents).get(command.documentId)), context) : null;
      if (command.type !== 'create' && !old) throw new Error('A saved Purchase Order is required.');
      if (command.type === 'create' && old) throw new Error('Create cannot overwrite an existing Purchase Order.');
      if (old && old.version !== command.expectedVersion) throw new PartsPurchaseOrderDomainError([{ field: 'version', message: 'This Purchase Order has changed. Refresh and try again.' }]);
      if (old && old.status !== 'Open') throw new Error('This Purchase Order is not editable in its current status.');
      const now = new Date().toISOString();
      let next: PartsPurchaseOrderDocument;
      if (command.type === 'create') {
        if (!command.input) throw new Error('Purchase Order input is required.');
        const previous = await requestValue<number | undefined>(tx.objectStore(PARTS_PO_STORES.meta).get('sequence')) ?? 0;
        const numbers = await new Promise<string[]>((resolve, reject) => {
          const values: string[] = []; const request = tx.objectStore(PARTS_PO_STORES.documents).openCursor();
          request.onerror = () => reject(request.error);
          request.onsuccess = () => { const cursor = request.result; if (!cursor) { resolve(values); return; } values.push((cursor.value as PartsPurchaseOrderDocument).number); cursor.continue(); };
        });
        const sequence = nextPoSequence(numbers, new Date(now).getFullYear(), previous);
        next = createPoDocument(createPoId(), `PPO-${new Date(now).getFullYear()}-${String(sequence + 10000).padStart(5, '0')}`, command.input, context, sources, now);
        tx.objectStore(PARTS_PO_STORES.meta).put(sequence, 'sequence');
      } else if (command.type === 'edit') {
        if (!command.input) throw new Error('Purchase Order input is required.');
        if (old!.lines.some((line) => !line.deleted && command.expectedLines?.[line.id] !== line.version)) throw new Error('A Purchase Order line has changed. Refresh and try again.');
        next = editPoDocument(old!, command.input, context, sources, now);
      } else if (command.type === 'delete-line') {
        const line = old!.lines.find((item) => item.id === command.lineId && !item.deleted);
        if (!line || line.version !== command.expectedLineVersion) throw new Error('This line has changed. Refresh and try again.');
        if (!command.reason?.trim()) throw new Error('Delete Reason is required.');
        if (line.source) throw new Error(partsPurchaseOrderHolds.release);
        if (line.status !== 'Open' || quantity(line.cancelledQty) || quantity(line.closedQty) || quantity(line.receivedQty) || quantity(line.invoicedQty) || line.receiptReferences.length || line.invoiceReferences.length) throw new Error('This line has protected quantity or downstream history.');
        if (old!.lines.filter((item) => !item.deleted).length <= 1) throw new Error('At least one active line is required.');
        next = { ...old!, lines: old!.lines.map((item) => item.id === line.id ? { ...item, deleted: true, version: item.version + 1 } : item), version: old!.version + 1, updatedBy: context.userName, updatedAt: now };
      } else throw new Error('This operation is unavailable.');
      await applySourceImpacts(tx, context, sources, old, next, command.expectedSources);
      tx.objectStore(PARTS_PO_STORES.documents).put(next);
      tx.objectStore(PARTS_PO_STORES.audit).put({ id: createPoId(), documentId: next.id, action: command.type, actor: context.userName, at: now, before: old, after: next, reason: command.reason } satisfies PartsPurchaseOrderAudit);
      tx.objectStore(PARTS_PO_STORES.receipts).put({ documentId: next.id, signature, actorId: context.userId }, command.id);
      await done;
      window.dispatchEvent(new CustomEvent(PARTS_PO_UPDATED_EVENT));
      window.dispatchEvent(new CustomEvent('parts-pr-1:updated'));
      return next;
    } catch (error) { try { tx.abort(); } catch { /* Transaction already settled. */ } await done.catch(() => undefined); throw error; }
    finally { db.close(); }
  },
};

export function hasDownstreamImpact(document: PartsPurchaseOrderDocument): boolean {
  return document.lines.some((line) => !line.deleted && (quantity(line.receivedQty) > 0 || quantity(line.invoicedQty) > 0 || line.receiptReferences.length > 0 || line.invoiceReferences.length > 0));
}

export function poSourceNumbers(document: PartsPurchaseOrderDocument): string[] {
  return [...new Set(document.lines.filter((line) => !line.deleted && line.source).map((line) => line.source!.documentNumber))];
}

export function commercialSummary(document: PartsPurchaseOrderDocument) { return poTotals(document); }
