import { useEffect, useState } from 'react';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import AppDrawer from '../../components/app/AppDrawer';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import type { AggregateCounts, CrmContext, CustomerDetail, CustomerRow, UnifiedOpportunityRow, CustomerOpportunitySummary, CommercialCustomerDetail, Page } from '../../../packages/service-autopilot-contracts/src/index';
import { evaluateBatch, getAggregates, getCrmContext, getCustomerDetail, getCommercialDetail, listCustomerSummaries, listCustomers, listOpportunities, workspaceQuery } from './api/crmClient';

const message = (error: unknown) => error instanceof Error ? error.message : 'Request failed.';
const timings = ['OVERDUE', 'DUE', 'UPCOMING', 'NOT_DUE', 'UNKNOWN', 'EVENT_READY'];
export function WorkspaceCounts({ counts, context }: { counts: AggregateCounts; context: CrmContext }) {
  return <section aria-label="Database population counts"><p><strong>Synthetic business date: {context.businessDate}</strong> ({context.timezone}). This is a demo clock, not the system date.</p>
    <p>Scope totals: {counts.customers} customers · {counts.vehicles} vehicles. Filtered current opportunities: {counts.opportunities} ({counts.free} free · {counts.paid} paid).</p>
    <p>Categories: Service {counts.service ?? counts.free + counts.paid} · Contracts {counts.contract ?? 0} · Future advice {counts.futureAdvice ?? 0}. Actionable {counts.actionable ?? 0} · Review {counts.review ?? 0} · Suppressed {counts.suppressed ?? 0} · Monitoring {counts.monitoring ?? 0}.</p>
    <p>{timings.map((timing) => `${timing}: ${counts.timing[timing as keyof AggregateCounts['timing']] ?? 0}`).join(' · ')}</p>
  </section>;
}
function Pager({ page, total, loading, onPage }: { page: number; total: number; loading: boolean; onPage: (page: number) => void }) {
  return <nav className="service-autopilot__pager" aria-label="Server result pages"><button className="btn btn--secondary" disabled={loading || page === 1} onClick={() => onPage(page - 1)}>Previous page</button>
    <span>Page {page} · {total} matching records · 25 per page</span><button className="btn btn--secondary" disabled={loading || page * 25 >= total} onClick={() => onPage(page + 1)}>Next page</button></nav>;
}

