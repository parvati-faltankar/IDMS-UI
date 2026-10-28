import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, Filter, LayoutGrid, List, PencilLine, Plus, Printer, Columns3 } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import CatalogueInsightCards from '../../components/common/CatalogueInsightCards';
import CatalogueSplitViewShell from '../../components/common/CatalogueSplitViewShell';
import CommonDataGrid, { escapeCsvCell } from '../../components/common/CommonDataGrid';
import DataGridRowActionMenu, { type DataGridRowActionMenuItem } from '../../components/common/DataGridRowActionMenu';
import EnterpriseFilterDialog from '../../components/common/EnterpriseFilterDialog';
import StatusBadge from '../../components/common/StatusBadge';
import { FormField, Input, Select } from '../../components/common/FormControls';
import type { DataGridColumn } from '../../components/common/dataGridTypes';
import type { CatalogueDisplayField } from '../../components/common/CatalogueFieldDisplaySettings';
import type { SortState } from '../../utils/sortState';
import { partsPurchaseOrderContext, poTotals, type PartsPurchaseOrderDocument } from './partsPurchaseOrderDomain';
import { getPartsPurchaseOrderSources } from './partsPurchaseOrderSources';
import { PARTS_PO_UPDATED_EVENT, partsPurchaseOrderRepository, poSourceNumbers } from './partsPurchaseOrderRepository';

type ViewMode = 'list' | 'grid' | 'split';
type Insight = 'all' | 'open' | 'pending-receipt' | 'pending-invoice';
type Filters = { from: string; to: string; status: string; supplier: string; creationMode: string; source: string; product: string; department: string; receipt: string; invoice: string; delivery: string };

