import { Fragment, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { Input, Select } from '../../components/common/FormControls';
import { handleGridLastCellTab } from '../../components/common/gridKeyboard';
import { receiptGroups, receiptTotals, type ReceiptInput, type ReceiptIssue, type ReceiptLine, type ReceiptLookups, type ReceiptPolicy } from './partsReceiptDomain';

export type ReceiptLineField = 'productCode' | 'description' | 'uom' | 'receivedQty' | 'damageQty' | 'damageReason' | 'supplierInvoiceQty' | 'location' | 'storage' | 'tracking' | 'remarks';
interface Props {
  input: ReceiptInput; lookups: ReceiptLookups; policy: ReceiptPolicy; editable: boolean; busy: boolean; canAdd: boolean; manualAllowed: boolean;
  issues: ReceiptIssue[]; collapsed: Record<string, boolean>; onToggle: (id: string) => void; onChange: (id: string, field: ReceiptLineField, value: string) => void;
  onAdd: () => void; onDelete: (id: string) => void; onDetails: (id: string) => void; onPreview: (id: string) => void; onIncomplete: (line: ReceiptLine) => void;
  complete: (line: ReceiptLine) => boolean; register: (field: string, element: HTMLElement | null) => void;
}
const columns = [['actions', 'Action'], ['sequence', 'Line No.'], ['productCode', 'Product Code'], ['productName', 'Product Name'], ['description', 'Description'], ['uom', 'UOM'], ['ordered', 'PO Ordered Qty'], ['previous', 'PO Already Received Qty'], ['pending', 'PO Pending Receipt Qty'], ['receivedQty', 'Accepted Received Qty'], ['damageQty', 'Damage Qty'], ['damageReason', 'Damage Reason'], ['supplierInvoiceQty', 'Supplier Invoice Qty Reference'], ['shortage', 'Shortage Qty'], ['excess', 'Excess Qty'], ['location', 'Line Receiving Location'], ['storage', 'Storage Location'], ['tracking', 'Batch / Serial Reference'], ['rate', 'PO Rate Reference'], ['discount', 'PO Discount Reference'], ['tax', 'PO Tax Reference'], ['amount', 'PO Line Amount Reference'], ['origin', 'Line Origin'], ['source', 'Source PO'], ['remarks', 'Line Remarks'], ['total', 'Accepted Qty']] as const;
export default function PartsReceiptLines(props: Props) {
  const groups = receiptGroups(props.input.lines); const visible = groups.filter((group) => !props.collapsed[group.id]).flatMap((group) => group.lines); const totals = receiptTotals(props.input.lines);
  const cell = (line: ReceiptLine, key: typeof columns[number][0]) => {
    const readonly = !props.editable || props.busy; const issue = props.issues.find((item) => item.field === `lines.${line.id}.${key}`)?.message;
    const ref = (element: HTMLInputElement | HTMLSelectElement | null) => props.register(`lines.${line.id}.${key}`, element);
    const label = `${line.productCode || 'New part'} ${columns.find(([id]) => id === key)?.[1]}`;
    const control = 'create-pr-grid__control';
    const display = (value?: string, numeric = false) => <Input ref={ref} aria-label={label} value={value ?? 'Unavailable'} readOnly className={`${control} ${control}--readonly ${numeric ? `${control}--number` : ''}`} />;
    const edit = (field: ReceiptLineField, disabled = readonly, numeric = false) => <Input ref={ref} aria-label={label} value={line[field]} readOnly={disabled} error={issue} inputMode={numeric ? 'decimal' : undefined} onChange={(event) => props.onChange(line.id, field, event.target.value)} onKeyDown={field === 'remarks' && !readonly ? (event: KeyboardEvent<HTMLInputElement>) => handleGridLastCellTab({ event, line, lineIndex: visible.findIndex((item) => item.id === line.id), lines: visible, canAddLine: props.manualAllowed, isLineComplete: props.complete, onAddLine: props.onAdd, onIncompleteLine: props.onIncomplete }) : undefined} className={`${control} ${control}--${disabled ? 'readonly' : 'input'} ${numeric ? `${control}--number` : ''}`} />;
    const select = (field: ReceiptLineField, options: { value: string; label: string }[], disabled = readonly) => disabled ? display(line[field]) : <Select ref={ref} aria-label={label} value={line[field]} error={issue} options={[{ value: '', label: 'Select' }, ...options, ...(line[field] && !options.some((option) => option.value === line[field]) ? [{ value: line[field], label: `${line[field]} (unavailable)` }] : [])]} onChange={(event) => props.onChange(line.id, field, event.target.value)} className={`${control} ${control}--select`} />;
    if (key === 'actions') return <div className="parts-receipt-line-actions"><button type="button" className="create-pr-grid__delete" aria-label={`Remove ${line.productCode || 'new part'}`} disabled={readonly} onClick={() => props.onDelete(line.id)}><Trash2 size={15} /></button><button type="button" className="create-pr-grid__secondary-action" onClick={() => props.onDetails(line.id)}>Details</button></div>;
    if (key === 'productCode') return select(key, props.lookups.products.filter((product) => !props.input.supplierId || product.supplierIds.includes(props.input.supplierId)).map((product) => ({ value: product.code, label: product.code })), readonly || Boolean(line.source));
    if (key === 'productName') return display(line.productName);
    if (key === 'description') return edit(key, readonly || Boolean(line.source) || !props.policy.descriptionEditable);
    if (key === 'uom') return select(key, (props.lookups.products.find((product) => product.code === line.productCode)?.uoms ?? []).map((uom) => ({ value: uom.name, label: uom.name })), readonly || Boolean(line.source));
    if (key === 'receivedQty' || key === 'damageQty' || key === 'supplierInvoiceQty') return key === 'supplierInvoiceQty' && !props.policy.supplierInvoiceQuantity || key === 'damageQty' && !props.policy.damage ? display() : edit(key, readonly, true);
    if (key === 'damageReason') return select(key, props.lookups.damageReasons, readonly || !props.policy.damage || Number(line.damageQty) <= 0);
    if (key === 'location') return select(key, props.lookups.locations, readonly || !props.policy.lineLocation);
    if (key === 'storage') return select(key, props.lookups.storage, readonly || !props.lookups.storage.length);
    if (key === 'tracking') return edit(key, readonly || props.lookups.products.find((item) => item.code === line.productCode)?.tracking === 'unknown');
    if (key === 'remarks') return edit(key);
    if (key === 'sequence') return display(String(line.sequence), true);
    if (key === 'ordered') return display(line.source?.ordered, true);
    if (key === 'previous') return display(line.source?.received, true);
    if (key === 'pending') return display(line.source?.pending, true);
    if (key === 'source') return display(line.source?.number ?? 'Direct');
    if (key === 'origin') return display(line.origin);
    if (key === 'total') return display(line.receivedQty || '—', true);
    if (key === 'shortage' || key === 'excess') return display();
    return display(line.commercial[key], key !== 'tax');
  };
  return <div className="create-pr-grid"><div className="create-pr-grid__header"><div className="create-pr-grid__title-wrap"><div className="create-pr-grid__title-row"><div className="create-pr-grid__title">Receipt line details</div><span className="create-pr-grid__count">{props.input.lines.length}</span></div><p className="create-pr-grid__subtitle">Capture accepted quantities, damage references, and receiving locations.</p></div>{props.editable && <button type="button" className="btn btn--outline btn--icon-left create-pr-grid__add-button" disabled={!props.canAdd || props.busy} onClick={props.onAdd}><Plus size={14} />Add line</button>}</div>
    <div className="create-pr-grid__table-wrap"><table className="create-pr-grid__table" aria-label="Part Purchase Receipt lines"><thead><tr>{columns.map(([key, label]) => <th key={key} className={`create-pr-grid__cell ${key === 'total' ? 'create-pr-grid__cell--sticky-last create-pr-grid__cell--number' : ''}`}>{label}</th>)}</tr></thead><tbody>
      {!groups.length && <tr><td colSpan={columns.length} className="create-pr-grid__body-cell">Select a compatible Purchase Order or add a permitted manual line.</td></tr>}
      {groups.map((group) => <Fragment key={group.id}><tr className="create-pr-grid__group-row"><td className="create-pr-grid__group-cell" colSpan={columns.length}><div className="create-pr-grid__group-header"><button type="button" className="create-pr-grid__group-title-button" disabled={!group.sourceId} onClick={() => group.sourceId && props.onPreview(group.sourceId)}><span className="create-pr-grid__group-title">{group.number}</span></button><button type="button" className="create-pr-grid__group-toggle" aria-expanded={!props.collapsed[group.id]} aria-label={`${props.collapsed[group.id] ? 'Expand' : 'Collapse'} ${group.number}`} onClick={() => props.onToggle(group.id)}><span className="create-pr-grid__group-count">{group.lines.length} line(s)</span>{props.collapsed[group.id] ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button></div></td></tr>{!props.collapsed[group.id] && group.lines.map((line) => <tr key={line.id}>{columns.map(([key]) => <td key={key} className={`create-pr-grid__body-cell ${key === 'total' ? 'create-pr-grid__body-cell--sticky-last create-pr-grid__body-cell--number' : ''}`}>{cell(line, key)}</td>)}</tr>)}</Fragment>)}
    </tbody><tfoot><tr><td colSpan={columns.length - 1} className="create-pr-grid__footer-cell">Total accepted Received Qty · {totals.count} active line(s)</td><td className="create-pr-grid__footer-cell create-pr-grid__footer-cell--sticky-last create-pr-grid__footer-cell--number">{totals.received}</td></tr></tfoot></table></div>
  </div>;
}
