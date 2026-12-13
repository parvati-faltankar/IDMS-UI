import type { BusinessRow, CustomerOpportunitySummary } from '../../../packages/service-autopilot-contracts/src/index';
import { queryBusiness } from './api/businessClient';
import { loadToday } from './api/growthClient';
import { primaryOpportunity } from './businessPresentation';
import { operationalQuery } from './workspaceQuery';
import { growthReturn } from './growthPresentation';

export function queueOrigin(value: string | null): string | null {
  return value && value.length < 12000 && /^\/service-autopilot\/(today|opportunities|customers)(\?|$)/.test(value) ? value : null;
}
export function engagementLink(customerId: string, vehicleId: string | null, origin: string, index = 0, opportunityId?:string, internal=false): string {
  const params = new URLSearchParams();
  if (vehicleId) params.set('vehicleId', vehicleId);
  const growth=growthReturn(new URLSearchParams(origin.split('?')[1]??'').get('growthReturn'));
  if(growth)params.set('growthReturn',growth);
  if(opportunityId)params.set('opportunityId',opportunityId);
  if(internal)params.set('intent','internal_review');
  if (queueOrigin(origin)) { params.set('queue', origin); params.set('queueAt', String(index)); }
  return `/service-autopilot/customers/${encodeURIComponent(customerId)}?${params}`;
}
export function nextQueueIndex(rows: {customerId:string}[], customerId: string, previousIndex: number): number {
  const found = rows.findIndex(row => row.customerId === customerId);
  const from = found < 0 ? (Number.isSafeInteger(previousIndex)?Math.max(0, previousIndex):0) : found + 1;
  return rows.findIndex((row, index) => index >= from && row.customerId !== customerId);
}
export async function nextCustomer(origin: string, customerId: string, previousIndex: number, actorId: string, signal: AbortSignal): Promise<string | null> {
  if (!queueOrigin(origin) || !actorId) return null;
  if (origin.split('?')[0] === '/service-autopilot/today') {
    const fresh = await loadToday(actorId, signal);
    const index = nextQueueIndex(fresh.customers, customerId, previousIndex);
    const row: CustomerOpportunitySummary | undefined = fresh.customers[index];
    if(!row)return null;
    const details=await queryBusiness({granularity:'opportunities',filters:{customerId:row.customerId,creId:actorId},actionableOnly:false,pageSize:100,sort:'priority'},signal);
    const primary=primaryOpportunity(details.rows,row);
    return primary?engagementLink(row.customerId,primary.vehicleId,origin,index,primary.opportunity?.id,primary.opportunity?.actionClass==='INTERNAL_ESCALATION'):null;
  }
  const [path, search = ''] = origin.split('?');
  const params = new URLSearchParams(search);
  const query = operationalQuery(params, path.endsWith('/customers'));
  if (params.get('my') === 'true') query.filters = {...query.filters, creId: actorId};
  // Bounded reads; never invent a continuation from a cached client snapshot.
  for (let offset = 0; offset < 3; offset++) {
    const page = (query.page ?? 1) + offset;
    const fresh = await queryBusiness({...query, page}, signal);
    const index = nextQueueIndex(fresh.rows, customerId, offset ? 0 : previousIndex);
    const row: BusinessRow | undefined = fresh.rows[index];
    if (row) { params.set('page', String(page)); return engagementLink(row.customerId, row.vehicleId, `${path}?${params}`, index,row.opportunity?.id,row.opportunity?.actionClass==='INTERNAL_ESCALATION'); }
    if (page * fresh.pageSize >= fresh.totalRows) break;
  }
  return null;
}
