import {
  PartsDomainError, applyCommittedPoImpact, businessDate, createDocument, deriveDocument, deriveLine, editDocument, linePending, quantity, quantityText, requireGrant, totals, validUomPrecision,
  type CommittedPoImpact, type PartsAttachment, type PartsAudit, type PartsContext, type PartsDocument, type PartsInput, type PartsSources,
} from './partsDomain';
import { openPartsProcurementDatabase, PARTS_PR_STORES as STORES, requestValue, transactionDone } from './partsProcurementDb';
const UPDATED = 'parts-pr-1:updated';
const SEED_DOCUMENT_COUNT = 110;
const SEED_DOCUMENT_PREFIX = 'parts-pr-seed-';
const SEED_DATA_VERSION = 2;

export interface PartsCommand {
  id: string;
  type: 'create' | 'edit' | 'delete-line' | 'cancel-line' | 'correct-line' | 'cancel-document' | 'manual-close' | 'expire' | 'attach' | 'remove-attachment' | 'po-impact';
  documentId?: string;
  expectedVersion?: number;
  expectedLineVersion?: number;
  input?: PartsInput;
  lineId?: string;
  amount?: string;
  reason?: string;
  attachment?: { id: string; name: string; type: string; size: number; blob: Blob; lineId?: string; uploadedAt?: string; uploadedBy?: string };
  initialAttachments?: Array<{ id: string; name: string; type: string; size: number; blob: Blob; lineId?: string; uploadedAt?: string; uploadedBy?: string }>;
  attachmentId?: string;
  poImpact?: CommittedPoImpact;
}

export interface PartsRepository {
  previewNextNumber(): Promise<string>;
  list(context: PartsContext): Promise<PartsDocument[]>;
  get(context: PartsContext, id: string): Promise<PartsDocument | null>;
  history(context: PartsContext, id: string): Promise<PartsAudit[]>;
  attachments(context: PartsContext, id: string): Promise<PartsAttachment[]>;
  execute(context: PartsContext, sources: PartsSources, command: PartsCommand): Promise<PartsDocument>;
}

const seededParts = [
  { code: 'PRD-0002', name: 'Pulsar NS200 Front Brake Pad', description: 'Genuine front brake pad for Bajaj Pulsar NS200. High-performance sintered compound.', uom: 'Piece' },
  { code: 'SPR-OIL-002', name: 'Engine Oil Filter', description: 'Service replacement engine oil filter.', uom: 'Piece' },
  { code: 'SPR-AIR-003', name: 'Air Filter Element', description: 'Replacement air filter element.', uom: 'Piece' },
  { code: 'SPR-BLT-004', name: 'Drive Belt Assembly', description: 'Workshop replacement drive belt assembly.', uom: 'Piece' },
  { code: 'SPR-LMP-005', name: 'Headlamp Assembly', description: 'Complete replacement headlamp assembly.', uom: 'Piece' },
  { code: 'SPR-BAT-006', name: 'Maintenance-free Battery', description: 'Maintenance-free replacement battery.', uom: 'Piece' },
] as const;

function dateText(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftedDate(base: Date, days: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + days);
  return result;
}

