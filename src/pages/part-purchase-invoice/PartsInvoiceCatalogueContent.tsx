import { Eye } from 'lucide-react';
import DataGridRowActionMenu from '../../components/common/DataGridRowActionMenu';
import SortableTableHeader from '../../components/common/SortableTableHeader';
import { formatDate, formatDateTime } from '../../utils/dateFormat';
import { invoiceCatalogueColumns, invoiceCatalogueValue, type InvoiceSortKey } from './partsInvoiceCatalogue';
import type { InvoiceRecord } from './partsInvoiceTypes';
import { InvoicedBadge } from './PartsInvoiceDrawers';

export default function PartsInvoiceCatalogueContent({ records, view, sort, onSort, onView }: { records: InvoiceRecord[]; view: 'list' | 'grid'; sort: { key: InvoiceSortKey; direction: 'asc' | 'desc' }; onSort: (key: InvoiceSortKey, direction: 'asc' | 'desc' | null) => void; onView: (id: string) => void }) {
  const actions = (record: InvoiceRecord) => <DataGridRowActionMenu triggerLabel={`Actions for ${record.number}`} menuLabel="Read-only Invoice actions" actions={[{ id: 'view', label: 'View sample Invoice', onSelect: () => onView(record.id) }]} />;
  if (view === 'grid') return <div className="catalogue-card-grid" aria-label="Part Purchase Invoice cards">{records.map((record) => <article key={record.id} className="catalogue-card"><div className="catalogue-card__top"><div className="catalogue-card__identity"><button type="button" className="catalogue-card__number" onClick={() => onView(record.id)}>{record.number}</button><div className="catalogue-card__date">{formatDate(`${record.documentDate}T00:00:00`)} · Sample snapshot</div></div><div className="catalogue-card__top-actions"><InvoicedBadge />{actions(record)}</div></div><div className="catalogue-card__body"><div className="catalogue-card__info-grid">{[['Supplier', record.supplier.name], ['Supplier Invoice', record.input.supplierInvoiceNumber], ['Source', invoiceCatalogueValue(record, 'sourceReference')], ['Business Unit / Branch', `${record.businessUnit} / ${record.branch}`], ['Payment Status', record.paymentStatus], ['Grand Total — sample', `${record.amounts.currency} ${record.amounts.total}`]].map(([label, value]) => <div key={label}><span className="catalogue-card__label">{label}</span><span className="catalogue-card__value">{value}</span></div>)}</div></div><div className="catalogue-card__footer"><span>Immutable sample — no committed Invoice</span><button type="button" className="catalogue-card__expand-toggle" onClick={() => onView(record.id)}>View <Eye size={14} /></button></div></article>)}</div>;
  const cell = (record: InvoiceRecord, key: InvoiceSortKey) => {
    const value = invoiceCatalogueValue(record, key);
    if (key === 'number') return <button type="button" className="catalogue-table__document-link" onClick={() => onView(record.id)}>{value}</button>;
    if (key === 'status') return <InvoicedBadge />;
    if (['documentDate', 'invoiceDate', 'supplierInvoiceDate'].includes(key)) return <div className="catalogue-table__datetime">{formatDate(`${value}T00:00:00`)}</div>;
    if (key === 'createdAt') { const formatted = formatDateTime(value); return <div className="catalogue-table__datetime">{formatted.dateLabel}, {formatted.timeLabel}</div>; }
    return <div className="catalogue-table__truncate" title={value}>{value}</div>;
  };
  return <div className="catalogue-table-scroll"><table className="catalogue-table" aria-label="Part Purchase Invoice table"><thead><tr>{invoiceCatalogueColumns.map(([key, label]) => <SortableTableHeader key={key} label={label} sortKey={key} sortState={sort} onSortChange={onSort} dataType={['tax', 'total'].includes(key) ? 'number' : ['documentDate', 'invoiceDate', 'supplierInvoiceDate', 'createdAt'].includes(key) ? 'date' : 'text'} />)}<th className="catalogue-table__action-header">Actions</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}>{invoiceCatalogueColumns.map(([key]) => <td key={key}>{cell(record, key)}</td>)}<td className="catalogue-table__action-cell">{actions(record)}</td></tr>)}</tbody></table></div>;
}
