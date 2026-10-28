import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Columns3, Download, Eye, FileText, Filter, LayoutGrid, List, PencilLine, Plus, Printer, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import CommonDataGrid, { escapeCsvCell } from '../../components/common/CommonDataGrid';
import CatalogueSplitViewShell from '../../components/common/CatalogueSplitViewShell';
import CatalogueInsightCards from '../../components/common/CatalogueInsightCards';
import CatalogueViewConfigurator from '../../components/common/CatalogueViewConfigurator';
import DataGridRowActionMenu, { type DataGridRowActionMenuItem } from '../../components/common/DataGridRowActionMenu';
import EnterpriseFilterDialog from '../../components/common/EnterpriseFilterDialog';
import StatusBadge from '../../components/common/StatusBadge';
import { Input, Select, FormField } from '../../components/common/FormControls';
import type { DataGridColumn } from '../../components/common/dataGridTypes';
import type { CatalogueDisplayField } from '../../components/common/CatalogueFieldDisplaySettings';
import type { SortState } from '../../utils/sortState';
import {
  createCustomCatalogueView,
  createEmptyCatalogueViewCriteria,
  loadCatalogueViewState,
  loadCustomCatalogueViews,
  resolveCatalogueViewId,
  saveCustomCatalogueViews,
  setLastSelectedCatalogueViewId,
  setPinnedCatalogueViewId,
  updateCustomCatalogueView,
  type CatalogueViewDefinition,
  type EditableCatalogueViewDefinition,
} from '../../utils/catalogueViews';
import { demoContext, totals, type PartsAction, type PartsDocument, type PartsStatus } from './partsDomain';
import { PARTS_UPDATED_EVENT, partsRepository } from './partsRepository';

type Filters = {
  status: string;
  priority: string;
  product: string;
  from: string;
  to: string;
  pending: string;
  branch: string;
  department: string;
  requester: string;
  requirementFrom: string;
  requirementTo: string;
  validFrom: string;
  validTo: string;
  attachments: string;
};

type CatalogueMode = 'list' | 'grid' | 'split';
type InsightKey = 'all' | 'open' | 'partially-ordered' | 'pending';

const emptyFilters: Filters = {
  status: '', priority: '', product: '', from: '', to: '', pending: '', branch: '', department: '', requester: '',
  requirementFrom: '', requirementTo: '', validFrom: '', validTo: '', attachments: '',
};
const LIST_ROUTE = '/part-purchase-requisition-1';
const VIEW_ENTITY = 'part-purchase-requisition-1';
const VIEW_MODE_KEY = 'parts-pr-1:catalogue-view-mode';
const detailRoute = (document: PartsDocument, mode: 'view' | 'edit') => `${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=${mode}`;

const systemViews: CatalogueViewDefinition[] = [
  { id: 'all', name: 'Part Purchase Requisition', kind: 'system', entityKey: VIEW_ENTITY, criteria: createEmptyCatalogueViewCriteria(), sort: { key: 'documentDate', direction: 'desc' } },
  { id: 'mine', name: 'My Requisitions', kind: 'system', entityKey: VIEW_ENTITY, criteria: { ...createEmptyCatalogueViewCriteria(), ownerScope: 'me' }, sort: { key: 'updatedAt', direction: 'desc' } },
  { id: 'pending', name: 'Pending Demand', kind: 'system', entityKey: VIEW_ENTITY, criteria: { ...createEmptyCatalogueViewCriteria(), statuses: ['Open', 'Partially Ordered'] }, sort: { key: 'requirementDate', direction: 'asc' } },
];
const statusValues: PartsStatus[] = ['Open', 'Partially Ordered', 'Fully Ordered', 'Closed', 'Cancelled', 'Expired'];
const priorityValues = ['Low', 'Medium', 'High', 'Critical'] as const;

function formatDate(value: string): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}

