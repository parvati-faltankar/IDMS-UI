import { useEffect, useState } from 'react';
import AppShell from '../../components/common/AppShell';
import AppDrawer from '../../components/app/AppDrawer';
import { useLocalization } from '../../localization';
import { getHealth, getMetadata } from './api/client';
import ReadinessContent, { initialReadiness, type ReadinessState } from './ReadinessContent';
import './serviceAutopilot.css';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import OpportunityWorkspace from './OpportunityWorkspace';
import Customer360Page from './Customer360Page';
import { OperationsProvider } from './OperationsContext';
import CreCalendar from './CreCalendar';
import TodayWorkspace from './TodayWorkspace';
import GrowthDashboard from './GrowthDashboard';
import IntegrationSettings from './IntegrationSettings';
import GrowthRecords from './GrowthRecords';

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Connection failed.';
}

export default function ServiceAutopilotPage() {
  const location = useLocation();
  const section = location.pathname.split('/')[2];
  const activeLeaf: import('../../components/common/appShellShared').ActiveLeaf = section === 'integration' || section === 'diagnostics' ? 'service-autopilot-settings' : section === 'opportunities' ? 'service-autopilot-opportunities' : section === 'customers' ? 'service-autopilot-customers' : section === 'calendar' ? 'service-autopilot-calendar' : section === 'growth' ? 'service-autopilot-growth' : 'service-autopilot';
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState<ReadinessState>(initialReadiness);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { locale } = useLocalization();

  useEffect(() => {
    const controller = new AbortController();
    setState(initialReadiness);
    void Promise.allSettled([getHealth(controller.signal), getMetadata(controller.signal)]).then(([health, metadata]) => {
      if (controller.signal.aborted) return;
      setState({
        loading: false,
        health: health.status === 'fulfilled' ? health.value : null,
        metadata: metadata.status === 'fulfilled' ? metadata.value : null,
        healthError: health.status === 'rejected' ? message(health.reason) : null,
        metadataError: metadata.status === 'rejected' ? message(metadata.reason) : null,
      });
    });
    return () => controller.abort();
  }, [refresh]);

  const formatTimestamp = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  return (
    <AppShell activeLeaf={activeLeaf} contentClassName="service-autopilot__shell-content">
      <OperationsProvider>
      <Routes><Route index element={<Navigate to="today" replace />} /><Route path="today" element={<TodayWorkspace />} /><Route path="growth" element={<GrowthDashboard />} /><Route path="growth/records" element={<GrowthRecords />} /><Route path="integration" element={<IntegrationSettings />} /><Route path="opportunities" element={<OpportunityWorkspace />} /><Route path="customers" element={<OpportunityWorkspace directory />} /><Route path="customers/:customerId" element={<Customer360Page />} /><Route path="calendar" element={<CreCalendar />} /><Route path="diagnostics" element={<ReadinessContent state={state} onRefresh={() => setRefresh((value) => value + 1)} onDetails={() => setDetailsOpen(true)} />} /><Route path="*" element={<p className="service-autopilot__body">This destination is unavailable. Use Today, Opportunities or Customers.</p>} /></Routes>
      <AppDrawer open={detailsOpen} onClose={() => setDetailsOpen(false)} width={560}>
        <div className="service-autopilot__body">
          <h2>Application details</h2>
          <button type="button" className="btn btn--secondary" onClick={() => setDetailsOpen(false)}>Close application details</button>
          {state.metadata && <dl className="service-autopilot__details">
            <dt>Application</dt><dd>{state.metadata.displayName}</dd>
            <dt>Created</dt><dd>{formatTimestamp(state.metadata.createdAt)}</dd>
            <dt>Updated</dt><dd>{formatTimestamp(state.metadata.updatedAt)}</dd>
            <dt>Database migration</dt><dd>{state.health?.database.migrationVersion ?? 'Unknown'}</dd>
            <dt>Foreign keys</dt><dd>{state.health ? state.health.database.foreignKeysEnabled ? 'Enabled' : 'Unavailable' : 'Unknown'}</dd>
          </dl>}
        </div>
      </AppDrawer>
      </OperationsProvider>
    </AppShell>
  );
}
