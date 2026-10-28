import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Ban, ChevronRight, Download, FileClock, FileText, Paperclip, PencilLine, Printer, RotateCcw, Save, Trash2, Upload, XCircle } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import TransactionCreateHeader, { transactionCreateCompactActionsMediaQuery } from '../../components/common/TransactionCreateHeader';
import EditableTransactionGrid from '../../components/common/EditableTransactionGrid';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataGridRowActionMenu, { type DataGridRowActionMenuItem } from '../../components/common/DataGridRowActionMenu';
import SideDrawer from '../../components/common/SideDrawer';
import StatusBadge from '../../components/common/StatusBadge';
import SuccessSummaryDialog from '../../components/common/SuccessSummaryDialog';
import AppDialog from '../../components/app/AppDialog';
import { MasterFormAccordionSection, MasterFormSectionSummary, type MasterFormAccordionSectionState } from '../../experience/components';
import type { EditableGridColumn, EditableGridErrors, EditableGridMobileFieldGroup } from '../../components/common/editableTransactionGridTypes';
import {
  blankInput,
  blankLine,
  demoContext,
  pickLineInput,
  totals,
  type PartsAttachment,
  type PartsAudit,
  type PartsContext,
  type PartsDocument,
  type PartsError,
  type PartsInput,
  type PartsLine,
  type PartsLineInput,
} from './partsDomain';
import { getDemoSources } from './partsSources';
import { partsRepository, type PartsCommand } from './partsRepository';
import { consumeApprovedPartsNavigation, confirmPartsNavigation, installPartsNavigationGuard } from './partsNavigationGuard';
import './partsPrint.css';

type Action = { type: 'delete-line' | 'cancel-line' | 'correct-line' | 'cancel-document' | 'manual-close'; lineId?: string; lineVersion?: number };
type TabKey = 'general' | 'product' | 'additional' | 'history';
type PendingCommand = Omit<PartsCommand, 'id' | 'documentId' | 'expectedVersion'>;