function matchesDatePreset(documentDate: string, preset: CatalogueViewDefinition['criteria']['datePreset']): boolean {
  if (preset === 'all') return true;
  const today = new Date();
  const date = new Date(`${documentDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  if (preset === 'today') return date.toDateString() === today.toDateString();
  if (preset === 'this-month') return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth();
  const day = (today.getDay() + 6) % 7;
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - day);
  weekStart.setHours(0, 0, 0, 0);
  return date >= weekStart && date <= today;
}

function matchesCatalogueView(document: PartsDocument, view: CatalogueViewDefinition, requesterName: string): boolean {
  const criteria = view.criteria;
  return (!criteria.statuses.length || criteria.statuses.includes(document.status))
    && (!criteria.priorities.length || criteria.priorities.includes(document.priority))
    && (!criteria.suppliers.length || criteria.suppliers.includes(document.supplierReference))
    && (!criteria.branches.length || criteria.branches.includes(document.branchName))
    && (criteria.ownerScope === 'all' || criteria.ownerScope === 'me' && document.requesterName === requesterName || criteria.ownerScope === 'specific' && document.requesterName === criteria.ownerName)
    && matchesDatePreset(document.documentDate, criteria.datePreset)
    && (view.id !== 'pending' || Number(totals(document).pending) > 0);
}

function compareRows(left: PartsDocument, right: PartsDocument, sort: NonNullable<SortState<string>>): number {
  const leftTotals = totals(left);
  const rightTotals = totals(right);
  const values: Record<string, [string | number, string | number]> = {
    number: [left.number, right.number], documentDate: [left.documentDate, right.documentDate], requester: [left.requesterName, right.requesterName],
    department: [left.department, right.department], priority: [left.priority, right.priority], requirementDate: [left.requirementDate, right.requirementDate],
    status: [left.status, right.status], requested: [Number(leftTotals.requested), Number(rightTotals.requested)], ordered: [Number(leftTotals.ordered), Number(rightTotals.ordered)],
    cancelled: [Number(leftTotals.cancelled), Number(rightTotals.cancelled)], pending: [Number(leftTotals.pending), Number(rightTotals.pending)], updatedAt: [left.updatedAt, right.updatedAt],
  };
  const [leftValue, rightValue] = values[sort.key] ?? [left.updatedAt, right.updatedAt];
  const comparison = typeof leftValue === 'number' && typeof rightValue === 'number' ? leftValue - rightValue : String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true });
  return (sort.direction === 'asc' ? comparison : -comparison) || left.id.localeCompare(right.id);
}

function downloadCsv(fileName: string, rows: Array<Array<string | number>>): void {
  const csv = rows.map((values) => values.map((value) => escapeCsvCell(String(value))).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = window.document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export default function PartsCataloguePage() {
  const navigate = useNavigate();
  const context = useMemo(() => demoContext('Manager'), []);
  const [documents, setDocuments] = useState<PartsDocument[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewConfiguratorOpen, setViewConfiguratorOpen] = useState(false);
  const [viewMode, setViewMode] = useState<CatalogueMode>(() => {
    const stored = window.localStorage.getItem(VIEW_MODE_KEY);
    return stored === 'grid' || stored === 'split' ? stored : 'list';
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fieldIds, setFieldIds] = useState(['number', 'status', 'requester', 'pending']);
  const [activeInsight, setActiveInsight] = useState<InsightKey>('all');
  const [refreshToken, setRefreshToken] = useState(0);
  const [sortState, setSortState] = useState<SortState<string>>(null);
  const [customViews, setCustomViews] = useState<CatalogueViewDefinition[]>(() => loadCustomCatalogueViews(VIEW_ENTITY));
  const [viewState, setViewState] = useState(() => loadCatalogueViewState(VIEW_ENTITY));

  const allViews = useMemo(() => [...systemViews, ...customViews], [customViews]);
  const activeViewId = resolveCatalogueViewId(allViews, viewState, 'all');
  const activeView = allViews.find((view) => view.id === activeViewId) ?? systemViews[0];
  const can = useCallback((action: PartsAction) => context.grants.includes(action), [context.grants]);

  useEffect(() => {
    let active = true;
    partsRepository.list(context).then((items) => {
      if (!active) return;
      setDocuments(items);
      setLoadError('');
      setLoadState('ready');
    }).catch((reason: Error) => {
      if (!active) return;
      setLoadError(reason.message);
      setLoadState('error');
    });
    const reload = () => setRefreshToken((value) => value + 1);
    window.addEventListener(PARTS_UPDATED_EVENT, reload);
    return () => { active = false; window.removeEventListener(PARTS_UPDATED_EVENT, reload); };
  }, [context, refreshToken]);

  const filterDateError = useMemo(() => {
    if (draftFilters.from && draftFilters.to && draftFilters.from > draftFilters.to) return 'Requisition Date From must be on or before Requisition Date To.';
    if (draftFilters.requirementFrom && draftFilters.requirementTo && draftFilters.requirementFrom > draftFilters.requirementTo) return 'Requirement From must be on or before Requirement To.';
    if (draftFilters.validFrom && draftFilters.validTo && draftFilters.validFrom > draftFilters.validTo) return 'Valid Till From must be on or before Valid Till To.';
    return '';
  }, [draftFilters]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const scopedRows = useMemo(() => documents.filter((document) => {
    const q = search.trim().toLowerCase();
    const searchableText = [document.number, document.requesterName, document.department, document.referenceNumber, document.branchName, document.remarks,
      ...document.lines.filter((line) => !line.deleted).flatMap((line) => [line.productCode, line.productName])].join(' ').toLowerCase();
    return (!q || searchableText.includes(q))
      && matchesCatalogueView(document, activeView, context.userName)
      && (!filters.status || document.status === filters.status)
      && (!filters.priority || document.priority === filters.priority)
      && (!filters.product || document.lines.some((line) => !line.deleted && `${line.productCode} ${line.productName}`.toLowerCase().includes(filters.product.toLowerCase())))
      && (!filters.from || document.documentDate >= filters.from) && (!filters.to || document.documentDate <= filters.to)
      && (!filters.pending || (Number(totals(document).pending) > 0) === (filters.pending === 'yes'))
      && (!filters.branch || document.branchName === filters.branch) && (!filters.department || document.department === filters.department)
      && (!filters.requester || document.requesterName === filters.requester)
      && (!filters.requirementFrom || Boolean(document.requirementDate) && document.requirementDate >= filters.requirementFrom)
      && (!filters.requirementTo || Boolean(document.requirementDate) && document.requirementDate <= filters.requirementTo)
      && (!filters.validFrom || Boolean(document.validTillDate) && document.validTillDate >= filters.validFrom)
      && (!filters.validTo || Boolean(document.validTillDate) && document.validTillDate <= filters.validTo)
      && (!filters.attachments || can('attachment-view') && ((document.attachmentCount ?? 0) > 0) === (filters.attachments === 'yes'));
  }), [activeView, can, context.userName, documents, filters, search]);

  const insightRows = useMemo(() => scopedRows.filter((document) => {
    if (activeInsight === 'open') return document.status === 'Open';
    if (activeInsight === 'partially-ordered') return document.status === 'Partially Ordered';
    if (activeInsight === 'pending') return Number(totals(document).pending) > 0;
    return true;
  }), [activeInsight, scopedRows]);
  const effectiveSort = useMemo(() => sortState ?? activeView.sort ?? { key: 'documentDate', direction: 'desc' as const }, [activeView.sort, sortState]);
  const rows = useMemo(() => [...insightRows].sort((left, right) => compareRows(left, right, effectiveSort)), [effectiveSort, insightRows]);
  const selected = rows.find((item) => item.id === selectedId) ?? rows[0] ?? null;

  const insightItems = useMemo(() => {
    const count = scopedRows.length || 1;
    const open = scopedRows.filter((item) => item.status === 'Open').length;
    const partial = scopedRows.filter((item) => item.status === 'Partially Ordered').length;
    const pending = scopedRows.filter((item) => Number(totals(item).pending) > 0).length;
    return [
      { key: 'all', label: 'All', value: String(scopedRows.length), support: 'Visible requisitions', progress: 100, tone: 'primary' as const },
      { key: 'open', label: 'Open', value: String(open), support: 'Awaiting procurement', progress: open / count * 100, tone: 'success' as const },
      { key: 'partially-ordered', label: 'Partially Ordered', value: String(partial), support: 'Ordering in progress', progress: partial / count * 100, tone: 'warning' as const },
      { key: 'pending', label: 'Pending Quantity', value: String(pending), support: 'Demand still available', progress: pending / count * 100, tone: 'accent' as const },
    ];
  }, [scopedRows]);

  const viewCounts = useMemo(() => Object.fromEntries(allViews.map((view) => [view.id, documents.filter((document) => matchesCatalogueView(document, view, context.userName)).length])), [allViews, context.userName, documents]);
  const viewItems = allViews.map((view) => ({ id: view.id, name: view.name, kind: view.kind, count: viewCounts[view.id] ?? 0, isPinned: viewState.pinnedViewId === view.id }));

  const navigateToAction = (document: PartsDocument, action: string, lineId?: string) => {
    const line = lineId ? `&lineId=${encodeURIComponent(lineId)}` : '';
    navigate(`${detailRoute(document, 'view')}&action=${encodeURIComponent(action)}${line}`);
  };
  const exportDocument = (document: PartsDocument) => {
    const quantity = totals(document);
    downloadCsv(`${document.number}.csv`, [
      ['PR Number', 'Date', 'Status', 'Requester', 'Branch', 'Priority', 'Requested', 'Ordered', 'Cancelled', 'Pending'],
      [document.number, document.documentDate, document.status, document.requesterName, document.branchName, document.priority, quantity.requested, quantity.ordered, quantity.cancelled, quantity.pending],
    ]);
  };

  const rowActions = (document: PartsDocument): DataGridRowActionMenuItem[] => {
    const quantity = totals(document);
    const orderingStarted = Number(quantity.ordered) > 0;
    const editable = can('edit') && document.status === 'Open' && !orderingStarted;
    const cancellable = can('cancel') && document.status === 'Open' && !orderingStarted;
    const correctableLines = document.lines.filter((line) => !line.deleted && Number(line.cancelledQty) > 0);
    const correctable = can('correct') && document.status === 'Open' && !orderingStarted && correctableLines.length > 0;
    const closable = can('close') && ['Open', 'Partially Ordered'].includes(document.status);
    const actions: DataGridRowActionMenuItem[] = [
      { id: 'view', label: 'View', icon: <Eye size={15} />, onSelect: () => navigate(detailRoute(document, 'view')) },
      { id: 'edit', label: editable ? 'Edit' : 'Edit unavailable after ordering or finalisation', icon: <PencilLine size={15} />, disabled: !editable, onSelect: () => navigate(detailRoute(document, 'edit')) },
      { id: 'cancel', label: cancellable ? 'Cancel requisition' : 'Cancellation unavailable in this status', icon: <Ban size={15} />, disabled: !cancellable, tone: 'danger', onSelect: () => navigateToAction(document, 'cancel-document') },
      { id: 'correct', label: correctable ? 'Correct cancellation' : 'No cancellation is eligible for correction', icon: <RotateCcw size={15} />, disabled: !correctable, onSelect: () => navigateToAction(document, 'correct-line', correctableLines.length === 1 ? correctableLines[0].id : undefined) },
      { id: 'close', label: closable ? 'Manual Close' : 'Manual Close unavailable in this status', icon: <XCircle size={15} />, disabled: !closable, onSelect: () => navigateToAction(document, 'manual-close') },
    ];
    if (can('print')) actions.push({ id: 'print', label: 'Print / Save as PDF', icon: <Printer size={15} />, onSelect: () => navigateToAction(document, 'print') });
    if (can('export')) actions.push({ id: 'export', label: 'Export requisition', icon: <Download size={15} />, onSelect: () => exportDocument(document) });
    return actions;
  };

  const columns: DataGridColumn<PartsDocument>[] = [
    { id: 'number', label: 'Requisition Number', locked: true, defaultPin: 'left', width: 190, getValue: (row) => row.number, renderCell: (row) => <button type="button" className="catalogue-table__document-link" onClick={() => navigate(detailRoute(row, 'view'))}>{row.number}</button> },
    { id: 'documentDate', label: 'Requisition Date', type: 'date', getValue: (row) => row.documentDate, renderCell: (row) => formatDate(row.documentDate) },
    { id: 'requester', label: 'Requester', getValue: (row) => row.requesterName, renderCell: (row) => row.requesterName },
    { id: 'department', label: 'Department', getValue: (row) => row.department, renderCell: (row) => row.department || '—' },
    { id: 'priority', label: 'Priority', type: 'enum', options: priorityValues.map((value) => ({ value, label: value })), getValue: (row) => row.priority, renderCell: (row) => row.priority ? <StatusBadge kind="priority" value={row.priority as typeof priorityValues[number]} /> : '—' },
    { id: 'requirementDate', label: 'Required By', type: 'date', getValue: (row) => row.requirementDate, renderCell: (row) => formatDate(row.requirementDate) },
    { id: 'requested', label: 'Total Requested', type: 'number', getValue: (row) => Number(totals(row).requested), renderCell: (row) => totals(row).requested },
    { id: 'ordered', label: 'Total Ordered', type: 'number', getValue: (row) => Number(totals(row).ordered), renderCell: (row) => totals(row).ordered },
    { id: 'cancelled', label: 'Total Cancelled', type: 'number', getValue: (row) => Number(totals(row).cancelled), renderCell: (row) => totals(row).cancelled },
    { id: 'pending', label: 'Total Pending', type: 'number', getValue: (row) => Number(totals(row).pending), renderCell: (row) => <strong className="parts-pr-quantity-accent">{totals(row).pending}</strong> },
    { id: 'status', label: 'Status', type: 'enum', options: statusValues.map((value) => ({ value, label: value })), getValue: (row) => row.status, renderCell: (row) => <StatusBadge kind="parts-requisition-status" value={row.status} /> },
    { id: 'updatedAt', label: 'Last Updated', type: 'date', getValue: (row) => row.updatedAt, renderCell: (row) => formatDateTime(row.updatedAt) },
    { id: 'organisation', label: 'Organisation', getValue: (row) => row.organisationName, renderCell: (row) => row.organisationName },
    { id: 'branch', label: 'Branch', getValue: (row) => row.branchName, renderCell: (row) => row.branchName },
    { id: 'validTillDate', label: 'Valid Till', type: 'date', getValue: (row) => row.validTillDate, renderCell: (row) => formatDate(row.validTillDate) },
    { id: 'supplierReference', label: 'Supplier Reference', getValue: (row) => row.supplierReference, renderCell: (row) => row.supplierReference || '—' },
    { id: 'referenceNumber', label: 'Reference Number', getValue: (row) => row.referenceNumber, renderCell: (row) => row.referenceNumber || '—' },
    { id: 'createdBy', label: 'Created By', getValue: (row) => row.createdBy, renderCell: (row) => row.createdBy },
    { id: 'createdAt', label: 'Created At', type: 'date', getValue: (row) => row.createdAt, renderCell: (row) => formatDateTime(row.createdAt) },
    { id: 'updatedBy', label: 'Last Updated By', getValue: (row) => row.updatedBy, renderCell: (row) => row.updatedBy },
    { id: 'actions', label: 'Actions', type: 'actions', locked: true, hideable: false, sortable: false, filterable: false, defaultPin: 'right', width: 84, renderCell: (row) => <DataGridRowActionMenu triggerLabel={`Actions for ${row.number}`} menuLabel={`${row.number} actions`} actions={rowActions(row)} /> },
  ];
  const splitFields: CatalogueDisplayField<PartsDocument>[] = [
    { id: 'number', label: 'PR Number', render: (row) => row.number }, { id: 'status', label: 'Status', render: (row) => row.status },
    { id: 'requester', label: 'Requester', render: (row) => row.requesterName }, { id: 'date', label: 'Date', render: (row) => formatDate(row.documentDate) },
    { id: 'priority', label: 'Priority', render: (row) => row.priority || '—' }, { id: 'required', label: 'Required By', render: (row) => formatDate(row.requirementDate) },
    { id: 'pending', label: 'Pending', render: (row) => totals(row).pending },
  ];

  const updateDraft = (field: keyof Filters, value: string) => setDraftFilters((current) => ({ ...current, [field]: value }));
  const clearFilters = () => { setFilters(emptyFilters); setDraftFilters(emptyFilters); setSearch(''); setActiveInsight('all'); };
  const saveView = (draft: EditableCatalogueViewDefinition, options: { viewId?: string; pinAsDefault: boolean }) => {
    const existing = options.viewId ? customViews.find((view) => view.id === options.viewId) : undefined;
    const saved = existing ? updateCustomCatalogueView(existing, draft) : createCustomCatalogueView(VIEW_ENTITY, draft);
    const next = existing ? customViews.map((view) => view.id === existing.id ? saved : view) : [...customViews, saved];
    setCustomViews(next); saveCustomCatalogueViews(VIEW_ENTITY, next);
    let nextState = setLastSelectedCatalogueViewId(VIEW_ENTITY, saved.id);
    if (options.pinAsDefault) nextState = setPinnedCatalogueViewId(VIEW_ENTITY, saved.id);
    setViewState(nextState); setSortState(saved.sort);
    return saved.id;
  };
  const deleteView = (viewId: string) => {
    const next = customViews.filter((view) => view.id !== viewId);
    setCustomViews(next); saveCustomCatalogueViews(VIEW_ENTITY, next);
    const nextState = setLastSelectedCatalogueViewId(VIEW_ENTITY, 'all');
    setViewState(viewState.pinnedViewId === viewId ? setPinnedCatalogueViewId(VIEW_ENTITY, null) : nextState);
  };

  const renderCard = (document: PartsDocument) => {
    const quantity = totals(document);
    return <article key={document.id} className="catalogue-card" aria-label={`Part purchase requisition ${document.number}`}>
      <div className="catalogue-card__top"><div className="catalogue-card__identity"><button type="button" className="catalogue-card__number" onClick={() => navigate(detailRoute(document, 'view'))}>{document.number}</button><div className="catalogue-card__date">{formatDate(document.documentDate)} · Required {formatDate(document.requirementDate)}</div></div><div className="catalogue-card__top-actions"><StatusBadge kind="parts-requisition-status" value={document.status} /><DataGridRowActionMenu triggerLabel={`Actions for ${document.number}`} menuLabel={`${document.number} actions`} actions={rowActions(document)} /></div></div>
      <div className="catalogue-card__body"><div className="catalogue-card__info-grid"><span className="catalogue-card__label">Requester</span><span className="catalogue-card__value">{document.requesterName}</span><span className="catalogue-card__label">Organisation / Branch</span><span className="catalogue-card__value">{document.organisationName} / {document.branchName}</span><span className="catalogue-card__label">Department</span><span className="catalogue-card__value">{document.department || '—'}</span><span className="catalogue-card__label">Requested</span><span className="catalogue-card__value">{quantity.requested}</span><span className="catalogue-card__label">Ordered / Cancelled</span><span className="catalogue-card__value">{quantity.ordered} / {quantity.cancelled}</span><span className="catalogue-card__label">Pending</span><span className="catalogue-card__value catalogue-card__value--accent">{quantity.pending}</span></div></div>
      <div className="catalogue-card__footer">{document.priority ? <StatusBadge kind="priority" value={document.priority as typeof priorityValues[number]} /> : <span />}<button type="button" className="catalogue-card__expand-toggle" onClick={() => navigate(detailRoute(document, 'view'))}>Open requisition <Eye size={14} /></button></div>
    </article>;
  };

  const renderSplitPreview = () => {
    if (!selected) return <div className="catalogue-split-view__empty"><FileText size={30} /><strong>Select a requisition</strong><span>Choose a record to inspect its details.</span></div>;
    const quantity = totals(selected);
    const activeLines = selected.lines.filter((line) => !line.deleted);
    return <div className="parts-pr-split-preview">
      <div className="catalogue-split-view__preview-header"><div><button type="button" className="catalogue-split-view__number" onClick={() => navigate(detailRoute(selected, 'view'))}>{selected.number}</button><h2>Part Purchase Requisition</h2><div className="parts-pr-split-preview__badges"><StatusBadge kind="parts-requisition-status" value={selected.status} />{selected.priority && <StatusBadge kind="priority" value={selected.priority as typeof priorityValues[number]} />}</div></div><div className="catalogue-split-view__preview-actions"><button type="button" className="catalogue-split-view__icon-action" onClick={() => navigate(detailRoute(selected, 'view'))} aria-label={`View ${selected.number}`}><Eye size={15} /></button><button type="button" className="catalogue-split-view__icon-action" disabled={!can('edit') || selected.status !== 'Open' || Number(quantity.ordered) > 0} onClick={() => navigate(detailRoute(selected, 'edit'))} aria-label={`Edit ${selected.number}`}><PencilLine size={15} /></button><DataGridRowActionMenu triggerLabel={`More actions for ${selected.number}`} menuLabel={`${selected.number} actions`} actions={rowActions(selected)} /></div></div>
      <div className="parts-pr-split-preview__body">
        <section className="parts-pr-preview-section"><h3>Overview</h3><dl className="parts-pr-preview-grid"><div><dt>Requester</dt><dd>{selected.requesterName}</dd></div><div><dt>Department</dt><dd>{selected.department || '—'}</dd></div><div><dt>Organisation</dt><dd>{selected.organisationName}</dd></div><div><dt>Branch</dt><dd>{selected.branchName}</dd></div><div><dt>Requisition Date</dt><dd>{formatDate(selected.documentDate)}</dd></div><div><dt>Required By</dt><dd>{formatDate(selected.requirementDate)}</dd></div><div><dt>Valid Till</dt><dd>{formatDate(selected.validTillDate)}</dd></div><div><dt>Reference</dt><dd>{selected.referenceNumber || '—'}</dd></div></dl></section>
        <section className="parts-pr-preview-section"><h3>Quantity Summary</h3><div className="parts-pr-preview-quantities"><div><span>Requested</span><strong>{quantity.requested}</strong></div><div><span>Ordered</span><strong>{quantity.ordered}</strong></div><div><span>Cancelled</span><strong>{quantity.cancelled}</strong></div><div className="parts-pr-preview-quantities__pending"><span>Pending</span><strong>{quantity.pending}</strong></div></div></section>
        <section className="parts-pr-preview-section"><h3>Parts ({activeLines.length})</h3><div className="parts-pr-preview-table-wrap"><table className="parts-pr-preview-table"><thead><tr><th>#</th><th>Part</th><th>UOM</th><th>Requested</th><th>Pending</th><th>Status</th></tr></thead><tbody>{activeLines.map((line) => <tr key={line.id}><td>{line.sequence}</td><td>{line.productName}<small>{line.productCode}</small></td><td>{line.uom}</td><td>{line.requestedQty}</td><td>{line.pendingQty}</td><td><StatusBadge kind="line-status" value={line.status} /></td></tr>)}</tbody></table></div></section>
        {(selected.remarks || can('attachment-view')) && <section className="parts-pr-preview-section"><h3>Attachments and Remarks</h3><p>{selected.remarks || 'No remarks added.'}</p>{can('attachment-view') && <p>{selected.attachmentCount ?? 0} supporting {(selected.attachmentCount ?? 0) === 1 ? 'file' : 'files'}</p>}</section>}
        <section className="parts-pr-preview-section"><h3>Audit Summary</h3><p>Created by {selected.createdBy} on {formatDateTime(selected.createdAt)}</p><p>Last updated by {selected.updatedBy} on {formatDateTime(selected.updatedAt)}</p></section>
      </div>
    </div>;
  };

  const mobileCreateBar = can('create') ? <div className="purchase-requisition-mobile-cta"><button type="button" className="purchase-requisition-mobile-cta__button" onClick={() => navigate(`${LIST_ROUTE}/new`)}><Plus size={18} />New Part Purchase Requisition</button></div> : undefined;

  return <AppShell activeLeaf="part-purchase-requisition-1" bottomBar={mobileCreateBar}>
    <TransactionCatalogueHeader
      viewSelector={{ items: viewItems, activeViewId, activeCount: rows.length, onSelect: (viewId) => { setViewState(setLastSelectedCatalogueViewId(VIEW_ENTITY, viewId)); setSortState(allViews.find((view) => view.id === viewId)?.sort ?? null); }, onTogglePin: (viewId) => setViewState(setPinnedCatalogueViewId(VIEW_ENTITY, viewState.pinnedViewId === viewId ? null : viewId)), onOpenConfigurator: () => setViewConfiguratorOpen(true) }}
      search={{ value: search, ariaLabel: 'Search Part Purchase Requisitions', placeholder: 'Search number, requester or part', onChange: setSearch }}
      viewModes={[{ id: 'list', label: 'Table', description: 'Sortable table view', icon: List }, { id: 'grid', label: 'Cards', description: 'Requisition card view', icon: LayoutGrid }, { id: 'split', label: 'Split View', description: 'List and preview view', icon: Columns3 }]}
      activeViewMode={viewMode} onViewModeChange={(mode) => { const next = mode as CatalogueMode; setViewMode(next); window.localStorage.setItem(VIEW_MODE_KEY, next); }}
      filter={{ label: 'Filters', ariaLabel: activeFilterCount ? `Filter Parts requisitions. ${activeFilterCount} filters applied.` : 'Filter Parts requisitions', icon: Filter, activeCount: activeFilterCount, onClick: () => { setDraftFilters(filters); setFilterOpen(true); } }}
      primaryAction={can('create') ? { label: 'New', icon: Plus, hideOnMobile: true, moveToBottomBarOnCompact: true, onClick: () => navigate(`${LIST_ROUTE}/new`) } : undefined}
    />
    <div className="purchase-requisition-catalogue-content parts-pr-catalogue-content mx-auto flex w-full max-w-[1800px] flex-col gap-4 px-4 py-4">
      {loadState === 'ready' && <CatalogueInsightCards items={insightItems} activeKey={activeInsight} ariaLabel="Parts requisition insights" variant="enterprise" density="compact" maxVisibleItems={4} badgeLabel="" activeBadgeLabel="Applied" onSelect={(key) => setActiveInsight((current) => current === key && key !== 'all' ? 'all' : key as InsightKey)} />}
      <section>
        {loadState === 'loading' && <div className="space-y-3" aria-live="polite" aria-label="Loading Part Purchase Requisitions">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-14 animate-pulse rounded bg-slate-100" />)}</div>}
        {loadState === 'error' && <div className="parts-pr-state parts-pr-state--error" role="alert"><FileText size={28} /><h2>Part Purchase Requisitions could not be loaded</h2><p>{loadError}</p><button type="button" className="btn btn--outline" onClick={() => { setLoadState('loading'); setRefreshToken((value) => value + 1); }}><RefreshCw size={15} />Retry</button></div>}
        {loadState === 'ready' && rows.length === 0 && <div className="parts-pr-state"><div className="parts-pr-state__icon"><FileText size={28} /></div><h2>No Part Purchase Requisitions found</h2><p>{documents.length ? 'Adjust the search, selected view, or filters to see matching records.' : 'Create the first Part Purchase Requisition to populate this catalogue.'}</p><div className="parts-pr-state__actions">{(activeFilterCount > 0 || search || activeInsight !== 'all') && <button type="button" className="btn btn--outline" onClick={clearFilters}>Clear filters</button>}{can('create') && <button type="button" className="btn btn--primary" onClick={() => navigate(`${LIST_ROUTE}/new`)}>Create New Requisition</button>}</div></div>}
        {loadState === 'ready' && rows.length > 0 && viewMode === 'list' && <CommonDataGrid gridId="parts-pr-1-catalogue" rows={rows} columns={columns} rowId={(row) => row.id} ariaLabel="Part Purchase Requisitions" sortState={effectiveSort} onSortChange={(key, direction) => setSortState(direction ? { key, direction } : null)} initialBatchSize={20} batchSize={20} incrementalRenderingThreshold={20} chartTitle="Part Purchase Requisition" exportFileName={can('export') ? 'part-purchase-requisitions.csv' : undefined} />}
        {loadState === 'ready' && rows.length > 0 && viewMode === 'grid' && <div className="catalogue-card-grid">{rows.map(renderCard)}</div>}
        {loadState === 'ready' && rows.length > 0 && viewMode === 'split' && <CatalogueSplitViewShell rows={rows} fields={splitFields} selectedFieldIds={fieldIds} onSelectedFieldIdsChange={setFieldIds} activeItemId={selected?.id ?? null} onSelectItem={setSelectedId} maxFields={5} listLabel="Part Purchase Requisitions">{renderSplitPreview()}</CatalogueSplitViewShell>}
      </section>
    </div>
    <EnterpriseFilterDialog isOpen={filterOpen} title="Filter Part Purchase Requisitions" subtitle="Refine the committed records visible in this catalogue." onClose={() => setFilterOpen(false)} onApply={() => { if (!filterDateError) { setFilters(draftFilters); setFilterOpen(false); } }} onClearAll={() => { setDraftFilters(emptyFilters); setFilters(emptyFilters); }} isApplyDisabled={Boolean(filterDateError)} sections={[
      { id: 'status', label: 'Status and priority', badgeCount: [draftFilters.status, draftFilters.priority, draftFilters.pending].filter(Boolean).length, render: () => <div className="space-y-4"><FormField label="Status"><Select value={draftFilters.status} onChange={(event) => updateDraft('status', event.target.value)} options={[{ value: '', label: 'All statuses' }, ...statusValues.map((value) => ({ value, label: value }))]} /></FormField><FormField label="Priority"><Select value={draftFilters.priority} onChange={(event) => updateDraft('priority', event.target.value)} options={[{ value: '', label: 'All priorities' }, ...priorityValues.map((value) => ({ value, label: value }))]} /></FormField><FormField label="Has pending quantity"><Select value={draftFilters.pending} onChange={(event) => updateDraft('pending', event.target.value)} options={[{ value: '', label: 'All' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} /></FormField></div> },
      { id: 'scope', label: 'Organisation and people', badgeCount: [draftFilters.branch, draftFilters.department, draftFilters.requester].filter(Boolean).length, render: () => <div className="space-y-4"><FormField label="Organisation"><Input value={context.organisationName} readOnly /></FormField><FormField label="Branch"><Select value={draftFilters.branch} onChange={(event) => updateDraft('branch', event.target.value)} options={[{ value: '', label: 'All branches' }, ...Array.from(new Set(documents.map((row) => row.branchName))).map((value) => ({ value, label: value }))]} /></FormField><FormField label="Department"><Select value={draftFilters.department} onChange={(event) => updateDraft('department', event.target.value)} options={[{ value: '', label: 'All departments' }, ...Array.from(new Set(documents.map((row) => row.department).filter(Boolean))).map((value) => ({ value, label: value }))]} /></FormField><FormField label="Requester"><Select value={draftFilters.requester} onChange={(event) => updateDraft('requester', event.target.value)} options={[{ value: '', label: 'All requesters' }, ...Array.from(new Set(documents.map((row) => row.requesterName))).map((value) => ({ value, label: value }))]} /></FormField></div> },
      { id: 'product', label: 'Part and attachments', badgeCount: [draftFilters.product, draftFilters.attachments].filter(Boolean).length, render: () => <div className="space-y-4"><FormField label="Part code or name"><Input value={draftFilters.product} onChange={(event) => updateDraft('product', event.target.value)} /></FormField>{can('attachment-view') && <FormField label="Has attachments"><Select value={draftFilters.attachments} onChange={(event) => updateDraft('attachments', event.target.value)} options={[{ value: '', label: 'All' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} /></FormField>}</div> },
      { id: 'dates', label: 'Date ranges', badgeCount: [draftFilters.from, draftFilters.to, draftFilters.requirementFrom, draftFilters.requirementTo, draftFilters.validFrom, draftFilters.validTo].filter(Boolean).length, render: () => <div className="space-y-4"><div className="parts-pr-filter-date-grid"><FormField label="Requisition Date From"><Input type="date" value={draftFilters.from} onChange={(event) => updateDraft('from', event.target.value)} /></FormField><FormField label="Requisition Date To"><Input type="date" value={draftFilters.to} onChange={(event) => updateDraft('to', event.target.value)} /></FormField><FormField label="Requirement From"><Input type="date" value={draftFilters.requirementFrom} onChange={(event) => updateDraft('requirementFrom', event.target.value)} /></FormField><FormField label="Requirement To"><Input type="date" value={draftFilters.requirementTo} onChange={(event) => updateDraft('requirementTo', event.target.value)} /></FormField><FormField label="Valid Till From"><Input type="date" value={draftFilters.validFrom} onChange={(event) => updateDraft('validFrom', event.target.value)} /></FormField><FormField label="Valid Till To"><Input type="date" value={draftFilters.validTo} onChange={(event) => updateDraft('validTo', event.target.value)} /></FormField></div>{filterDateError && <p className="create-pr-field-error" role="alert">{filterDateError}</p>}</div> },
    ]} />
    <CatalogueViewConfigurator isOpen={viewConfiguratorOpen} title="Part Purchase Requisition Views" views={allViews} activeViewId={activeViewId} pinnedViewId={viewState.pinnedViewId} viewCounts={viewCounts} currentUserName={context.userName} requesterOptions={Array.from(new Set(documents.map((row) => row.requesterName))).map((value) => ({ value, label: value }))} supplierOptions={Array.from(new Set(documents.map((row) => row.supplierReference).filter(Boolean))).map((value) => ({ value, label: value }))} branchOptions={Array.from(new Set(documents.map((row) => row.branchName))).map((value) => ({ value, label: value }))} statusOptions={statusValues.map((value) => ({ value, label: value }))} priorityOptions={priorityValues.map((value) => ({ value, label: value }))} sortOptions={[{ value: 'documentDate', label: 'Requisition date' }, { value: 'requirementDate', label: 'Required by' }, { value: 'updatedAt', label: 'Last updated' }, { value: 'pending', label: 'Pending quantity' }, { value: 'number', label: 'Requisition number' }]} labels={{ primaryEntityField: 'Supplier reference', primaryEntityAll: 'All supplier references', primaryEntityTag: 'Supplier reference', secondaryEntityField: 'Branch', secondaryEntityAll: 'All branches', secondaryEntityTag: 'Branch' }} documentTypeLabel="Part Purchase Requisitions" onClose={() => setViewConfiguratorOpen(false)} onSave={saveView} onDelete={deleteView} onPin={(viewId) => setViewState(setPinnedCatalogueViewId(VIEW_ENTITY, viewId))} />
  </AppShell>;
}
