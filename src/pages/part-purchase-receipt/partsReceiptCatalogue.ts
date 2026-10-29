import { receiptTotals, type ReceiptRecord } from './partsReceiptDomain';
export const emptyReceiptFilters = { receiptFrom: '', receiptTo: '', documentFrom: '', documentTo: '', status: '', mode: '', branch: '', supplier: '', po: '', location: '', product: '', createdBy: '', stock: '', linked: '' };
export type ReceiptFilters = typeof emptyReceiptFilters;
export function receiptFilterError(filters: ReceiptFilters) { return filters.receiptFrom && filters.receiptTo && filters.receiptFrom > filters.receiptTo || filters.documentFrom && filters.documentTo && filters.documentFrom > filters.documentTo ? 'From date cannot be after To date.' : ''; }
export type ReceiptSortKey = 'number' | 'receiptDate' | 'documentDate' | 'status' | 'creationMode' | 'organisation' | 'branch' | 'supplier' | 'po' | 'location' | 'received' | 'damage' | 'shortage' | 'excess' | 'stock' | 'createdBy' | 'createdAt' | 'updatedBy' | 'updatedAt' | 'invoiceNumber' | 'invoiceDate' | 'challan' | 'transporter' | 'vehicle' | 'attachment';
export const receiptCatalogueColumns: Array<[ReceiptSortKey, string]> = [['number', 'Receipt Number'], ['receiptDate', 'Receipt Date'], ['documentDate', 'Document Date'], ['status', 'Document Status'], ['creationMode', 'Creation Mode'], ['organisation', 'Organisation'], ['branch', 'Branch'], ['supplier', 'Supplier'], ['po', 'Source Purchase Orders'], ['location', 'Receiving Location'], ['received', 'Total Received Qty'], ['damage', 'Total Damage Qty'], ['shortage', 'Total Shortage Qty'], ['excess', 'Total Excess Qty'], ['stock', 'Stock Reference Status'], ['createdBy', 'Created By'], ['createdAt', 'Created Date-Time'], ['updatedBy', 'Last Updated By'], ['updatedAt', 'Last Updated Date-Time'], ['invoiceNumber', 'Supplier Invoice Number'], ['invoiceDate', 'Supplier Invoice Date'], ['challan', 'Supplier Challan Number'], ['transporter', 'Transporter'], ['vehicle', 'Vehicle Number'], ['attachment', 'Attachment']];
export function receiptCatalogueValue(record: ReceiptRecord, key: ReceiptSortKey): string {
  const input = record.input; const totals = receiptTotals(input.lines);
  switch (key) {
    case 'receiptDate': return input.receiptDate;
    case 'creationMode': return input.creationMode;
    case 'supplier': return input.supplierSnapshot?.name ?? input.supplierId;
    case 'po': return [...new Set(input.lines.flatMap((line) => line.source ? [line.source.number] : []))].join(', ') || 'Direct';
    case 'location': return input.location;
    case 'received': return totals.received;
    case 'damage': return totals.damage;
    case 'stock': return record.postingStatus;
    case 'invoiceNumber': return input.supplierInvoiceNumber || '—';
    case 'invoiceDate': return input.supplierInvoiceDate || '—';
    case 'challan': return input.challan || '—';
    case 'transporter': return input.transporter || '—';
    case 'vehicle': return input.vehicle || '—';
    case 'attachment': case 'shortage': case 'excess': return 'Unavailable';
    default: return String(record[key]);
  }
}
export function queryReceiptCatalogue(records: ReceiptRecord[], search: string, filters: ReceiptFilters, insight: string | null, sort: { key: ReceiptSortKey; direction: 'asc' | 'desc' }) {
  const term = search.trim().toLowerCase();
  return records.filter((record) => {
    const input = record.input;
    const includes = (value: string, query: string) => !query || value.toLowerCase().includes(query.toLowerCase());
    return (!term || [record.number, input.supplierSnapshot?.name ?? '', input.supplierId, receiptCatalogueValue(record, 'po'), input.challan, input.supplierInvoiceNumber, input.vehicle, input.transporter, record.branch, ...input.lines.flatMap((line) => [line.productCode, line.productName])].some((value) => value.toLowerCase().includes(term)))
      && (!filters.receiptFrom || input.receiptDate >= filters.receiptFrom) && (!filters.receiptTo || input.receiptDate <= filters.receiptTo) && (!filters.documentFrom || record.documentDate >= filters.documentFrom) && (!filters.documentTo || record.documentDate <= filters.documentTo)
      && (!filters.status || record.status === filters.status) && (!filters.mode || input.creationMode === filters.mode) && includes(record.branch, filters.branch) && (!filters.supplier || input.supplierId === filters.supplier) && includes(receiptCatalogueValue(record, 'po'), filters.po) && (!filters.location || input.location === filters.location) && includes(record.createdBy, filters.createdBy) && includes(record.postingStatus, filters.stock)
      && (!filters.product || input.lines.some((line) => includes(`${line.productCode} ${line.productName}`, filters.product)))
      && (!filters.linked || (filters.linked === 'invoice' ? input.lines.some((line) => line.evidence?.invoiceReference) : input.lines.some((line) => line.evidence?.returnReference || line.evidence?.returnRequestReference)))
      && (!insight || insight === 'all' || insight === 'saved' && record.status === 'Saved' || insight === 'po' && input.creationMode === 'Purchase Order-based' || insight === 'direct' && input.creationMode === 'Direct');
  }).sort((a, b) => {
    const av = receiptCatalogueValue(a, sort.key); const bv = receiptCatalogueValue(b, sort.key);
    const result = ['received', 'damage'].includes(sort.key) ? Number(av) - Number(bv) : av.localeCompare(bv, undefined, { numeric: true });
    return result * (sort.direction === 'asc' ? 1 : -1) || b.createdAt.localeCompare(a.createdAt);
  });
}
