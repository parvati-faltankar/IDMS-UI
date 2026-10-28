import { applyCommittedPoImpact, quantity, quantityText, type PartsAudit, type PartsDocument } from '../parts-purchase-requisition-1/partsDomain';
import { openPartsProcurementDatabase, PARTS_PO_STORES, PARTS_PR_STORES, requestValue, transactionDone } from '../parts-purchase-requisition-1/partsProcurementDb';
import {
  PartsPurchaseOrderDomainError, createPoDocument, derivePoLine, derivePoProgress, editPoDocument, poTotals, requirePoGrant,
  type PartsPurchaseOrderAttachment, type PartsPurchaseOrderAudit, type PartsPurchaseOrderContext, type PartsPurchaseOrderDocument,
  type PartsPurchaseOrderInput, type PartsPurchaseOrderSources, type PurchaseRequisitionSourceLink,
} from './partsPurchaseOrderDomain';

export const PARTS_PO_UPDATED_EVENT = 'part-purchase-order:updated';
const SEED_COUNT = 110;
const SEED_VERSION = 1;

export interface PartsPurchaseOrderCommand {
  id: string;
  type: 'create' | 'edit' | 'delete-line' | 'cancel-line' | 'cancel-document' | 'manual-close' | 'attach' | 'remove-attachment';
  documentId?: string;
  expectedVersion?: number;
  expectedLineVersion?: number;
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
  if (version === SEED_VERSION && keys.filter((key) => String(key).startsWith('parts-po-seed-') || String(key).startsWith('PO-')).length >= SEED_COUNT) return;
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

async function applySourceImpacts(tx: IDBTransaction, context: PartsPurchaseOrderContext, before: PartsPurchaseOrderDocument | null, after: PartsPurchaseOrderDocument, reason?: string) {
  const prior = new Map((before?.lines ?? []).filter((line) => !line.deleted && line.source).map((line) => [sourceKey(line.source!), line]));
  const next = new Map(after.lines.filter((line) => !line.deleted && line.source).map((line) => [sourceKey(line.source!), line]));
  const keys = new Set([...prior.keys(), ...next.keys()]);
  for (const key of keys) {
    const oldLine = prior.get(key);
    const newLine = next.get(key);
    const source = newLine?.source ?? oldLine?.source;
    if (!source) continue;
    const pr = await requestValue<PartsDocument | undefined>(tx.objectStore(PARTS_PR_STORES.documents).get(source.documentId));
    if (!pr || pr.organisationId !== context.organisationId || pr.branchId !== context.branchId) throw new PartsPurchaseOrderDomainError([{ field: 'source', message: 'Purchase Requisition source is unavailable or outside your scope.' }]);
    const currentLine = pr.lines.find((line) => line.id === source.lineId && !line.deleted);
    if (!currentLine) throw new PartsPurchaseOrderDomainError([{ field: 'source', message: 'Purchase Requisition line is no longer eligible.' }]);
    const effective = newLine ? quantityText(Math.max(0, quantity(newLine.orderQty) - quantity(newLine.cancelledQty))) : '0';
    const revision = Math.max(currentLine.poReferences.find((item) => item.poId === after.id && item.poLineId === (newLine?.id ?? oldLine?.id))?.revision ?? 0, oldLine?.version ?? 0) + 1;
    const changed = applyCommittedPoImpact(pr, source.lineId, { poId: after.id, poLineId: newLine?.id ?? oldLine!.id, revision, effectiveQuantity: effective, committed: true, safeReversal: true, downstreamBlocked: Boolean((oldLine && (quantity(oldLine.receivedQty) > 0 || quantity(oldLine.invoicedQty) > 0))) });
    const touched = { ...changed, version: changed.version + 1, updatedBy: context.userName, updatedAt: after.updatedAt };
    tx.objectStore(PARTS_PR_STORES.documents).put(touched);
    tx.objectStore(PARTS_PR_STORES.audit).put({ id: crypto.randomUUID(), documentId: touched.id, action: effective === '0' ? 'po-release' : 'po-impact', actor: context.userName, at: after.updatedAt, before: pr, after: touched, reason } satisfies PartsAudit);
  }
}

export const partsPurchaseOrderRepository = {
  async previewNextNumber(): Promise<string> {
    const db = await openPartsProcurementDatabase();
    try { const sequence = await requestValue<number | undefined>(db.transaction(PARTS_PO_STORES.meta, 'readonly').objectStore(PARTS_PO_STORES.meta).get('sequence')) ?? 0; return `PPO-${new Date().getFullYear()}-${String(sequence + 10001).padStart(5, '0')}`; }
    finally { db.close(); }
  },
  async list(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources): Promise<PartsPurchaseOrderDocument[]> {
    requirePoGrant(context, 'view'); const db = await openPartsProcurementDatabase();
    try { await ensureSeedData(db, sources); return (await requestValue<PartsPurchaseOrderDocument[]>(db.transaction(PARTS_PO_STORES.documents, 'readonly').objectStore(PARTS_PO_STORES.documents).getAll())).filter((document) => accessible(context, document)); }
    finally { db.close(); }
  },
  async get(context: PartsPurchaseOrderContext, id: string): Promise<PartsPurchaseOrderDocument | null> {
    requirePoGrant(context, 'view'); const db = await openPartsProcurementDatabase();
    try { const document = await requestValue<PartsPurchaseOrderDocument | undefined>(db.transaction(PARTS_PO_STORES.documents, 'readonly').objectStore(PARTS_PO_STORES.documents).get(id)); return document && accessible(context, document) ? document : null; }
    finally { db.close(); }
  },
  async history(context: PartsPurchaseOrderContext, id: string): Promise<PartsPurchaseOrderAudit[]> {
    requirePoGrant(context, 'history'); const db = await openPartsProcurementDatabase();
    try { return await requestValue<PartsPurchaseOrderAudit[]>(db.transaction(PARTS_PO_STORES.audit, 'readonly').objectStore(PARTS_PO_STORES.audit).index('documentId').getAll(id)); }
    finally { db.close(); }
  },
  async attachments(context: PartsPurchaseOrderContext, id: string): Promise<PartsPurchaseOrderAttachment[]> {
    requirePoGrant(context, 'attachment-view'); const db = await openPartsProcurementDatabase();
    try { return await requestValue<PartsPurchaseOrderAttachment[]>(db.transaction(PARTS_PO_STORES.attachments, 'readonly').objectStore(PARTS_PO_STORES.attachments).index('documentId').getAll(id)); }
    finally { db.close(); }
  },
  async eligibleRequisitionLines(context: PartsPurchaseOrderContext, documentId?: string): Promise<EligiblePurchaseRequisitionLine[]> {
    requirePoGrant(context, 'create'); const db = await openPartsProcurementDatabase();
    try {
      const documents = await requestValue<PartsDocument[]>(db.transaction(PARTS_PR_STORES.documents, 'readonly').objectStore(PARTS_PR_STORES.documents).getAll());
      return documents.filter((document) => (!documentId || document.id === documentId) && document.organisationId === context.organisationId && document.branchId === context.branchId && ['Open', 'Partially Ordered'].includes(document.status)).flatMap((document) => document.lines.filter((line) => !line.deleted && quantity(line.pendingQty) > 0).map((line) => ({ documentId: document.id, documentNumber: document.number, documentVersion: document.version, lineId: line.id, lineVersion: line.version, productCode: line.productCode, productName: line.productName, uom: line.uom, requestedQty: line.requestedQty, pendingQty: line.pendingQty, priority: line.priority, requirementDate: line.requirementDate, supplierReference: document.supplierReference, branchId: document.branchId })));
    } finally { db.close(); }
  },
  async execute(context: PartsPurchaseOrderContext, sources: PartsPurchaseOrderSources, command: PartsPurchaseOrderCommand): Promise<PartsPurchaseOrderDocument> {
    if (!command.id) throw new Error('A command ID is required.');
    const db = await openPartsProcurementDatabase();
    const stores = [...Object.values(PARTS_PO_STORES), PARTS_PR_STORES.documents, PARTS_PR_STORES.audit];
    const tx = db.transaction(stores, 'readwrite'); const done = transactionDone(tx);
    try {
      const receipt = await requestValue<{ documentId: string } | undefined>(tx.objectStore(PARTS_PO_STORES.receipts).get(command.id));
      if (receipt) { const prior = requireDocument(await requestValue<PartsPurchaseOrderDocument | undefined>(tx.objectStore(PARTS_PO_STORES.documents).get(receipt.documentId)), context); await done; return prior; }
      const old = command.documentId ? requireDocument(await requestValue<PartsPurchaseOrderDocument | undefined>(tx.objectStore(PARTS_PO_STORES.documents).get(command.documentId)), context) : null;
      if (command.type !== 'create' && !old) throw new PartsPurchaseOrderDomainError([{ field: 'document', message: 'A saved Part Purchase Order is required.' }]);
      if (old && old.version !== command.expectedVersion) throw new PartsPurchaseOrderDomainError([{ field: 'version', message: 'This Part Purchase Order was updated by another user. Refresh and try again.' }]);
      const now = new Date().toISOString(); let next: PartsPurchaseOrderDocument;
      if (command.type === 'create') {
        if (!command.input) throw new Error('Purchase Order input is required.');
        const sequence = await requestValue<number | undefined>(tx.objectStore(PARTS_PO_STORES.meta).get('sequence')) ?? 0;
        next = createPoDocument(crypto.randomUUID(), `PPO-${new Date(now).getFullYear()}-${String(sequence + 10001).padStart(5, '0')}`, command.input, context, sources, now);
        next = { ...next, attachmentCount: command.initialAttachments?.length ?? 0 };
        tx.objectStore(PARTS_PO_STORES.meta).put(sequence + 1, 'sequence');
        for (const attachment of command.initialAttachments ?? []) tx.objectStore(PARTS_PO_STORES.attachments).put({ ...attachment, documentId: next.id, uploadedAt: now, uploadedBy: context.userName });
      } else {
        next = old!;
        switch (command.type) {
          case 'edit': if (!command.input) throw new Error('Purchase Order input is required.'); next = editPoDocument(old!, command.input, context, sources, now); break;
          case 'delete-line': {
            requirePoGrant(context, 'delete-line', old!); if (!command.reason?.trim()) throw new PartsPurchaseOrderDomainError([{ field: 'reason', message: 'Delete Reason is required.' }]);
            const line = old!.lines.find((item) => item.id === command.lineId && !item.deleted); if (!line) throw new PartsPurchaseOrderDomainError([{ field: 'line', message: 'Line is unavailable.' }]);
            if (line.version !== command.expectedLineVersion) throw new PartsPurchaseOrderDomainError([{ field: 'line', message: 'This line was updated. Refresh and try again.' }]);
            if (quantity(line.receivedQty) || quantity(line.invoicedQty) || line.receiptReferences.length || line.invoiceReferences.length) throw new PartsPurchaseOrderDomainError([{ field: 'line', message: 'Line cannot be deleted because downstream activity exists.' }]);
            if (old!.lines.filter((item) => !item.deleted).length <= 1) throw new PartsPurchaseOrderDomainError([{ field: 'lines', message: 'At least one active line is required.' }]);
            next = { ...old!, lines: old!.lines.map((item) => item.id === line.id ? { ...item, deleted: true, version: item.version + 1 } : item), version: old!.version + 1, updatedBy: context.userName, updatedAt: now };
            break;
          }
          case 'cancel-line': {
            requirePoGrant(context, 'cancel', old!); if (!command.reason?.trim() || !command.remark?.trim()) throw new PartsPurchaseOrderDomainError([{ field: 'reason', message: 'Cancel Reason and Cancel Remark are required.' }]);
            const line = old!.lines.find((item) => item.id === command.lineId && !item.deleted); if (!line) throw new PartsPurchaseOrderDomainError([{ field: 'line', message: 'Line is unavailable.' }]);
            if (quantity(line.receivedQty) || quantity(line.invoicedQty) || line.receiptReferences.length || line.invoiceReferences.length) throw new PartsPurchaseOrderDomainError([{ field: 'line', message: 'Only zero-downstream-impact quantity can be cancelled.' }]);
            const amount = quantity(command.amount ?? ''); const available = quantity(line.orderQty) - quantity(line.cancelledQty) - quantity(line.closedQty);
            if (!Number.isFinite(amount) || amount <= 0 || amount > available) throw new PartsPurchaseOrderDomainError([{ field: 'amount', message: 'Cancel Qty exceeds the safe unprocessed quantity.' }]);
            const changed = { ...line, cancelledQty: quantityText(quantity(line.cancelledQty) + amount), pendingReceiptQty: quantityText(available - amount), pendingInvoiceQty: quantityText(available - amount), status: amount === available ? 'Cancelled' as const : line.status, version: line.version + 1 };
            next = { ...old!, lines: old!.lines.map((item) => item.id === line.id ? changed : item), version: old!.version + 1, updatedBy: context.userName, updatedAt: now };
            break;
          }
          case 'cancel-document': {
            requirePoGrant(context, 'cancel', old!); if (!command.reason?.trim()) throw new PartsPurchaseOrderDomainError([{ field: 'reason', message: 'Document Cancel Reason is required.' }]);
            if (old!.lines.some((line) => !line.deleted && (quantity(line.receivedQty) || quantity(line.invoicedQty) || line.receiptReferences.length || line.invoiceReferences.length))) throw new PartsPurchaseOrderDomainError([{ field: 'status', message: 'Only a zero-downstream-impact Purchase Order can be cancelled.' }]);
            next = { ...old!, status: 'Cancelled', cancelReason: command.reason, lines: old!.lines.map((line) => line.deleted ? line : { ...line, cancelledQty: quantityText(quantity(line.orderQty)), pendingReceiptQty: '0', pendingInvoiceQty: '0', status: 'Cancelled', version: line.version + 1 }), version: old!.version + 1, updatedBy: context.userName, updatedAt: now };
            break;
          }
          case 'manual-close': {
            requirePoGrant(context, 'close', old!); if (!command.reason?.trim()) throw new PartsPurchaseOrderDomainError([{ field: 'reason', message: 'Manual Close Reason is required.' }]);
            if (old!.lines.some((line) => !line.deleted && (quantity(line.receivedQty) || quantity(line.invoicedQty) || line.receiptReferences.length || line.invoiceReferences.length))) throw new PartsPurchaseOrderDomainError([{ field: 'status', message: 'Manual Close is limited to zero-downstream-impact quantity.' }]);
            next = { ...old!, status: 'Closed', closeReason: command.reason, lines: old!.lines.map((line) => line.deleted ? line : { ...line, closedQty: quantityText(Math.max(0, quantity(line.orderQty) - quantity(line.cancelledQty))), pendingReceiptQty: '0', pendingInvoiceQty: '0', status: 'Closed', version: line.version + 1 }), version: old!.version + 1, updatedBy: context.userName, updatedAt: now };
            break;
          }
          case 'attach': {
            requirePoGrant(context, 'attachment-add', old!); if (old!.status !== 'Open') throw new PartsPurchaseOrderDomainError([{ field: 'status', message: 'Attachments cannot be changed in this status.' }]); if (!command.attachment) throw new Error('Attachment is required.');
            tx.objectStore(PARTS_PO_STORES.attachments).put({ ...command.attachment, documentId: old!.id, uploadedAt: now, uploadedBy: context.userName }); next = { ...old!, attachmentCount: old!.attachmentCount + 1, version: old!.version + 1, updatedBy: context.userName, updatedAt: now }; break;
          }
          case 'remove-attachment': {
            requirePoGrant(context, 'attachment-remove', old!); if (old!.status !== 'Open' || !command.attachmentId) throw new PartsPurchaseOrderDomainError([{ field: 'attachment', message: 'Attachment cannot be removed.' }]);
            const attachment = await requestValue<PartsPurchaseOrderAttachment | undefined>(tx.objectStore(PARTS_PO_STORES.attachments).get(command.attachmentId)); if (!attachment || attachment.documentId !== old!.id) throw new PartsPurchaseOrderDomainError([{ field: 'attachment', message: 'Attachment is unavailable.' }]);
            tx.objectStore(PARTS_PO_STORES.attachments).delete(attachment.id); next = { ...old!, attachmentCount: Math.max(0, old!.attachmentCount - 1), version: old!.version + 1, updatedBy: context.userName, updatedAt: now }; break;
          }
        }
      }
      if (['create', 'edit', 'delete-line', 'cancel-line', 'cancel-document'].includes(command.type)) await applySourceImpacts(tx, context, old, next, command.reason);
      tx.objectStore(PARTS_PO_STORES.documents).put(next);
      tx.objectStore(PARTS_PO_STORES.audit).put({ id: crypto.randomUUID(), documentId: next.id, action: command.type, actor: context.userName, at: now, before: old, after: next, reason: command.reason } satisfies PartsPurchaseOrderAudit);
      tx.objectStore(PARTS_PO_STORES.receipts).put({ documentId: next.id }, command.id);
      await done; window.dispatchEvent(new CustomEvent(PARTS_PO_UPDATED_EVENT)); window.dispatchEvent(new CustomEvent('parts-pr-1:updated')); return next;
    } catch (error) { try { tx.abort(); } catch { /* settled */ } await done.catch(() => undefined); throw error; }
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