const LIST_ROUTE = '/part-purchase-order';
const emptyFilters: Filters = { from: '', to: '', status: '', supplier: '', creationMode: '', source: '', product: '', department: '', receipt: '', invoice: '', delivery: '' };
const formatDate = (value: string) => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T00:00:00`)) : '—';
const money = (value: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value || 0));

export default function PartsPurchaseOrderCataloguePage() {
  const navigate = useNavigate();
  const sources = useMemo(getPartsPurchaseOrderSources, []);
  const [documents, setDocuments] = useState<PartsPurchaseOrderDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>(() => (localStorage.getItem('parts-po:catalogue-view') as ViewMode) || 'list');
  const [insight, setInsight] = useState<Insight>('all');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState<SortState<string>>({ key: 'documentDate', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [splitFields, setSplitFields] = useState(['number', 'supplier', 'status', 'total']);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setDocuments(await partsPurchaseOrderRepository.list(partsPurchaseOrderContext, sources)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Part Purchase Orders could not be loaded.'); }
    finally { setLoading(false); }
  }, [sources]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const listener = () => void load(); window.addEventListener(PARTS_PO_UPDATED_EVENT, listener); return () => window.removeEventListener(PARTS_PO_UPDATED_EVENT, listener); }, [load]);
  useEffect(() => { setPage(1); }, [search, filters, insight, sort]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const rows = documents.filter((document) => {
      const totals = poTotals(document);
      if (insight === 'open' && document.status !== 'Open') return false;
      if (insight === 'pending-receipt' && Number(totals.pendingReceipt) <= 0) return false;
      if (insight === 'pending-invoice' && Number(totals.pendingInvoice) <= 0) return false;
      if (filters.from && document.documentDate < filters.from) return false;
      if (filters.to && document.documentDate > filters.to) return false;
      if (filters.status && document.status !== filters.status) return false;
      if (filters.supplier && document.supplierSnapshot.id !== filters.supplier) return false;
      if (filters.creationMode && document.creationMode !== filters.creationMode) return false;
      if (filters.source && !poSourceNumbers(document).some((value) => value.toLowerCase().includes(filters.source.toLowerCase()))) return false;
      if (filters.product && !document.lines.some((line) => line.productCode === filters.product)) return false;
      if (filters.department && document.department !== filters.department) return false;
      if (filters.receipt && document.receiptProgress !== filters.receipt) return false;
      if (filters.invoice && document.invoiceProgress !== filters.invoice) return false;
      if (filters.delivery && document.deliveryLocation !== filters.delivery) return false;
      if (!term) return true;
      return [document.number, document.supplierSnapshot.name, document.buyerName, document.referenceNumber, document.department, document.branchName, ...poSourceNumbers(document), ...document.lines.flatMap((line) => [line.productCode, line.productName])].some((value) => value.toLowerCase().includes(term));
    });
    return [...rows].sort((left, right) => {
      const key = sort?.key ?? 'documentDate';
      const a = key === 'supplier' ? left.supplierSnapshot.name : key === 'grandTotal' ? Number(poTotals(left).grandTotal) : String((left as unknown as Record<string, unknown>)[key] ?? '');
      const b = key === 'supplier' ? right.supplierSnapshot.name : key === 'grandTotal' ? Number(poTotals(right).grandTotal) : String((right as unknown as Record<string, unknown>)[key] ?? '');
      return (a < b ? -1 : a > b ? 1 : 0) * (sort?.direction === 'asc' ? 1 : -1);
    });
  }, [documents, filters, insight, search, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);
  useEffect(() => { setSelectedId(pageRows[0]?.id ?? null); }, [safePage, pageSize, filtered.length]);
  const selected = pageRows.find((row) => row.id === selectedId) ?? null;

  const counts = useMemo(() => ({
    all: documents.length,
    open: documents.filter((row) => row.status === 'Open').length,
    receipt: documents.filter((row) => Number(poTotals(row).pendingReceipt) > 0).length,
    invoice: documents.filter((row) => Number(poTotals(row).pendingInvoice) > 0).length,
  }), [documents]);

  const actions = (document: PartsPurchaseOrderDocument): DataGridRowActionMenuItem[] => [
    { id: 'view', label: 'View', icon: <Eye size={15} />, onSelect: () => navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=view`) },
    { id: 'edit', label: 'Edit', icon: <PencilLine size={15} />, disabled: document.status !== 'Open', onSelect: () => navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=edit`) },
    { id: 'print', label: 'Print', icon: <Printer size={15} />, onSelect: () => navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=view&print=1`) },
  ];

  const columns: DataGridColumn<PartsPurchaseOrderDocument>[] = useMemo(() => [
    { id: 'number', label: 'Document Number', locked: true, defaultPin: 'left', renderCell: (row) => <button type="button" className="brand-link" onClick={() => navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(row.id)}&mode=view`)}>{row.number}</button>, getValue: (row) => row.number },
    { id: 'documentDate', label: 'Document Date', type: 'date', renderCell: (row) => formatDate(row.documentDate), getValue: (row) => row.documentDate },
    { id: 'supplier', label: 'Supplier', renderCell: (row) => row.supplierSnapshot.name, getValue: (row) => row.supplierSnapshot.name },
    { id: 'creationMode', label: 'Creation Mode', type: 'enum', renderCell: (row) => row.creationMode, getValue: (row) => row.creationMode },
    { id: 'source', label: 'Source PR', renderCell: (row) => poSourceNumbers(row).join(', ') || 'Direct', getValue: (row) => poSourceNumbers(row).join(', ') },
    { id: 'ordered', label: 'Total Ordered', type: 'number', renderCell: (row) => poTotals(row).ordered, getValue: (row) => Number(poTotals(row).ordered) },
    { id: 'pendingReceipt', label: 'Pending Receipt', type: 'number', renderCell: (row) => poTotals(row).pendingReceipt, getValue: (row) => Number(poTotals(row).pendingReceipt) },
    { id: 'pendingInvoice', label: 'Pending Invoice', type: 'number', renderCell: (row) => poTotals(row).pendingInvoice, getValue: (row) => Number(poTotals(row).pendingInvoice) },
    { id: 'grandTotal', label: 'Grand Total', type: 'number', renderCell: (row) => money(poTotals(row).grandTotal), getValue: (row) => Number(poTotals(row).grandTotal) },
    { id: 'status', label: 'Status', type: 'enum', renderCell: (row) => <StatusBadge kind="parts-purchase-order-status" value={row.status} />, getValue: (row) => row.status },
    { id: 'receiptProgress', label: 'Receipt Progress', renderCell: (row) => <StatusBadge kind="parts-purchase-order-status" value={row.receiptProgress} />, getValue: (row) => row.receiptProgress },
    { id: 'invoiceProgress', label: 'Invoice Progress', renderCell: (row) => <StatusBadge kind="parts-purchase-order-status" value={row.invoiceProgress} />, getValue: (row) => row.invoiceProgress },
    { id: 'updatedAt', label: 'Last Updated', type: 'date', renderCell: (row) => formatDate(row.updatedAt), getValue: (row) => row.updatedAt },
    { id: 'organisation', label: 'Organisation', hideable: true, renderCell: (row) => row.organisationName },
    { id: 'branch', label: 'Branch', hideable: true, renderCell: (row) => row.branchName },
    { id: 'buyer', label: 'Buyer', hideable: true, renderCell: (row) => row.buyerName },
    { id: 'actions', label: 'Actions', type: 'actions', locked: true, defaultPin: 'right', renderCell: (row) => <DataGridRowActionMenu triggerLabel={`Actions for ${row.number}`} menuLabel={`Actions for ${row.number}`} actions={actions(row)} /> },
  ], [navigate]);

  const splitDisplayFields: CatalogueDisplayField<PartsPurchaseOrderDocument>[] = [
    { id: 'number', label: 'Document', render: (row) => row.number },
    { id: 'supplier', label: 'Supplier', render: (row) => row.supplierSnapshot.name },
    { id: 'status', label: 'Status', render: (row) => row.status },
    { id: 'total', label: 'Grand Total', render: (row) => money(poTotals(row).grandTotal) },
    { id: 'source', label: 'Source PR', render: (row) => poSourceNumbers(row).join(', ') || 'Direct' },
  ];

  const exportCsv = () => {
    const header = ['Document Number', 'Document Date', 'Supplier', 'Creation Mode', 'Source PR', 'Ordered', 'Pending Receipt', 'Pending Invoice', 'Grand Total', 'Status', 'Receipt Progress', 'Invoice Progress'];
    const body = filtered.map((row) => { const total = poTotals(row); return [row.number, row.documentDate, row.supplierSnapshot.name, row.creationMode, poSourceNumbers(row).join('; '), total.ordered, total.pendingReceipt, total.pendingInvoice, total.grandTotal, row.status, row.receiptProgress, row.invoiceProgress]; });
    const blob = new Blob([[header, ...body].map((line) => line.map(escapeCsvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'part-purchase-orders.csv'; anchor.click(); URL.revokeObjectURL(url);
  };

  const pagination = filtered.length > 0 && <nav className="parts-po-pagination" aria-label="Part Purchase Order pages">
    <span>Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}</span>
    <div><label>Rows <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option>20</option><option>50</option><option>100</option></select></label><button type="button" className="btn btn--outline" disabled={safePage === 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {safePage} of {pageCount}</span><button type="button" className="btn btn--outline" disabled={safePage === pageCount} onClick={() => setPage((value) => value + 1)}>Next</button></div>
  </nav>;

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const mobileCreate = <button type="button" className="btn btn--primary" onClick={() => navigate(`${LIST_ROUTE}/new`)}><Plus size={16} /> New Purchase Order</button>;

  return <AppShell activeLeaf="part-purchase-order" bottomBar={mobileCreate}>
    <TransactionCatalogueHeader fallbackTitle="Part Purchase Order" count={filtered.length} search={{ value: search, ariaLabel: 'Search Part Purchase Orders', placeholder: 'Search document, supplier, source or product', onChange: setSearch }} viewModes={[{ id: 'list', label: 'List', description: 'List view', icon: List }, { id: 'grid', label: 'Grid', description: 'Grid view', icon: LayoutGrid }, { id: 'split', label: 'Split', description: 'Split view', icon: Columns3 }]} activeViewMode={viewMode} onViewModeChange={(value) => { const mode = value as ViewMode; setViewMode(mode); localStorage.setItem('parts-po:catalogue-view', mode); }} filter={{ ariaLabel: 'Filter Part Purchase Orders', label: 'Filters', activeCount: activeFilterCount, icon: Filter, onClick: () => { setDraftFilters(filters); setFilterOpen(true); } }} primaryAction={{ label: 'New Purchase Order', icon: Plus, onClick: () => navigate(`${LIST_ROUTE}/new`), moveToBottomBarOnCompact: true }} />
    <main className="purchase-requisition-catalogue-content parts-po-catalogue-content">
      <div className="parts-po-catalogue-tools"><button type="button" className="btn btn--outline btn--icon-left" onClick={exportCsv}><Download size={16} /> Export CSV</button></div>
      <CatalogueInsightCards ariaLabel="Part Purchase Order insights" activeKey={insight} onSelect={(key) => setInsight(key as Insight)} maxVisibleItems={4} badgeLabel="" activeBadgeLabel="Applied" items={[{ key: 'all', label: 'All', value: String(counts.all), support: 'All accessible orders', tone: 'primary' }, { key: 'open', label: 'Open', value: String(counts.open), support: 'Active commitments', tone: 'accent' }, { key: 'pending-receipt', label: 'Pending Receipt', value: String(counts.receipt), support: 'Awaiting goods', tone: 'warning' }, { key: 'pending-invoice', label: 'Pending Invoice', value: String(counts.invoice), support: 'Awaiting invoice', tone: 'neutral' }]} />
      {loading && <div className="catalogue-state"><p>Loading Part Purchase Orders…</p></div>}
      {!loading && error && <div className="catalogue-state"><h3>Part Purchase Orders could not be loaded</h3><p>{error}</p><button type="button" className="btn btn--primary" onClick={() => void load()}>Retry</button></div>}
      {!loading && !error && filtered.length === 0 && <div className="catalogue-state"><h3>No Part Purchase Orders found</h3><p>{documents.length ? 'Clear the search or filters to see available records.' : 'Create the first Part Purchase Order.'}</p>{documents.length > 0 && <button type="button" className="btn btn--outline" onClick={() => { setSearch(''); setFilters(emptyFilters); setInsight('all'); }}>Clear filters</button>}</div>}
      {!loading && !error && pageRows.length > 0 && viewMode === 'list' && <CommonDataGrid gridId="parts-po-catalogue" rows={pageRows} columns={columns} rowId={(row) => row.id} ariaLabel="Part Purchase Orders" sortState={sort} onSortChange={(key, direction) => setSort(direction ? { key, direction } : null)} initialBatchSize={101} batchSize={101} incrementalRenderingThreshold={101} showToolbar />}
      {!loading && !error && pageRows.length > 0 && viewMode === 'grid' && <div className="parts-po-card-grid">{pageRows.map((row) => { const total = poTotals(row); return <article key={row.id} className="parts-po-card"><header><button type="button" className="brand-link" onClick={() => navigate(`${LIST_ROUTE}/new?id=${row.id}&mode=view`)}>{row.number}</button><StatusBadge kind="parts-purchase-order-status" value={row.status} /></header><h3>{row.supplierSnapshot.name}</h3><p>{row.creationMode} · {formatDate(row.documentDate)}</p><dl><div><dt>Source PR</dt><dd>{poSourceNumbers(row).join(', ') || 'Direct'}</dd></div><div><dt>Pending Receipt</dt><dd>{total.pendingReceipt}</dd></div><div><dt>Pending Invoice</dt><dd>{total.pendingInvoice}</dd></div><div><dt>Grand Total</dt><dd>{money(total.grandTotal)}</dd></div></dl><DataGridRowActionMenu triggerLabel={`Actions for ${row.number}`} menuLabel={`Actions for ${row.number}`} actions={actions(row)} /></article>; })}</div>}
      {!loading && !error && pageRows.length > 0 && viewMode === 'split' && <CatalogueSplitViewShell rows={pageRows} fields={splitDisplayFields} selectedFieldIds={splitFields} onSelectedFieldIdsChange={setSplitFields} activeItemId={selectedId} onSelectItem={setSelectedId} maxFields={4} listLabel="Part Purchase Orders">{selected ? <section className="parts-po-preview"><header><div><h2>{selected.number}</h2><p>{selected.supplierSnapshot.name}</p></div><StatusBadge kind="parts-purchase-order-status" value={selected.status} /></header><div className="parts-po-preview__metrics"><span>Ordered <strong>{poTotals(selected).ordered}</strong></span><span>Pending Receipt <strong>{poTotals(selected).pendingReceipt}</strong></span><span>Pending Invoice <strong>{poTotals(selected).pendingInvoice}</strong></span><span>Grand Total <strong>{money(poTotals(selected).grandTotal)}</strong></span></div><h3>Lines</h3><ul>{selected.lines.filter((line) => !line.deleted).map((line) => <li key={line.id}>{line.productName} · {line.orderQty} {line.uom}</li>)}</ul><button type="button" className="btn btn--primary" onClick={() => navigate(`${LIST_ROUTE}/new?id=${selected.id}&mode=view`)}>View Purchase Order</button></section> : <div className="catalogue-state">Select an order to preview it.</div>}</CatalogueSplitViewShell>}
      {!loading && !error && pagination}
    </main>
    <EnterpriseFilterDialog isOpen={filterOpen} title="Filter Part Purchase Orders" subtitle="Filters apply to every catalogue view and CSV export." sections={[
      { id: 'document', label: 'Document', render: () => <div className="form-layout-section__fields" style={{ '--form-layout-columns': 2 } as React.CSSProperties}><FormField label="From"><Input type="date" value={draftFilters.from} onChange={(event) => setDraftFilters({ ...draftFilters, from: event.target.value })} /></FormField><FormField label="To"><Input type="date" value={draftFilters.to} onChange={(event) => setDraftFilters({ ...draftFilters, to: event.target.value })} /></FormField><FormField label="Status"><Select value={draftFilters.status} onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })}><option value="">All statuses</option>{['Open', 'Closed', 'Cancelled', 'Expired'].map((value) => <option key={value}>{value}</option>)}</Select></FormField><FormField label="Creation Mode"><Select value={draftFilters.creationMode} onChange={(event) => setDraftFilters({ ...draftFilters, creationMode: event.target.value })}><option value="">All modes</option><option>Direct</option><option>Purchase Requisition-based</option></Select></FormField></div> },
      { id: 'supplier', label: 'Supplier and Source', render: () => <div className="form-layout-section__fields" style={{ '--form-layout-columns': 2 } as React.CSSProperties}><FormField label="Supplier"><Select value={draftFilters.supplier} onChange={(event) => setDraftFilters({ ...draftFilters, supplier: event.target.value })}><option value="">All suppliers</option>{sources.suppliers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></FormField><FormField label="Source PR"><Input value={draftFilters.source} onChange={(event) => setDraftFilters({ ...draftFilters, source: event.target.value })} placeholder="Document number" /></FormField><FormField label="Product"><Select value={draftFilters.product} onChange={(event) => setDraftFilters({ ...draftFilters, product: event.target.value })}><option value="">All products</option>{sources.products.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</Select></FormField><FormField label="Department"><Select value={draftFilters.department} onChange={(event) => setDraftFilters({ ...draftFilters, department: event.target.value })}><option value="">All departments</option>{sources.departments.map((item) => <option key={item.value}>{item.label}</option>)}</Select></FormField></div> },
      { id: 'progress', label: 'Progress and Delivery', render: () => <div className="form-layout-section__fields" style={{ '--form-layout-columns': 2 } as React.CSSProperties}><FormField label="Receipt Progress"><Select value={draftFilters.receipt} onChange={(event) => setDraftFilters({ ...draftFilters, receipt: event.target.value })}><option value="">All receipt states</option>{['Not Received', 'Partially Received', 'Fully Received', 'Closed for Receipt'].map((value) => <option key={value}>{value}</option>)}</Select></FormField><FormField label="Invoice Progress"><Select value={draftFilters.invoice} onChange={(event) => setDraftFilters({ ...draftFilters, invoice: event.target.value })}><option value="">All invoice states</option>{['Not Invoiced', 'Partially Invoiced', 'Fully Invoiced', 'Closed for Invoice'].map((value) => <option key={value}>{value}</option>)}</Select></FormField><FormField label="Delivery Location"><Select value={draftFilters.delivery} onChange={(event) => setDraftFilters({ ...draftFilters, delivery: event.target.value })}><option value="">All locations</option>{sources.locations.map((item) => <option key={item.value}>{item.label}</option>)}</Select></FormField></div> },
    ]} onClose={() => setFilterOpen(false)} onClearAll={() => setDraftFilters(emptyFilters)} onApply={() => { setFilters(draftFilters); setFilterOpen(false); }} />
  </AppShell>;
}
