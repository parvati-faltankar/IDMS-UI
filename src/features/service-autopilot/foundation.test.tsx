import { describe, expect, it, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { API_BASE, isHealthResponse, type HealthResponse } from '../../../packages/service-autopilot-contracts/src/index';
import { getHealth, getMetadata } from './api/client';
import ReadinessContent, { initialReadiness } from './ReadinessContent';
import { paths } from '../../routes/routeConfig';
import { menuStructure, withServiceAutopilotNavigation, type Level1Item } from '../../components/common/appShellShared';
import { defaultMenuItemRouteByKey } from '../../utils/menuBuilderNavigation';
import { operationRequest, OperationError } from './api/engagementClient';
import { requestJson } from './api/transport';
import { DataFreshness, EvidenceFields } from './WorkspacePresentation';
import AppSidebar from '../../components/common/AppSidebar';
import { LocalizationProvider } from '../../localization';

const health: HealthResponse = {
  application: 'service-autopilot', status: 'ok', backend: { status: 'available', version: 'test' },
  database: { status: 'connected', engine: 'sqlite', migrationVersion: '001', foreignKeysEnabled: true, journalMode: 'wal' },
  ai: { provider: 'anthropic', state: 'unavailable', reason: 'Not configured.' }, checkedAt: '2026-12-11T12:00:00.000Z',
};
const metadata = { appId: 'service-autopilot', displayName: 'Synthetic API identity', createdAt: health.checkedAt, updatedAt: health.checkedAt };
afterEach(() => vi.unstubAllGlobals());

describe('readiness API boundary', () => {
  it('uses the scoped API and validates real response shapes', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(health), { status: 200 }));
    vi.stubGlobal('fetch', request);
    expect((await getHealth()).database.status).toBe('connected');
    expect(request.mock.calls[0]?.[0]).toBe(`${API_BASE}/health`);
    request.mockResolvedValue(new Response(JSON.stringify(metadata), { status: 200 }));
    expect((await getMetadata()).displayName).toBe('Synthetic API identity');
    expect(request.mock.calls[1]?.[0]).toBe(`${API_BASE}/metadata`);
  });

  it('retains degraded health but rejects malformed or failed metadata responses', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...health, status: 'degraded', database: { ...health.database, status: 'unavailable' } }), { status: 503 }));
    vi.stubGlobal('fetch', request);
    expect((await getHealth()).database.status).toBe('unavailable');
    request.mockResolvedValue(new Response('<html>Vite fallback</html>', { status: 200 }));
    await expect(getHealth()).rejects.toThrow();
    request.mockResolvedValue(new Response(JSON.stringify({ displayName: 'incomplete' }), { status: 200 }));
    await expect(getMetadata()).rejects.toThrow('invalid application metadata');
    request.mockResolvedValue(new Response('{}', { status: 500 }));
    await expect(getMetadata()).rejects.toThrow('HTTP 500');
    expect(isHealthResponse({ ...health, database: null })).toBe(false);
  });
});

describe('readiness presentation', () => {
  it('shows checking and unavailable states without inventing a connection', () => {
    const checking = renderToStaticMarkup(<ReadinessContent state={initialReadiness} onRefresh={() => {}} onDetails={() => {}} />);
    expect(checking).toContain('Checking');
    expect(checking).not.toContain('Connected');
    const disconnected = renderToStaticMarkup(<ReadinessContent state={{ ...initialReadiness, loading: false, healthError: 'Network unavailable' }} onRefresh={() => {}} onDetails={() => {}} />);
    expect(disconnected).toContain('Unavailable');
    expect(disconnected).toContain('Unknown');
    expect(disconnected).not.toContain('Connected');
  });
  it('renders API metadata and unavailable AI without business KPIs', () => {
    const html = renderToStaticMarkup(<ReadinessContent state={{ ...initialReadiness, loading: false, health, metadata: { ...metadata, appId: 'service-autopilot' } }} onRefresh={() => {}} onDetails={() => {}} />);
    expect(html).toContain('Synthetic API identity');
    expect(html).toContain('Connected');
    expect(html).toContain('Not configured');
    expect(html).not.toContain('Live provider');
  });
});

it('adds the new route/menu mapping while retaining existing booking and appointment navigation', () => {
  expect(paths.serviceAutopilot).toBe('/service-autopilot');
  expect(defaultMenuItemRouteByKey['service-autopilot']).toBe(paths.serviceAutopilot);
  const leaves = menuStructure.flatMap((section) => section.level2.flatMap((group) => group.level3 ?? []));
  expect(leaves.find((leaf) => leaf.key === 'service-autopilot')?.route).toBe(paths.serviceAutopilot);
  expect(defaultMenuItemRouteByKey.appointment).toBe('/appointment');
  expect(defaultMenuItemRouteByKey.booking).toBe('/booking');
  expect(leaves.some((leaf) => leaf.key === 'appointment')).toBe(true);
  expect(leaves.some((leaf) => leaf.key === 'booking')).toBe(true);
});

