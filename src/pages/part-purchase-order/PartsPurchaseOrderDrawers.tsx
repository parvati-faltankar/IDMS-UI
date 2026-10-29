import type { ReactNode } from 'react';
import SideDrawer from '../../components/common/SideDrawer';
import StatusBadge from '../../components/common/StatusBadge';
import { formatDate } from '../../utils/dateFormat';
import { totals as prTotals, type PartsDocument } from '../parts-purchase-requisition-1/partsDomain';
import { poTotals, type PartsPurchaseOrderAudit, type PartsPurchaseOrderDocument, type PartsPurchaseOrderLineInput, type PartsPurchaseOrderSources } from './partsPurchaseOrderDomain';
import { displayPoEntryLine } from './partsPurchaseOrderEntry';
import { partsPurchaseOrderHolds } from './partsPurchaseOrderPolicy';

function Info({ values }: { values: Array<[string, ReactNode]> }) {
  return <dl className="transaction-preview__field-grid">{values.map(([label, value]) => <div key={label} className="transaction-preview__field"><dt className="transaction-preview__label">{label}</dt><dd className="transaction-preview__value">{value === undefined || value === '' ? '—' : value}</dd></div>)}</dl>;
}

export function PartsPoRequisitionPreview({ open, document, loading, error, onClose }: { open: boolean; document: PartsDocument | null; loading: boolean; error: string; onClose: () => void }) {
  const totals = document ? prTotals(document) : null;
  return <SideDrawer isOpen={open} title="Part Purchase Requisition" subtitle={document?.number ?? 'Purchase Requisition preview'} panelClassName="side-drawer__panel--wide" contentClassName="transaction-preview" onClose={onClose}>
    {loading && <p role="status">Loading Purchase Requisition…</p>}{error && <p className="field-error" role="alert">{error}</p>}
    {document && <div className="space-y-4"><div className="transaction-preview__hero"><div className="transaction-preview__hero-meta"><StatusBadge kind="parts-requisition-status" value={document.status} /></div></div>
      <section className="transaction-preview__section"><h3 className="transaction-preview__section-title">Document Details</h3><Info values={[
        ['PR Number', document.number], ['Supplier Reference', document.supplierReference], ['Requester', document.requesterName], ['Organisation', document.organisationName], ['Branch', document.branchName], ['Department', document.department], ['Priority', document.priority], ['Document Date', formatDate(document.documentDate)], ['Created On', formatDate(document.createdAt)], ['Requirement Date', document.requirementDate ? formatDate(document.requirementDate) : '—'], ['Valid Till Date', document.validTillDate ? formatDate(document.validTillDate) : '—'],
      ]} /></section>
      <section className="transaction-preview__section"><h3 className="transaction-preview__section-title">Quantity Summary</h3><Info values={[
        ['Requested', totals?.requested], ['Ordered', totals?.ordered], ['Cancelled', totals?.cancelled], ['Pending', totals?.pending],
      ]} /></section>
      <section className="transaction-preview__section"><h3 className="transaction-preview__section-title">Part Details</h3><div className="parts-pr-preview-table-wrap"><table className="parts-pr-preview-table"><thead><tr><th>Part</th><th>UOM</th><th>Requested</th><th>Pending</th><th>Status</th></tr></thead><tbody>{document.lines.filter((line) => !line.deleted).map((line) => <tr key={line.id}><td>{line.productName}<small>{line.productCode}</small></td><td>{line.uom}</td><td>{line.requestedQty}</td><td>{line.pendingQty}</td><td>{line.status}</td></tr>)}</tbody></table></div></section>
      <section className="transaction-preview__section"><h3 className="transaction-preview__section-title">Remarks</h3><p>{document.remarks || 'No remarks added.'}</p></section>
    </div>}
  </SideDrawer>;
}

