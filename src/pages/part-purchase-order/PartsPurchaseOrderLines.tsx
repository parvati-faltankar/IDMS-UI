import { Fragment, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { Input, Select } from '../../components/common/FormControls';
import DataGridRowActionMenu from '../../components/common/DataGridRowActionMenu';
import { handleGridLastCellTab } from '../../components/common/gridKeyboard';
import { money, moneyText, poTotals, type PartsPurchaseOrderDocument, type PartsPurchaseOrderError, type PartsPurchaseOrderInput, type PartsPurchaseOrderLineInput, type PartsPurchaseOrderSources } from './partsPurchaseOrderDomain';
import { displayPoEntryLine, groupPoEntryLines, isPoSavedLineLocked } from './partsPurchaseOrderEntry';
import { partsPurchaseOrderHolds } from './partsPurchaseOrderPolicy';

export type PoEditableLineField = Exclude<keyof PartsPurchaseOrderLineInput, 'id' | 'origin' | 'source'>;
interface Props {
  input: PartsPurchaseOrderInput;
  document: PartsPurchaseOrderDocument | null;
  sources: PartsPurchaseOrderSources;
  editable: boolean;
  busy: boolean;
  commercialEditable: boolean;
  canPreview: boolean;
  canDelete: boolean;
  canCancel: boolean;
  canAdd: boolean;
  manualAllowed: boolean;
  errors: PartsPurchaseOrderError[];
  collapsed: Record<string, boolean>;
  onToggle: (id: string) => void;
  onAdd: () => void;
  onChange: (id: string, field: PoEditableLineField, value: string) => void;
  onDelete: (line: PartsPurchaseOrderLineInput) => void;
  onDetails: (lineId: string) => void;
  onPreview: (sourceId: string) => void;
  onIncomplete: (line: PartsPurchaseOrderLineInput) => void;
  isComplete: (line: PartsPurchaseOrderLineInput) => boolean;
  registerField: (field: string, element: HTMLElement | null) => void;
}

const columns = [
  ['actions', 'Action'], ['productCode', 'Product Code'], ['productName', 'Product Name'], ['hsnSac', 'HSN/SAC'], ['description', 'Description'],
  ['uom', 'UOM'], ['priority', 'Priority'], ['requirementDate', 'Requirement Date'], ['purchaseRate', 'Purchase Rate'],
  ['availableQty', 'Available Qty'], ['requestedQty', 'Requested Qty'], ['orderQty', 'Order Qty'], ['cancelledQty', 'Cancelled Qty'],
  ['receivedQty', 'Received Qty'], ['pendingReceiptQty', 'Pending Receipt Qty'], ['invoicedQty', 'Invoiced Qty'], ['pendingInvoiceQty', 'Pending Invoice Qty'],
  ['discountPercent', 'Discount %'], ['discountAmount', 'Discount Amount'], ['taxableAmount', 'Taxable Amount'], ['taxComponents', 'Tax Components'],
  ['lineCharges', 'Line Charges'], ['shipToLocation', 'Ship-to Location'], ['origin', 'Line Origin'], ['sourceLine', 'Source PR Line'], ['remarks', 'Line Remarks'], ['status', 'Line Status'], ['lineAmount', 'Total Amount'],
] as const;

export default function PartsPurchaseOrderLines(props: Props) {
  const { input, document, sources, editable, busy } = props;
  const groups = groupPoEntryLines(input.lines);
  const visibleRows = groups.filter((group) => !props.collapsed[group.id]).flatMap((group) => group.lines);
  const displayed = input.lines.flatMap((line) => { const value = displayPoEntryLine(line, document, sources); return value ? [value] : []; });
  const totals = poTotals({ lines: displayed });
  const firstFooterTotal = columns.findIndex(([key]) => key === 'discountPercent');
  const cellClass = 'create-pr-grid__control';

  const renderCell = (line: PartsPurchaseOrderLineInput, key: typeof columns[number][0]) => {
    const saved = document?.lines.find((item) => item.id === line.id);
    const locked = !editable || busy || isPoSavedLineLocked(saved);
    const product = sources.products.find((item) => item.code === line.productCode);
    const snapshot = saved?.productCode === line.productCode ? saved : undefined;
    const display = displayPoEntryLine(line, document, sources);
    const issue = props.errors.find((error) => error.field === `lines.${line.id}.${key}`)?.message;
    const ref = (element: HTMLInputElement | HTMLSelectElement | null) => props.registerField(`lines.${line.id}.${key}`, element);
    const change = (value: string) => props.onChange(line.id, key as PoEditableLineField, value);
    const readonly = (value: string, numeric = false) => <Input ref={ref} aria-label={`${line.productCode || 'New part'} ${columns.find(([id]) => id === key)?.[1]}`} value={value} readOnly className={`${cellClass} ${cellClass}--readonly ${numeric ? `${cellClass}--number` : ''}`} />;
    if (key === 'actions') {
      const deleteBlocked = locked || Boolean(saved && (!props.canDelete || saved.source || document!.lines.filter((item) => !item.deleted).length <= 1));
      return <div className="parts-po-entry-actions"><button type="button" className="create-pr-grid__delete" disabled={deleteBlocked} title={saved?.source ? partsPurchaseOrderHolds.release : 'Delete line'} aria-label={`Delete ${line.productCode || 'new part'} line`} onClick={() => props.onDelete(line)}><Trash2 size={15} /></button><DataGridRowActionMenu triggerLabel={`More actions for ${line.productCode || 'new part'}`} menuLabel="Part line actions" actions={[
        { id: 'details', label: 'Line details', onSelect: () => props.onDetails(line.id) },
        ...(saved && props.canCancel ? [{ id: 'cancel', label: 'Cancel — awaiting quantity verification', disabled: true, onSelect: () => undefined }] : []),
      ]} /></div>;
    }
    if (key === 'productCode') {
      if (line.source || locked) return readonly(line.productCode);
      const products = sources.products.filter((item) => !sources.policy.supplierMapping || item.supplierIds.includes(input.supplierId));
      const values = [{ value: '', label: 'Select product' }, ...products.map((item) => ({ value: item.code, label: item.code }))];
      if (line.productCode && !values.some((item) => item.value === line.productCode)) values.push({ value: line.productCode, label: `${line.productCode} (unavailable)` });
      return <Select ref={ref} aria-label="Product Code" value={line.productCode} options={values} error={issue} onChange={(event) => change(event.target.value)} className={`${cellClass} ${cellClass}--select`} />;
    }
    if (key === 'uom' || key === 'priority' || key === 'shipToLocation') {
      const values = key === 'uom' ? (product?.uoms ?? []).map((item) => ({ value: item.name, label: item.name })) : key === 'priority' ? sources.priorities.map((value) => ({ value, label: value })) : sources.locations;
      const disabled = locked || key === 'uom' && Boolean(line.source) || key === 'shipToLocation' && !sources.policy.lineShipToOverride;
      if (disabled) return readonly(line[key]);
      const options = [{ value: '', label: 'Select' }, ...values];
      if (line[key] && !options.some((option) => option.value === line[key])) options.push({ value: line[key], label: `${line[key]} (unavailable)` });
      return <Select ref={ref} aria-label={columns.find(([id]) => id === key)?.[1]} value={line[key]} options={options} error={issue} onChange={(event) => change(event.target.value)} className={`${cellClass} ${cellClass}--select`} />;
    }
    if (['purchaseRate', 'orderQty', 'discountPercent', 'discountAmount', 'remarks', 'requirementDate'].includes(key)) {
      const field = key as PoEditableLineField;
      const commercial = ['purchaseRate', 'discountPercent', 'discountAmount'].includes(key);
      const disabled = locked || commercial && !props.commercialEditable;
      const isNumeric = !['remarks', 'requirementDate'].includes(key);
      const value = key === 'discountAmount' && line.discountPercent && display ? moneyText(money(display.grossAmount) - money(display.taxableAmount)) : line[field];
      const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (key !== 'remarks') return;
        handleGridLastCellTab({ event, line, lineIndex: visibleRows.findIndex((item) => item.id === line.id), lines: visibleRows, canAddLine: editable && !busy && props.manualAllowed, isLineComplete: props.isComplete, onAddLine: props.onAdd, onIncompleteLine: props.onIncomplete });
      };
      return <Input ref={ref} aria-label={columns.find(([id]) => id === key)?.[1]} type={key === 'requirementDate' ? 'date' : 'text'} inputMode={isNumeric ? 'decimal' : undefined} readOnly={disabled} value={value} error={issue} onChange={(event) => change(event.target.value)} onKeyDown={onKeyDown} placeholder={isNumeric ? '0.00' : key === 'remarks' ? 'Remarks' : undefined} className={`${cellClass} ${cellClass}--${disabled ? 'readonly' : key === 'requirementDate' ? 'date' : 'input'} ${isNumeric ? `${cellClass}--number` : ''}`} />;
    }
    if (key === 'productName' || key === 'description' || key === 'hsnSac') return readonly(snapshot?.[key] ?? product?.[key === 'productName' ? 'name' : key] ?? '');
    if (key === 'availableQty') return readonly(product?.availableQty ?? '—', true);
    if (key === 'requestedQty') return readonly(line.source?.requestedQty ?? '—', true);
    if (key === 'origin') return readonly(line.origin);
    if (key === 'sourceLine') return readonly(line.source?.lineId ?? '—');
    if (key === 'lineCharges') return readonly('Not configured');
    if (key === 'taxComponents') return readonly(display ? `${display.taxRate}% · ${display.taxAmount}` : '—');
    if (key === 'status') return readonly(saved?.status ?? 'New');
    return readonly(display?.[key] ?? '—', true);
  };

  return <div className="create-pr-grid parts-po-entry-grid">
    <div className="create-pr-grid__header"><div className="create-pr-grid__title-wrap"><div className="create-pr-grid__title-row"><div className="create-pr-grid__title">Order line details</div><span className="create-pr-grid__count">{input.lines.length}</span></div><p className="create-pr-grid__subtitle">Capture part, quantity, price, and delivery timing in one place.</p></div>{editable && <button type="button" className="btn btn--outline btn--icon-left create-pr-grid__add-button" disabled={!props.canAdd || busy} title={props.canAdd ? 'Add line' : 'Complete the current line or review the manual-line policy before adding another line'} onClick={props.onAdd}><Plus size={14} />Add line</button>}</div>
    <div className="create-pr-grid__table-wrap"><table className="create-pr-grid__table" aria-label="Part Purchase Order lines"><thead><tr>{columns.map(([key, label]) => <th key={key} className={`create-pr-grid__cell ${key === 'lineAmount' ? 'create-pr-grid__cell--sticky-last create-pr-grid__cell--number' : ''}`}>{label}</th>)}</tr></thead><tbody>
      {!groups.length && <tr><td colSpan={columns.length} className="create-pr-grid__body-cell">Select an eligible Purchase Requisition or add a permitted manual line.</td></tr>}
      {groups.map((group) => <Fragment key={group.id}><tr className="create-pr-grid__group-row"><td colSpan={columns.length} className="create-pr-grid__group-cell"><div className="create-pr-grid__group-header"><button type="button" className="create-pr-grid__group-title-button" disabled={!group.sourceId || !props.canPreview} onClick={() => group.sourceId && props.onPreview(group.sourceId)}><span className="create-pr-grid__group-title">{group.number}</span></button><button type="button" className="create-pr-grid__group-toggle" onClick={() => props.onToggle(group.id)} aria-expanded={!props.collapsed[group.id]} aria-label={`${props.collapsed[group.id] ? 'Expand' : 'Collapse'} ${group.number}`}><span className="create-pr-grid__group-count">{group.lines.length} line(s)</span>{props.collapsed[group.id] ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button></div></td></tr>{!props.collapsed[group.id] && group.lines.map((line) => <tr key={line.id}>{columns.map(([key]) => <td key={key} title={props.errors.find((error) => error.field === `lines.${line.id}.${key}`)?.message} className={`create-pr-grid__body-cell ${key === 'lineAmount' ? 'create-pr-grid__body-cell--sticky-last create-pr-grid__body-cell--number' : ''}`}>{renderCell(line, key)}</td>)}</tr>)}</Fragment>)}
    </tbody><tfoot><tr><td className="create-pr-grid__footer-cell" colSpan={firstFooterTotal}>Total</td>{columns.slice(firstFooterTotal).map(([key]) => <td key={key} className={`create-pr-grid__footer-cell ${key === 'lineAmount' ? 'create-pr-grid__footer-cell--sticky-last' : ''}`}>{['discountAmount', 'taxableAmount', 'lineAmount'].includes(key) && <Input aria-label={`Total ${key}`} readOnly value={key === 'discountAmount' ? totals.discount : key === 'taxableAmount' ? totals.taxable : totals.grandTotal} className={`${cellClass} ${cellClass}--readonly ${cellClass}--number`} />}</td>)}</tr></tfoot></table></div>
  </div>;
}