function createSeedDocument(index: number): PartsDocument {
  const serial = String(index).padStart(3, '0');
  const id = `${SEED_DOCUMENT_PREFIX}${serial}`;
  const state = index % 6;
  const status: PartsDocument['status'] = state <= 1 ? 'Open' : state === 2 ? 'Partially Ordered' : state === 3 ? 'Closed' : state === 4 ? 'Cancelled' : 'Expired';
  const today = new Date();
  const documentDate = status === 'Open'
    ? shiftedDate(today, -Math.min(index % 12, Math.max(0, today.getDate() - 1)))
    : status === 'Expired'
      ? shiftedDate(today, -(45 + index % 75))
      : shiftedDate(today, -(index % 120));
  const requirementDate = shiftedDate(documentDate, 3 + index % 18);
  const validTillDate = shiftedDate(documentDate, 30);
  const requested = 4 + index % 23;
  const ordered = status === 'Partially Ordered' ? Math.max(1, Math.floor(requested / 2)) : status === 'Closed' ? requested : 0;
  const cancelled = status === 'Cancelled' ? requested : 0;
  const pending = requested - ordered - cancelled;
  const product = status === 'Open' ? seededParts[0] : seededParts[index % seededParts.length];
  const requesterNames = ['Aarav Sharma', 'Meera Iyer', 'Kabir Mehta', 'Nisha Verma', 'Rohan Das', 'Priya Nair'];
  const departments = ['Parts', 'Service', 'Workshop', 'Body Shop'];
  const costCenters = ['CC-PARTS', 'CC-SERVICE', 'CC-WORKSHOP', 'CC-BODY'];
  const projects = ['PRJ-WORKSHOP-EXP', 'PRJ-SERVICE-2026', 'PRJ-PARTS-OPT', 'PRJ-BODY-UPGRADE'];
  const suppliers = ['SUP-BAJAJ', 'SUP-BOSCH', 'SUP-EXIDE', 'SUP-MANN', 'SUP-LUMAX'];
  const priorities = ['Low', 'Medium', 'High', 'Critical'];
  const createdAt = new Date(documentDate);
  createdAt.setHours(9 + index % 8, (index * 7) % 60, 0, 0);
  const updatedCandidate = shiftedDate(createdAt, status === 'Open' ? index % 3 : 1 + index % 5);
  const updatedAt = updatedCandidate > today ? new Date(today) : updatedCandidate;
  const lineStatus = status === 'Closed' ? 'Closed' : status;

  return {
    id,
    number: `PPR-${documentDate.getFullYear()}-${serial}`,
    documentDate: dateText(documentDate),
    status,
    organisationId: 'demo-org',
    organisationName: 'HQ Organisation',
    branchId: 'demo-branch',
    branchName: 'Central Parts Branch',
    requesterId: `seed-requester-${index % requesterNames.length}`,
    requesterName: requesterNames[index % requesterNames.length],
    department: departments[index % departments.length],
    costCenter: costCenters[index % costCenters.length],
    project: index % 3 === 0 ? projects[index % projects.length] : '',
    priority: priorities[index % priorities.length],
    requirementDate: dateText(requirementDate),
    validTillDate: dateText(validTillDate),
    supplierReference: suppliers[index % suppliers.length],
    referenceNumber: `REQ-${documentDate.getFullYear()}-${String(7000 + index)}`,
    remarks: `Parts demand for ${departments[index % departments.length].toLowerCase()} operations.`,
    createdBy: requesterNames[index % requesterNames.length],
    createdAt: createdAt.toISOString(),
    updatedBy: status === 'Open' ? requesterNames[index % requesterNames.length] : 'Procurement Operations',
    updatedAt: updatedAt.toISOString(),
    version: 1 + index % 4,
    attachmentCount: 0,
    closeReason: status === 'Closed' ? 'Demand fulfilled through committed purchase orders.' : undefined,
    cancelReason: status === 'Cancelled' ? 'Demand withdrawn by the requesting department.' : undefined,
    lines: [{
      id: `${id}-line-1`,
      sequence: 1,
      productCode: product.code,
      productName: product.name,
      productType: 'Spare Part',
      description: product.description,
      uom: product.uom,
      uomPrecision: 0,
      requestedQty: String(requested),
      orderedQty: String(ordered),
      cancelledQty: String(cancelled),
      pendingQty: String(pending),
      status: lineStatus,
      version: 1 + index % 3,
      deleted: false,
      requirementDate: dateText(requirementDate),
      priority: priorities[index % priorities.length],
      preferredSupplier: suppliers[index % suppliers.length],
      costCenter: costCenters[index % costCenters.length],
      project: index % 3 === 0 ? projects[index % projects.length] : '',
      remarks: '',
      poReferences: ordered > 0 ? [{ poId: `PO-${documentDate.getFullYear()}-${serial}`, poLineId: `PO-LINE-${serial}`, revision: 1, quantity: String(ordered) }] : [],
    }],
  };
}

