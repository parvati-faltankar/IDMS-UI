import { OperationError, requestJson } from './transport';
import {
  isPage, isCustomer, isCustomerRow, isUnifiedOpportunityRow, isCustomerSummary, isCommercialDetail, isAggregateCounts, isCustomerDetail, isCrmContext, isGenerationResult,
  type Page, type CustomerRow, type UnifiedOpportunityRow, type CustomerOpportunitySummary, type CommercialCustomerDetail, type AggregateCounts, type CustomerDetail, type CrmContext, type GenerationResult, type Customer, type DoNotDisturbInput,
} from '../../../../packages/service-autopilot-contracts/src/index';

export async function crmRequest<T>(path: string, guard: (value: unknown) => value is T, signal?: AbortSignal, body?: unknown): Promise<T> {
  const result = await requestJson(path, body, signal);
  if (!guard(result)) throw new Error('Service CRM returned an invalid response.');
  return result;
}
export const getCrmContext = (signal?: AbortSignal) => crmRequest<CrmContext>('/context', isCrmContext, signal);
export const listCustomers = (query: URLSearchParams, signal?: AbortSignal) => crmRequest<Page<CustomerRow>>(`/customers?${query}`, (value): value is Page<CustomerRow> => isPage(value, isCustomerRow), signal);
export const listOpportunities = (query: URLSearchParams, signal?: AbortSignal) => crmRequest<Page<UnifiedOpportunityRow>>(`/opportunities?${query}`, (value): value is Page<UnifiedOpportunityRow> => isPage(value, isUnifiedOpportunityRow), signal);
export const getAggregates = (query: URLSearchParams, signal?: AbortSignal) => crmRequest<AggregateCounts>(`/aggregates?${query}`, isAggregateCounts, signal);
export const getCustomerDetail = (id: string, signal?: AbortSignal) => crmRequest<CustomerDetail>(`/customers/${encodeURIComponent(id)}`, isCustomerDetail, signal);
export const evaluateBatch = (after: string) => crmRequest<GenerationResult>('/opportunities/evaluate-batch', isGenerationResult, undefined, { after, limit: 100 });
export function workspaceQuery(q: string, page: number, serviceType = '', timing = ''): URLSearchParams {
  const result = new URLSearchParams({ q, page: String(page), pageSize: '25' });
  if (serviceType) result.set('serviceType', serviceType);
  if (timing) result.set('timing', timing);
  return result;
}

export const listCustomerSummaries = (query: URLSearchParams, signal?: AbortSignal) => crmRequest<Page<CustomerOpportunitySummary>>(`/customer-summaries?${query}`, (v): v is Page<CustomerOpportunitySummary> => isPage(v, isCustomerSummary), signal);
export const getCommercialDetail = (id: string, signal?: AbortSignal) => crmRequest<CommercialCustomerDetail>(`/customers/${encodeURIComponent(id)}/commercial-context`, isCommercialDetail, signal);
/** Sets or clears Do-not-disturb. Resolves {unsupported:true} when the running backend predates the endpoint (HTTP 404). */
export async function setDoNotDisturb(customerId: string, input: DoNotDisturbInput, signal?: AbortSignal): Promise<{ customer: Customer } | { unsupported: true }> {
  try { return { customer: await crmRequest<Customer>(`/customers/${encodeURIComponent(customerId)}/do-not-disturb`, isCustomer, signal, input) }; }
  catch (error) {
    if (!(error instanceof OperationError) || error.status !== 404) throw error;
    // The same 404 means "unknown route" (older backend) or "customer not found": tell them apart by reading the customer.
    try { await getCustomerDetail(customerId, signal); } catch { throw new Error('This customer could not be found. Refresh and try again.'); }
    return { unsupported: true };
  }
}
