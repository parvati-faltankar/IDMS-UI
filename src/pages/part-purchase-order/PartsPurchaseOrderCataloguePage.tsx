import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Columns3, Eye, FileText, Filter, LayoutGrid, List, PencilLine, Plus, RefreshCw, XCircle } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import CatalogueInsightCards from '../../components/common/CatalogueInsightCards';
import CatalogueSplitViewShell from '../../components/common/CatalogueSplitViewShell';
import CatalogueViewConfigurator from '../../components/common/CatalogueViewConfigurator';
import CommonDataGrid from '../../components/common/CommonDataGrid';
import DataGridRowActionMenu, { type DataGridRowActionMenuItem } from '../../components/common/DataGridRowActionMenu';
import EnterpriseFilterDialog from '../../components/common/EnterpriseFilterDialog';
import StatusBadge from '../../components/common/StatusBadge';
import { FormField, Input, Select } from '../../components/common/FormControls';
import type { DataGridColumn } from '../../components/common/dataGridTypes';
import type { CatalogueDisplayField } from '../../components/common/CatalogueFieldDisplaySettings';
import type { SortState } from '../../utils/sortState';
import { formatDate } from '../../utils/dateFormat';
import { createCustomCatalogueView, createEmptyCatalogueViewCriteria, loadCatalogueViewState, loadCustomCatalogueViews, resolveCatalogueViewId, saveCustomCatalogueViews, setLastSelectedCatalogueViewId, setPinnedCatalogueViewId, updateCustomCatalogueView, type CatalogueViewDefinition, type EditableCatalogueViewDefinition } from '../../utils/catalogueViews';
import { businessDate } from '../parts-purchase-requisition-1/partsDomain';
import { partsPurchaseOrderContext as context, poTotals, type PartsPurchaseOrderDocument } from './partsPurchaseOrderDomain';
import { getPartsPurchaseOrderSources } from './partsPurchaseOrderSources';
import { PARTS_PO_UPDATED_EVENT, partsPurchaseOrderRepository } from './partsPurchaseOrderRepository';
import { emptyPoFilters, poFilterDateError, type PoCatalogueRow, type PoFilters, type PoInsight } from './partsPurchaseOrderCatalogue';
import { partsPurchaseOrderHolds, policyAvailable } from './partsPurchaseOrderPolicy';
import './partsPurchaseOrder.css';

type ViewMode = 'list' | 'grid' | 'split';
const LIST_ROUTE = '/part-purchase-order';
const ENTITY = 'part-purchase-order';
const systemViews: CatalogueViewDefinition[] = [
  { id: 'all', name: 'Part Purchase Order', kind: 'system', entityKey: ENTITY, criteria: createEmptyCatalogueViewCriteria(), sort: { key: 'documentDate', direction: 'desc' } },
  { id: 'mine', name: 'My Purchase Orders', kind: 'system', entityKey: ENTITY, criteria: { ...createEmptyCatalogueViewCriteria(), ownerScope: 'me' }, sort: { key: 'updatedAt', direction: 'desc' } },
  { id: 'open', name: 'Open Purchase Orders', kind: 'system', entityKey: ENTITY, criteria: { ...createEmptyCatalogueViewCriteria(), statuses: ['Open'] }, sort: { key: 'documentDate', direction: 'desc' } },
];
const money = (value: string, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(value));
const date = (value: string) => value ? formatDate(`${value.slice(0, 10)}T00:00:00`) : '—';
const can = (action: typeof context.grants[number]) => context.published && context.grants.includes(action);
const lookupOptions = (values: string[]) => [{ value: '', label: 'All' }, ...values.map((value) => ({ value, label: value }))];