export function PartsPoHistoryDrawer({ open, events, onClose }: { open: boolean; events: PartsPurchaseOrderAudit[]; onClose: () => void }) {
  return <SideDrawer isOpen={open} title="Part Purchase Order History" subtitle="Read-only committed changes and source traceability." panelClassName="side-drawer__panel--wide" onClose={onClose}>
    {!events.length ? <p>No history available.</p> : <ol className="parts-pr-history">{[...events].sort((a, b) => b.at.localeCompare(a.at)).map((event) => <li key={event.id}><div><strong>{event.action.replace(/-/g, ' ')}</strong><p>{event.reason || 'Document state committed.'}</p><small>{event.actor} · {new Date(event.at).toLocaleString('en-IN')}</small><details className="mt-3"><summary>Change details</summary><Info values={[
      ['Supplier', `${event.before?.supplierSnapshot.name ?? 'New'} → ${event.after.supplierSnapshot.name}`], ['Status', `${event.before?.status ?? 'New'} → ${event.after.status}`], ['Ordered', `${event.before ? poTotals(event.before).ordered : '0'} → ${poTotals(event.after).ordered}`], ['Grand Total', `${event.before ? poTotals(event.before).grandTotal : '0'} → ${poTotals(event.after).grandTotal}`], ['Reason', event.reason ?? event.after.cancelReason ?? event.after.closeReason ?? '—'],
    ]} /><ul>{event.after.lines.map((line) => { const previous = event.before?.lines.find((item) => item.id === line.id); return <li key={line.id}>{line.sequence}. {line.productName} · {line.deleted ? 'Removed' : line.status} · {line.origin}{line.source ? ` · ${line.source.documentNumber} / ${line.source.lineId}` : ''}<Info values={[
      ['Ordered', `${previous?.orderQty ?? '0'} → ${line.orderQty}`], ['Cancelled', `${previous?.cancelledQty ?? '0'} → ${line.cancelledQty}`], ['Received', `${previous?.receivedQty ?? '0'} → ${line.receivedQty}`], ['Invoiced', `${previous?.invoicedQty ?? '0'} → ${line.invoicedQty}`], ['Closed', `${previous?.closedQty ?? '0'} → ${line.closedQty}`], ['Purchase Rate', `${previous?.purchaseRate ?? '—'} → ${line.purchaseRate}`], ['Amount', `${previous?.lineAmount ?? '0'} → ${line.lineAmount}`], ['Remarks', `${previous?.remarks || '—'} → ${line.remarks || '—'}`],
    ]} /></li>; })}</ul></details></div></li>)}</ol>}
  </SideDrawer>;
}

export function PartsPoLineDetails({ line, document, sources, onClose, onPreview }: { line: PartsPurchaseOrderLineInput | null; document: PartsPurchaseOrderDocument | null; sources: PartsPurchaseOrderSources; onClose: () => void; onPreview?: (id: string) => void }) {
  const saved = document?.lines.find((item) => item.id === line?.id);
  const display = line ? displayPoEntryLine(line, document, sources) : undefined;
  const product = sources.products.find((item) => item.code === line?.productCode);
  return <SideDrawer isOpen={Boolean(line)} title="Part Purchase Order line details" panelClassName="side-drawer__panel--wide" onClose={onClose}>{line && <div className="space-y-4">
    <Info values={[
      ['Product', display?.productName ?? product?.name], ['Product Code', line.productCode], ['Description', display?.description ?? product?.description], ['HSN / SAC', display?.hsnSac ?? product?.hsnSac], ['Line Origin', line.origin], ['Source PR', line.source?.documentNumber], ['Source PR Line', line.source?.lineId], ['Requested', line.source?.requestedQty], ['Available', product?.availableQty], ['Closed Quantity', saved?.closedQty], ['Line Charges', 'Not configured'], ['Tax Components', display ? `Sample tax ${display.taxRate}%: ${display.taxAmount}` : 'Not available until valid values are entered'], ['Ordered', line.orderQty], ['Cancelled', saved?.cancelledQty ?? '0'], ['Received', saved?.receivedQty ?? '0'], ['Pending Receipt', display?.pendingReceiptQty], ['Invoiced', saved?.invoicedQty ?? '0'], ['Pending Invoice', display?.pendingInvoiceQty],
    ]} />
    {line.source && onPreview && <button type="button" className="btn btn--outline" onClick={() => onPreview(line.source!.documentId)}>View linked requisition</button>}
    <h3 className="transaction-preview__section-title">Receipt / Inspection / Return References</h3>{!saved?.receiptReferences.length ? <p>No committed reference data is available.</p> : saved.receiptReferences.map((reference) => <Info key={reference.receiptId} values={[
      ['Receipt', reference.receiptNumber], ['Supplier Invoice Quantity', reference.supplierInvoiceQuantity], ['Already Received', reference.quantity], ['Damage', reference.damagedQty], ['Shortage', reference.shortageQty], ['Excess', reference.excessQty], ['Inspection', reference.inspectionQty], ['Hold', reference.holdQty], ['Rejected', reference.rejectedQty], ['Return Recommended', reference.returnRecommendedQty], ['Pending Decision', reference.pendingDecisionQty], ['Already Returned', reference.returnedQty],
    ]} />)}
    <h3 className="transaction-preview__section-title">Invoice References</h3>{saved?.invoiceReferences.map((reference) => <p key={reference.invoiceId}>{reference.invoiceNumber} · {reference.quantity}</p>)}
    <p className="brand-page-subtitle">{partsPurchaseOrderHolds.downstream}</p><button type="button" className="btn btn--outline" disabled>Create Purchase Receipt</button><button type="button" className="btn btn--outline" disabled>Create Purchase Invoice</button>
  </div>}</SideDrawer>;
}
