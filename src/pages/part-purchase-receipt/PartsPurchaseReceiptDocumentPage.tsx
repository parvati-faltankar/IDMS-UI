import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import SideDrawer from '../../components/common/SideDrawer';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataGridRowActionMenu from '../../components/common/DataGridRowActionMenu';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import { formatDate } from '../../utils/dateFormat';
import type { PartsPurchaseOrderDocument } from '../part-purchase-order/partsPurchaseOrderDomain';
import { blankReceipt, blankReceiptLine, changeReceiptProduct, importReceiptPo, manualReceiptAllowed, previewPolicy, RECEIPT_ROUTE, receiptGroups, receiptLineComplete, receiptPoRevision, receiptTotals, refreshReceiptSources, removeReceiptRows, validateReceipt, type Availability, type Option, type ReceiptInput, type ReceiptIssue, type ReceiptLine, type ReceiptMode, type ReceiptRecord } from './partsReceiptDomain';
import { findReceiptPos, readReceiptPos, readReceiptRecord, receiptContext, receiptLookups, receiptToday, validateReceiptAttempt } from './partsReceiptData';
import { consumeReceiptNavigation, installReceiptNavigationGuard } from './partsReceiptNavigation';
import PartsReceiptLines, { type ReceiptLineField } from './PartsReceiptLines';
import { ReceiptInfo, ReceiptLineDetails, ReceiptPoPreview, ReceiptReferences } from './PartsReceiptDrawers';
import './partsReceipt.css';