export default function PartsPurchaseOrderCataloguePage() {
  const navigate = useNavigate();
  const sources = useMemo(getPartsPurchaseOrderSources, []);
  const [result, setResult] = useState<Awaited<ReturnType<typeof partsPurchaseOrderRepository.query>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>(() => { const saved = localStorage.getItem('parts-po:catalogue-view'); return saved === 'grid' || saved === 'split' ? saved : 'list'; });
  const [insight, setInsight] = useState<PoInsight>('all');
  const [filters, setFilters] = useState<PoFilters>({ ...emptyPoFilters });
  const [draft, setDraft] = useState<PoFilters>({ ...emptyPoFilters });
  const [filterOpen, setFilterOpen] = useState(false);
  const [configuratorOpen, setConfiguratorOpen] = useState(false);
  const [customViews, setCustomViews] = useState(() => loadCustomCatalogueViews(ENTITY));
  const [viewState, setViewState] = useState(() => loadCatalogueViewState(ENTITY));
  const [sort, setSort] = useState<SortState<string>>(null);
  const [refresh, setRefresh] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<PartsPurchaseOrderDocument | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [splitFields, setSplitFields] = useState(['number', 'supplier', 'status', 'total']);
  const views = useMemo(() => [...systemViews, ...customViews], [customViews]);
  const activeViewId = resolveCatalogueViewId(views, viewState, 'all');
  const activeView = views.find((view) => view.id === activeViewId) ?? systemViews[0];
  const effectiveSort = sort ?? activeView.sort ?? systemViews[0].sort!;
  const ready = policyAvailable(sources.policy);
  const canCreate = can('create') && ready && (sources.policy.prSelection === 'Required' ? can('source-pr') : sources.policy.prSelection === 'Not Allowed' ? can('create-direct') : can('source-pr') || can('create-direct'));

  useEffect(() => {
    const listener = () => setRefresh((value) => value + 1);
    window.addEventListener(PARTS_PO_UPDATED_EVENT, listener);
    return () => window.removeEventListener(PARTS_PO_UPDATED_EVENT, listener);
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    void partsPurchaseOrderRepository.query(context, sources, { search, filters, insight, view: activeView, views, currentUser: context.userName, sort: effectiveSort, today: businessDate(new Date().toISOString()) })
      .then((value) => { if (active) setResult(value); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Purchase Orders could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, filters, insight, activeView, views, effectiveSort, refresh, sources]);
  const rows = result?.items ?? [];
  const activeRow = rows.find((row) => row.id === selectedId) ?? rows[0] ?? null;
  useEffect(() => {
    let active = true;
    setSelected(null); setPreviewError('');
    if (viewMode !== 'split' || !activeRow) return;
    void partsPurchaseOrderRepository.get(context, activeRow.id).then((document) => { if (active) { setSelected(document); if (!document) setPreviewError('This Purchase Order is no longer available.'); } }).catch((reason: unknown) => { if (active) setPreviewError(reason instanceof Error ? reason.message : 'Preview could not be loaded.'); });
    return () => { active = false; };
  }, [activeRow?.id, viewMode, refresh, result]);

  const route = (id: string, mode: 'view' | 'edit') => `${LIST_ROUTE}/new?id=${encodeURIComponent(id)}&mode=${mode}`;
  const actions = (row: PoCatalogueRow): DataGridRowActionMenuItem[] => [
    { id: 'view', label: 'View', icon: <Eye size={15} />, onSelect: () => navigate(route(row.id, 'view')) },
    ...(can('edit') ? [{ id: 'edit', label: row.status === 'Open' ? 'Edit' : 'Edit unavailable in this status', icon: <PencilLine size={15} />, disabled: row.status !== 'Open', onSelect: () => navigate(route(row.id, 'edit')) }] : []),
    ...(can('cancel') ? [{ id: 'cancel', label: 'Cancel — awaiting quantity verification', icon: <Ban size={15} />, disabled: true, onSelect: () => undefined }] : []),
    ...(can('close') ? [{ id: 'close', label: 'Manual Close — awaiting quantity verification', icon: <XCircle size={15} />, disabled: true, onSelect: () => undefined }] : []),
    ...(can('history') ? [{ id: 'history', label: 'History', onSelect: () => navigate(`${route(row.id, 'view')}&tab=history`) }] : []),
    ...(can('print') || can('export') ? [{ id: 'output', label: 'Output — configuration required', disabled: true, onSelect: () => undefined }] : []),
  ];
  const textColumn = (id: string, label: string, value: (row: PoCatalogueRow) => string): DataGridColumn<PoCatalogueRow> => ({ id, label, getValue: value, renderCell: (row) => value(row) || '—' });
  const columns: DataGridColumn<PoCatalogueRow>[] = [
    { id: 'number', label: 'Document Number', locked: true, defaultPin: 'left', width: 190, getValue: (row) => row.number, renderCell: (row) => <button type="button" className="catalogue-table__document-link" onClick={() => navigate(route(row.id, 'view'))}>{row.number}</button> },
    { id: 'documentDate', label: 'Document Date', type: 'date', getValue: (row) => row.documentDate, renderCell: (row) => date(row.documentDate) },
    { id: 'status', label: 'Status', type: 'enum', getValue: (row) => row.status, renderCell: (row) => <StatusBadge kind="parts-purchase-order-status" value={row.status} /> },
    textColumn('supplier', 'Supplier', (row) => row.supplierSnapshot.name), textColumn('creationMode', 'Creation Mode', (row) => row.creationMode), textColumn('source', 'Source PR', (row) => row.sourceNumbers.join(', ') || 'Direct'),
    textColumn('organisation', 'Organisation', (row) => row.organisationName), textColumn('branch', 'Branch', (row) => row.branchName), textColumn('buyer', 'Buyer', (row) => row.buyerName), textColumn('currency', 'Currency', (row) => row.currency),
    ...(['ordered', 'received', 'pendingReceipt', 'invoiced', 'pendingInvoice', 'grandTotal'] as const).map((key): DataGridColumn<PoCatalogueRow> => ({ id: key, label: ({ ordered: 'Total Ordered', received: 'Received', pendingReceipt: 'Pending Receipt', invoiced: 'Invoiced', pendingInvoice: 'Pending Invoice', grandTotal: 'Grand Total' })[key], type: 'number', getValue: (row) => Number(row.totals[key]), renderCell: (row) => key === 'grandTotal' ? money(row.totals[key], row.currency) : row.totals[key] })),
    ...(['receiptProgress', 'invoiceProgress'] as const).map((key): DataGridColumn<PoCatalogueRow> => ({ id: key, label: key === 'receiptProgress' ? 'Receipt Progress' : 'Invoice Progress', getValue: (row) => row[key], renderCell: (row) => <StatusBadge kind="parts-purchase-order-status" value={row[key]} /> })),
    textColumn('department', 'Department', (row) => row.department), textColumn('priority', 'Priority', (row) => row.priority), textColumn('paymentTerm', 'Payment Term', (row) => row.paymentTerm), textColumn('deliveryLocation', 'Delivery Location', (row) => row.deliveryLocation), textColumn('transporter', 'Transporter', (row) => row.transporter), textColumn('insuranceProvider', 'Insurance Provider', (row) => row.insuranceProvider), textColumn('cancelReason', 'Cancel Reason', (row) => row.cancelReason ?? ''),
    { id: 'updatedAt', label: 'Last Updated', type: 'date', getValue: (row) => row.updatedAt, renderCell: (row) => date(row.updatedAt) },
    { id: 'actions', label: 'Actions', type: 'actions', locked: true, defaultPin: 'right', renderCell: (row) => <DataGridRowActionMenu triggerLabel={`Actions for ${row.number}`} menuLabel={`${row.number} actions`} actions={actions(row)} /> },
  ];
  const fields: CatalogueDisplayField<PoCatalogueRow>[] = [
    { id: 'number', label: 'Document', render: (row) => row.number }, { id: 'supplier', label: 'Supplier', render: (row) => row.supplierSnapshot.name },
    { id: 'status', label: 'Status', render: (row) => <StatusBadge kind="parts-purchase-order-status" value={row.status} /> }, { id: 'total', label: 'Grand Total', render: (row) => money(row.totals.grandTotal, row.currency) },
    { id: 'source', label: 'Source PR', render: (row) => row.sourceNumbers.join(', ') || 'Direct' }, { id: 'pendingReceipt', label: 'Pending Receipt', render: (row) => row.totals.pendingReceipt }, { id: 'pendingInvoice', label: 'Pending Invoice', render: (row) => row.totals.pendingInvoice },
  ];
  const saveView = (draftView: EditableCatalogueViewDefinition, settings: { viewId?: string; pinAsDefault: boolean }) => {
    const existing = customViews.find((view) => view.id === settings.viewId);
    const saved = existing ? updateCustomCatalogueView(existing, draftView) : createCustomCatalogueView(ENTITY, draftView);
    const next = existing ? customViews.map((view) => view.id === existing.id ? saved : view) : [...customViews, saved];
    setCustomViews(next); saveCustomCatalogueViews(ENTITY, next);
    const nextState = setLastSelectedCatalogueViewId(ENTITY, saved.id);
    setViewState(settings.pinAsDefault ? setPinnedCatalogueViewId(ENTITY, saved.id) : nextState); setSort(saved.sort);
    return saved.id;
  };
  const clear = () => { setSearch(''); setFilters({ ...emptyPoFilters }); setInsight('all'); };
  const count = result?.counts;
  const insightItems = [
    { key: 'all', label: 'All', value: String(count?.all ?? 0), support: 'Visible purchase orders', tone: 'primary' as const },
    { key: 'open', label: 'Open', value: String(count?.open ?? 0), support: 'Active commitments', tone: 'success' as const },
    { key: 'pending-receipt', label: 'Pending Receipt', value: String(count?.['pending-receipt'] ?? 0), support: 'Awaiting goods', tone: 'warning' as const },
    { key: 'pending-invoice', label: 'Pending Invoice', value: String(count?.['pending-invoice'] ?? 0), support: 'Awaiting invoice', tone: 'accent' as const },
  ].map((item) => ({ ...item, progress: count?.all ? Number(item.value) / count.all * 100 : 0 }));
  const filterField = (field: keyof PoFilters, label: string, values?: string[], type = 'text') => <FormField key={field} label={label}>{values ? <Select aria-label={label} value={draft[field]} options={lookupOptions(values)} onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))} /> : <Input aria-label={label} type={type} value={draft[field]} onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))} />}</FormField>;
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const mobileCreate = canCreate ? <div className="purchase-requisition-mobile-cta"><button type="button" className="purchase-requisition-mobile-cta__button" onClick={() => navigate(`${LIST_ROUTE}/new`)}><Plus size={18} />New Part Purchase Order</button></div> : undefined;

  return <AppShell activeLeaf="part-purchase-order" bottomBar={mobileCreate}>
    <TransactionCatalogueHeader viewSelector={{ items: views.map((view) => ({ id: view.id, name: view.name, kind: view.kind, count: result?.viewCounts[view.id] ?? 0, isPinned: viewState.pinnedViewId === view.id })), activeViewId, activeCount: result?.total ?? 0, onSelect: (viewId) => { setViewState(setLastSelectedCatalogueViewId(ENTITY, viewId)); setSort(null); }, onTogglePin: (viewId) => setViewState(setPinnedCatalogueViewId(ENTITY, viewState.pinnedViewId === viewId ? null : viewId)), onOpenConfigurator: () => setConfiguratorOpen(true) }} search={{ value: search, ariaLabel: 'Search Part Purchase Orders', placeholder: 'Search number, supplier, buyer or part', onChange: setSearch }} viewModes={[{ id: 'list', label: 'Table', description: 'Sortable table view', icon: List }, { id: 'grid', label: 'Cards', description: 'Purchase order card view', icon: LayoutGrid }, { id: 'split', label: 'Split View', description: 'List and preview view', icon: Columns3 }]} activeViewMode={viewMode} onViewModeChange={(value) => { setViewMode(value as ViewMode); localStorage.setItem('parts-po:catalogue-view', value); }} filter={{ ariaLabel: 'Filter Part Purchase Orders', label: 'Filters', activeCount: activeFilterCount, icon: Filter, onClick: () => { setDraft({ ...filters }); setFilterOpen(true); } }} primaryAction={canCreate ? { label: 'New', icon: Plus, hideOnMobile: true, moveToBottomBarOnCompact: true, onClick: () => navigate(`${LIST_ROUTE}/new`) } : undefined} />
    <div className="purchase-requisition-catalogue-content parts-pr-catalogue-content parts-po-page mx-auto flex w-full max-w-[1800px] flex-col gap-4 px-4 py-4">
      <div className="parts-po-context"><span>Local demonstration · commercial values and progress are sample data</span><button type="button" className="btn btn--ghost btn--sm" disabled={loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={14} />Refresh</button></div>
      {!ready && <div className="brand-message brand-message--error" role="alert">Parts Purchase Order creation requires published configuration.</div>}
      {!loading && !error && <CatalogueInsightCards items={insightItems} activeKey={insight} variant="enterprise" density="compact" ariaLabel="Part Purchase Order insights" maxVisibleItems={4} badgeLabel="" activeBadgeLabel="Applied" onSelect={(key) => setInsight((current) => current === key && key !== 'all' ? 'all' : key as PoInsight)} />}
      <section aria-label="Purchase Order catalogue">
        {loading && <div className="space-y-3" aria-live="polite" aria-label="Loading Part Purchase Orders">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-14 animate-pulse rounded bg-slate-100" />)}</div>}
        {!loading && error && <div className="parts-pr-state parts-pr-state--error" role="alert"><FileText size={28} /><h2>Purchase Orders could not be loaded</h2><p>{error}</p><button type="button" className="btn btn--outline" onClick={() => setRefresh((value) => value + 1)}>Retry</button></div>}
        {!loading && !error && !rows.length && <div className="parts-pr-state"><div className="parts-pr-state__icon"><FileText size={28} /></div><h2>No Part Purchase Orders found</h2><p>Adjust the selected view or filters, or create a new Purchase Order if you have permission.</p><div className="parts-pr-state__actions"><button type="button" className="btn btn--outline" onClick={clear}>Clear filters</button>{canCreate && <button type="button" className="btn btn--primary" onClick={() => navigate(`${LIST_ROUTE}/new`)}>Create New Purchase Order</button>}</div></div>}
        {!loading && !error && rows.length > 0 && viewMode === 'list' && <CommonDataGrid gridId="parts-po-catalogue" rows={rows} columns={columns} rowId={(row) => row.id} ariaLabel="Part Purchase Orders" sortState={effectiveSort} onSortChange={(key, direction) => setSort(direction ? { key, direction } : null)} initialBatchSize={20} batchSize={20} incrementalRenderingThreshold={20} chartTitle="Part Purchase Order" />}
        {!loading && !error && viewMode === 'grid' && <div className="catalogue-card-grid">{rows.map((row) => <article key={row.id} className="catalogue-card" aria-label={`Purchase order ${row.number}`}>
          <div className="catalogue-card__top"><div className="catalogue-card__identity"><button type="button" className="catalogue-card__number" onClick={() => navigate(route(row.id, 'view'))}>{row.number}</button><div className="catalogue-card__date">{date(row.documentDate)} · {row.creationMode}</div></div><div className="catalogue-card__top-actions"><StatusBadge kind="parts-purchase-order-status" value={row.status} /><DataGridRowActionMenu triggerLabel={`Actions for ${row.number}`} menuLabel={`${row.number} actions`} actions={actions(row)} /></div></div>
          <div className="catalogue-card__body"><div className="catalogue-card__info-grid">{[['Supplier', row.supplierSnapshot.name], ['Buyer / Branch', `${row.buyerName} / ${row.branchName}`], ['Source PR', row.sourceNumbers.join(', ') || 'Direct'], ['Pending Receipt', row.totals.pendingReceipt], ['Pending Invoice', row.totals.pendingInvoice], ['Grand Total', money(row.totals.grandTotal, row.currency)]].map(([label, value]) => <div key={label} className="parts-po-card-field"><span className="catalogue-card__label">{label}</span><span className="catalogue-card__value">{value}</span></div>)}</div></div>
          <div className="catalogue-card__footer"><span>{row.currency}</span><button type="button" className="catalogue-card__expand-toggle" onClick={() => navigate(route(row.id, 'view'))}>Open purchase order <Eye size={14} /></button></div>
        </article>)}</div>}
        {!loading && !error && rows.length > 0 && viewMode === 'split' && <CatalogueSplitViewShell rows={rows} fields={fields} selectedFieldIds={splitFields} onSelectedFieldIdsChange={setSplitFields} activeItemId={activeRow?.id ?? null} onSelectItem={setSelectedId} maxFields={5} listLabel="Part Purchase Orders">
          {previewError ? <div className="parts-pr-state" role="alert"><p>{previewError}</p><button type="button" className="btn btn--outline" onClick={() => setRefresh((value) => value + 1)}>Retry</button></div> : selected && activeRow ? <div className="parts-pr-split-preview">
            <div className="catalogue-split-view__preview-header"><div><button type="button" className="catalogue-split-view__number" onClick={() => navigate(route(selected.id, 'view'))}>{selected.number}</button><h2>Part Purchase Order</h2><div className="parts-pr-split-preview__badges"><StatusBadge kind="parts-purchase-order-status" value={selected.status} /></div></div><div className="catalogue-split-view__preview-actions"><button type="button" className="catalogue-split-view__icon-action" aria-label={`View ${selected.number}`} onClick={() => navigate(route(selected.id, 'view'))}><Eye size={15} /></button><DataGridRowActionMenu triggerLabel={`Actions for ${selected.number}`} menuLabel="Purchase Order actions" actions={actions(activeRow)} /></div></div>
            <div className="parts-pr-split-preview__body">
              <section className="parts-pr-preview-section"><h3>Overview</h3><dl className="parts-pr-preview-grid">{[['Document Date', date(selected.documentDate)], ['Buyer', selected.buyerName], ['Organisation', selected.organisationName], ['Branch', selected.branchName], ['Department', selected.department || '—'], ['Creation Mode', selected.creationMode], ['Source PR', activeRow.sourceNumbers.join(', ') || 'Direct'], ['Reference', selected.referenceNumber || '—']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
              <section className="parts-pr-preview-section"><h3>Supplier</h3><strong>{selected.supplierSnapshot.name}</strong><p>{selected.supplierSnapshot.address}</p><p>{selected.supplierSnapshot.contactName} · {selected.supplierSnapshot.contactNumber}</p><p>{selected.supplierSnapshot.email} · GSTIN {selected.supplierSnapshot.gstin}</p></section>
              <section className="parts-pr-preview-section"><h3>Commercial Summary</h3><dl className="parts-pr-preview-grid">{[['Ordered', activeRow.totals.ordered], ['Tax', money(activeRow.totals.tax, selected.currency)], ['Grand Total', money(activeRow.totals.grandTotal, selected.currency)], ['Currency', selected.currency]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
              <section className="parts-pr-preview-section"><h3>Receipt and Invoice Progress</h3><div className="parts-pr-split-preview__badges"><StatusBadge kind="parts-purchase-order-status" value={selected.receiptProgress} /><StatusBadge kind="parts-purchase-order-status" value={selected.invoiceProgress} /></div><p>Pending Receipt {poTotals(selected).pendingReceipt} · Pending Invoice {poTotals(selected).pendingInvoice}</p><p className="brand-page-subtitle">{partsPurchaseOrderHolds.downstream}</p></section>
              <section className="parts-pr-preview-section"><h3>Parts</h3><div className="parts-pr-preview-table-wrap"><table className="parts-pr-preview-table"><thead><tr><th>#</th><th>Part</th><th>Origin</th><th>UOM</th><th>Ordered</th><th>Amount</th></tr></thead><tbody>{selected.lines.filter((line) => !line.deleted).map((line) => <tr key={line.id}><td>{line.sequence}</td><td>{line.productName}<small>{line.productCode}</small></td><td>{line.source?.documentNumber ?? 'Manual'}</td><td>{line.uom}</td><td>{line.orderQty}</td><td>{money(line.lineAmount, selected.currency)}</td></tr>)}</tbody></table></div></section>
              <section className="parts-pr-preview-section"><h3>Remarks</h3><p>{selected.remarks || 'No remarks added.'}</p></section>
              {can('history') && <section className="parts-pr-preview-section"><h3>Audit Summary</h3><p>Created by {selected.createdBy} on {date(selected.createdAt)}</p><p>Updated by {selected.updatedBy} on {date(selected.updatedAt)}</p></section>}
            </div>
          </div> : <div className="catalogue-split-view__empty" role="status">Loading purchase order preview…</div>}
        </CatalogueSplitViewShell>}
      </section>
    </div>
    <EnterpriseFilterDialog isOpen={filterOpen} title="Filter Part Purchase Orders" subtitle="Refine the committed records visible in this catalogue." onClose={() => setFilterOpen(false)} isApplyDisabled={Boolean(poFilterDateError(draft))} onClearAll={() => { setDraft({ ...emptyPoFilters }); setFilters({ ...emptyPoFilters }); }} onApply={() => { if (!poFilterDateError(draft)) { setFilters({ ...draft }); setFilterOpen(false); } }} sections={[
      { id: 'document', label: 'Document and dates', badgeCount: [draft.from, draft.to, draft.status, draft.creationMode].filter(Boolean).length, render: () => <div className="space-y-4">{filterField('from', 'Document Date From', undefined, 'date')}{filterField('to', 'Document Date To', undefined, 'date')}{poFilterDateError(draft) && <p role="alert" className="field-helper">{poFilterDateError(draft)}</p>}{filterField('status', 'Status', ['Open', 'Expired', 'Cancelled', 'Closed'])}{filterField('creationMode', 'Creation Mode', ['Direct', 'Purchase Requisition-based'])}</div> },
      { id: 'scope', label: 'Organisation and people', badgeCount: [draft.branch, draft.buyer, draft.department].filter(Boolean).length, render: () => <div className="space-y-4"><FormField label="Organisation"><Input value={context.organisationName} readOnly /></FormField>{filterField('branch', 'Branch', result?.branches ?? [])}{filterField('buyer', 'Buyer', result?.buyers ?? [])}{filterField('department', 'Department', sources.departments.map((item) => item.value))}</div> },
      { id: 'source', label: 'Supplier and source', badgeCount: [draft.supplier, draft.source, draft.product].filter(Boolean).length, render: () => <div className="space-y-4"><FormField label="Supplier"><Select value={draft.supplier} options={[{ value: '', label: 'All suppliers' }, ...sources.suppliers.map((item) => ({ value: item.id, label: item.name }))]} onChange={(event) => setDraft((current) => ({ ...current, supplier: event.target.value }))} /></FormField>{filterField('source', 'Source PR Number')}{filterField('product', 'Part code or name')}</div> },
      { id: 'progress', label: 'Progress and delivery', badgeCount: [draft.receipt, draft.invoice, draft.delivery, draft.currency].filter(Boolean).length, render: () => <div className="space-y-4">{filterField('receipt', 'Receipt Progress', ['Not Received', 'Partially Received', 'Fully Received', 'Closed for Receipt'])}{filterField('invoice', 'Invoice Progress', ['Not Invoiced', 'Partially Invoiced', 'Fully Invoiced', 'Closed for Invoice'])}{filterField('delivery', 'Delivery Location', sources.locations.map((item) => item.value))}{filterField('currency', 'Currency', result?.currencies ?? [])}</div> },
    ]} />
    <CatalogueViewConfigurator isOpen={configuratorOpen} title="Part Purchase Order views" views={views} activeViewId={activeViewId} pinnedViewId={viewState.pinnedViewId} viewCounts={result?.viewCounts ?? {}} currentUserName={context.userName} requesterOptions={(result?.buyers ?? []).map((value) => ({ value, label: value }))} supplierOptions={sources.suppliers.map((item) => ({ value: item.id, label: item.name }))} branchOptions={(result?.branches ?? []).map((value) => ({ value, label: value }))} statusOptions={['Open', 'Expired', 'Cancelled', 'Closed'].map((value) => ({ value, label: value }))} priorityOptions={sources.priorities.map((value) => ({ value, label: value }))} sortOptions={['documentDate', 'updatedAt', 'number', 'supplier', 'grandTotal', 'pendingReceipt', 'pendingInvoice'].map((value) => ({ value, label: columns.find((column) => column.id === value)?.label ?? value }))} labels={{ ownerScope: 'Buyer scope', ownerAll: 'All buyers', ownerMine: 'My purchase orders', ownerSpecific: 'Specific buyer', ownerField: 'Buyer', ownerTag: 'Buyer' }} documentTypeLabel="Part Purchase Order" onClose={() => setConfiguratorOpen(false)} onSave={saveView} onDelete={(viewId) => { const next = customViews.filter((view) => view.id !== viewId); setCustomViews(next); saveCustomCatalogueViews(ENTITY, next); const state = setLastSelectedCatalogueViewId(ENTITY, 'all'); setViewState(viewState.pinnedViewId === viewId ? setPinnedCatalogueViewId(ENTITY, null) : state); }} onPin={(viewId) => setViewState(setPinnedCatalogueViewId(ENTITY, viewId))} />
  </AppShell>;
}
