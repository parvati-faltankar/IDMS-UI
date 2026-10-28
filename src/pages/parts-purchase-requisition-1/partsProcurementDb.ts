export const PARTS_PROCUREMENT_DATABASE = 'aidms-parts-pr-1-demo';
export const PARTS_PROCUREMENT_VERSION = 2;

export const PARTS_PR_STORES = {
  documents: 'documents',
  audit: 'audit',
  attachments: 'attachments',
  meta: 'meta',
  receipts: 'receipts',
} as const;

export const PARTS_PO_STORES = {
  documents: 'partsPoDocuments',
  audit: 'partsPoAudit',
  attachments: 'partsPoAttachments',
  receipts: 'partsPoCommandReceipts',
  meta: 'partsPoMeta',
} as const;

export function openPartsProcurementDatabase(): Promise<IDBDatabase> {
  if (!import.meta.env.DEV) return Promise.reject(new Error('Parts procurement production service is not configured.'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PARTS_PROCUREMENT_DATABASE, PARTS_PROCUREMENT_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PARTS_PR_STORES.documents)) database.createObjectStore(PARTS_PR_STORES.documents, { keyPath: 'id' });
      if (!database.objectStoreNames.contains(PARTS_PR_STORES.audit)) database.createObjectStore(PARTS_PR_STORES.audit, { keyPath: 'id' }).createIndex('documentId', 'documentId');
      if (!database.objectStoreNames.contains(PARTS_PR_STORES.attachments)) database.createObjectStore(PARTS_PR_STORES.attachments, { keyPath: 'id' }).createIndex('documentId', 'documentId');
      if (!database.objectStoreNames.contains(PARTS_PR_STORES.meta)) database.createObjectStore(PARTS_PR_STORES.meta);
      if (!database.objectStoreNames.contains(PARTS_PR_STORES.receipts)) database.createObjectStore(PARTS_PR_STORES.receipts);
      if (!database.objectStoreNames.contains(PARTS_PO_STORES.documents)) database.createObjectStore(PARTS_PO_STORES.documents, { keyPath: 'id' });
      if (!database.objectStoreNames.contains(PARTS_PO_STORES.audit)) database.createObjectStore(PARTS_PO_STORES.audit, { keyPath: 'id' }).createIndex('documentId', 'documentId');
      if (!database.objectStoreNames.contains(PARTS_PO_STORES.attachments)) database.createObjectStore(PARTS_PO_STORES.attachments, { keyPath: 'id' }).createIndex('documentId', 'documentId');
      if (!database.objectStoreNames.contains(PARTS_PO_STORES.receipts)) database.createObjectStore(PARTS_PO_STORES.receipts);
      if (!database.objectStoreNames.contains(PARTS_PO_STORES.meta)) database.createObjectStore(PARTS_PO_STORES.meta);
    };
    request.onblocked = () => reject(new Error('Parts procurement data upgrade is waiting for another open tab. Close the other tab and retry.'));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error('Parts procurement browser database could not open.'));
  });
}

export function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Parts procurement browser database request failed.'));
  });
}

export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Parts procurement transaction was rolled back.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Parts procurement transaction failed.'));
  });
}
