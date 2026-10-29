import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import TransactionCreateHeader, { transactionCreateCompactActionsMediaQuery } from '../../components/common/TransactionCreateHeader';
import AmountBreakdownDrawer from '../../components/common/AmountBreakdownDrawer';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import SuccessSummaryDialog from '../../components/common/SuccessSummaryDialog';
import DataGridRowActionMenu, { type DataGridRowActionMenuItem } from '../../components/common/DataGridRowActionMenu';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import StatusBadge from '../../components/common/StatusBadge';
import AppDialog from '../../components/app/AppDialog';
import { formatDate } from '../../utils/dateFormat';
import { businessDate, type PartsDocument } from '../parts-purchase-requisition-1/partsDomain';
import { blankPoInput, blankPoLine, inputFromPo, partsPurchaseOrderContext as context, pickPoInput, poTotals, requirePoPolicy, validatePoInput, PartsPurchaseOrderDomainError, type LookupOption, type PartsPurchaseOrderAction, type PartsPurchaseOrderAudit, type PartsPurchaseOrderDocument, type PartsPurchaseOrderError, type PartsPurchaseOrderInput, type PartsPurchaseOrderLineInput } from './partsPurchaseOrderDomain';
import { getPartsPurchaseOrderSources } from './partsPurchaseOrderSources';
import { hasDownstreamImpact, partsPurchaseOrderRepository, poCommandSignature, type PartsPurchaseOrderCommand, type PoSourceVersions } from './partsPurchaseOrderRepository';
import { addPoRequisition, changePoEntryLine, displayPoEntryLine, groupPoEntryLines, isPoEntryLineComplete, isPoSavedLineLocked, matchPoRequisitions, mayAddPoManual, removePoRequisition, compatiblePoRequisition, type PoRequisitionSummary } from './partsPurchaseOrderEntry';
import PartsPurchaseOrderLines, { type PoEditableLineField } from './PartsPurchaseOrderLines';
import { PartsPoHistoryDrawer, PartsPoLineDetails, PartsPoRequisitionPreview } from './PartsPurchaseOrderDrawers';
import { consumeApprovedPartsPurchaseOrderNavigation, confirmPartsPurchaseOrderNavigation, installPartsPurchaseOrderNavigationGuard } from './partsPurchaseOrderNavigationGuard';
import { partsPurchaseOrderHolds } from './partsPurchaseOrderPolicy';
import { createPoId } from './partsPurchaseOrderId';
import './partsPurchaseOrder.css';

const LIST_ROUTE = '/part-purchase-order';
const DRAFT_KEY = 'parts-po:unsaved-draft';
type HeaderField = Exclude<keyof PartsPurchaseOrderInput, 'lines'>;
type Command = Omit<PartsPurchaseOrderCommand, 'id' | 'documentId' | 'expectedVersion'>;
type Tab = 'general' | 'product' | 'delivery';
const can = (action: PartsPurchaseOrderAction) => context.published && context.grants.includes(action);
const message = (error: unknown) => error instanceof Error ? error.message : 'The operation could not be completed. Please retry.';
const currency = (value: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value));
const deliveryFields: HeaderField[] = ['deliveryLocation', 'shipToLocation', 'deliveryDate', 'shippingTerms', 'shippingMethod', 'shippingInstruction', 'transporter'];
const sourceRevision = (source: PoRequisitionSummary) => JSON.stringify([source.version, source.lines.map((line) => [line.lineId, line.lineVersion, line.pendingQty])]);
const date = (value: string) => value ? formatDate(value.length === 10 ? `${value}T00:00:00` : value) : '—';

export default function PartsPurchaseOrderDocumentPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  const mode = params.get('mode');
  return <PurchaseOrderDocument key={`${id ?? 'new'}:${mode ?? ''}`} id={id} mode={mode} printRequested={params.get('print') === '1'} />;
}