type Tab = 'general' | 'product' | 'delivery';
type HeaderField = Exclude<keyof ReceiptInput, 'lines' | 'supplierSnapshot' | 'creationMode'>;
const deliveryFields = ['transporter', 'vehicle', 'insuranceProvider', 'insuranceDetails'];
export default function PartsPurchaseReceiptDocumentPage() {
  const [params] = useSearchParams(); const id = params.get('id'); const mode = params.get('mode'); const preview = params.get('preview');
  return <ReceiptDocument key={`${id}:${mode}:${preview}`} id={id} mode={mode} sample={preview === 'sample'} invalidPreview={Boolean(preview && preview !== 'sample')} />;
}
function ReceiptDocument({ id, mode, sample, invalidPreview }: { id: string | null; mode: string | null; sample: boolean; invalidPreview: boolean }) {
  const navigate = useNavigate(); const lookups = useMemo(() => receiptLookups(sample), [sample]);
  const [input, setInput] = useState(() => blankReceipt(receiptToday())); const inputRef = useRef(input); inputRef.current = input;
  const [record, setRecord] = useState<ReceiptRecord | null>(null); const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<Tab>('general'); const [busy, setBusy] = useState(false); const busyRef = useRef(false); const dirty = useRef(false);
  const [issues, setIssues] = useState<ReceiptIssue[]>([]); const [unresolved, setUnresolved] = useState<string[]>([]); const [notice, setNotice] = useState('');
  const [discard, setDiscard] = useState(false); const [restart, setRestart] = useState<ReceiptMode | null>(null); const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [sources, setSources] = useState<Availability<PartsPurchaseOrderDocument[]> | null>(null); const [sourceLoading, setSourceLoading] = useState(false); const [sourceError, setSourceError] = useState('');
  const [sourceSearch, setSourceSearch] = useState(''); const [sourceOpen, setSourceOpen] = useState(false); const [optionIndex, setOptionIndex] = useState(-1);
  const searchRef = useRef<HTMLInputElement>(null); const pickerRef = useRef<HTMLDivElement>(null); const fieldRefs = useRef(new Map<string, HTMLElement>()); const focusLine = useRef<string | null>(null);
  const [amountOpen, setAmountOpen] = useState(false); const [lineDetails, setLineDetails] = useState<string | null>(null); const [referenceOpen, setReferenceOpen] = useState(false); const [historyOpen, setHistoryOpen] = useState(false);
  const [poPreviewOpen, setPoPreviewOpen] = useState(false); const [previewPo, setPreviewPo] = useState<PartsPurchaseOrderDocument | null>(null); const [previewError, setPreviewError] = useState(''); const [previewLoading, setPreviewLoading] = useState(false); const previewRequest = useRef(0);
  const editable = import.meta.env.DEV && !loading && !loadError && (!id || sample && mode === 'edit' && record?.status === 'Saved' && !record.locked);
  const documentDate = record?.documentDate ?? receiptToday(); const catalogue = `${RECEIPT_ROUTE}${sample ? '?preview=sample' : ''}`;
  const groups = receiptGroups(input.lines); const selected = groups.filter((group) => group.sourceId); const ordered = groups.flatMap((group) => group.lines);
  const totals = receiptTotals(input.lines); const manualAllowed = editable && manualReceiptAllowed(input, previewPolicy);
  const complete = (line: ReceiptLine) => receiptLineComplete(line, input, previewPolicy, lookups, receiptContext, documentDate);
  const canAdd = manualAllowed && (!ordered.length || complete(ordered[ordered.length - 1]));
  const matching = findReceiptPos(sources?.kind === 'available' ? sources.data : [], input, lookups, sourceSearch);
  const supplier = input.supplierSnapshot ?? lookups.suppliers.find((item) => item.id === input.supplierId);
  const register = useCallback((field: string, element: HTMLElement | null) => { if (element) fieldRefs.current.set(field, element); else fieldRefs.current.delete(field); }, []);
  const mutate = (next: ReceiptInput) => { inputRef.current = next; setInput(next); dirty.current = true; setNotice(''); setUnresolved([]); };
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!import.meta.env.DEV) throw new Error('Part Purchase Receipt is unavailable until production services and grants are configured.');
      if (invalidPreview || !id && mode || id && !['view', 'edit'].includes(mode ?? '')) throw new Error('Use a valid New, View or Edit Receipt link.');
      if (id) { const result = await readReceiptRecord(sample, id); if (result.kind === 'unavailable') throw new Error(result.reason); if (active) { setRecord(result.data); setInput(structuredClone(result.data.input)); } }
    };
    void load().catch((error: unknown) => { if (active) setLoadError(error instanceof Error ? error.message : 'Receipt unavailable.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; previewRequest.current++; };
  }, [id, mode, sample, invalidPreview]);
  const loadSources = useCallback(async () => {
    setSourceLoading(true); setSourceError('');
    try { const result = await readReceiptPos(sample); setSources(result); if (result.kind === 'unavailable') setSourceError(result.reason); }
    finally { setSourceLoading(false); }
  }, [sample]);
  useEffect(() => { if (editable) void loadSources(); }, [editable, loadSources]);
  useEffect(() => { setOptionIndex(-1); }, [sourceSearch, sources]);
  useEffect(() => { if (optionIndex >= 0 && sourceOpen) window.document.getElementById(`parts-receipt-po-${optionIndex}`)?.scrollIntoView({ block: 'nearest' }); }, [optionIndex, sourceOpen]);
  useEffect(() => { if (focusLine.current && tab === 'product') { fieldRefs.current.get(`lines.${focusLine.current}.productCode`)?.focus(); focusLine.current = null; } }, [input.lines, tab]);
  useEffect(() => {
    const url = window.location.href;
    const confirm = () => { if (!dirty.current) return true; if (busyRef.current) return false; if (!window.confirm('Discard unsaved Part Purchase Receipt changes?')) return false; dirty.current = false; return true; };
    const uninstall = installReceiptNavigationGuard(confirm);
    const unload = (event: BeforeUnloadEvent) => { if (dirty.current && !consumeReceiptNavigation()) { event.preventDefault(); event.returnValue = ''; } };
    const locationChange = (event: Event) => { if (window.location.href !== url && dirty.current && !confirm()) { event.stopImmediatePropagation(); window.history.pushState(null, '', url); } };
    window.addEventListener('beforeunload', unload); window.addEventListener('popstate', locationChange, true); window.addEventListener('hashchange', locationChange, true);
    return () => { uninstall(); window.removeEventListener('beforeunload', unload); window.removeEventListener('popstate', locationChange, true); window.removeEventListener('hashchange', locationChange, true); };
  }, []);
  const showIssues = (next: ReceiptIssue[]) => {
    setIssues(next); const first = next[0]; if (!first) return;
    if (first.field.startsWith('lines')) { setTab('product'); const lineId = first.field.split('.')[1]; const group = groups.find((item) => item.lines.some((line) => line.id === lineId)); if (group) setCollapsed((current) => ({ ...current, [group.id]: false })); }
    else setTab(deliveryFields.includes(first.field) ? 'delivery' : 'general');
    window.setTimeout(() => { const field = fieldRefs.current.get(first.field) ?? (first.field.startsWith('lines.') ? fieldRefs.current.get(`lines.${first.field.split('.')[1]}.productCode`) : searchRef.current); field?.focus(); field?.scrollIntoView({ block: 'center' }); }, 0);
  };
  const setField = (field: HeaderField, value: string) => {
    if (!editable || busyRef.current || field === 'supplierId' && input.creationMode === 'Purchase Order-based') return;
    mutate({ ...input, [field]: value, ...(field === 'supplierId' ? { supplierSnapshot: undefined } : {}), ...(field === 'location' ? { lines: input.lines.map((line) => !line.location || line.location === input.location ? { ...line, location: value } : line) } : {}) });
  };
  const selectPo = async (candidate: PartsPurchaseOrderDocument) => {
    if (!editable || busyRef.current) return;
    const snapshot = inputRef.current; busyRef.current = true; setBusy(true); setSourceError('');
    try {
      const latest = await readReceiptPos(sample); if (latest.kind === 'unavailable') throw new Error(latest.reason);
      const fresh = latest.data.find((po) => po.id === candidate.id);
      if (!fresh || receiptPoRevision(fresh) !== receiptPoRevision(candidate)) { setSources(latest); throw new Error('Purchase Order changed. Review refreshed sources and select it again.'); }
      if (inputRef.current !== snapshot) throw new Error('Form input changed. Select the Purchase Order again.');
      mutate(importReceiptPo(snapshot, fresh, receiptContext, lookups, previewPolicy)); setSourceSearch(''); setOptionIndex(-1); setCollapsed((current) => ({ ...current, [fresh.id]: false }));
    } catch (error) { setSourceError(error instanceof Error ? error.message : 'Source selection failed.'); }
    finally { busyRef.current = false; setBusy(false); window.setTimeout(() => searchRef.current?.focus(), 0); }
  };
  const save = async () => {
    if (!editable || busyRef.current) return;
    busyRef.current = true; setBusy(true); setNotice('');
    try { const result = await validateReceiptAttempt(input, sample, documentDate); showIssues(result.issues); setUnresolved(result.unresolved); }
    catch (error) { setUnresolved([error instanceof Error ? error.message : 'Validation is unavailable. No Receipt was saved.']); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const refreshSources = async () => {
    if (!editable || busyRef.current) return; busyRef.current = true; setBusy(true);
    try { const result = await readReceiptPos(sample); setSources(result); if (result.kind === 'unavailable') { setSourceError(result.reason); return; } const refreshed = refreshReceiptSources(input, result.data, receiptContext, lookups); mutate(refreshed.input); showIssues([...refreshed.issues, ...validateReceipt(refreshed.input, previewPolicy, lookups, receiptContext, documentDate).issues.filter((issue) => issue.field.startsWith('lines.'))]); setNotice('Source references refreshed. Entered quantities were retained; review any invalid lines.'); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const addLine = () => { if (!canAdd || busyRef.current) return; const line = { ...blankReceiptLine(Math.max(0, ...input.lines.map((item) => item.sequence)) + 1), location: input.location }; focusLine.current = line.id; setTab('product'); setCollapsed((current) => ({ ...current, manual: false })); mutate({ ...input, lines: [...input.lines, line] }); };
  const changeLine = (lineId: string, field: ReceiptLineField, value: string) => {
    if (!editable || busyRef.current) return;
    mutate({ ...input, lines: input.lines.map((line) => line.id !== lineId ? line : field === 'productCode' ? changeReceiptProduct(line, value, lookups) : field === 'uom' ? { ...line, uom: value, precision: lookups.products.find((product) => product.code === line.productCode)?.uoms.find((uom) => uom.name === value)?.precision } : { ...line, [field]: value }) });
  };
  const preview = async (sourceId: string) => {
    const request = ++previewRequest.current; setPoPreviewOpen(true); setPreviewPo(null); setPreviewError(''); setPreviewLoading(true);
    try { const result = await readReceiptPos(sample); if (request !== previewRequest.current) return; if (result.kind === 'unavailable') setPreviewError(result.reason); else { const document = result.data.find((item) => item.id === sourceId); if (document) setPreviewPo(document); else setPreviewError('Source is unavailable or outside the preview scope.'); } }
    finally { if (request === previewRequest.current) setPreviewLoading(false); }
  };
  const restartMode = (nextMode: ReceiptMode) => { if (busyRef.current) return; if (dirty.current) setRestart(nextMode); else resetMode(nextMode); };
  const resetMode = (nextMode: ReceiptMode) => { const next = blankReceipt(receiptToday(), nextMode); if (nextMode === 'Purchase Order-based' && !previewPolicy.mixed) next.lines = []; setInput(next); inputRef.current = next; dirty.current = false; setRecord(null); setIssues([]); setUnresolved([]); setSourceError(''); setSourceSearch(''); setCollapsed({}); setRestart(null); if (id) navigate(`${RECEIPT_ROUTE}/new${sample ? '?preview=sample' : ''}`, { replace: true }); };
  const errorFor = (field: string) => issues.find((item) => item.field === field)?.message;
  const renderField = (field: HeaderField, label: string, options?: Option[], type = 'text', required = false) => {
    const disabled = !editable || busy || field === 'supplierId' && input.creationMode === 'Purchase Order-based' || field === 'storage' && !lookups.storage.length;
    const props = { 'aria-label': label, value: input[field], disabled, error: errorFor(field), ref: (element: HTMLInputElement | HTMLSelectElement | null) => register(field, element), onChange: (event: { target: { value: string } }) => setField(field, event.target.value) };
    return <FormField label={label} required={required}>{options ? <Select {...props} options={[{ value: '', label: 'Select' }, ...options, ...(input[field] && !options.some((option) => option.value === input[field]) ? [{ value: input[field], label: `${input[field]} (historical / unavailable)` }] : [])]} /> : <Input {...props} type={type} />}</FormField>;
  };
  const readonly = (label: string, value?: string) => <FormField key={label} label={label}><Input aria-label={label} readOnly value={value || 'Unavailable'} /></FormField>;
  const tabs: Array<{ id: Tab; label: string }> = [{ id: 'general', label: 'General Details' }, { id: 'product', label: 'Product Details' }, { id: 'delivery', label: 'Delivery Details' }];
  if (loading || loadError) return <AppShell activeLeaf="part-purchase-receipt"><div className="parts-pr-state" role={loadError ? 'alert' : 'status'}><p>{loadError || 'Loading Part Purchase Receipt…'}</p>{loadError && <button type="button" className="btn btn--outline" onClick={() => navigate(catalogue)}>Back to catalogue</button>}</div></AppShell>;
  return <AppShell activeLeaf="part-purchase-receipt" bottomBar={<div className="po-create__summary-bar"><div className="po-create__summary-shell"><div className="po-create__summary-metric po-create__summary-metric--right"><span className="po-create__summary-label">Active line count</span><span className="po-create__summary-value">{totals.count}</span></div><div className="po-create__summary-divider" aria-hidden="true" /><div className="po-create__summary-metric po-create__summary-metric--emphasis po-create__summary-metric--right"><span className="po-create__summary-label">Total Received Qty</span><div className="po-create__summary-net-row"><button type="button" className="po-create__summary-trigger" aria-label="Open receipt quantity and reference summary" onClick={() => setAmountOpen(true)}><span className="po-create__summary-value po-create__summary-value--accent">{totals.received}</span><ChevronRight size={18} className="po-create__summary-chevron" /></button></div></div></div></div>}>
    <div className="create-pr-page parts-receipt-page"><div className="create-pr-header"><div className="create-pr-header__top"><div className="create-pr-header__title-group"><button type="button" className="page-back-button create-pr-header__back" aria-label="Back to Part Purchase Receipt catalogue" disabled={busy} onClick={() => dirty.current ? setDiscard(true) : navigate(catalogue)}><ArrowLeft size={18} /></button><div className="create-pr-header__title-wrap"><div className="create-pr-header__title-row"><h2 className="brand-page-title create-pr-header__title">{record ? mode === 'view' ? 'View Part Purchase Receipt' : 'Edit Part Purchase Receipt' : 'New Part Purchase Receipt'}</h2><span className="create-pr-header__status">{record?.status ?? 'New'}</span></div></div></div><div className="create-pr-header__meta"><div className="create-pr-header__meta-item"><span className="create-pr-header__meta-label">Doc no:</span><span className="create-pr-header__meta-value">{record?.number ?? 'Assigned on save'}</span></div><div className="create-pr-header__meta-item"><span className="create-pr-header__meta-label">Doc date:</span><span className="create-pr-header__meta-value">{formatDate(documentDate)}</span></div><DataGridRowActionMenu triggerLabel="Receipt options" menuLabel="Receipt options" actions={[
      ...(editable ? [{ id: 'direct', label: 'Start Direct receipt', disabled: busy || !previewPolicy.direct, onSelect: () => restartMode('Direct') }, { id: 'po', label: 'Start PO-based receipt', disabled: busy || !previewPolicy.po, onSelect: () => restartMode('Purchase Order-based') }] : []),
      ...(record ? [{ id: 'references', label: 'References', onSelect: () => setReferenceOpen(true) }, { id: 'history', label: 'Sample History', onSelect: () => setHistoryOpen(true) }, ...(record.status === 'Saved' && !record.locked && mode === 'view' ? [{ id: 'edit', label: 'Edit sample in memory', onSelect: () => navigate(`${RECEIPT_ROUTE}/new?id=${encodeURIComponent(record.id)}&mode=edit&preview=sample`) }] : [])] : []),
      { id: 'output', label: 'Print / Export / Share — unavailable', disabled: true, onSelect: () => undefined }, { id: 'cancel', label: 'Cancel / Finalize — integration unavailable', disabled: true, onSelect: () => undefined },
    ]} /></div></div>
      <div className="create-pr-header__actions"><div className="po-create__requisition-picker" ref={pickerRef} onBlur={() => window.setTimeout(() => { if (!pickerRef.current?.contains(window.document.activeElement)) setSourceOpen(false); }, 0)}><div className="po-create__requisition-search"><div className="po-create__requisition-search-shell"><Search size={16} className="po-create__requisition-search-icon" />{selected.map((group) => <span key={group.id} className="po-create__selected-chip"><span className="po-create__selected-chip-text">{group.number}</span>{editable && <button type="button" className="po-create__selected-chip-remove" disabled={busy} aria-label={`Remove ${group.number}`} onMouseDown={(event) => event.preventDefault()} onClick={() => mutate(removeReceiptRows(input, (line) => line.source?.documentId === group.sourceId, previewPolicy))}><X size={12} /></button>}</span>)}{editable && <input ref={searchRef} type="search" className="search-input po-create__requisition-search-input" role="combobox" aria-label="Search Parts Purchase Orders" aria-controls="parts-receipt-po-options" aria-expanded={sourceOpen} aria-activedescendant={optionIndex >= 0 ? `parts-receipt-po-${optionIndex}` : undefined} aria-autocomplete="list" placeholder="Search purchase order" disabled={busy || !previewPolicy.po} value={sourceSearch} onFocus={() => setSourceOpen(true)} onChange={(event) => { setSourceSearch(event.target.value); setSourceOpen(true); }} onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); setSourceOpen(false); }
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); setSourceOpen(true); setOptionIndex((index) => !matching.length ? -1 : index < 0 ? event.key === 'ArrowDown' ? 0 : matching.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + matching.length) % matching.length); }
        if (event.key === 'Enter' && sourceOpen && matching[optionIndex]) { event.preventDefault(); void selectPo(matching[optionIndex]); }
      }} />}</div></div>
        {editable && sourceOpen && <div className="po-create__requisition-results" id="parts-receipt-po-options" role="listbox" aria-label="Eligible Parts Purchase Orders" aria-busy={sourceLoading || busy}>{sourceLoading ? <p className="parts-receipt-picker-state" role="status">Loading Purchase Orders…</p> : sourceError ? <div className="parts-receipt-picker-state" role="alert">{sourceError}<button type="button" className="btn btn--outline" onClick={() => void loadSources()}>Retry</button></div> : !matching.length ? <p className="parts-receipt-picker-state">No eligible Purchase Orders match. Existing Parts POs are read without creating sample source data.</p> : matching.map((po, index) => <button key={po.id} id={`parts-receipt-po-${index}`} type="button" role="option" aria-selected={optionIndex === index} className="po-create__requisition-option" disabled={busy} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setOptionIndex(index)} onClick={() => void selectPo(po)}><span className="po-create__requisition-option-header"><span className="po-create__requisition-option-title">{po.number}</span><span className="brand-badge brand-badge--info">{po.receiptProgress}</span></span><span className="po-create__requisition-option-meta">{po.supplierSnapshot.name} | {formatDate(po.documentDate)} | {po.lines.filter((line) => !line.deleted && Number(line.pendingReceiptQty) > 0).length} pending line(s)</span></button>)}</div>}
      </div>{editable && <><button type="button" className="btn btn--outline" disabled={busy} onClick={() => setDiscard(true)}>Discard</button><button type="button" className="btn btn--primary" disabled={busy} onClick={() => void save()}>{busy ? 'Validating…' : 'Save'}</button></>}{selected.length > 0 && editable && <button type="button" className="btn btn--outline" disabled={busy} onClick={() => void refreshSources()}>Refresh sources</button>}</div>
    </div>
    <div className="mx-auto flex w-full max-w-[1800px] flex-col gap-6 px-6 py-3"><div className="parts-receipt-preview-notice" role="status">{sample ? 'Sample preview — all records and POs are isolated in memory. Edits are discarded on exit.' : 'Development entry preview — existing Parts PO sources are read-only.'} Official Save, stock posting and source updates are unavailable.</div>
      <div className="create-pr-tabs"><div className="create-pr-tabs__list" role="tablist" aria-label="Receipt sections">{tabs.map((item) => <button key={item.id} id={`receipt-tab-${item.id}`} type="button" role="tab" aria-selected={tab === item.id} aria-controls="receipt-tab-panel" tabIndex={tab === item.id ? 0 : -1} className={`create-pr-tab create-pr-tab--${tab === item.id ? 'active' : 'inactive'}`} onClick={() => setTab(item.id)} onKeyDown={(event) => { if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const index = tabs.findIndex((item) => item.id === tab); const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : -1) + 3) % 3]; setTab(next.id); window.document.getElementById(`receipt-tab-${next.id}`)?.focus(); }}><span className="create-pr-tab__label">{item.label}</span></button>)}</div></div>
      {notice && <p role="status" className="brand-message px-4 py-3">{notice}</p>}{sourceError && !sourceOpen && <p role="alert" className="field-error">{sourceError}</p>}
      {issues.length > 0 && <div role="alert" className="brand-message brand-message--error px-4 py-3"><strong>Correct these fields:</strong><ul className="list-disc pl-5">{issues.map((issue, index) => <li key={`${issue.field}-${index}`}>{issue.message}</li>)}</ul></div>}
      {unresolved.length > 0 && <div role="status" className="parts-receipt-preview-notice"><strong>Unverified checks / Save unavailable</strong><ul className="list-disc pl-5">{unresolved.map((value) => <li key={value}>{value}</li>)}</ul></div>}
      <div id="receipt-tab-panel" role="tabpanel" aria-labelledby={`receipt-tab-${tab}`} className="space-y-6">
        {tab === 'general' && <>
          <ReceiptSection title="Basic Details"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('supplierId', 'Supplier', lookups.suppliers.map((item) => ({ value: item.id, label: item.name })), 'text', true)}{renderField('receiptDate', 'Receipt Date', undefined, 'date', true)}{renderField('location', 'Receiving Location / Warehouse', lookups.locations, 'text', true)}{renderField('storage', 'Storage Location', lookups.storage, 'text', previewPolicy.storageRequired)}{renderField('department', 'Department', lookups.departments)}{readonly('Source Purchase Order References', selected.map((group) => group.number).join(', ') || 'Direct')}{readonly('Source Purchase Order Count', String(selected.length))}{readonly('Creation Mode', input.creationMode)}</div></ReceiptSection>
          <ReceiptSection title="Identity and Supplier Details"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{readonly('Organisation', record?.organisation ?? receiptContext.organisation)}{readonly('Branch', record?.branch ?? receiptContext.branch)}{readonly('Supplier Code / Number', supplier?.id)}{readonly('Supplier Address', supplier?.address)}{readonly('Supplier Contact Details', supplier?.contact)}{readonly('Place of Supply Reference', supplier?.placeOfSupply)}{readonly('Created By', record?.createdBy ?? 'Assigned on save')}{readonly('Created Date-Time', record?.createdAt ?? 'Assigned on save')}{readonly('Last Updated By', record?.updatedBy)}{readonly('Last Updated Date-Time', record?.updatedAt)}{readonly('Version Number', record ? String(record.version) : 'Assigned on save')}{readonly('Audit Reference', record?.auditReference)}</div></ReceiptSection>
          <ReceiptSection title="Supplier References"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('supplierInvoiceNumber', 'Supplier Invoice Number')}{renderField('supplierInvoiceDate', 'Supplier Invoice Date', undefined, 'date')}{renderField('challan', 'Supplier Challan Number')}{renderField('dispatch', 'Supplier Dispatch Reference')}</div></ReceiptSection>
          <ReceiptSection title="Remarks"><FormField label="Header Remarks"><Textarea ref={(element) => register('remarks', element)} aria-label="Header Remarks" value={input.remarks} readOnly={!editable} disabled={busy} onChange={(event) => setField('remarks', event.target.value)} /></FormField></ReceiptSection>
          <ReceiptSection title="Supporting Evidence"><p className="field-helper">Attachments and damaged-item evidence require separate positive grants, file policy and storage. Upload, download and removal are unavailable in this preview.</p></ReceiptSection>
        </>}
        {tab === 'product' && <PartsReceiptLines input={input} lookups={lookups} policy={previewPolicy} editable={editable} busy={busy} canAdd={canAdd} manualAllowed={manualAllowed} issues={issues} collapsed={collapsed} onToggle={(groupId) => setCollapsed((current) => ({ ...current, [groupId]: !current[groupId] }))} onChange={changeLine} onAdd={addLine} onDelete={(lineId) => { if (editable && !busyRef.current) mutate(removeReceiptRows(input, (line) => line.id === lineId, previewPolicy)); }} onDetails={setLineDetails} onPreview={(sourceId) => void preview(sourceId)} onIncomplete={(line) => { const next = validateReceipt(input, previewPolicy, lookups, receiptContext, documentDate).issues.filter((issue) => issue.field.startsWith(`lines.${line.id}.`)); showIssues(next.length ? next : [{ field: `lines.${line.id}.productCode`, message: 'Complete this line before adding another line.' }]); }} complete={complete} register={register} />}
        {tab === 'delivery' && <><ReceiptSection title="Transport details" delivery><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('transporter', 'Transporter', lookups.transporters)}{renderField('vehicle', 'Vehicle Number')}</div></ReceiptSection><ReceiptSection title="Insurance details" delivery><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('insuranceProvider', 'Insurance Provider', lookups.insurers)}{renderField('insuranceDetails', 'Insurance Details')}</div></ReceiptSection></>}
      </div>
    </div></div>
    <ConfirmationDialog isOpen={discard || Boolean(restart)} title={restart ? `Start ${restart} receipt?` : 'Discard changes?'} description={restart ? 'This restarts the unsaved preview with a blank receipt. All current edits will be discarded.' : 'Discard all unsaved receipt input? No receipt, source or stock update was created.'} confirmLabel="Discard" tone="warning" isProcessing={busy} onClose={() => { setDiscard(false); setRestart(null); }} onConfirm={() => { dirty.current = false; if (restart) resetMode(restart); else { setDiscard(false); navigate(catalogue); } }} />
    <SideDrawer isOpen={amountOpen} title="Receipt quantity and reference summary" subtitle="Accepted quantities only. Commercial values are source references, not receipt payable calculations." panelClassName="side-drawer__panel--wide" onClose={() => setAmountOpen(false)}><div className="space-y-4"><ReceiptInfo values={[
      ['Total Received Qty', totals.received], ['Total Line Count', totals.count], ['Total Damage Qty (non-additive)', totals.damage], ['Total Shortage Qty', 'Unavailable — expected consignment basis not verified'], ['Total Excess Qty', 'Unavailable — over-receipt exception held'], ['PO-derived Received Qty', receiptTotals(input.lines.filter((line) => line.source)).received], ['Direct / Manual Received Qty', receiptTotals(input.lines.filter((line) => !line.source)).received],
    ]} /><div className="transaction-preview__section-title">Commercial / Tax Reference Summary</div>{input.lines.filter((line) => line.source).map((line) => <ReceiptInfo key={line.id} values={[[ 'Source', `${line.source!.number} / ${line.source!.lineId}` ], ['Full PO Line Amount Reference', line.commercial.amount], ['PO Purchase Rate Reference', line.commercial.rate], ['PO Discount Reference', line.commercial.discount], ['PO Tax Reference', line.commercial.tax]]} />)}{!input.lines.some((line) => line.source) && <p>Commercial and tax references are unavailable for direct/manual lines.</p>}<p className="field-helper">Incomplete or invalid quantities do not constitute accepted goods. No stock, payable or accounting event is calculated.</p></div></SideDrawer>
    <ReceiptLineDetails line={input.lines.find((line) => line.id === lineDetails) ?? null} onClose={() => setLineDetails(null)} />
    <ReceiptPoPreview open={poPreviewOpen} document={previewPo} loading={previewLoading} error={previewError} onClose={() => { previewRequest.current++; setPoPreviewOpen(false); }} />
    <ReceiptReferences record={record} open={referenceOpen || historyOpen} history={historyOpen} onClose={() => { setReferenceOpen(false); setHistoryOpen(false); }} />
  </AppShell>;
}
function ReceiptSection({ title, delivery = false, children }: { title: string; delivery?: boolean; children: ReactNode }) {
  const heading = <div role="heading" aria-level={2} className="brand-section-title font-semibold">{title}</div>;
  return <section className={`${delivery ? 'rounded-2xl' : 'rounded'} border border-slate-200 bg-white p-4 space-y-4`}>{delivery ? <div className="flex items-center justify-between gap-3">{heading}<ChevronDown size={18} className="text-slate-500" aria-hidden="true" /></div> : heading}{children}</section>;
}