async function ensureSeedDocuments(database: IDBDatabase): Promise<void> {
  const [existingKeys, seedVersion] = await Promise.all([
    requestValue<IDBValidKey[]>(database.transaction(STORES.documents, 'readonly').objectStore(STORES.documents).getAllKeys()),
    requestValue<number | undefined>(database.transaction(STORES.meta, 'readonly').objectStore(STORES.meta).get('seed-data-version')),
  ]);
  const existing = new Set(existingKeys.map(String));
  const seeded = Array.from({ length: SEED_DOCUMENT_COUNT }, (_, offset) => createSeedDocument(offset + 1));
  const documentsToWrite = seedVersion === SEED_DATA_VERSION ? seeded.filter((document) => !existing.has(document.id)) : seeded;
  if (!documentsToWrite.length) return;

  const transaction = database.transaction([STORES.documents, STORES.audit, STORES.meta], 'readwrite');
  for (const document of documentsToWrite) {
    transaction.objectStore(STORES.documents).put(document);
    transaction.objectStore(STORES.audit).put({
      id: `${document.id}-created`,
      documentId: document.id,
      action: 'create',
      actor: document.createdBy,
      at: document.createdAt,
      before: null,
      after: document,
      reason: 'Sample catalogue record',
    } satisfies PartsAudit);
  }
  transaction.objectStore(STORES.meta).put(SEED_DATA_VERSION, 'seed-data-version');
  await transactionDone(transaction);
}

function accessible(context: PartsContext, document: PartsDocument): boolean {
  return context.published && context.grants.includes('view') && document.organisationId === context.organisationId && document.branchId === context.branchId;
}

function requireDocument(document: PartsDocument | undefined, context: PartsContext): PartsDocument {
  if (!document || !accessible(context, document)) throw new PartsDomainError([{ field: 'access', message: 'This Purchase Requisition is unavailable or outside your scope.' }]);
  return document;
}

function touch(document: PartsDocument, context: PartsContext, now: string): PartsDocument {
  return { ...document, version: document.version + 1, updatedBy: context.userName, updatedAt: now };
}