function PurchaseOrderDocument({ id, mode, printRequested }: { id: string | null; mode: string | null; printRequested: boolean }) {
  const navigate = useNavigate();
  const sources = useMemo(getPartsPurchaseOrderSources, []);
  const compact = useMediaQuery(transactionCreateCompactActionsMediaQuery, { noSsr: true });
  const [document, setDocument] = useState<PartsPurchaseOrderDocument | null>(null);
  const [input, setInput] = useState(blankPoInput);
  const inputRef = useRef(input); inputRef.current = input;
  const [successDocument, setSuccessDocument] = useState<PartsPurchaseOrderDocument | null>(null);
  const [tab, setTab] = useState<Tab>('general');
  const [historyOpen, setHistoryOpen] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab') === 'history' && can('history'));
  const [history, setHistory] = useState<PartsPurchaseOrderAudit[]>([]);
  const [amountOpen, setAmountOpen] = useState(false);
  const [detailLineId, setDetailLineId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<PartsPurchaseOrderError[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [, setDirty] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [pendingSupplier, setPendingSupplier] = useState<string | null>(null);
  const [deleteLine, setDeleteLine] = useState<{ id: string; version: number } | null>(null);
  const [reason, setReason] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [expectedSources, setExpectedSources] = useState<PoSourceVersions>({});
  const requestIdentity = useRef<{ signature: string; id: string } | null>(null);
  const fieldRefs = useRef(new Map<string, HTMLElement>());
  const pendingFocus = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const busyRef = useRef(false);
  const rollingBackHash = useRef(false);
  const [requisitions, setRequisitions] = useState<PoRequisitionSummary[]>([]);
  const [sourceSearch, setSourceSearch] = useState('');
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceError, setSourceError] = useState('');
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const selectingRef = useRef(false);
  const [activeOption, setActiveOption] = useState(-1);
  const pickerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewDocument, setPreviewDocument] = useState<PartsDocument | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const previewRequest = useRef(0);
  const routeHash = window.location.hash;
  const editable = !loading && !loadError && mode !== 'view' && can(id ? 'edit' : 'create') && (!document || document.status === 'Open');
  const sourceAllowed = can('source-pr') && sources.policy.prSelection !== 'Not Allowed';
  const errorFor = (field: string) => errors.find((error) => error.field === field)?.message;
  const markDirty = () => { dirtyRef.current = true; setDirty(true); setNotice(''); };
  const clearDirty = () => { dirtyRef.current = false; setDirty(false); sessionStorage.removeItem(DRAFT_KEY); };
  const related = useCallback(async (documentId: string) => ({ audit: can('history') ? await partsPurchaseOrderRepository.history(context, documentId) : [] }), []);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!can('view')) throw new Error('You do not have access to Part Purchase Orders.');
      requirePoPolicy(sources);
      if ((!id && mode) || (id && mode !== 'view' && mode !== 'edit')) throw new Error('Choose a valid New, View, or Edit purchase order link.');
      let nextInput = blankPoInput();
      let savedVersion: number | undefined;
      if (id) {
        const found = await partsPurchaseOrderRepository.get(context, id);
        if (!found) throw new Error('This Part Purchase Order is unavailable or outside your scope.');
        const details = await related(id);
        const sourceState = mode === 'edit' && can('source-pr') ? await partsPurchaseOrderRepository.sourceState(context, id) : { versions: {}, available: {} as Record<string, string> };
        if (!active) return;
        setDocument(found);
        savedVersion = found.version;
        nextInput = inputFromPo(found);
        nextInput.lines = nextInput.lines.map((line) => line.source ? { ...line, source: { ...line.source, pendingQtyAtSelection: sourceState.available[line.id] ?? line.source.pendingQtyAtSelection } } : line);
        setExpectedSources(sourceState.versions);
        setHistory(details.audit);
      }
      if (!active) return;
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw && mode !== 'view') {
        try {
          const draft = JSON.parse(raw) as { route: string; version?: number; input: PartsPurchaseOrderInput; sources?: PoSourceVersions };
          // A draft must belong to this exact route and saved revision.
          if (draft.route === routeHash && draft.version === savedVersion && draft.input && Array.isArray(draft.input.lines)) {
            nextInput = pickPoInput(draft.input);
            if (draft.sources) setExpectedSources(draft.sources);
            dirtyRef.current = true;
            setDirty(true);
            setNotice('Recovered unsaved local input. Reattach any files that had not been saved.');
          }
        } catch { /* Ignore an invalid recovery draft. */ }
      }
      setInput(nextInput);
    };
    void load().catch((error: unknown) => { if (active) setLoadError(message(error)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, mode, related, routeHash, sources]);

  useEffect(() => {
    const saveDraft = () => sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ route: routeHash, version: document?.version, input, sources: expectedSources }));
    const uninstall = installPartsPurchaseOrderNavigationGuard({ isDirty: () => dirtyRef.current, saveDraft, clearDraft: () => sessionStorage.removeItem(DRAFT_KEY) });
    const unload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current && !consumeApprovedPartsPurchaseOrderNavigation()) {
        saveDraft(); event.preventDefault(); event.returnValue = '';
      }
    };
    const hashChange = () => {
      if (rollingBackHash.current) { rollingBackHash.current = false; return; }
      if (dirtyRef.current && !consumeApprovedPartsPurchaseOrderNavigation() && !confirmPartsPurchaseOrderNavigation()) {
        rollingBackHash.current = true;
        window.location.hash = routeHash;
      }
    };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('hashchange', hashChange);
    return () => { uninstall(); window.removeEventListener('beforeunload', unload); window.removeEventListener('hashchange', hashChange); };
  }, [document?.version, input, routeHash, expectedSources]);

  useEffect(() => { if (printRequested) setNotice(partsPurchaseOrderHolds.output); }, [printRequested]);


  const groups = groupPoEntryLines(input.lines);
  const orderedLines = groups.flatMap((group) => group.lines);
  const manualAllowed = editable && mayAddPoManual(input, context, sources);
  const isComplete = (line: PartsPurchaseOrderLineInput) => isPoEntryLineComplete(line, input, sources, document?.documentDate ?? businessDate(new Date().toISOString()));
  const canAdd = manualAllowed && (!orderedLines.length || isComplete(orderedLines[orderedLines.length - 1]));
  const displayedLines = input.lines.flatMap((line) => { const displayed = displayPoEntryLine(line, document, sources); return displayed ? [displayed] : []; });
  const totals = poTotals({ lines: displayedLines });
  const supplier = document && document.supplierId === input.supplierId ? document.supplierSnapshot : sources.suppliers.find((item) => item.id === input.supplierId);
  const selectedGroups = groups.filter((group) => group.sourceId);
  const matching = matchPoRequisitions(requisitions, input, sources, sourceSearch);
  const selectionLimit = !sources.policy.multiplePrs && selectedGroups.length > 0;
  const registerField = useCallback((field: string, element: HTMLElement | null) => { if (element) fieldRefs.current.set(field, element); else fieldRefs.current.delete(field); }, []);
  const loadSources = useCallback(async () => {
    if (!sourceAllowed) return;
    setSourceLoading(true); setSourceError('');
    try { setRequisitions(await partsPurchaseOrderRepository.eligibleRequisitions(context, sources)); }
    catch (error) { setSourceError(message(error)); }
    finally { setSourceLoading(false); }
  }, [sourceAllowed, sources]);
  useEffect(() => { if (editable && sourceAllowed) void loadSources(); }, [editable, sourceAllowed, loadSources]);
  useEffect(() => {
    if (!pendingFocus.current || tab !== 'product') return;
    fieldRefs.current.get(`lines.${pendingFocus.current}.productCode`)?.focus(); pendingFocus.current = null;
  }, [input.lines, tab]);
  useEffect(() => { setActiveOption(-1); }, [sourceSearch, requisitions]);
  useEffect(() => () => { previewRequest.current++; }, []);
  const showIssues = (issues: PartsPurchaseOrderError[]) => {
    setErrors(issues);
    const first = issues[0]; if (!first) return;
    if (first.field === 'lines' || first.field.startsWith('lines.')) {
      setTab('product');
      const lineId = first.field.split('.')[1];
      const group = groups.find((item) => item.lines.some((line) => line.id === lineId));
      if (group) setCollapsed((current) => ({ ...current, [group.id]: false }));
    } else if (deliveryFields.includes(first.field as HeaderField) || first.field.startsWith('insurance')) setTab('delivery');
    else setTab('general');
    window.setTimeout(() => {
      const element = fieldRefs.current.get(first.field) ?? (first.field.startsWith('lines.') ? fieldRefs.current.get(`lines.${first.field.split('.')[1]}.productCode`) : searchRef.current);
      element?.focus(); element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 100);
  };
  const setField = (field: HeaderField, value: string) => {
    if (!editable || busyRef.current || selectingRef.current) return;
    if (field === 'supplierId' && value !== input.supplierId && input.lines.some((line) => line.source)) { setPendingSupplier(value); return; }
    setInput((current) => ({ ...current, [field]: value, ...(field === 'insuranceProvider' ? { insuranceAddress: '' } : {}), ...(field === 'shipToLocation' ? { lines: current.lines.map((line) => !line.shipToLocation || line.shipToLocation === current.shipToLocation ? { ...line, shipToLocation: value } : line) } : {}) })); markDirty();
  };
  const run = async (command: Command) => {
    if (busyRef.current) return null;
    busyRef.current = true; setBusy(true); setErrors([]); setNotice('');
    try {
      const saved = await partsPurchaseOrderRepository.execute(context, sources, {
        ...command, id: (() => { const signature = poCommandSignature({ ...command, id: '', documentId: document?.id, expectedVersion: document?.version, expectedLines: Object.fromEntries((document?.lines ?? []).filter((line) => !line.deleted).map((line) => [line.id, line.version])), expectedSources }); if (requestIdentity.current?.signature !== signature) requestIdentity.current = { signature, id: createPoId() }; return requestIdentity.current.id; })(), documentId: document?.id, expectedVersion: document?.version, expectedLines: Object.fromEntries((document?.lines ?? []).filter((line) => !line.deleted).map((line) => [line.id, line.version])), expectedSources,
      });
      setDocument(saved); setInput(inputFromPo(saved)); clearDirty(); setDeleteLine(null);
      setNotice('Part Purchase Order saved successfully.');
      // The transaction is already committed; a detail refresh failure must not be reported as a failed save.
      try { const details = await related(saved.id); const sourceState = can('source-pr') ? await partsPurchaseOrderRepository.sourceState(context, saved.id) : { versions: {}, available: {} as Record<string, string> }; setExpectedSources(sourceState.versions); setInput((current) => ({ ...current, lines: current.lines.map((line) => line.source ? { ...line, source: { ...line.source, pendingQtyAtSelection: sourceState.available[line.id] ?? line.source.pendingQtyAtSelection } } : line) })); setHistory(details.audit); }
      catch (error) { setNotice(`The order was saved. Supporting details could not be refreshed: ${message(error)}`); }
      if (!id) setSuccessDocument(saved);
      return saved;
    } catch (error) {
      showIssues(error instanceof PartsPurchaseOrderDomainError ? error.issues : [{ field: 'document', message: message(error) }]);
      return null;
    } finally { busyRef.current = false; setBusy(false); }
  };
  const save = () => {
    if (!editable || busyRef.current || selectingRef.current) return;
    const issues = validatePoInput(input, sources, document?.documentDate ?? businessDate(new Date().toISOString()));
    if (issues.length) { showIssues(issues); return; }
    void run({ type: document ? 'edit' : 'create', input });
  };
  const selectRequisition = async (summary: PoRequisitionSummary) => {
    if (!editable || !sourceAllowed || busyRef.current || selectingRef.current) return;
    const snapshot = inputRef.current;
    selectingRef.current = true; setSelectingId(summary.id); setSourceError('');
    try {
      const [fresh] = await partsPurchaseOrderRepository.eligibleRequisitions(context, sources, summary.id);
      if (!fresh || sourceRevision(compatiblePoRequisition(fresh, snapshot, sources)) !== sourceRevision(summary)) { await loadSources(); throw new Error('This requisition changed. Review the refreshed suggestions and select it again.'); }
      if (inputRef.current !== snapshot) throw new Error('Order details changed. Please select the requisition again.');
      const next = addPoRequisition(snapshot, fresh, context, sources);
      setInput(next); markDirty(); setSourceSearch(''); setSourceOpen(true); setActiveOption(-1);
      setCollapsed((current) => ({ ...current, [`pr:${fresh.id}`]: false })); searchRef.current?.focus();
    } catch (error) { setSourceError(message(error)); }
    finally { selectingRef.current = false; setSelectingId(null); window.setTimeout(() => searchRef.current?.focus(), 0); }
  };
  const removeRequisition = (sourceId: string) => {
    if (!editable || busyRef.current || selectingRef.current) return;
    try { setInput(removePoRequisition(input, sourceId, document, context, sources)); markDirty(); setSourceError(''); }
    catch (error) { setSourceError(message(error)); }
  };
  const addLine = () => {
    if (!canAdd || busyRef.current || selectingRef.current) return;
    const line = { ...blankPoLine(), shipToLocation: input.shipToLocation };
    pendingFocus.current = line.id; setTab('product'); setCollapsed((current) => ({ ...current, manual: false }));
    setInput((current) => ({ ...current, lines: [...current.lines, line] })); markDirty();
  };
  const changeLine = (lineId: string, field: PoEditableLineField, value: string) => {
    if (!editable || busyRef.current || selectingRef.current) return;
    setInput((current) => ({ ...current, lines: current.lines.map((line) => line.id === lineId ? changePoEntryLine(line, field, value, sources) : line) })); markDirty();
  };
  const deleteRow = (line: PartsPurchaseOrderLineInput) => {
    if (!editable || busyRef.current || selectingRef.current) return;
    const saved = document?.lines.find((item) => item.id === line.id);
    if (saved) {
      if (!can('delete-line') || saved.source || isPoSavedLineLocked(saved)) return;
      if (dirtyRef.current) { setNotice('Save changes before deleting a saved direct line.'); return; }
      setReason(''); setErrors([]); setDeleteLine({ id: saved.id, version: saved.version }); return;
    }
    const lines = input.lines.filter((item) => item.id !== line.id);
    setInput({ ...input, lines: lines.length || !mayAddPoManual({ ...input, lines }, context, sources) ? lines : [{ ...blankPoLine(), shipToLocation: input.shipToLocation }] }); markDirty();
  };
  const openPreview = async (sourceId: string) => {
    if (!can('source-pr')) return;
    const request = ++previewRequest.current;
    setPreviewId(sourceId); setPreviewDocument(null); setPreviewError(''); setPreviewLoading(true);
    try { const result = await partsPurchaseOrderRepository.sourceRequisition(context, sourceId); if (request === previewRequest.current) setPreviewDocument(result); }
    catch (error) { if (request === previewRequest.current) setPreviewError(message(error)); }
    finally { if (request === previewRequest.current) setPreviewLoading(false); }
  };
  const closeSuccess = () => { const saved = successDocument; setSuccessDocument(null); if (saved) navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(saved.id)}&mode=view`, { replace: true }); };
  const requestBack = () => { if (!busyRef.current && !selectingRef.current) { if (dirtyRef.current) setDiscardOpen(true); else navigate(LIST_ROUTE); } };
  const title = document ? `${mode === 'view' ? 'View' : 'Edit'} Part Purchase Order` : 'New Part Purchase Order';
  const documentActions: DataGridRowActionMenuItem[] = [
    ...(document && can('history') ? [{ id: 'history', label: 'History', onSelect: () => setHistoryOpen(true) }] : []),
    ...(document ? [{ id: 'cancel', label: 'Cancel — awaiting quantity verification', disabled: true, onSelect: () => setNotice(partsPurchaseOrderHolds.cancellation) }, { id: 'close', label: 'Manual Close — awaiting quantity verification', disabled: true, onSelect: () => setNotice(partsPurchaseOrderHolds.close) }] : []),
    ...(document && (can('print') || can('export')) ? [{ id: 'output', label: 'Print / Share — unavailable', disabled: true, onSelect: () => setNotice(partsPurchaseOrderHolds.output) }] : []),
  ];
  const renderActions = () => <div className="transaction-create-action-cluster">
    {editable && <><button type="button" className="btn btn--outline" disabled={busy || Boolean(selectingId)} onClick={() => setDiscardOpen(true)}>Discard</button><button type="button" className="btn btn--primary" disabled={busy || Boolean(selectingId)} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></>}
    {document && mode === 'view' && can('edit') && <button type="button" className="btn btn--outline" disabled={document.status !== 'Open' || busy} onClick={() => navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=edit`)}>Edit</button>}
    {documentActions.length > 0 && <DataGridRowActionMenu triggerLabel="Purchase Order actions" menuLabel="Purchase Order actions" actions={documentActions} />}
  </div>;
  const renderField = (field: HeaderField, label: string, options?: LookupOption[], type = 'text', maxLength?: number) => {
    const protectedField = field === 'supplierId' ? !can('supplier-edit') || Boolean(document && hasDownstreamImpact(document)) : Boolean(document && hasDownstreamImpact(document) && deliveryFields.includes(field));
    const disabled = !editable || busy || Boolean(selectingId) || protectedField;
    const common = { 'aria-label': label, value: input[field], disabled, error: errorFor(field), ref: (element: HTMLInputElement | HTMLSelectElement | null) => registerField(field, element), onChange: (event: { target: { value: string } }) => setField(field, event.target.value) };
    return <FormField label={label} required={field === 'supplierId'}>{options ? <Select {...common}><option value="">Select {label}</option>{input[field] && !options.some((item) => item.value === input[field]) && <option value={input[field]} disabled>{input[field]}</option>}{options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</Select> : <Input {...common} type={type} maxLength={maxLength} />}</FormField>;
  };
  const readField = (label: string, value: string | undefined) => <FormField key={label} label={label}><Input aria-label={label} readOnly value={value || '—'} /></FormField>;
  const tabs: Array<{ id: Tab; label: string }> = [{ id: 'general', label: 'General Details' }, { id: 'product', label: 'Product Details' }, { id: 'delivery', label: 'Delivery Details' }];
  const picker = <div ref={pickerRef} className="po-create__requisition-picker parts-po-source-picker" onBlur={() => setTimeout(() => { if (!pickerRef.current?.contains(window.document.activeElement)) setSourceOpen(false); }, 0)}>
    <div className="po-create__requisition-search"><div className="po-create__requisition-search-shell"><Search size={17} className="po-create__requisition-search-icon" aria-hidden="true" />
      {selectedGroups.map((group) => { const savedSource = document?.lines.some((line) => !line.deleted && line.source?.documentId === group.sourceId); return <span key={group.id} className="po-create__selected-chip"><span className="po-create__selected-chip-text">{group.number}</span>{editable && <button type="button" className="po-create__selected-chip-remove" aria-label={`Remove ${group.number}`} title={savedSource ? partsPurchaseOrderHolds.release : `Remove ${group.number}`} disabled={savedSource || busy || Boolean(selectingId)} onClick={() => removeRequisition(group.sourceId!)}><X size={13} /></button>}</span>; })}
      {editable && <input ref={searchRef} className="search-input po-create__requisition-search-input" aria-label="Search Parts Purchase Requisitions" role="combobox" aria-autocomplete="list" aria-expanded={sourceOpen && !selectionLimit} aria-controls="parts-po-pr-options" aria-activedescendant={activeOption >= 0 ? `parts-po-pr-option-${activeOption}` : undefined} placeholder={selectionLimit ? 'One requisition permitted' : 'Search Purchase Requisition'} value={sourceSearch} disabled={!sourceAllowed || selectionLimit || busy || Boolean(selectingId)} onFocus={() => setSourceOpen(true)} onChange={(event) => { setSourceSearch(event.target.value); setSourceOpen(true); }} onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); setSourceOpen(false); }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setSourceOpen(true); setActiveOption((index) => matching.length ? (index < 0 ? (event.key === 'ArrowDown' ? 0 : matching.length - 1) : (index + (event.key === 'ArrowDown' ? 1 : -1) + matching.length) % matching.length) : -1); }
        if (event.key === 'Enter' && sourceOpen && activeOption >= 0 && matching[activeOption]) { event.preventDefault(); void selectRequisition(matching[activeOption]); }
      }} />}
    </div></div>
    {editable && sourceOpen && !selectionLimit && sourceAllowed && <div className="po-create__requisition-results" id="parts-po-pr-options" role="listbox" aria-label="Eligible Parts Purchase Requisitions" aria-busy={sourceLoading || Boolean(selectingId)}>
      {sourceLoading ? <p className="parts-po-picker-state" role="status">Loading requisitions…</p> : sourceError ? <div className="parts-po-picker-state" role="alert">{sourceError}<button type="button" className="btn btn--outline" onClick={() => void loadSources()}>Retry</button></div> : !matching.length ? <p className="parts-po-picker-state">No eligible requisitions match your search.</p> : <table className="po-create__requisition-results-table"><thead><tr>{['PR Number', 'Supplier Reference', 'Requester', 'Created Date', 'Aging', 'Status'].map((label) => <th key={label}>{label}</th>)}</tr></thead><tbody>{matching.map((summary, index) => <tr className="po-create__requisition-results-row" key={summary.id} id={`parts-po-pr-option-${index}`} role="option" aria-selected={activeOption === index} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActiveOption(index)} onClick={() => void selectRequisition(summary)}><td className="po-create__requisition-results-number">{summary.number}</td><td>{sources.suppliers.find((item) => item.id === summary.supplierReference)?.name ?? (summary.supplierReference || '—')}</td><td>{summary.requesterName}</td><td>{date(summary.createdAt)}</td><td>{Math.max(0, Math.floor((Date.parse(businessDate(new Date().toISOString())) - Date.parse(businessDate(summary.createdAt))) / 86400000))} days</td><td><StatusBadge kind="parts-requisition-status" value={summary.status} /></td></tr>)}</tbody></table>}
    </div>}
  </div>;
  return <AppShell activeLeaf="part-purchase-order" bottomBar={!loading && !loadError ? <div className={`po-create__summary-bar ${compact ? 'po-create__summary-bar--with-actions' : ''}`}><div className="po-create__summary-shell"><div className="po-create__summary-metric po-create__summary-metric--right"><span className="po-create__summary-label">Parts Subtotal</span><strong className="po-create__summary-value">{currency(totals.subtotal)}</strong></div><div className="po-create__summary-divider" aria-hidden="true" /><div className="po-create__summary-metric po-create__summary-metric--emphasis po-create__summary-metric--right"><span className="po-create__summary-label">Parts Grand Total</span><div className="po-create__summary-net-row"><button type="button" className="po-create__summary-trigger" onClick={() => setAmountOpen(true)}><strong className="po-create__summary-value po-create__summary-value--accent">{currency(totals.grandTotal)}</strong><ChevronRight size={18} className="po-create__summary-chevron" /></button></div>{Number(totals.discount) > 0 && <span className="po-create__summary-badge">Discount {currency(totals.discount)}</span>}</div>{compact && <div className="po-create__summary-actions">{renderActions()}</div>}</div></div> : undefined}>
    <div className="create-pr-page parts-po-entry">
      <TransactionCreateHeader title={title} backLabel="Back to Part Purchase Orders" onBack={requestBack} statusLabel={document?.status ?? 'New'} meta={[{ label: 'Doc Number', value: document?.number ?? 'Assigned on save' }, { label: 'Doc Date', value: date(document?.documentDate ?? businessDate(new Date().toISOString())) }]} primaryActions={!compact && !loading && !loadError ? renderActions() : undefined} actionRow={!loading && !loadError && (sourceAllowed || selectedGroups.length > 0) ? <>{picker}{sourceError && !sourceOpen && <p className="field-error" role="alert">{sourceError}</p>}</> : undefined} />
      <div className="mx-auto flex w-full max-w-[1800px] flex-col gap-6 px-6 py-3">
        {loading && <p role="status">Loading Part Purchase Order…</p>}{loadError && <p role="alert">{loadError}</p>}
        {!loading && !loadError && <>
          <div className="create-pr-tabs"><div className="create-pr-tabs__list" role="tablist" aria-label="Part Purchase Order sections">{tabs.map((item) => <button key={item.id} type="button" role="tab" id={`parts-po-tab-${item.id}`} aria-controls="parts-po-panel" aria-selected={tab === item.id} tabIndex={tab === item.id ? 0 : -1} className={`create-pr-tab create-pr-tab--${tab === item.id ? 'active' : 'inactive'}`} onClick={() => setTab(item.id)} onKeyDown={(event) => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const index = tabs.findIndex((candidate) => candidate.id === tab); const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]; setTab(next.id); window.document.getElementById(`parts-po-tab-${next.id}`)?.focus(); }}><span className="create-pr-tab__label">{item.label}</span></button>)}</div></div>
          {notice && <div className="brand-message px-4 py-3 text-sm" role="status">{notice}</div>}{errors.length > 0 && <div className="brand-message brand-message--error px-4 py-3 text-sm" role="alert"><strong>Please correct these issues:</strong><ul className="list-disc pl-5">{errors.map((error, index) => <li key={`${error.field}-${index}`}>{error.message}</li>)}</ul></div>}
          <div id="parts-po-panel" role="tabpanel" aria-labelledby={`parts-po-tab-${tab}`} className="space-y-6">
            {tab === 'general' && <>
              <Section title="Basic Details"><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('supplierId', 'Supplier', sources.suppliers.map((item) => ({ value: item.id, label: item.name })))}{readField('Linked Purchase Requisitions', selectedGroups.map((group) => group.number).join(', '))}{renderField('department', 'Department', sources.departments)}{renderField('priority', 'Priority', sources.priorities.map((value) => ({ value, label: value })))}{renderField('requirementDate', 'Requirement Date', undefined, 'date')}{renderField('validTillDate', 'Valid Till Date', undefined, 'date')}{renderField('referenceNumber', 'Quotation / Reference Number', undefined, 'text', 50)}{readField('Place of Supply', document?.supplierId === input.supplierId ? document.placeOfSupply : sources.suppliers.find((item) => item.id === input.supplierId)?.placeOfSupply)}</div></Section>
              <Section title="Identity and Supplier Details"><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{readField('Organisation', document?.organisationName ?? context.organisationName)}{readField('Branch', document?.branchName ?? context.branchName)}{readField('Buyer', document?.buyerName ?? context.userName)}{readField('Creation Mode', document?.creationMode ?? (selectedGroups.length ? 'Purchase Requisition-based' : 'Direct'))}{readField('Created By', document?.createdBy ?? context.userName)}{readField('Created On', document ? date(document.createdAt) : 'Assigned on save')}{readField('Supplier Contact', supplier?.contactName)}{readField('Supplier Contact Number', supplier?.contactNumber)}{readField('Supplier Email', supplier?.email)}{readField('GSTIN', supplier?.gstin)}{readField('Supplier Address', supplier?.address)}</div></Section>
              <Section title="Payment Details"><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('paymentMode', 'Payment Mode', sources.paymentModes)}{renderField('paymentMethod', 'Payment Method', sources.paymentMethods)}{renderField('paymentTerm', 'Payment Terms', sources.paymentTerms)}{readField('Currency', document?.currency ?? 'INR')}{readField('Exchange Rate', document?.exchangeRate ?? '1')}</div></Section>
              <Section title="Remarks"><FormField label="Remarks"><Textarea ref={(element) => registerField('remarks', element)} aria-label="Remarks" value={input.remarks} readOnly={!editable} disabled={busy || Boolean(selectingId)} maxLength={2000} error={errorFor('remarks')} onChange={(event) => setField('remarks', event.target.value)} /></FormField></Section>
              {(can('attachment-view') || can('attachment-add')) && <Section title="Attachments"><p className="brand-page-subtitle">{partsPurchaseOrderHolds.attachment}</p>{can('attachment-add') && <button type="button" className="btn btn--outline" disabled>Add files</button>}</Section>}
            </>}
            {tab === 'product' && <><PartsPurchaseOrderLines input={input} document={document} sources={sources} editable={editable} busy={busy || Boolean(selectingId)} commercialEditable={can('commercial-edit')} canPreview={can('source-pr')} canDelete={can('delete-line')} canCancel={can('cancel')} canAdd={canAdd} manualAllowed={manualAllowed} errors={errors} collapsed={collapsed} onToggle={(groupId) => setCollapsed((current) => ({ ...current, [groupId]: !current[groupId] }))} onAdd={addLine} onChange={changeLine} onDelete={deleteRow} onDetails={setDetailLineId} onPreview={(sourceId) => void openPreview(sourceId)} onIncomplete={(line) => { const issues = validatePoInput(input, sources, document?.documentDate ?? businessDate(new Date().toISOString())).filter((error) => error.field.startsWith(`lines.${line.id}.`)); showIssues(issues.length ? issues : [{ field: `lines.${line.id}.productCode`, message: 'Select a product and complete this line before adding another line.' }]); }} isComplete={isComplete} registerField={registerField} />{document && <div className="flex gap-3"><StatusBadge kind="parts-purchase-order-status" value={document.receiptProgress} /><StatusBadge kind="parts-purchase-order-status" value={document.invoiceProgress} /></div>}</>}
            {tab === 'delivery' && <>
              <Section title="Shipping Details" delivery><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('deliveryLocation', 'Delivery Location', sources.locations)}{renderField('shipToLocation', 'Ship-to Location', sources.locations)}{renderField('deliveryDate', 'Delivery / Promise Date', undefined, 'date')}{renderField('shippingTerms', 'Shipping Terms', sources.shippingTerms)}{renderField('shippingMethod', 'Shipping Method', sources.shippingMethods)}{renderField('transporter', 'Transporter', sources.transporters)}{renderField('shippingInstruction', 'Shipping Instruction', undefined, 'text', 500)}</div></Section>
              <Section title="Insurance Details" delivery><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{renderField('insuranceProvider', 'Insurance Provider', sources.insuranceProviders)}{renderField('insuranceContactName', 'Contact Name', undefined, 'text', 100)}{renderField('insuranceContactNumber', 'Contact Number', undefined, 'text', 20)}{renderField('insurancePolicyNumber', 'Policy Number', undefined, 'text', 50)}{renderField('insuranceAddress', 'Insurance Address', sources.insuranceProviders.find((item) => item.value === input.insuranceProvider)?.addresses ?? [])}</div></Section>
            </>}
          </div>
        </>}
      </div>
    </div>
    <ConfirmationDialog isOpen={discardOpen} title="Discard changes?" description="Do you want to discard your unsaved changes?" confirmLabel="Yes" cancelLabel="No" tone="warning" compactPresentation="bottom-sheet" isProcessing={busy || Boolean(selectingId)} onClose={() => setDiscardOpen(false)} onConfirm={() => { clearDirty(); setDiscardOpen(false); navigate(LIST_ROUTE); }} />
    <ConfirmationDialog isOpen={pendingSupplier !== null} title="Change Supplier?" description="All selected requisition and manual lines will be checked against the new Supplier. Ineligible lines must be corrected or removed before Save." confirmLabel="Change Supplier" onClose={() => setPendingSupplier(null)} onConfirm={() => { const next = { ...input, supplierId: pendingSupplier ?? '' }; setInput(next); setPendingSupplier(null); markDirty(); setErrors(validatePoInput(next, sources, document?.documentDate ?? businessDate(new Date().toISOString())).filter((error) => error.field.endsWith('.productCode'))); setNotice('Supplier changed. Review all lines before saving.'); }} />
    <AppDialog open={Boolean(deleteLine)} onClose={() => !busy && setDeleteLine(null)} title="Delete saved line" disableBackdropClose={busy} disableEscapeClose={busy} actions={<><button type="button" className="btn btn--outline" disabled={busy} onClick={() => setDeleteLine(null)}>Back</button><button type="button" className="btn btn--primary" disabled={busy || !reason.trim()} onClick={() => { if (deleteLine) void run({ type: 'delete-line', lineId: deleteLine.id, expectedLineVersion: deleteLine.version, reason }); }}>Confirm</button></>}><FormField label="Reason" required><Textarea aria-label="Reason" value={reason} error={errorFor('reason')} onChange={(event) => setReason(event.target.value)} /></FormField>{errors.map((error, index) => <p key={index} role="alert">{error.message}</p>)}</AppDialog>
    <SuccessSummaryDialog isOpen={Boolean(successDocument)} title="Part Purchase Order created" documentLabel="Purchase Order" documentNumber={successDocument?.number ?? ''} sectionTitle="Order Summary" items={[{ label: 'Parts', value: String(successDocument?.lines.filter((line) => !line.deleted).length ?? 0) }, { label: 'Valid Till Date', value: date(successDocument?.validTillDate ?? '') }, { label: 'Priority', value: successDocument?.priority ?? '' }, { label: 'Discount', value: currency(successDocument ? poTotals(successDocument).discount : '0') }, { label: 'Tax', value: currency(successDocument ? poTotals(successDocument).tax : '0') }]} totalLabel="Parts Grand Total" totalValue={currency(successDocument ? poTotals(successDocument).grandTotal : '0')} primaryActionLabel="Back to Part Purchase Orders" onPrimaryAction={() => { setSuccessDocument(null); navigate(LIST_ROUTE); }} onClose={closeSuccess} />
    <AmountBreakdownDrawer isOpen={amountOpen} title="Part Purchase Order Amount" totalLabel="Parts Grand Total" totalValue={currency(totals.grandTotal)} items={[{ label: 'Parts Subtotal', value: currency(totals.subtotal) }, { label: 'Discount', value: currency(totals.discount) }, { label: 'Taxable Amount', value: currency(totals.taxable) }, { label: 'Tax', value: currency(totals.tax) }, { label: 'Header Charges', value: 'Not configured' }, { label: 'Total Charges', value: 'Not configured' }]} note={`Local demonstration: sample INR pricing and tax. ${partsPurchaseOrderHolds.charges}${displayedLines.length !== input.lines.length ? ' Complete invalid or unfinished lines to complete the totals.' : ''}`} onClose={() => setAmountOpen(false)} />
    {can('history') && document && <PartsPoHistoryDrawer open={historyOpen} events={history} onClose={() => setHistoryOpen(false)} />}
    <PartsPoRequisitionPreview open={Boolean(previewId)} document={previewDocument} loading={previewLoading} error={previewError} onClose={() => { previewRequest.current += 1; setPreviewId(null); }} />
    <PartsPoLineDetails line={input.lines.find((line) => line.id === detailLineId) ?? null} document={document} sources={sources} onClose={() => setDetailLineId(null)} onPreview={can('source-pr') ? (sourceId) => { setDetailLineId(null); void openPreview(sourceId); } : undefined} />
  </AppShell>;
}

function Section({ title, delivery = false, children }: { title: string; delivery?: boolean; children: ReactNode }) {
  const heading = <div role="heading" aria-level={2} className="brand-section-title font-semibold">{title}</div>;
  return <section className={`${delivery ? 'rounded-2xl' : 'rounded'} border border-slate-200 bg-white p-4 space-y-4`}>
    {delivery ? <div className="flex items-center justify-between gap-3">{heading}<ChevronDown size={18} className="text-slate-500" aria-hidden="true" /></div> : heading}
    {children}
  </section>;
}
