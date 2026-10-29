import type { CatalogueViewDefinition } from '../../utils/catalogueViews';
import { poTotals, type PartsPurchaseOrderDocument } from './partsPurchaseOrderDomain';

export type PoCatalogueRow = Omit<PartsPurchaseOrderDocument, 'lines'> & {
  totals: ReturnType<typeof poTotals>;
  sourceNumbers: string[];
  products: Array<{ code: string; name: string }>;
};
export type PoInsight = 'all' | 'open' | 'pending-receipt' | 'pending-invoice';
export const emptyPoFilters = { from: '', to: '', status: '', supplier: '', creationMode: '', source: '', product: '', department: '', receipt: '', invoice: '', delivery: '', branch: '', buyer: '', currency: '' };
export type PoFilters = typeof emptyPoFilters;
export interface PoCatalogueQuery {
  search: string;
  filters: PoFilters;
  insight: PoInsight;
  view: CatalogueViewDefinition;
  views: CatalogueViewDefinition[];
  currentUser: string;
  sort: { key: string; direction: 'asc' | 'desc' };
  today: string;
}

export function projectPo(document: PartsPurchaseOrderDocument): PoCatalogueRow {
  const { lines, ...header } = document;
  const active = lines.filter((line) => !line.deleted);
  return { ...header, totals: poTotals(document), sourceNumbers: [...new Set(active.flatMap((line) => line.source ? [line.source.documentNumber] : []))], products: active.map((line) => ({ code: line.productCode, name: line.productName })) };
}

export function matchesPoView(row: PoCatalogueRow, view: CatalogueViewDefinition, user: string, today: string) {
  const criteria = view.criteria;
  const week = new Date(`${today}T00:00:00`);
  week.setDate(week.getDate() - (week.getDay() + 6) % 7);
  const startOfWeek = `${week.getFullYear()}-${String(week.getMonth() + 1).padStart(2, '0')}-${String(week.getDate()).padStart(2, '0')}`;
  return (!criteria.statuses.length || criteria.statuses.includes(row.status))
    && (!criteria.priorities.length || criteria.priorities.includes(row.priority))
    && (!criteria.suppliers.length || criteria.suppliers.includes(row.supplierId))
    && (!criteria.branches.length || criteria.branches.includes(row.branchName))
    && (criteria.ownerScope === 'all' || row.buyerName === (criteria.ownerScope === 'me' ? user : criteria.ownerName))
    && (criteria.datePreset === 'all' || criteria.datePreset === 'today' && row.documentDate === today
      || criteria.datePreset === 'this-month' && row.documentDate.slice(0, 7) === today.slice(0, 7)
      || criteria.datePreset === 'this-week' && row.documentDate >= startOfWeek && row.documentDate <= today);
}

export function filterPoRows(rows: PoCatalogueRow[], query: PoCatalogueQuery) {
  const f = query.filters;
  const search = query.search.trim().toLowerCase();
  return rows.filter((row) => matchesPoView(row, query.view, query.currentUser, query.today)
    && (!f.from || row.documentDate >= f.from) && (!f.to || row.documentDate <= f.to)
    && (!f.status || row.status === f.status) && (!f.supplier || row.supplierId === f.supplier)
    && (!f.creationMode || row.creationMode === f.creationMode)
    && (!f.source || row.sourceNumbers.some((value) => value.toLowerCase().includes(f.source.toLowerCase())))
    && (!f.product || row.products.some((product) => `${product.code} ${product.name}`.toLowerCase().includes(f.product.toLowerCase())))
    && (!f.department || row.department === f.department) && (!f.receipt || row.receiptProgress === f.receipt)
    && (!f.invoice || row.invoiceProgress === f.invoice) && (!f.delivery || row.deliveryLocation === f.delivery)
    && (!f.branch || row.branchName === f.branch) && (!f.buyer || row.buyerName === f.buyer) && (!f.currency || row.currency === f.currency)
    && (!search || [row.number, row.supplierSnapshot.name, row.buyerName, row.referenceNumber, row.department, row.branchName, ...row.sourceNumbers, ...row.products.flatMap((product) => [product.code, product.name])].some((value) => value.toLowerCase().includes(search))));
}

export function queryPoRows(rows: PoCatalogueRow[], query: PoCatalogueQuery) {
  const scoped = filterPoRows(rows, query);
  const counts = { all: scoped.length, open: scoped.filter((row) => row.status === 'Open').length, 'pending-receipt': scoped.filter((row) => Number(row.totals.pendingReceipt) > 0).length, 'pending-invoice': scoped.filter((row) => Number(row.totals.pendingInvoice) > 0).length };
  const filtered = scoped.filter((row) => query.insight === 'all' || query.insight === 'open' && row.status === 'Open' || query.insight === 'pending-receipt' && Number(row.totals.pendingReceipt) > 0 || query.insight === 'pending-invoice' && Number(row.totals.pendingInvoice) > 0);
  const value = (row: PoCatalogueRow): string | number => {
    const key = query.sort.key;
    if (key in row.totals) return Number(row.totals[key as keyof typeof row.totals]);
    return key === 'supplier' ? row.supplierSnapshot.name : key === 'source' ? row.sourceNumbers.join(', ') : key === 'buyer' ? row.buyerName : key === 'branch' ? row.branchName : key === 'organisation' ? row.organisationName : String(row[key as keyof PoCatalogueRow] ?? '');
  };
  filtered.sort((a, b) => {
    const left = value(a), right = value(b);
    const order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true });
    return order * (query.sort.direction === 'asc' ? 1 : -1) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id);
  });
  const distinct = (field: 'branchName' | 'buyerName' | 'currency') => [...new Set(rows.map((row) => row[field]))].sort();
  return { items: filtered, total: filtered.length, accessibleCount: rows.length, counts,
    viewCounts: Object.fromEntries(query.views.map((view) => [view.id, rows.filter((row) => matchesPoView(row, view, query.currentUser, query.today)).length])),
    branches: distinct('branchName'), buyers: distinct('buyerName'), currencies: distinct('currency') };
}

export function poFilterDateError(filters: PoFilters) {
  return filters.from && filters.to && filters.from > filters.to ? 'Document Date From must be on or before Document Date To.' : '';
}
