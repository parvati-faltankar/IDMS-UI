import type { ReactNode } from 'react';
import SideDrawer from '../../components/common/SideDrawer';
import { invoiceFields } from './partsInvoiceFields';
import { invoiceLineFieldValues } from './partsInvoicePresentation';
import type { InvoiceAmounts, InvoiceLine, InvoiceRecord, InvoiceReferences, InvoiceSource } from './partsInvoiceTypes';

export function InvoiceInfo({ values }: { values: ReadonlyArray<readonly [string, ReactNode]> }) {
  return <dl className="transaction-preview__field-grid">{values.map(([label, value]) => <div key={label} className="transaction-preview__field"><dt className="transaction-preview__label">{label}</dt><dd className="transaction-preview__value">{value === undefined || value === '' || value === null ? 'Unavailable' : value}</dd></div>)}</dl>;
}
export function InvoicedBadge() { return <span className="brand-badge brand-badge--approved">Invoiced</span>; }
export function InvoiceSourceDrawer({ open, source, error, loading, onClose }: { open: boolean; source: InvoiceSource | null; error: string; loading: boolean; onClose: () => void }) {
  return <SideDrawer isOpen={open} title="Invoice source evidence" subtitle="Isolated sample evidence only; no source or stock action." panelClassName="side-drawer__panel--wide" onClose={onClose}><div className="space-y-4">{loading && <p role="status">Loading source evidence…</p>}{error && <p role="alert">{error}</p>}{source && <><InvoiceInfo values={[
    ['Source', source.number], ['Source Type', source.type], ['Supplier', source.supplier.name], ['Business Unit', source.businessUnitId], ['Branch', source.branchId], ['Currency', source.currency], ['Tax Context', source.taxContext], ['Place of Supply', source.placeOfSupply], ['Source Revision', source.revision], ['Receipt Precedence', source.precedence.state === 'required' ? `Receipt required: ${source.precedence.receiptNumber}` : source.precedence.state], ['Matching', `${source.matching.status} — ${source.matching.summary}`],
  ]} /><div className="catalogue-table-scroll"><table className="catalogue-table"><thead><tr><th>Part / UOM</th><th>Source Qty</th><th>Already Invoiced</th><th>Canonical Remaining</th></tr></thead><tbody>{source.lines.map((line) => <tr key={line.id}><td>{line.productName} · {line.uom}</td><td>{line.quantity}</td><td>{line.alreadyInvoiced}</td><td>{line.remaining}</td></tr>)}</tbody></table></div><InvoiceInfo values={source.matching.evidence.map((item) => [item.label, item.value])} /></>}</div></SideDrawer>;
}
export function InvoiceLineDrawer({ line, amounts, record, onClose }: { line: InvoiceLine | null; amounts?: InvoiceAmounts; record: InvoiceRecord | null; onClose: () => void }) {
  const values = line ? invoiceLineFieldValues(line, amounts, record) : {};
  return <SideDrawer isOpen={Boolean(line)} title="Invoice line references" subtitle="Protected source and downstream evidence; unknown values stay unavailable." panelClassName="side-drawer__panel--wide" onClose={onClose}>{line && <InvoiceInfo values={invoiceFields.filter((field) => field.context.includes('Line')).map((field) => [field.name, values[field.name]])} />}</SideDrawer>;
}
export function InvoiceHeaderDrawer({ open, values, onClose }: { open: boolean; values: InvoiceReferences; onClose: () => void }) {
  return <SideDrawer isOpen={open} title="Invoice field references" panelClassName="side-drawer__panel--wide" onClose={onClose}><InvoiceInfo values={invoiceFields.filter((field) => !field.context.includes('Line')).map((field) => [field.name, values[field.name]])} /></SideDrawer>;
}
export function InvoiceHistoryDrawer({ open, record, onClose }: { open: boolean; record: InvoiceRecord | null; onClose: () => void }) {
  return <SideDrawer isOpen={open} title="Invoice sample history" subtitle="Immutable sample evidence, not an actual business audit event." panelClassName="side-drawer__panel--wide" onClose={onClose}>{record ? <ol className="parts-pr-history">{record.history.map((event) => <li key={event.id}><InvoiceInfo values={[[ 'Action', event.action ], ['At', event.at], ['Actor', event.actor], ['Before', event.before], ['After', event.after]]} /></li>)}</ol> : <p>No committed Invoice history exists for unsaved input.</p>}</SideDrawer>;
}