export default function CrmWorkspace() {
  const [view, setView] = useState<'customers' | 'opportunities' | 'relationships'>('customers');
  const [category, setCategory] = useState(''); const [summaries, setSummaries] = useState<Page<CustomerOpportunitySummary> | null>(null); const [commercial, setCommercial] = useState<CommercialCustomerDetail | null>(null);
  const [search, setSearch] = useState(''); const [page, setPage] = useState(1);
  const [type, setType] = useState(''); const [timing, setTiming] = useState(''); const [revision, setRevision] = useState(0);
  const [context, setContext] = useState<CrmContext | null>(null); const [counts, setCounts] = useState<AggregateCounts | null>(null);
  const [customers, setCustomers] = useState<Page<CustomerRow> | null>(null); const [opportunities, setOpportunities] = useState<Page<UnifiedOpportunityRow> | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null); const [detail, setDetail] = useState<CustomerDetail | null>(null); const [detailError, setDetailError] = useState('');
  const [batchCursor, setBatchCursor] = useState(''); const [batchBusy, setBatchBusy] = useState(false); const [batchResult, setBatchResult] = useState('');
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    const query = workspaceQuery(search, page, view === 'opportunities' ? type : '', view === 'opportunities' ? timing : '');
    if (view === 'opportunities' && category) query.set('opportunityType', category);
    const customerQuery = workspaceQuery(search, page);
    void Promise.all([getCrmContext(controller.signal), getAggregates(view === 'opportunities' ? query : new URLSearchParams(), controller.signal),
      view === 'customers' ? listCustomers(customerQuery, controller.signal) : view === 'relationships' ? listCustomerSummaries(customerQuery, controller.signal) : listOpportunities(query, controller.signal)]).then(([ctx, aggregates, data]) => {
      if (controller.signal.aborted) return;
      setContext(ctx); setCounts(aggregates);
      if (view === 'customers') setCustomers(data as Page<CustomerRow>); else if (view === 'relationships') setSummaries(data as Page<CustomerOpportunitySummary>); else setOpportunities(data as Page<UnifiedOpportunityRow>);
    }).catch((failure: unknown) => { if (!controller.signal.aborted) { setError(message(failure)); setCounts(null); setCustomers(null); setOpportunities(null); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [view, search, page, type, timing, category, revision]);
  useEffect(() => {
    if (!detailId) return;
    const controller = new AbortController(); setDetail(null); setCommercial(null); setDetailError('');
    void Promise.all([getCustomerDetail(detailId, controller.signal), getCommercialDetail(detailId, controller.signal)]).then(([value, extra]) => { if (!controller.signal.aborted) { setDetail(value); setCommercial(extra); } })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setDetailError(message(failure)); });
    return () => controller.abort();
  }, [detailId, revision]);
  async function generate() {
    setBatchBusy(true); setBatchResult('');
    try { const result = await evaluateBatch(batchCursor); setBatchCursor(result.nextAfter ?? ''); setBatchResult(`Evaluated ${result.processed} vehicles; ${result.generated} current evaluations. ${result.nextAfter ? 'Another bounded batch is available.' : 'Batch scan complete.'}`); setRevision((value) => value + 1); }
    catch (failure) { setBatchResult(message(failure)); }
    finally { setBatchBusy(false); }
  }
  const total = view === 'customers' ? customers?.total ?? 0 : view === 'relationships' ? summaries?.total ?? 0 : opportunities?.total ?? 0;
  return <section className="service-autopilot__workspace" aria-label="Service CRM data verification">
    <TransactionCatalogueHeader fallbackTitle="Service CRM data verification" search={{ value: search, ariaLabel: 'Search CRM records', placeholder: 'Name, demo contact, registration or chassis prefix', onChange: (value) => { setSearch(value); setPage(1); } }} />
    <div className="service-autopilot__body">
      <p>Fictional service policies for demonstration only. These are not manufacturer maintenance instructions.</p>
      {counts && context && <WorkspaceCounts counts={counts} context={context} />}
      <div className="service-autopilot__controls"><button className="btn btn--secondary" aria-pressed={view === 'customers'} onClick={() => { setView('customers'); setPage(1); }}>Customers</button>
        {[['', 'All opportunities'], ['SERVICE', 'Service'], ['CONTRACT', 'Contracts'], ['FUTURE_ADVICE', 'Future advice']].map(([value, label]) => <button key={value} className="btn btn--secondary" aria-pressed={view === 'opportunities' && category === value} onClick={() => { setView('opportunities'); setCategory(value!); setType(''); setPage(1); }}>{label}</button>)}
        <button className="btn btn--secondary" aria-pressed={view === 'relationships'} onClick={() => { setView('relationships'); setPage(1); }}>Relationship review</button>
        <button className="btn btn--secondary" disabled={batchBusy} onClick={() => void generate()}>{batchBusy ? 'Evaluating…' : 'Evaluate next batch (max 100 vehicles)'}</button>
        <button className="btn btn--secondary" onClick={() => setRevision((value) => value + 1)}>Reload CRM data</button>
      </div>
      {batchResult && <p role="status">{batchResult}</p>}
      {view === 'opportunities' && <div className="service-autopilot__controls"><label>Service type <select aria-label="Filter service type" value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}><option value="">All</option><option value="FREE">Free</option><option value="PAID">Paid</option></select></label>
        <label>Timing <select aria-label="Filter opportunity timing" value={timing} onChange={(event) => { setTiming(event.target.value); setPage(1); }}><option value="">All</option>{timings.map((value) => <option key={value}>{value}</option>)}</select></label></div>}
      {loading ? <p role="status">Loading database records…</p> : error ? <p role="alert">{error} Verify the backend is running.</p> : total === 0 ? <p role="status">No matching records. If this database is new, run the explicit synthetic seed and generation commands.</p> : <div className="service-autopilot__table">
        {view === 'customers' ? <Table aria-label="Customer search results"><TableHead><TableRow><TableCell>Customer</TableCell><TableCell>Language / CRE</TableCell><TableCell>Current vehicles</TableCell><TableCell>Details</TableCell></TableRow></TableHead><TableBody>{customers?.items.map(({ customer, vehicleCount }) => <TableRow key={customer.id}><TableCell>{customer.displayName}<br /><small>{customer.id}</small></TableCell><TableCell>{customer.preferredLanguage} / {customer.assignedCreId ?? 'Unassigned'}</TableCell><TableCell>{vehicleCount}</TableCell><TableCell><button className="btn btn--secondary" onClick={() => setDetailId(customer.id)}>View {customer.displayName}</button></TableCell></TableRow>)}</TableBody></Table>
          : view === 'relationships' ? <Table aria-label="Customer relationship summaries"><TableHead><TableRow><TableCell>Customer / vehicles</TableCell><TableCell>Priority / objective</TableCell><TableCell>Independent needs</TableCell><TableCell>Evidence / restrictions</TableCell></TableRow></TableHead><TableBody>{summaries?.items.map(item => <TableRow key={item.customerId}><TableCell><button className="btn btn--secondary" onClick={() => setDetailId(item.customerId)}>{item.customerName}</button><br />{item.vehicleIds.length} verified vehicles</TableCell><TableCell>{item.priorityBand ?? 'Review'} / {item.objective}<br />Outreach {item.outreachAllowed ? 'allowed' : 'restricted'}</TableCell><TableCell>{Object.entries(item.eligibleCounts).map(([key, value]) => `${key}: ${value}`).join(' \u00b7 ')}<br />Review {item.review} · Suppressed {item.suppressed} · Monitoring {item.monitoring}<br />Known INR {(item.knownValuePaise / 100).toFixed(2)} · {item.unknownValueCount} unknown amounts</TableCell><TableCell>{item.priorityEvidence.join(', ')}<br />{item.signals.map(signal => signal.reason).join('; ')}<br />{item.contactRestrictions.join(', ')}</TableCell></TableRow>)}</TableBody></Table>
          : <Table aria-label="Service opportunity results"><TableHead><TableRow><TableCell>Customer / vehicle</TableCell><TableCell>Milestone</TableCell><TableCell>Due date / km</TableCell><TableCell>Timing / benefit</TableCell><TableCell>Communication / evidence</TableCell></TableRow></TableHead><TableBody>{opportunities?.items.map((item) => <TableRow key={item.id}><TableCell><button className="btn btn--secondary" onClick={() => setDetailId(item.customerId)}>{item.customerName}</button><br />{item.registration ?? item.vehicleId}<br />{item.modelName}</TableCell><TableCell>{item.opportunityType} / {item.subtype}<br />{item.opportunityType === 'SERVICE' ? item.milestoneLabel : item.title}<br />{item.lifecycle}<br />{item.eligibility}</TableCell><TableCell>{item.dueDate ?? 'Unknown'}<br />{item.dueKm === null ? 'Unknown km' : `${item.dueKm.toLocaleString()} km`}</TableCell><TableCell>{item.timing}<br />{item.entitlement}<br />{item.actionClass}</TableCell><TableCell>{item.communication}<br />{item.priorityReason}<br />{item.evidence.join(', ')}<br />{item.estimatedValuePaise === null ? 'Amount unknown' : `INR ${(item.estimatedValuePaise / 100).toFixed(2)}`}<br />{item.opportunityType === 'SERVICE' ? 'Service policy estimate' : item.valueBasis ?? 'No current verified amount basis'}<br />{item.missingInformation.join(', ') || 'Required evidence available'}</TableCell></TableRow>)}</TableBody></Table>}
      </div>}
      <Pager page={page} total={total} loading={loading} onPage={setPage} />
    </div>
    <AppDrawer open={detailId !== null} onClose={() => setDetailId(null)} width={800}><div className="service-autopilot__body" role="dialog" aria-label="Customer and vehicle verification details">
      <button className="btn btn--secondary" onClick={() => setDetailId(null)}>Close customer details</button>
      {detailError ? <p role="alert">{detailError}</p> : !detail ? <p role="status">Loading customer details…</p> : <><h2>{detail.customer.displayName}</h2><p>{detail.customer.status} · {detail.customer.preferredLanguage} · CRE {detail.customer.assignedCreId ?? 'Unassigned'}</p>
        <p>Demo contacts: {detail.contacts.map((contact) => contact.mobile ?? contact.email ?? contact.id).join(', ')}</p>
        {commercial && <section aria-label="Commercial source context"><h3>Contracts</h3>{commercial.contracts.map(x => <p key={x.id}>{x.id} · {x.productId} v{x.productVersion} · {x.validFrom} through {x.validThrough} inclusive ? {x.verification} · {x.components.map(c => `${c.family} ${c.effect}`).join(', ')}</p>)}<h3>Recorded future advice</h3>{commercial.advice.map(x => <p key={x.id}>{x.id} · {x.component}: {x.recommendation} · {x.severity} · {x.deferralReason} · Review {x.reviewDate ?? 'date unknown'} / {x.reviewKm ?? 'km unknown'} · Historical estimate {x.historicalTotalPaise === null ? 'unknown' : x.historicalTotalPaise / 100} INR; reassessment {x.reassessmentStatus}</p>)}<h3>Relevant outlet parts availability</h3>{commercial.stock.map(x => <p key={x.id}>{commercial.parts.find(p => p.id === x.partId)?.name ?? x.partId}: available {x.available} · reserved {x.reserved} · unusable {x.unusable} · {x.verification} · {x.updatedAt}. Shared stock is not reserved for this customer.</p>)}<h3>Complaint context</h3>{commercial.complaints.map(x => <p key={x.id}>{x.id} · {x.category} · {x.description} · {x.status} · {x.resolutionEvidence ?? 'No verified resolution evidence'}</p>)}</section>}
        {detail.vehicles.map(({ vehicle, modelName, ownership, current, history }) => <article className="service-autopilot__metadata" key={ownership.id}><h3>{vehicle.registration ?? vehicle.chassis} · {modelName}</h3>
          <p>Ownership: {ownership.startsOn} to {ownership.endsOn ?? 'current'} (end exclusive) · {ownership.verification}</p><p>Purchase {vehicle.purchaseDate ?? 'Unknown'} · Delivery {vehicle.deliveryDate ?? 'Unknown'}</p>
          {current ? <><p>{current.milestoneLabel}: {current.timing} · Free entitlement: {current.entitlement}</p><p>Due {current.dueDate ?? 'Unknown date'} / {current.dueKm === null ? 'Unknown km' : `${current.dueKm} km`}</p>
            <p>Commercial eligibility {current.eligibility} · Communication {current.communication}</p><p>{current.priorityReason}</p><p>Evidence: {current.evidence.join(', ')}</p><p>Missing information: {current.missingInformation.join(', ') || 'None'}</p></> : <p>No current eligible evaluation for this ownership. Review verified ownership, assignment, or progression evidence.</p>}
          <h4>Verified/source service context</h4>{history.length ? <ul>{history.map((record) => <li key={record.id}>{record.jobCardNumber}: {record.completedAt?.slice(0, 10) ?? 'Not completed'} · {record.status} · {record.verification} · {record.location} · customer at service {record.customerId}</li>)}</ul> : <p>No service history recorded.</p>}
        </article>)}</>}
    </div></AppDrawer>
  </section>;
}