it('P06.1 exposes six independent module children and preserves saved menu data', () => {
  const saved: Level1Item[] = [{ label: 'Services', level2: [{ label: 'My workflow', level3: [
    { key: 'service-autopilot', label: 'My legacy shortcut', route: '/service-autopilot' },
    { key: 'appointment', label: 'My appointments', route: '/appointment' },
  ] }] }];
  const original = structuredClone(saved);
  const visible = withServiceAutopilotNavigation(saved);
  expect(saved).toEqual(original);
  expect(visible[0]?.level2[0]?.level3?.map(item => item.key)).toEqual(['appointment']);
  const children = visible.find(section => section.label === 'Service Autopilot')?.level2[0]?.level3 ?? [];
  expect(children.map(item => item.label)).toEqual(['Today', 'Opportunities', 'Customers', 'Calendar / My Tasks', 'Growth Intelligence', 'Settings & Integration']);
  for (const item of children) expect(defaultMenuItemRouteByKey[item.key]).toBe(item.route);
  expect(withServiceAutopilotNavigation(visible)).toEqual(visible);
  expect(menuStructure.find(section => section.label === 'Services')?.level2.flatMap(group => group.level3 ?? []).some(item => item.key === 'service-autopilot')).toBe(false);
});

it.each([
  [502, '<html>Proxy failure</html>', 'temporarily unavailable'],
  [200, '', 'unreadable or empty'],
  [200, '<html>Fallback</html>', 'unreadable or empty'],
  [200, '{broken', 'unreadable or empty'],
])('P06.1 handles HTTP %s and unreadable responses without technical exceptions', async (status, body, expected) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status })));
  await expect(requestJson('/metadata')).rejects.toThrow(expected);
});

it('P06.1 bounds requests and presents timeout/network failures safely', async () => {
  const timeout = AbortSignal.abort(new DOMException('Expired', 'TimeoutError'));
  const spy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout);
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Internal stack', 'TimeoutError')));
  await expect(requestJson('/metadata')).rejects.toThrow('took too long');
  spy.mockRestore();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch: private host')));
  await expect(requestJson('/metadata')).rejects.toThrow('Cannot connect');
});

it('P06.1 retains structured validation and conflict information without raw server messages', async () => {
  const conflict = { resource: 'slot', remaining: 0, actualVersion: 4 };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 'OPERATIONAL_CONFLICT', message: 'SQL internal failure', conflict } }), { status: 409 })));
  try { await operationRequest('/engagements', (_value): _value is object => true, {}); expect.fail('Expected conflict'); }
  catch (error) {
    expect(error).toBeInstanceOf(OperationError);
    expect((error as OperationError).details).toEqual(conflict);
    expect((error as Error).message).not.toContain('SQL');
  }
});

it('P06.1 labels database freshness with readable business dates', () => {
  const html = renderToStaticMarkup(<DataFreshness businessDate="2026-12-10" queriedAt="2026-12-12T03:30:00Z" evaluatedAt={null} />);
  expect(html).toContain('10 Dec 2026');
  expect(html).toContain('Updated');
  expect(html).not.toContain('T03:30');
});

it('P06.1 keeps source evidence fields readable without raw JSON', () => {
  const html=renderToStaticMarkup(<EvidenceFields value={{completedAt:'2026-12-10T03:30:00Z',evidence:{verified:true,amountPaise:120000},sourceIds:['one','two'],unknown:null}}/>);
  expect(html).toContain('Completed at');expect(html).toContain('10 Dec 2026');expect(html).toContain('120000');expect(html).toContain('Yes');expect(html).toContain('one');expect(html).toContain('Unknown');expect(html).not.toContain('{&quot;');
});

it.each([false,true])('P06.1 sidebar preserves active module with collapsed=%s', (isCollapsed) => {
  const html=renderToStaticMarkup(<LocalizationProvider><AppSidebar isCollapsed={isCollapsed} isMobileOpen={false} onCloseMobile={()=>{}} activeLeaf="service-autopilot-customers"/></LocalizationProvider>);
  if(isCollapsed)expect(html).toMatch(/app-sidebar__level1--active[^>]*title="Service Autopilot"/);
  else expect(html).toMatch(/app-sidebar__level3--active[^>]*>[\s\S]*?Customers/);
});