const LIST_ROUTE = '/part-purchase-requisition-1';
const DRAFT_KEY = 'parts-pr-1:unsaved-draft';
const asMessage = (reason: unknown) => reason instanceof Error ? reason.message : 'The change was not saved. Please retry.';
const dateToday = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const formatDate = (value: string) => {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
};
const formatDateTime = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
};
const formatFileSize = (size: number) => size < 1024 * 1024 ? `${Math.max(1, Math.ceil(size / 1024))} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
const formatQuantity = (value: number) => Number.isFinite(value) ? value.toFixed(6).replace(/\.?0+$/, '') || '0' : '0';

function getHistoryDetail(event: PartsAudit): string {
  const before = event.before ? totals(event.before) : null;
  const after = totals(event.after);
  const quantityChanged = before && (before.requested !== after.requested || before.ordered !== after.ordered || before.cancelled !== after.cancelled || before.pending !== after.pending);
  const deletedLine = event.action === 'delete-line' && event.before
    ? event.before.lines.find((line) => !line.deleted && event.after.lines.find((next) => next.id === line.id)?.deleted)
    : undefined;
  if (deletedLine) return `${deletedLine.productName} (${deletedLine.productCode}) removed${event.reason ? ` · ${event.reason}` : ''}`;
  if (quantityChanged && before) return `Requested ${before.requested} → ${after.requested} · Ordered ${before.ordered} → ${after.ordered} · Cancelled ${before.cancelled} → ${after.cancelled} · Pending ${before.pending} → ${after.pending}${event.reason ? ` · ${event.reason}` : ''}`;
  return event.reason || 'Document state committed.';
}

export default function PartsDocumentPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get('id');
  const mode = params.get('mode');
  const requestedAction = params.get('action');
  const requestedLineId = params.get('lineId');
  const context: PartsContext = useMemo(() => demoContext('Manager'), []);
  const sources = useMemo(getDemoSources, []);
  const isCompact = useMediaQuery(transactionCreateCompactActionsMediaQuery, { noSsr: true });
  const [document, setDocument] = useState<PartsDocument | null>(null);
  const [previewNumber, setPreviewNumber] = useState(`PPR-${new Date().getFullYear()}-10001`);
  const [input, setInput] = useState<PartsInput>(() => {
    const initial = blankInput();
    return id ? initial : { ...initial, lines: [blankLine()] };
  });
  const [attachments, setAttachments] = useState<PartsAttachment[]>([]);
  const [staged, setStaged] = useState<PartsAttachment[]>([]);
  const [history, setHistory] = useState<PartsAudit[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<PartsError[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [action, setAction] = useState<Action | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [quantityDrawerOpen, setQuantityDrawerOpen] = useState(false);
  const [failedCommand, setFailedCommand] = useState<PendingCommand | null>(null);
  const [successDocument, setSuccessDocument] = useState<PartsDocument | null>(null);
  const dirtyRef = useRef(false);
  const rollingBackHash = useRef(false);
  const handledActionRef = useRef('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const headerRefs = useRef(new Map<string, HTMLElement>());
  const lineRefs = useRef(new Map<string, HTMLElement>());

  const can = useCallback((grant: string) => context.grants.includes(grant as never), [context]);
  const isNew = !id;
  const isView = mode === 'view';
  const editable = !isView && can(isNew ? 'create' : 'edit') && (!document || document.status === 'Open');
  const activeLines = useMemo(() => document?.lines.filter((line) => !line.deleted) ?? [], [document]);
  const lockedByOrder = activeLines.some((line) => Number(line.orderedQty) > 0);
  const lineEditable = editable && !lockedByOrder;

  const markDirty = () => { dirtyRef.current = true; setDirty(true); };
  const clearDirty = () => { dirtyRef.current = false; setDirty(false); sessionStorage.removeItem(DRAFT_KEY); };
  const restoreDraft = useCallback(() => {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as { route: string; input: PartsInput };
      if (saved.route === window.location.hash && saved.input) {
        setInput(saved.input);
        dirtyRef.current = true;
        setDirty(true);
        setNotice('Recovered unsaved local input.');
      }
    } catch { /* Ignore an invalid local recovery draft. */ }
  }, []);

  const reload = useCallback(async (documentId: string) => {
    const found = await partsRepository.get(context, documentId);
    if (!found) throw new Error('This Part Purchase Requisition is unavailable or outside your scope.');
    setDocument(found);
    setInput({
      department: found.department,
      costCenter: found.costCenter,
      project: found.project,
      priority: found.priority,
      requirementDate: found.requirementDate,
      validTillDate: found.validTillDate,
      supplierReference: found.supplierReference,
      referenceNumber: found.referenceNumber,
      remarks: found.remarks,
      lines: found.lines.filter((line) => !line.deleted).map(pickLineInput),
    });
    const [audit, files] = await Promise.all([
      can('history') ? partsRepository.history(context, documentId) : [],
      can('attachment-view') ? partsRepository.attachments(context, documentId) : [],
    ]);
    setHistory(audit);
    setAttachments(files);
  }, [can, context]);

  useEffect(() => {
    if (!import.meta.env.DEV) {
      setLoadError('Part Purchase Requisition is not published. Production contracts are not configured.');
      setLoading(false);
      return;
    }
    if (!id) {
      if (mode) setLoadError('An ID is required for Edit or View.');
      partsRepository.previewNextNumber().then(setPreviewNumber).catch(() => undefined);
      restoreDraft();
      setLoading(false);
      return;
    }
    if (mode !== 'view' && mode !== 'edit') {
      setLoadError('Choose View or Edit for a saved requisition.');
      setLoading(false);
      return;
    }
    let active = true;
    reload(id).then(() => { if (active) restoreDraft(); }).catch((error: Error) => { if (active) setLoadError(error.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, mode, reload, restoreDraft]);

  useEffect(() => {
    const saveDraft = () => sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ route: window.location.hash, input }));
    return installPartsNavigationGuard({ isDirty: () => dirtyRef.current, saveDraft, clearDraft: () => sessionStorage.removeItem(DRAFT_KEY) });
  }, [input]);

  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current && !consumeApprovedPartsNavigation()) {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ route: window.location.hash, input }));
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const hash = () => {
      if (rollingBackHash.current) { rollingBackHash.current = false; return; }
      if (dirtyRef.current && !consumeApprovedPartsNavigation() && !confirmPartsNavigation()) {
        rollingBackHash.current = true;
        window.location.hash = `${LIST_ROUTE}/new${id ? `?id=${encodeURIComponent(id)}&mode=${mode}` : ''}`;
      }
    };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('hashchange', hash);
    return () => { window.removeEventListener('beforeunload', unload); window.removeEventListener('hashchange', hash); };
  }, [id, input, mode]);

  useEffect(() => {
    if (!document || !requestedAction) return;
    const actionKey = `${document.id}:${requestedAction}:${requestedLineId ?? ''}`;
    if (handledActionRef.current === actionKey) return;
    handledActionRef.current = actionKey;
    if (requestedAction === 'print' && can('print')) window.setTimeout(() => window.print(), 100);
    if (requestedAction === 'cancel-document' && can('cancel')) setAction({ type: 'cancel-document' });
    if (requestedAction === 'manual-close' && can('close')) setAction({ type: 'manual-close' });
    if (requestedAction === 'correct-line' && can('correct')) {
      const eligible = activeLines.filter((line) => Number(line.cancelledQty) > 0);
      const line = eligible.find((item) => item.id === requestedLineId) ?? (eligible.length === 1 ? eligible[0] : undefined);
      if (line) setAction({ type: 'correct-line', lineId: line.id, lineVersion: line.version });
      else { setActiveTab('product'); setNotice('Choose the affected line from its action menu to correct cancellation.'); }
    }
    navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=view`, { replace: true });
  }, [activeLines, can, document, navigate, requestedAction, requestedLineId]);

  const setHeaderRef = (field: string) => (element: HTMLElement | null) => {
    if (element) headerRefs.current.set(field, element);
    else headerRefs.current.delete(field);
  };
  const errorFor = (field: string) => errors.find((error) => error.field === field)?.message;
  const focusFirstIssue = (issues: PartsError[]) => {
    const issue = issues[0];
    if (!issue) return;
    const isLine = issue.field === 'lines' || issue.field.startsWith('lines.');
    const isAdditional = issue.field === 'remarks' || issue.field === 'attachment';
    setActiveTab(isLine ? 'product' : isAdditional ? 'additional' : 'general');
    window.setTimeout(() => {
      const element = isLine ? lineRefs.current.get(issue.field) : headerRefs.current.get(issue.field);
      element?.focus();
      element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
  };

  const setField = (field: keyof Omit<PartsInput, 'lines'>, value: string) => {
    setInput((current) => ({ ...current, [field]: value }));
    markDirty();
  };
  const updateLine = (lineId: string, field: keyof PartsLineInput, value: string) => {
    setInput((current) => ({
      ...current,
      lines: current.lines.map((line) => line.id === lineId
        ? { ...line, [field]: value, ...(field === 'productCode' ? { uom: sources.products.find((product) => product.code === value)?.uoms[0]?.name ?? '', description: sources.products.find((product) => product.code === value)?.description ?? '' } : {}) }
        : line),
    }));
    markDirty();
  };
  const savedLine = (row: PartsLineInput): PartsLine | undefined => document?.lines.find((item) => item.id === row.id);
  const lockedLine = (row: PartsLineInput) => Number(savedLine(row)?.cancelledQty ?? '0') > 0;

  const run = async (command: PendingCommand) => {
    if (dirtyRef.current && command.type !== 'create' && command.type !== 'edit') {
      const issues = [{ field: 'save', message: 'Save your unsaved form changes before this action.' }];
      setErrors(issues);
      focusFirstIssue(issues);
      return;
    }
    setBusy(true);
    setErrors([]);
    setNotice('');
    try {
      const saved = await partsRepository.execute(context, sources, { ...command, id: crypto.randomUUID(), documentId: document?.id, expectedVersion: document?.version });
      await reload(saved.id);
      clearDirty();
      setAction(null);
      setReason('');
      setAmount('');
      setFailedCommand(null);
      const actionLabel: Record<PartsCommand['type'], string> = {
        create: 'created', edit: 'updated', 'delete-line': 'updated', 'cancel-line': 'updated', 'correct-line': 'updated',
        'cancel-document': 'cancelled', 'manual-close': 'closed', expire: 'expired', attach: 'updated', 'remove-attachment': 'updated', 'po-impact': 'updated',
      };
      setNotice(`${saved.number} ${actionLabel[command.type]} successfully.`);
      if (command.type === 'create') {
        setSuccessDocument(saved);
        navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(saved.id)}&mode=view`, { replace: true });
      }
    } catch (failure) {
      const issues = (failure as { issues?: PartsError[] }).issues ?? [{ field: 'save', message: asMessage(failure) }];
      setErrors(issues);
      setFailedCommand(command);
      setNotice('Changes were not saved. Your input remains available for correction and retry.');
      focusFirstIssue(issues);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (isNew) {
      void run({
        type: 'create',
        input,
        initialAttachments: staged.map(({ id: fileId, name, type, size, blob, lineId, uploadedAt, uploadedBy }) => ({ id: fileId, name, type, size, blob, lineId, uploadedAt, uploadedBy })),
      });
    } else {
      void run({ type: 'edit', input });
    }
  };
  const submitAction = () => {
    if (!action || !document) return;
    void run({ type: action.type, lineId: action.lineId, expectedLineVersion: action.lineVersion, amount, reason });
  };
  const onDelete = (line: PartsLineInput) => {
    const saved = savedLine(line);
    if (saved) {
      setAction({ type: 'delete-line', lineId: line.id, lineVersion: saved.version });
      setReason('');
    } else {
      setInput((current) => ({ ...current, lines: current.lines.filter((item) => item.id !== line.id) }));
      markDirty();
    }
  };

  const quantitySummary = useMemo(() => {
    const requested = input.lines.reduce((sum, line) => sum + (Number(line.requestedQty) || 0), 0);
    const ordered = document ? Number(totals(document).ordered) : 0;
    const cancelled = document ? Number(totals(document).cancelled) : 0;
    return { requested: formatQuantity(requested), ordered: formatQuantity(ordered), cancelled: formatQuantity(cancelled), pending: formatQuantity(Math.max(0, requested - ordered - cancelled)), lines: input.lines.length };
  }, [document, input.lines]);

  const gridErrors = useMemo<EditableGridErrors<PartsLineInput>>(() => {
    const result: EditableGridErrors<PartsLineInput> = {};
    errors.forEach((error) => {
      const match = /^lines\.([^.]+)\.(.+)$/.exec(error.field);
      if (!match) return;
      result[match[1]] = { ...result[match[1]], [match[2]]: error.message };
    });
    return result;
  }, [errors]);

  const lineActions = (row: PartsLineInput): DataGridRowActionMenuItem[] => {
    const line = savedLine(row);
    const actions: DataGridRowActionMenuItem[] = [];
    if (!line && lineEditable) actions.push({ id: 'delete', label: 'Delete line', icon: <Trash2 size={15} />, tone: 'danger', onSelect: () => onDelete(row) });
    if (line && can('cancel') && ['Open', 'Partially Ordered'].includes(document?.status ?? '') && Number(line.pendingQty) > 0) actions.push({ id: 'cancel', label: 'Cancel quantity', icon: <Ban size={15} />, onSelect: () => { setAction({ type: 'cancel-line', lineId: line.id, lineVersion: line.version }); setAmount(''); setReason(''); } });
    if (line && can('correct') && document?.status === 'Open' && !lockedByOrder && Number(line.cancelledQty) > 0) actions.push({ id: 'correct', label: 'Correct cancellation', icon: <RotateCcw size={15} />, onSelect: () => { setAction({ type: 'correct-line', lineId: line.id, lineVersion: line.version }); setAmount(''); setReason(''); } });
    if (line && can('delete-line') && lineEditable) actions.push({ id: 'delete', label: 'Delete saved line', icon: <Trash2 size={15} />, tone: 'danger', onSelect: () => onDelete(row) });
    if (!actions.length) actions.push({ id: 'none', label: 'No actions available in this status', disabled: true, onSelect: () => undefined });
    return actions;
  };

  const columnInputRef = (field: string) => (row: PartsLineInput, element: HTMLElement | null) => {
    const key = `lines.${row.id}.${field}`;
    if (element) lineRefs.current.set(key, element);
    else lineRefs.current.delete(key);
  };
  const columns: EditableGridColumn<PartsLineInput>[] = [
    { id: 'sequence', label: 'Line', kind: 'computed', width: 72, locked: true, hideable: false, getValue: (row) => savedLine(row)?.sequence ?? input.lines.findIndex((item) => item.id === row.id) + 1, renderDisplay: (row) => savedLine(row)?.sequence ?? input.lines.findIndex((item) => item.id === row.id) + 1 },
    { id: 'productCode', label: 'Spare Part', kind: 'lookup', required: true, searchable: true, mobileLookup: true, mobilePriority: 1, readOnly: lockedLine, options: sources.products.map((product) => ({ value: product.code, label: `${product.name} (${product.code})` })), getValue: (row) => row.productCode, onChange: (row, value) => updateLine(row.id, 'productCode', value), renderDisplay: (row) => sources.products.find((product) => product.code === row.productCode)?.name ?? row.productCode, inputRef: columnInputRef('productCode') },
    { id: 'description', label: 'Description', kind: 'text', readOnly: true, mobilePriority: 2, getValue: (row) => row.description },
    { id: 'uom', label: 'UOM', kind: 'lookup', required: true, searchable: true, mobileLookup: true, mobilePriority: 1, readOnly: lockedLine, options: (row) => sources.products.find((product) => product.code === row.productCode)?.uoms.map((uom) => ({ value: uom.name, label: uom.name })) ?? [], getValue: (row) => row.uom, onChange: (row, value) => updateLine(row.id, 'uom', value), inputRef: columnInputRef('uom') },
    { id: 'requestedQty', label: 'Requested', kind: 'number', required: true, mobilePriority: 1, readOnly: lockedLine, inputMode: 'decimal', getValue: (row) => row.requestedQty, onChange: (row, value) => updateLine(row.id, 'requestedQty', value), inputRef: columnInputRef('requestedQty') },
    { id: 'orderedQty', label: 'Ordered', kind: 'computed', align: 'right', getValue: (row) => savedLine(row)?.orderedQty ?? '0', renderDisplay: (row) => savedLine(row)?.orderedQty ?? '0' },
    { id: 'cancelledQty', label: 'Cancelled', kind: 'computed', align: 'right', getValue: (row) => savedLine(row)?.cancelledQty ?? '0', renderDisplay: (row) => savedLine(row)?.cancelledQty ?? '0' },
    { id: 'pendingQty', label: 'Pending', kind: 'computed', align: 'right', getValue: (row) => (savedLine(row)?.pendingQty ?? row.requestedQty) || '0', renderDisplay: (row) => <strong className="parts-pr-quantity-accent">{(savedLine(row)?.pendingQty ?? row.requestedQty) || '0'}</strong> },
    { id: 'requirementDate', label: 'Required By', kind: 'date', mobilePriority: 1, readOnly: lockedLine, getValue: (row) => row.requirementDate, onChange: (row, value) => updateLine(row.id, 'requirementDate', value), inputRef: columnInputRef('requirementDate') },
    { id: 'priority', label: 'Priority', kind: 'lookup', searchable: true, mobileLookup: true, mobilePriority: 2, readOnly: lockedLine, options: [{ value: '', label: 'Default' }, ...sources.activePriorities.map((value) => ({ value, label: value }))], getValue: (row) => row.priority, onChange: (row, value) => updateLine(row.id, 'priority', value), inputRef: columnInputRef('priority') },
    { id: 'status', label: 'Status', kind: 'status', getValue: (row) => savedLine(row)?.status ?? 'Open', renderDisplay: (row) => <StatusBadge kind="line-status" value={savedLine(row)?.status ?? 'Open'} /> },
    { id: 'preferredSupplier', label: 'Preferred Supplier', kind: 'lookup', searchable: true, mobileLookup: true, readOnly: lockedLine, options: [{ value: '', label: 'None' }, ...sources.suppliers], getValue: (row) => row.preferredSupplier, onChange: (row, value) => updateLine(row.id, 'preferredSupplier', value), inputRef: columnInputRef('preferredSupplier') },
    { id: 'costCenter', label: 'Cost Center', kind: 'lookup', searchable: true, mobileLookup: true, readOnly: lockedLine, options: [{ value: '', label: 'None' }, ...sources.costCenters], getValue: (row) => row.costCenter, onChange: (row, value) => updateLine(row.id, 'costCenter', value), inputRef: columnInputRef('costCenter') },
    { id: 'project', label: 'Project', kind: 'lookup', searchable: true, mobileLookup: true, readOnly: lockedLine, options: [{ value: '', label: 'None' }, ...sources.projects], getValue: (row) => row.project, onChange: (row, value) => updateLine(row.id, 'project', value), inputRef: columnInputRef('project') },
    { id: 'remarks', label: 'Line Remarks', kind: 'remarks', readOnly: lockedLine, getValue: (row) => row.remarks, onChange: (row, value) => updateLine(row.id, 'remarks', value), inputRef: columnInputRef('remarks') },
    { id: 'poReferences', label: 'PO References', kind: 'computed', getValue: (row) => savedLine(row)?.poReferences.map((reference) => reference.poId).join(', ') ?? '', renderDisplay: (row) => savedLine(row)?.poReferences.length ? savedLine(row)?.poReferences.map((reference) => `${reference.poId} (${reference.quantity})`).join(', ') : '—' },
    { id: 'lineActions', label: 'Actions', kind: 'computed', align: 'center', locked: true, hideable: false, width: 84, getValue: () => '', renderDisplay: (row) => <DataGridRowActionMenu triggerLabel="Line actions" menuLabel="Part line actions" actions={lineActions(row)} /> },
  ];

  const mobileFieldGroups = useMemo<EditableGridMobileFieldGroup<PartsLineInput>[]>(() => [
    { id: 'product', label: 'Part', columnIds: ['productCode', 'description', 'uom'] },
    { id: 'requirement', label: 'Requirement', columnIds: ['requestedQty', 'requirementDate', 'priority', 'remarks'] },
    { id: 'progress', label: 'Progress', columnIds: ['orderedQty', 'cancelledQty', 'pendingQty', 'status', 'poReferences'] },
    { id: 'accounting', label: 'Accounting and supplier', columnIds: ['preferredSupplier', 'costCenter', 'project'] },
    { id: 'actions', label: 'Actions', columnIds: ['lineActions'] },
  ], []);
  const gridLayout = columns.map((column) => ({ key: column.id, label: column.label, visible: true, locked: column.locked }));
  const gridViewPresets = [
    { id: 'entry', label: 'Entry', description: 'Core part and quantity fields.', columnIds: ['sequence', 'productCode', 'description', 'uom', 'requestedQty', 'orderedQty', 'cancelledQty', 'pendingQty', 'requirementDate', 'status', 'lineActions'] },
    { id: 'all', label: 'All fields', description: 'All Parts requisition line fields.', columnIds: columns.map((column) => column.id) },
  ];

  const attach = async (files: FileList | null) => {
    if (!files) return;
    const now = new Date().toISOString();
    const items: PartsAttachment[] = Array.from(files).map((file) => ({ id: crypto.randomUUID(), documentId: document?.id ?? '', name: file.name, type: file.type, size: file.size, blob: file, uploadedAt: now, uploadedBy: context.userName }));
    if (isNew) { setStaged((current) => [...current, ...items]); markDirty(); return; }
    for (const file of items) await run({ type: 'attach', attachment: file });
  };
  const download = (file: PartsAttachment) => {
    const url = URL.createObjectURL(file.blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const print = () => { if (document && can('print')) window.print(); };

  const sectionState = (fields: string[], hasData: boolean, complete = false): MasterFormAccordionSectionState => {
    if (errors.some((error) => fields.some((field) => error.field === field || error.field.startsWith(`${field}.`)))) return 'error';
    if (complete) return 'complete';
    return hasData ? 'partial' : 'default';
  };
  const stateLabel = (state: MasterFormAccordionSectionState) => state === 'complete' ? 'Complete' : state === 'error' ? 'Needs attention' : state === 'partial' ? 'In progress' : undefined;
  const requisitionState = sectionState(['priority', 'requirementDate', 'validTillDate'], Boolean(input.priority || input.requirementDate || input.validTillDate), Boolean(input.priority && input.requirementDate));
  const accountingState = sectionState(['department', 'costCenter', 'project', 'supplierReference', 'referenceNumber'], Boolean(input.department || input.costCenter || input.project || input.supplierReference || input.referenceNumber));
  const productState = sectionState(['lines'], input.lines.length > 0, input.lines.length > 0 && errors.every((error) => !error.field.startsWith('lines')) && input.lines.every((line) => line.productCode && line.uom && Number(line.requestedQty) > 0));
  const additionalState = sectionState(['remarks', 'attachment'], Boolean(input.remarks || attachments.length || staged.length), Boolean(input.remarks || attachments.length || staged.length));

  const tabs = [
    { id: 'general' as const, label: 'General Details' },
    { id: 'product' as const, label: 'Product Details' },
    { id: 'additional' as const, label: 'Additional Details' },
    ...(document && can('history') ? [{ id: 'history' as const, label: 'History' }] : []),
  ];
  const options = (values: string[]) => [{ value: '', label: 'Select' }, ...values.map((value) => ({ value, label: value }))];

  const renderTabs = () => <div className="create-pr-tabs"><div className="create-pr-tabs__list" role="tablist" aria-label="Part Purchase Requisition sections">{tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} className={`create-pr-tab ${activeTab === tab.id ? 'create-pr-tab--active' : 'create-pr-tab--inactive'}`} onClick={() => setActiveTab(tab.id)}><span className="create-pr-tab__label">{tab.label}</span></button>)}</div></div>;

  const renderGeneral = () => <div className="form-layout-sections">
    <div className="create-pr-master-section"><MasterFormAccordionSection title="Requisition Details" description="Capture the department, priority, and required dates." defaultOpen state={requisitionState} stateLabel={stateLabel(requisitionState)} statePresentation="label" summary={<MasterFormSectionSummary items={[input.department || null, input.priority || null, input.requirementDate ? `Required ${formatDate(input.requirementDate)}` : null]} />}><div className="form-layout-section__fields" style={{ '--form-layout-columns': 4 } as React.CSSProperties}>
      <FormField label="Department"><Select ref={setHeaderRef('department') as React.Ref<HTMLSelectElement>} value={input.department} onChange={(event) => setField('department', event.target.value)} disabled={!editable} options={[{ value: '', label: 'Select department' }, ...sources.departments]} error={errorFor('department')} mobileLookup searchable lookupTitle="Select department" searchPlaceholder="Search departments" /></FormField>
      <FormField label="Priority"><Select ref={setHeaderRef('priority') as React.Ref<HTMLSelectElement>} value={input.priority} onChange={(event) => setField('priority', event.target.value)} disabled={!editable} options={options(sources.activePriorities)} error={errorFor('priority')} mobileLookup searchable lookupTitle="Select priority" searchPlaceholder="Search priorities" /></FormField>
      <FormField label="Requirement Date"><Input ref={setHeaderRef('requirementDate') as React.Ref<HTMLInputElement>} type="date" value={input.requirementDate} onChange={(event) => setField('requirementDate', event.target.value)} readOnly={!editable} error={errorFor('requirementDate')} /></FormField>
      <FormField label="Valid Till Date"><Input ref={setHeaderRef('validTillDate') as React.Ref<HTMLInputElement>} type="date" value={input.validTillDate} onChange={(event) => setField('validTillDate', event.target.value)} readOnly={!editable} error={errorFor('validTillDate')} /></FormField>
    </div></MasterFormAccordionSection></div>
    <div className="create-pr-master-section"><MasterFormAccordionSection title="Accounting and References" description="Associate optional accounting, project, supplier, and source references." defaultOpen state={accountingState} stateLabel={stateLabel(accountingState)} statePresentation="label" summary={<MasterFormSectionSummary items={[input.costCenter ? `Cost Center ${input.costCenter}` : null, input.project ? `Project ${input.project}` : null, input.supplierReference ? `Supplier ${input.supplierReference}` : null, input.referenceNumber ? `Reference ${input.referenceNumber}` : null]} />}><div className="form-layout-section__fields" style={{ '--form-layout-columns': 4 } as React.CSSProperties}>
      <FormField label="Cost Center"><Select ref={setHeaderRef('costCenter') as React.Ref<HTMLSelectElement>} value={input.costCenter} onChange={(event) => setField('costCenter', event.target.value)} disabled={!editable} options={[{ value: '', label: 'Select cost center' }, ...sources.costCenters]} error={errorFor('costCenter')} mobileLookup searchable lookupTitle="Select cost center" searchPlaceholder="Search cost centers" /></FormField>
      <FormField label="Project"><Select ref={setHeaderRef('project') as React.Ref<HTMLSelectElement>} value={input.project} onChange={(event) => setField('project', event.target.value)} disabled={!editable} options={[{ value: '', label: 'Select project' }, ...sources.projects]} error={errorFor('project')} mobileLookup searchable lookupTitle="Select project" searchPlaceholder="Search projects" /></FormField>
      <FormField label="Supplier Reference"><Select ref={setHeaderRef('supplierReference') as React.Ref<HTMLSelectElement>} value={input.supplierReference} onChange={(event) => setField('supplierReference', event.target.value)} disabled={!editable} options={[{ value: '', label: 'Select supplier' }, ...sources.suppliers]} error={errorFor('supplierReference')} mobileLookup searchable lookupTitle="Select supplier" searchPlaceholder="Search suppliers" /></FormField>
      <FormField label="Reference Number"><Input ref={setHeaderRef('referenceNumber') as React.Ref<HTMLInputElement>} value={input.referenceNumber} onChange={(event) => setField('referenceNumber', event.target.value)} readOnly={!editable} error={errorFor('referenceNumber')} /></FormField>
    </div></MasterFormAccordionSection></div>
  </div>;

  const renderProducts = () => <div className="form-layout-sections"><div className="create-pr-master-section"><MasterFormAccordionSection title="Parts" description="Add eligible spare parts, quantities, required dates, and line references." defaultOpen state={productState} stateLabel={stateLabel(productState)} statePresentation="label" summary={<MasterFormSectionSummary items={[`${input.lines.length} ${input.lines.length === 1 ? 'line' : 'lines'}`, `Requested ${quantitySummary.requested}`, `Pending ${quantitySummary.pending}`]} />}><EditableTransactionGrid gridId="parts-pr-1-lines" title="Spare parts demand" lineCountLabel={String(input.lines.length)} hideHeaderIdentity primaryActionLabel="Add line" rows={input.lines} columns={columns} rowId={(row) => row.id} errors={gridErrors} validationDisplay="row-summary" readOnly={!lineEditable} layoutColumns={gridLayout} viewPresets={gridViewPresets} defaultViewId="entry" footerAggregates={{ requestedQty: quantitySummary.requested, orderedQty: quantitySummary.ordered, cancelledQty: quantitySummary.cancelled, pendingQty: quantitySummary.pending }} ariaLabel="Parts requisition lines" mobileEditorTitle={(_row, index) => `Part line ${index + 1}`} mobileLayout={{ breakpoint: 'tablet-portrait', presentation: 'compact-inline', stickyAddAction: true, stickyActionOffset: 'var(--create-pr-mobile-grid-action-offset, 0px)', inlineFieldIds: ['productCode', 'uom', 'requestedQty', 'requirementDate', 'priority', 'remarks'], showIssueSummary: true, editorPresentation: 'accordions', editorAccordionDefaults: { newRowOpenGroupIds: ['product'], existingRowOpenGroupIds: ['product'] }, fieldGroups: mobileFieldGroups }} getMobileRowSummary={(row, { rowIndex, firstError }) => ({ title: row.productCode ? `${row.productCode} - ${sources.products.find((product) => product.code === row.productCode)?.name ?? row.productCode}` : `Line ${rowIndex + 1}`, subtitle: row.uom ? `UOM ${row.uom}` : 'Select part and UOM', status: <StatusBadge kind="line-status" value={savedLine(row)?.status ?? 'Open'} />, detail: firstError, metrics: [{ label: 'Requested', value: row.requestedQty || '0' }, { label: 'Pending', value: (savedLine(row)?.pendingQty ?? row.requestedQty) || '0' }] })} isRowComplete={(row) => Boolean(row.productCode && row.uom && Number(row.requestedQty) > 0)} onAddRow={() => { const line = blankLine(); setInput((current) => ({ ...current, lines: [...current.lines, line] })); markDirty(); return line.id; }} emptyState="Add the first spare part line to start this requisition." /></MasterFormAccordionSection></div></div>;

  const files = [...attachments, ...staged];
  const renderAdditional = () => <div className="form-layout-sections">
    <div className="create-pr-master-section"><MasterFormAccordionSection title="Remarks" description="Keep one document-level note with this requisition." defaultOpen state={additionalState} stateLabel={stateLabel(additionalState)} statePresentation="label" summary={<MasterFormSectionSummary items={[input.remarks ? `${input.remarks.slice(0, 70)}${input.remarks.length > 70 ? '…' : ''}` : null]} />}><div className="form-layout-section__fields" style={{ '--form-layout-columns': 1 } as React.CSSProperties}><FormField label="Remarks"><Textarea ref={setHeaderRef('remarks') as React.Ref<HTMLTextAreaElement>} value={input.remarks} onChange={(event) => setField('remarks', event.target.value)} readOnly={!editable} error={errorFor('remarks')} maxLength={500} /></FormField></div></MasterFormAccordionSection></div>
    <div className="create-pr-master-section"><MasterFormAccordionSection title="Attachments" description="Add supporting files to the committed requisition record." defaultOpen state={files.length ? 'complete' : 'default'} stateLabel={files.length ? 'Complete' : undefined} statePresentation="label" summary={<MasterFormSectionSummary items={[files.length ? `${files.length} supporting ${files.length === 1 ? 'file' : 'files'}` : null]} />}>
      <div className="parts-pr-attachments"><input ref={fileInputRef} className="sr-only" type="file" multiple aria-label="Attach supporting documents" onChange={(event) => { void attach(event.target.files); event.target.value = ''; }} />
        {editable && can('attachment-add') && <button type="button" className="btn btn--outline btn--icon-left" onClick={() => fileInputRef.current?.click()}><Upload size={15} />Add files</button>}
        {files.length === 0 ? <div className="parts-pr-attachments__empty"><Paperclip size={24} /><strong>No supporting files</strong><span>Add quotations, specifications, or other demand evidence when available.</span></div> : <ul className="parts-pr-attachments__list">{files.map((file) => <li key={file.id} className="parts-pr-attachment-row"><span className="parts-pr-attachment-row__icon"><FileText size={18} /></span><span className="parts-pr-attachment-row__identity"><button type="button" onClick={() => download(file)}>{file.name}</button><small>{formatFileSize(file.size)} · {file.uploadedBy ?? document?.updatedBy ?? context.userName} · {formatDateTime(file.uploadedAt)}</small></span><span className="parts-pr-attachment-row__actions"><button type="button" className="btn btn--ghost btn--sm" onClick={() => download(file)}><Download size={14} />Download</button>{editable && can('attachment-remove') && <button type="button" className="btn btn--ghost btn--sm parts-pr-danger-action" onClick={() => { if (isNew) { setStaged((current) => current.filter((item) => item.id !== file.id)); markDirty(); } else void run({ type: 'remove-attachment', attachmentId: file.id }); }}><Trash2 size={14} />Remove</button>}</span></li>)}</ul>}
      </div>
    </MasterFormAccordionSection></div>
  </div>;

  const renderHistory = () => <div className="form-layout-sections"><div className="create-pr-master-section"><MasterFormAccordionSection title="Document History" description="Review committed lifecycle events and quantity changes." defaultOpen state={history.length ? 'complete' : 'default'} stateLabel={history.length ? `${history.length} events` : undefined} statePresentation="label" summary={<MasterFormSectionSummary items={[history.length ? `Last activity ${formatDateTime(history[history.length - 1]?.at)}` : null]} />}>
    {history.length === 0 ? <div className="parts-pr-history-empty"><FileClock size={24} /><span>No audit events are available.</span></div> : <ol className="parts-pr-history">{history.slice().reverse().map((event) => <li key={event.id} className="parts-pr-history__event"><span className="parts-pr-history__marker" aria-hidden="true" /><div><div className="parts-pr-history__heading"><strong>{event.action.replace(/-/g, ' ')}</strong><time>{formatDateTime(event.at)}</time></div><p>{getHistoryDetail(event)}</p><small>{event.actor}</small></div></li>)}</ol>}
  </MasterFormAccordionSection></div></div>;

  const title = isNew ? 'New Part Purchase Requisition' : isView ? document?.number ?? 'Part Purchase Requisition' : 'Edit Part Purchase Requisition';
  const requestBack = () => dirtyRef.current ? setDiscardOpen(true) : navigate(LIST_ROUTE);
  const discard = () => { clearDirty(); setDiscardOpen(false); navigate(LIST_ROUTE); };
  const renderEditActions = () => <div className="transaction-create-action-cluster"><button type="button" className="btn btn--outline" disabled={busy} onClick={() => setDiscardOpen(true)}>Discard</button><button type="button" className="btn btn--primary" disabled={busy} onClick={save}><Save size={15} />{busy ? 'Saving…' : 'Save'}</button></div>;
  const documentActions: DataGridRowActionMenuItem[] = document ? [
    { id: 'edit', label: 'Edit', icon: <PencilLine size={15} />, disabled: !can('edit') || document.status !== 'Open' || lockedByOrder, onSelect: () => navigate(`${LIST_ROUTE}/new?id=${encodeURIComponent(document.id)}&mode=edit`) },
    { id: 'cancel', label: 'Cancel requisition', icon: <Ban size={15} />, disabled: !can('cancel') || document.status !== 'Open' || lockedByOrder, tone: 'danger', onSelect: () => { setAction({ type: 'cancel-document' }); setReason(''); } },
    { id: 'close', label: 'Manual Close', icon: <XCircle size={15} />, disabled: !can('close') || !['Open', 'Partially Ordered'].includes(document.status), onSelect: () => { setAction({ type: 'manual-close' }); setReason(''); } },
  ] : [];
  const renderViewActions = () => document ? <div className="transaction-create-action-cluster">{can('print') && <button type="button" className="btn btn--outline" onClick={print}><Printer size={15} />Print</button>}<DataGridRowActionMenu triggerLabel={`Actions for ${document.number}`} menuLabel={`${document.number} actions`} actions={documentActions} /></div> : undefined;

  const renderSummaryBar = () => <div className={`create-pr-summary-bar parts-pr-summary-bar ${isCompact ? 'create-pr-summary-bar--with-actions' : ''}`}><div className="create-pr-summary-shell"><div className="create-pr-summary-intelligence"><span className={`create-pr-summary-status-chip ${dirty ? 'create-pr-summary-status-chip--warning' : 'create-pr-summary-status-chip--success'}`}>{dirty ? 'Unsaved changes' : document?.status ?? 'New'}</span><span className="create-pr-summary-context">{quantitySummary.lines} active {quantitySummary.lines === 1 ? 'line' : 'lines'}</span></div><div className="parts-pr-summary-metrics"><div className="create-pr-summary-metric create-pr-summary-metric--right"><span className="create-pr-summary-label">Requested</span><span className="create-pr-summary-value">{quantitySummary.requested}</span></div><div className="create-pr-summary-metric create-pr-summary-metric--right"><span className="create-pr-summary-label">Ordered</span><span className="create-pr-summary-value">{quantitySummary.ordered}</span></div><div className="create-pr-summary-metric create-pr-summary-metric--right"><span className="create-pr-summary-label">Cancelled</span><span className="create-pr-summary-value">{quantitySummary.cancelled}</span></div><div className="create-pr-summary-metric create-pr-summary-metric--emphasis create-pr-summary-metric--right"><span className="create-pr-summary-label">Pending</span><button type="button" className="create-pr-summary-trigger" onClick={() => setQuantityDrawerOpen(true)}><span className="create-pr-summary-value create-pr-summary-value--accent">{quantitySummary.pending}</span><ChevronRight size={18} /></button></div></div>{isCompact && editable && <div className="create-pr-summary-actions"><button type="button" className="btn btn--primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div>}</div></div>;

  return <AppShell activeLeaf="part-purchase-requisition-1" contentClassName="create-pr-shell" bottomBar={!loading && !loadError ? renderSummaryBar() : undefined}>
    <TransactionCreateHeader
      title={title}
      backLabel="Back to Part Purchase Requisitions"
      onBack={requestBack}
      identityContent={<div className="transaction-create-header__title-wrap"><div className="transaction-create-header__title-row"><h1 className="brand-page-title transaction-create-header__title">{title}</h1>{document && <StatusBadge kind="parts-requisition-status" value={document.status} />}</div><dl className="transaction-create-header__meta" aria-label="Document metadata"><div className="transaction-create-header__meta-item"><dt className="transaction-create-header__meta-label">Doc Date</dt><dd className="transaction-create-header__meta-value">{formatDate(document?.documentDate ?? dateToday())}</dd></div><div className="transaction-create-header__meta-item"><dt className="transaction-create-header__meta-label">Doc Number</dt><dd className="transaction-create-header__meta-value">{document?.number ?? previewNumber}</dd></div></dl></div>}
      primaryActions={!isCompact ? editable ? renderEditActions() : renderViewActions() : undefined}
      actionRow={document && <div className="parts-pr-contract-note">Create Purchase Order becomes available after the committed PO contract is verified.</div>}
    />

    <div className="create-pr-page create-pr-page--structured create-pr-page--with-summary-bar parts-pr-document-page mx-auto w-full max-w-[1800px]">
      <div className="create-pr-tab-row">{renderTabs()}</div>
      <div className="create-pr-body space-y-6">
        {loading && <div className="space-y-3" aria-live="polite"><div className="h-16 animate-pulse rounded bg-slate-100" /><div className="h-48 animate-pulse rounded bg-slate-100" /></div>}
        {loadError && <div className="parts-pr-state parts-pr-state--error" role="alert"><FileText size={28} /><h2>Requisition unavailable</h2><p>{loadError}</p><button type="button" className="btn btn--outline" onClick={() => navigate(LIST_ROUTE)}>Back to catalogue</button></div>}
        {!loading && !loadError && <>
          {notice && <div className="brand-message px-4 py-3 text-sm" role="status">{notice}</div>}
          {errors.length > 0 && <div className="brand-message brand-message--error px-4 py-3 text-sm" role="alert"><strong>Please correct these issues:</strong><ul className="mt-2 list-disc pl-5">{errors.map((error, index) => <li key={`${error.field}-${index}`}>{error.message}</li>)}</ul></div>}
          {activeTab === 'general' && renderGeneral()}
          {activeTab === 'product' && renderProducts()}
          {activeTab === 'additional' && renderAdditional()}
          {activeTab === 'history' && renderHistory()}
        </>}
      </div>
    </div>

    {document && can('print') && <article className="parts-print-sheet" data-print-entity="part-purchase-requisition-1"><h1>Part Purchase Requisition</h1><p>{document.number} · {document.status}</p><p>Date: {document.documentDate} · Organisation: {document.organisationName} · Branch: {document.branchName} · Requester: {document.requesterName}</p><p>Requirement Date: {document.requirementDate || '—'} · Priority: {document.priority || '—'}</p><table><thead><tr><th>#</th><th>Part</th><th>UOM</th><th>Requested</th><th>Ordered</th><th>Cancelled</th><th>Pending</th></tr></thead><tbody>{document.lines.filter((line) => !line.deleted).map((line) => <tr key={line.id}><td>{line.sequence}</td><td>{line.productName} ({line.productCode})</td><td>{line.uom}</td><td>{line.requestedQty}</td><td>{line.orderedQty}</td><td>{line.cancelledQty}</td><td>{line.pendingQty}</td></tr>)}</tbody></table><p>Total requested {totals(document).requested} · Ordered {totals(document).ordered} · Cancelled {totals(document).cancelled} · Pending {totals(document).pending}</p>{document.remarks && <p>Remarks: {document.remarks}</p>}</article>}

    <AppDialog open={Boolean(action)} onClose={() => !busy && setAction(null)} title={action ? ({ 'delete-line': 'Delete saved line', 'cancel-line': 'Cancel line quantity', 'correct-line': 'Correct cancellation', 'cancel-document': 'Cancel requisition', 'manual-close': 'Manual Close' }[action.type]) : ''} actions={<><button type="button" className="btn btn--outline" disabled={busy} onClick={() => setAction(null)}>Back</button><button type="button" className={`btn ${action?.type === 'delete-line' || action?.type === 'cancel-document' ? 'parts-pr-danger-button' : 'btn--primary'}`} disabled={busy || !reason.trim() || ((action?.type === 'cancel-line' || action?.type === 'correct-line') && !amount.trim())} onClick={submitAction}>{busy ? 'Processing…' : 'Confirm'}</button></>}>
      <div className="space-y-4"><p className="brand-page-subtitle">This governed action is committed only after all quantity, status, version, and permission rules pass.</p>{(action?.type === 'cancel-line' || action?.type === 'correct-line') && <FormField label="Quantity" required><Input type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} error={errorFor('amount')} /></FormField>}<FormField label="Reason" required><Textarea value={reason} onChange={(event) => setReason(event.target.value)} error={errorFor('reason')} /></FormField></div>
    </AppDialog>

    <ConfirmationDialog isOpen={discardOpen} title="Discard unsaved changes?" description="Your unsaved Part Purchase Requisition input will be cleared and you will return to the catalogue." confirmLabel="Discard" cancelLabel="Keep editing" tone="danger" onConfirm={discard} onClose={() => setDiscardOpen(false)} compactPresentation="bottom-sheet" />
    <ConfirmationDialog isOpen={Boolean(failedCommand)} title="Changes were not saved" description={errors[0]?.message ?? 'The local browser transaction failed. Your input is still available.'} confirmLabel="Retry" cancelLabel="Close" tone="warning" isProcessing={busy} onConfirm={() => { if (failedCommand) void run(failedCommand); }} onClose={() => setFailedCommand(null)} compactPresentation="bottom-sheet" />
    <SuccessSummaryDialog isOpen={Boolean(successDocument)} title="Part Purchase Requisition created" documentLabel="Requisition" documentNumber={successDocument?.number ?? ''} sectionTitle="Committed quantity" items={[{ label: 'Requested', value: successDocument ? totals(successDocument).requested : '0' }, { label: 'Ordered', value: successDocument ? totals(successDocument).ordered : '0' }, { label: 'Cancelled', value: successDocument ? totals(successDocument).cancelled : '0' }]} totalLabel="Pending" totalValue={successDocument ? totals(successDocument).pending : '0'} primaryActionLabel="View requisition" onPrimaryAction={() => setSuccessDocument(null)} onPrint={successDocument && can('print') ? () => window.print() : undefined} onClose={() => setSuccessDocument(null)} />

    <SideDrawer isOpen={quantityDrawerOpen} title="Quantity breakdown" subtitle="Current totals across active Part Purchase Requisition lines." panelClassName="side-drawer__panel--narrow" onClose={() => setQuantityDrawerOpen(false)} footer={<button type="button" className="btn btn--primary" onClick={() => setQuantityDrawerOpen(false)}>Done</button>}>
      <div className="parts-pr-quantity-drawer"><div><span>Active lines</span><strong>{quantitySummary.lines}</strong></div><div><span>Total Requested</span><strong>{quantitySummary.requested}</strong></div><div><span>Total Ordered</span><strong>{quantitySummary.ordered}</strong></div><div><span>Total Cancelled</span><strong>{quantitySummary.cancelled}</strong></div><div className="parts-pr-quantity-drawer__pending"><span>Total Pending</span><strong>{quantitySummary.pending}</strong></div></div>
    </SideDrawer>
  </AppShell>;
}
