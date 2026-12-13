import type * as C from '@service-autopilot/contracts';
import { evaluateVehicle, type BusinessClock } from '../domain/serviceEngine.js';
import type { CrmRepository } from '../repositories/crmRepository.js';

export class CrmService {
  constructor(private readonly repository: CrmRepository, readonly clock: BusinessClock,private readonly additional?:{reevaluateVehicle(vehicleId:string):void}) {}
  reevaluateVehicle(vehicleId: string): C.Opportunity | null {
    return this.repository.transaction(() => {const result=this.repository.saveEvaluation(vehicleId, evaluateVehicle(this.repository.context(vehicleId, this.clock.today()), this.clock.today(), this.clock.timezone), this.clock);this.additional?.reevaluateVehicle(vehicleId);return result;});
  }
  generateBatch(after = '', limit = 100): C.GenerationResult {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Batch limit must be 1–100');
    const ids = this.repository.vehicleIds(after, limit + 1); const batch = ids.slice(0, limit);
    let generated = 0;
    for (const id of batch) if (this.reevaluateVehicle(id)) generated++;
    return { processed: batch.length, generated, nextAfter: ids.length > limit ? batch.at(-1) ?? null : null, businessDate: this.clock.today() };
  }
}
