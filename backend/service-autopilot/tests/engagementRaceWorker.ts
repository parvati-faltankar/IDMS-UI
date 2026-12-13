import { parentPort, workerData } from 'node:worker_threads';
import { MetadataStore } from '../dist/database.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { EngagementService } from '../dist/services/engagementService.js';
import type { ReviewedEngagement } from '@service-autopilot/contracts';
const input = workerData as { path: string; command: ReviewedEngagement };
const store = new MetadataStore(input.path);
try {
  const core = new SqliteCrmRepository(store.connection, { dealerId: 'demo-dealer', outletId: 'demo-outlet' });
  const service = new EngagementService(core, { today: () => '2026-12-10', now: () => '2026-12-10T03:30:00.000Z', timezone: 'Asia/Kolkata' });
  service.save(input.command); parentPort!.postMessage({ ok: true });
} catch (e) { parentPort!.postMessage({ ok: false, status: e && typeof e === 'object' && 'status' in e ? e.status : 500 }); }
finally { store.close(); }