export const partsRepository: PartsRepository = {
  async previewNextNumber() {
    const database = await openPartsProcurementDatabase();
    try {
      const sequence = (await requestValue<number | undefined>(database.transaction(STORES.meta, 'readonly').objectStore(STORES.meta).get('sequence'))) ?? 0;
      return `PPR-${new Date().getFullYear()}-${String(sequence + 10001).padStart(5, '0')}`;
    } finally { database.close(); }
  },
  async list(context) {
    requireGrant(context, 'view');
    const database = await openPartsProcurementDatabase();
    try {
      await ensureSeedDocuments(database);
      const documents = await requestValue<PartsDocument[]>(database.transaction(STORES.documents, 'readonly').objectStore(STORES.documents).getAll());
      return documents.filter((document) => accessible(context, document));
    } finally { database.close(); }
  },
  async get(context, id) {
    requireGrant(context, 'view');
    const database = await openPartsProcurementDatabase();
    try {
      await ensureSeedDocuments(database);
      const document = await requestValue<PartsDocument | undefined>(database.transaction(STORES.documents, 'readonly').objectStore(STORES.documents).get(id));
      return document && accessible(context, document) ? document : null;
    } finally { database.close(); }
  },
  async history(context, id) {
    requireGrant(context, 'history');
    if (!await this.get(context, id)) return [];
    const database = await openPartsProcurementDatabase();
    try { return await requestValue<PartsAudit[]>(database.transaction(STORES.audit, 'readonly').objectStore(STORES.audit).index('documentId').getAll(id)); }
    finally { database.close(); }
  },
  async attachments(context, id) {
    requireGrant(context, 'attachment-view');
    if (!await this.get(context, id)) return [];
    const database = await openPartsProcurementDatabase();
    try { return await requestValue<PartsAttachment[]>(database.transaction(STORES.attachments, 'readonly').objectStore(STORES.attachments).index('documentId').getAll(id)); }
    finally { database.close(); }
  },
  async execute(context, sources, command) {
    if (!command.id) throw new Error('A command ID is required.');
    const database = await openPartsProcurementDatabase();
    const tx = database.transaction(Object.values(STORES), 'readwrite');
    const done = transactionDone(tx);
    try {
      const receipt = await requestValue<{ documentId: string } | undefined>(tx.objectStore(STORES.receipts).get(command.id));
      if (receipt) {
        const previous = await requestValue<PartsDocument | undefined>(tx.objectStore(STORES.documents).get(receipt.documentId));
        const result = requireDocument(previous, context);
        await done;
        return result;
      }
      const old = command.documentId ? requireDocument(await requestValue<PartsDocument | undefined>(tx.objectStore(STORES.documents).get(command.documentId)), context) : null;
      if (command.type !== 'create' && !old) throw new PartsDomainError([{ field: 'document', message: 'A saved Purchase Requisition is required.' }]);
      if (old && command.expectedVersion !== old.version) throw new PartsDomainError([{ field: 'version', message: 'This Purchase Requisition was updated by another user. Please refresh and try again.' }]);
      const now = new Date().toISOString();
      let next: PartsDocument;
      if (command.type === 'create') {
        if (command.documentId) throw new PartsDomainError([{ field: 'document', message: 'A new requisition cannot replace an existing document.' }]);
        if (!command.input) throw new Error('Requisition input is required.');
        const sequence = (await requestValue<number | undefined>(tx.objectStore(STORES.meta).get('sequence'))) ?? 0;
        const id = crypto.randomUUID();
        next = createDocument(id, `PPR-${new Date(now).getFullYear()}-${String(sequence + 10001).padStart(5, '0')}`, command.input, context, sources, now);
        tx.objectStore(STORES.meta).put(sequence + 1, 'sequence');
        if (command.initialAttachments?.length) requireGrant(context, 'attachment-add');
        next = { ...next, attachmentCount: command.initialAttachments?.length ?? 0 };
        for (const attachment of command.initialAttachments ?? []) {
          if (attachment.lineId && !next.lines.some((line) => line.id === attachment.lineId)) throw new PartsDomainError([{ field: 'attachment', message: 'Attachment line is unavailable.' }]);
          tx.objectStore(STORES.attachments).put({ ...attachment, documentId: id, uploadedAt: now, uploadedBy: context.userName });
        }
      } else {
        next = old!;
        switch (command.type) {
          case 'edit':
            if (!command.input) throw new Error('Requisition input is required.');
            next = editDocument(old!, command.input, context, sources, now);
            break;
          case 'delete-line': {
            requireGrant(context, 'delete-line', old!);
            if (!command.reason?.trim()) throw new PartsDomainError([{ field: 'reason', message: 'Delete reason is required before the line can be removed.' }]);
            if (old!.status !== 'Open') throw new PartsDomainError([{ field: 'status', message: 'Line cannot be deleted because ordering or cancellation has started.' }]);
            const line = old!.lines.find((item) => item.id === command.lineId && !item.deleted);
            if (!line) throw new PartsDomainError([{ field: 'line', message: 'Line is unavailable.' }]);
            if (command.expectedLineVersion !== line.version) throw new PartsDomainError([{ field: 'line', message: 'One or more lines were updated by another user. Please refresh and try again.' }]);
            if (quantity(line.orderedQty) || quantity(line.cancelledQty)) throw new PartsDomainError([{ field: 'line', message: 'Line cannot be deleted because quantity history exists.' }]);
            if (old!.lines.filter((item) => !item.deleted).length <= 1) throw new PartsDomainError([{ field: 'lines', message: 'This Purchase Requisition no longer contains usable active demand. Add a valid line or complete the appropriate lifecycle action.' }]);
            next = touch({ ...old!, lines: old!.lines.map((item) => item.id === line.id ? { ...item, deleted: true, version: item.version + 1 } : item) }, context, now);
            break;
          }
          case 'cancel-line':
          case 'correct-line': {
            requireGrant(context, command.type === 'cancel-line' ? 'cancel' : 'correct', old!);
            if (old!.status !== 'Open' && !(command.type === 'cancel-line' && old!.status === 'Partially Ordered')) throw new PartsDomainError([{ field: 'status', message: 'Cancellation correction is not allowed after ordering starts.' }]);
            const line = old!.lines.find((item) => item.id === command.lineId && !item.deleted);
            if (!line) throw new PartsDomainError([{ field: 'line', message: 'Line is unavailable.' }]);
            if (command.expectedLineVersion !== line.version) throw new PartsDomainError([{ field: 'line', message: 'One or more lines were updated by another user. Please refresh and try again.' }]);
            if (command.type === 'correct-line' && old!.lines.some((item) => quantity(item.orderedQty) > 0)) throw new PartsDomainError([{ field: 'status', message: 'Cancellation correction is not allowed after ordering starts.' }]);
            if (sources.requireCancelReason && !command.reason?.trim()) throw new PartsDomainError([{ field: 'reason', message: 'Cancellation reason is required.' }]);
            const amount = quantity(command.amount ?? '');
            if (!validUomPrecision(command.amount ?? '', line.uomPrecision ?? 6)) throw new PartsDomainError([{ field: 'amount', message: 'Quantity exceeds the line UOM precision.' }]);
            const available = command.type === 'cancel-line' ? linePending(line) : quantity(line.cancelledQty);
            if (!Number.isFinite(amount) || amount <= 0 || amount > available) throw new PartsDomainError([{ field: 'amount', message: command.type === 'cancel-line' ? 'Cancellation quantity exceeds pending quantity.' : 'Cancellation correction exceeds cancelled quantity.' }]);
            const cancelled = quantity(line.cancelledQty) + (command.type === 'cancel-line' ? amount : -amount);
            next = deriveDocument(touch({ ...old!, lines: old!.lines.map((item) => item.id === line.id ? deriveLine({ ...item, cancelledQty: quantityText(cancelled), version: item.version + 1 }) : item) }, context, now));
            if (command.type === 'cancel-line' && quantity(totals(next).ordered) === 0 && quantity(totals(next).pending) === 0) throw new PartsDomainError([{ field: 'amount', message: 'Use Cancel requisition to cancel all remaining demand.' }]);
            break;
          }
          case 'cancel-document': {
            requireGrant(context, 'cancel', old!);
            if (old!.status !== 'Open' || quantity(totals(old!).ordered) > 0) throw new PartsDomainError([{ field: 'status', message: 'Purchase Requisition cannot be cancelled because ordering has started or cancellation is not allowed.' }]);
            if (sources.requireCancelReason && !command.reason?.trim()) throw new PartsDomainError([{ field: 'reason', message: 'Cancellation reason is required.' }]);
            next = touch({ ...old!, status: 'Cancelled', cancelReason: command.reason, lines: old!.lines.map((line) => line.deleted ? line : { ...line, cancelledQty: quantityText(quantity(line.requestedQty)), pendingQty: '0', status: 'Cancelled', version: line.version + 1 }) }, context, now);
            break;
          }
          case 'manual-close': {
            requireGrant(context, 'close', old!);
            if (!command.reason?.trim()) throw new PartsDomainError([{ field: 'reason', message: 'Manual close reason is required.' }]);
            const amounts = totals(old!);
            const mixed = old!.status === 'Partially Ordered' && quantity(amounts.pending) === 0 && quantity(amounts.ordered) > 0 && quantity(amounts.cancelled) > 0;
            if (!(old!.status === 'Open' || old!.status === 'Partially Ordered') || (quantity(amounts.pending) <= 0 && !mixed)) throw new PartsDomainError([{ field: 'status', message: 'Purchase Requisition is not eligible for manual close.' }]);
            next = touch({ ...old!, status: 'Closed', closeReason: command.reason, lines: old!.lines.map((line) => line.deleted ? line : { ...line, status: 'Closed', version: line.version + 1 }) }, context, now);
            break;
          }
          case 'expire': {
            if (!context.demo || context.userId !== 'demo-expiry-fixture') throw new PartsDomainError([{ field: 'access', message: 'Expiry is a governed system action.' }]);
            if (old!.status !== 'Open' || !old!.validTillDate || old!.validTillDate >= businessDate(now)) throw new PartsDomainError([{ field: 'status', message: 'This Purchase Requisition is not eligible for expiry.' }]);
            next = touch({ ...old!, status: 'Expired', lines: old!.lines.map((line) => line.deleted ? line : { ...line, status: 'Expired', version: line.version + 1 }) }, context, now);
            break;
          }
          case 'attach': {
            requireGrant(context, 'attachment-add', old!);
            if (old!.status !== 'Open' || quantity(totals(old!).ordered) > 0) throw new PartsDomainError([{ field: 'status', message: 'Attachment cannot be changed in the current status.' }]);
            if (!command.attachment) throw new Error('Attachment is required.');
            if (command.attachment.lineId && !old!.lines.some((line) => line.id === command.attachment?.lineId && !line.deleted)) throw new PartsDomainError([{ field: 'attachment', message: 'Attachment line is unavailable.' }]);
            tx.objectStore(STORES.attachments).put({ ...command.attachment, documentId: old!.id, uploadedAt: now, uploadedBy: context.userName });
            next = touch({ ...old!, attachmentCount: (old!.attachmentCount ?? 0) + 1 }, context, now);
            break;
          }
          case 'remove-attachment': {
            requireGrant(context, 'attachment-remove', old!);
            if (old!.status !== 'Open' || quantity(totals(old!).ordered) > 0) throw new PartsDomainError([{ field: 'status', message: 'Attachment cannot be changed in the current status.' }]);
            if (!command.attachmentId) throw new PartsDomainError([{ field: 'attachment', message: 'Attachment is required.' }]);
            const attachment = await requestValue<PartsAttachment | undefined>(tx.objectStore(STORES.attachments).get(command.attachmentId));
            if (!attachment || attachment.documentId !== old!.id) throw new PartsDomainError([{ field: 'attachment', message: 'Attachment is unavailable.' }]);
            tx.objectStore(STORES.attachments).delete(attachment.id);
            next = touch({ ...old!, attachmentCount: Math.max(0, (old!.attachmentCount ?? 0) - 1) }, context, now);
            break;
          }
          case 'po-impact': {
            if (!context.demo || context.userId !== 'demo-po-fixture' || !command.poImpact?.committed) throw new PartsDomainError([{ field: 'source', message: 'Only verified committed Purchase Order impact may update this requisition.' }]);
            if (!command.lineId) throw new PartsDomainError([{ field: 'line', message: 'Purchase Requisition line is required.' }]);
            const changed = applyCommittedPoImpact(old!, command.lineId, command.poImpact);
            if (changed === old) { await done; return old!; }
            next = touch(changed, context, now);
            break;
          }
        }
      }
      tx.objectStore(STORES.documents).put(next);
      tx.objectStore(STORES.audit).put({ id: crypto.randomUUID(), documentId: next.id, action: command.type, actor: context.userName, at: now, before: old, after: next, reason: command.reason } satisfies PartsAudit);
      tx.objectStore(STORES.receipts).put({ documentId: next.id }, command.id);
      await done;
      window.dispatchEvent(new CustomEvent(UPDATED));
      return next;
    } catch (error) {
      try { tx.abort(); } catch { /* already settled */ }
      await done.catch(() => undefined);
      throw error;
    } finally { database.close(); }
  },
};

export const PARTS_UPDATED_EVENT = UPDATED;
