import { decimalCompare } from './partsInvoiceCalculation';
import type { InvoiceRecord } from './partsInvoiceTypes';
export const emptyInvoiceFilters = { documentFrom: '', documentTo: '', invoiceFrom: '', invoiceTo: '', supplier: '', supplierInvoice: '', branch: '', businessUnit: '', sourceType: '', sourceReference: '', payment: '', createdBy: '' };
export type InvoiceFilters = typeof emptyInvoiceFilters;
export type InvoiceSortKey = 'number' | 'documentDate' | 'invoiceDate' | 'supplier' | 'supplierInvoice' | 'supplierInvoiceDate' | 'branch' | 'businessUnit' | 'sourceType' | 'sourceReference' | 'status' | 'payment' | 'total' | 'tax' | 'currency' | 'createdBy' | 'createdAt';
export const invoiceCatalogueColumns: Array<[InvoiceSortKey, string]> = [['number', 'Invoice Number'], ['documentDate', 'Document Date'], ['invoiceDate', 'Invoice Date'], ['supplier', 'Supplier'], ['supplierInvoice', 'Supplier Invoice Number'], ['supplierInvoiceDate', 'Supplier Invoice Date'], ['businessUnit', 'Business Unit'], ['branch', 'Branch'], ['sourceType', 'Source Type'], ['sourceReference', 'Source References'], ['status', 'Document Status'], ['payment', 'Payment Status'], ['total', 'Grand Total'], ['tax', 'Tax'], ['currency', 'Currency'], ['createdBy', 'Created By'], ['createdAt', 'Created At']];
export function invoiceCatalogueValue(record: InvoiceRecord, key: InvoiceSortKey): string {
  switch (key) {
    case 'invoiceDate': return record.input.invoiceDate;
    case 'supplier': return record.supplier.name;
    case 'supplierInvoice': return record.input.supplierInvoiceNumber;
    case 'supplierInvoiceDate': return record.input.supplierInvoiceDate;
    case 'sourceType': return record.input.sourceType;
    case 'sourceReference': return [...new Set(record.input.lines.flatMap((line) => line.source ? [line.source.document.number] : []))].join(', ') || 'Direct';
    case 'payment': return record.paymentStatus;
    case 'total': return record.amounts.total;
    case 'tax': return record.amounts.tax;
    case 'currency': return record.amounts.currency;
    default: return String(record[key]);
  }
}
export function invoiceFilterError(filters: InvoiceFilters) { return filters.documentFrom && filters.documentTo && filters.documentFrom > filters.documentTo || filters.invoiceFrom && filters.invoiceTo && filters.invoiceFrom > filters.invoiceTo ? 'From date cannot be later than To date.' : ''; }
export function queryInvoiceCatalogue(records: InvoiceRecord[], search: string, filters: InvoiceFilters, insight: string | null, sort: { key: InvoiceSortKey; direction: 'asc' | 'desc' }) {
  const contains = (value: string, term: string) => !term || value.toLowerCase().includes(term.trim().toLowerCase());
  return records.filter((record) => record.status === 'Invoiced' && (!search.trim() || [record.number, record.input.supplierInvoiceNumber, invoiceCatalogueValue(record, 'sourceReference'), record.supplier.name].some((value) => contains(value, search)))
    && (!filters.documentFrom || record.documentDate >= filters.documentFrom) && (!filters.documentTo || record.documentDate <= filters.documentTo) && (!filters.invoiceFrom || record.input.invoiceDate >= filters.invoiceFrom) && (!filters.invoiceTo || record.input.invoiceDate <= filters.invoiceTo)
    && (!filters.supplier || record.supplier.id === filters.supplier) && contains(record.input.supplierInvoiceNumber, filters.supplierInvoice) && contains(record.branch, filters.branch) && contains(record.businessUnit, filters.businessUnit) && (!filters.sourceType || record.input.sourceType === filters.sourceType) && contains(invoiceCatalogueValue(record, 'sourceReference'), filters.sourceReference) && (!filters.payment || record.paymentStatus === filters.payment) && contains(record.createdBy, filters.createdBy)
    && (!insight || insight === 'all' || record.input.sourceType === insight))
    .sort((left, right) => { const a = invoiceCatalogueValue(left, sort.key); const b = invoiceCatalogueValue(right, sort.key); const value = ['total', 'tax'].includes(sort.key) ? decimalCompare(a, b) ?? 0 : a.localeCompare(b, undefined, { numeric: true }); return value * (sort.direction === 'asc' ? 1 : -1) || right.createdAt.localeCompare(left.createdAt); });
}
