import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AggregateCounts, CustomerRow } from '../../../packages/service-autopilot-contracts/src/index';
import { WorkspaceCounts } from './CrmWorkspace';
import { getCustomerDetail, listCustomers, listOpportunities, workspaceQuery } from './api/crmClient';

afterEach(() => vi.unstubAllGlobals());
it('sends search, server pagination and opportunity filters to the scoped API', async () => {
  const row: CustomerRow = { customer: {
    id: 'test-customer', dealerId: 'demo-dealer', outletId: 'demo-outlet', externalReference: null, type: 'individual', firstName: 'Synthetic', middleName: null, lastName: null,
    organizationName: null, displayName: 'Synthetic server result', preferredLanguage: 'en', assignedCreId: null, status: 'active', sourceSystem: 'test', sourceVersion: '1',
    createdAt: '2026-12-10T00:00:00Z', updatedAt: '2026-12-10T00:00:00Z', preferredChannel: null, preferredContactTime: null, preferredServicePeriod: null,
  }, vehicleCount: 2 };
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [row], total: 41, page: 2, pageSize: 25 })));
  vi.stubGlobal('fetch', request);
  const page = await listCustomers(workspaceQuery('Synthetic', 2));
  expect(page.total).toBe(41); expect(page.items).toHaveLength(1);
  expect(request.mock.calls[0]?.[0]).toContain('/customers?q=Synthetic&page=2&pageSize=25');
  request.mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0, page: 1, pageSize: 25 })));
  await listOpportunities(workspaceQuery('DEMO', 1, 'FREE', 'OVERDUE'));
  expect(request.mock.calls[1]?.[0]).toContain('serviceType=FREE&timing=OVERDUE');
});
it('renders complete filtered database totals and the explicit synthetic clock without inventing records', () => {
  const counts: AggregateCounts = { customers: 123, vehicles: 456, opportunities: 37, free: 30, paid: 7, timing: { OVERDUE: 10, DUE: 2, UPCOMING: 5, NOT_DUE: 15, UNKNOWN: 5 }, localRealizedRevenuePaise: 0, currency: 'INR' };
  const html = renderToStaticMarkup(<WorkspaceCounts counts={counts} context={{ dealerId: 'demo-dealer', outletId: 'demo-outlet', businessDate: '2026-12-10', timezone: 'Asia/Kolkata', synthetic: true }} />);
  expect(html).toContain('123 customers'); expect(html).toContain('456 vehicles'); expect(html).toContain('37'); expect(html).toContain('2026-12-10'); expect(html).toContain('not the system date');
});
it('rejects malformed detail/list responses and exposes HTTP failures instead of demo fallback data', async () => {
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [{ fake: true }], total: 1, page: 1, pageSize: 25 })));
  vi.stubGlobal('fetch', request); await expect(listCustomers(workspaceQuery('', 1))).rejects.toThrow('invalid response');
  request.mockResolvedValue(new Response(JSON.stringify({ customer: {} })));
  await expect(getCustomerDetail('test')).rejects.toThrow('invalid response');
  request.mockResolvedValue(new Response('{}', { status: 503 }));
  await expect(listOpportunities(workspaceQuery('', 1))).rejects.toThrow('temporarily unavailable');
});
