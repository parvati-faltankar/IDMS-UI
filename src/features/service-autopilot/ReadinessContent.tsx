import type { ApplicationMetadata, HealthResponse } from '../../../packages/service-autopilot-contracts/src/index';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';

export interface ReadinessState {
  loading: boolean;
  health: HealthResponse | null;
  metadata: ApplicationMetadata | null;
  healthError: string | null;
  metadataError: string | null;
}

export const initialReadiness: ReadinessState = {
  loading: true, health: null, metadata: null, healthError: null, metadataError: null,
};

export default function ReadinessContent({ state, onRefresh, onDetails }: {
  state: ReadinessState; onRefresh: () => void; onDetails: () => void;
}) {
  const backend = state.loading ? 'Checking' : state.health ? 'Connected' : 'Unavailable';
  const database = state.loading ? 'Checking' : state.health?.database.status === 'connected' ? 'Connected' : state.health ? 'Unavailable' : 'Unknown';
  const ai = state.health?.ai;
  const aiLabel = !ai ? 'Unknown' : ai.state === 'unavailable' ? 'Not configured' : ai.state === 'test' ? 'Test provider' : 'Live provider';
  return (
    <section className="service-autopilot" aria-label="Service Autopilot readiness" aria-busy={state.loading}>
      <TransactionCatalogueHeader fallbackTitle="Service Autopilot" primaryAction={{ label: 'Refresh status', onClick: onRefresh }} />
      <div className="service-autopilot__body">
        <h1>Application readiness</h1>
        <p>Service CRM foundation. Connection status and application metadata come from the running backend.</p>
        <div role="status" aria-live="polite">
          <dl className="service-autopilot__status">
            <div><dt>Backend</dt><dd data-testid="backend-status">{backend}</dd></div>
            <div><dt>SQLite database</dt><dd data-testid="database-status">{database}</dd></div>
            <div><dt>AI provider</dt><dd data-testid="ai-status">{state.loading ? 'Checking' : aiLabel}</dd></div>
          </dl>
        </div>
        {state.healthError && <p role="alert">{state.healthError} Start the Service Autopilot backend and try again.</p>}
        {state.metadataError && <p role="alert">Application metadata could not be loaded: {state.metadataError}</p>}
        {state.metadata && (
          <section className="service-autopilot__metadata" aria-label="Persisted application metadata">
            <h2>{state.metadata.displayName}</h2>
            <p>Application ID: <code>{state.metadata.appId}</code></p>
            <p>This identity was read from the persistent application database.</p>
            <button type="button" className="btn btn--secondary" onClick={onDetails}>Application details</button>
          </section>
        )}
        {ai && <p className="service-autopilot__note">{ai.reason}</p>}
      </div>
    </section>
  );
}
