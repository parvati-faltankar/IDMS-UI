import type { Express, Request } from 'express';
import { z } from 'zod';
import { API_BASE, type Scope } from '@service-autopilot/contracts';
import * as V from '../domain/validation.js';
import { demoClock, type BusinessClock } from '../domain/serviceEngine.js';
import { SqliteCrmRepository } from '../repositories/crmRepository.js';
import { CrmService } from '../services/crmService.js';
import type { DatabaseSync } from 'node:sqlite';
import { CommercialCoordinator } from '../services/commercialCoordinator.js';
import { registerCommercialRoutes } from './commercialRoutes.js';
import { BusinessQueryService } from '../services/businessQuery.js';
import { registerEngagementRoutes } from './engagementRoutes.js';

export interface CrmOptions { scope: Scope; clock: BusinessClock }
export const defaultCrmOptions = (): CrmOptions => ({ scope: { dealerId: 'demo-dealer', outletId: 'demo-outlet' }, clock: demoClock() });
export function registerCrmRoutes(app: Express, db: DatabaseSync, options: CrmOptions): void {
  const repository = new SqliteCrmRepository(db, options.scope); const coordinator=new CommercialCoordinator(repository,options.clock); const service = new CrmService(repository, options.clock,coordinator);
  registerCommercialRoutes(app,coordinator,service);
  registerEngagementRoutes(app,repository,options.clock);
  const business = new BusinessQueryService(repository, options.clock);
  app.post(`${API_BASE}/business-query`, (req,res) => {
    if(!req.is('application/json'))throw new V.DomainError(415,'UNSUPPORTED_MEDIA_TYPE','Use application/json.');
    res.json(business.execute(req.body));
  });
  app.get(`${API_BASE}/customer360/:id`, (req,res) => {
    const query=V.validate(z.strictObject({vehicleId:V.id.optional(),historyPage:z.coerce.number().int().min(1).max(1000000).default(1)}),req.query);
    res.json(business.customer360(V.validate(V.id,req.params.id),query.vehicleId,query.historyPage));
  });
  const reevaluateCustomer = (id: string) => { coordinator.repository.enqueueCustomer(id,'customer_or_permission_changed',options.clock);for(const vehicleId of coordinator.repository.queued(100)){service.reevaluateVehicle(vehicleId);coordinator.repository.dequeue(vehicleId);}coordinator.reevaluateCustomer(id); };
  const entityId = (req: Request) => V.validate(V.id, req.params.id);
  const jsonBody = (req: Request): unknown => { if (!req.is('application/json')) throw new V.DomainError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json.'); return req.body; };
  app.get(`${API_BASE}/context`, (_req, res) => { res.json({ ...options.scope, businessDate: options.clock.today(), timezone: options.clock.timezone, synthetic: true }); });
  app.get(`${API_BASE}/reference-data`, (_req, res) => { res.json(repository.referenceData()); });
  app.get(`${API_BASE}/customers`, (req, res) => { res.json(repository.customers(V.validate(V.customerQuery, req.query), options.clock.today())); });
  app.get(`${API_BASE}/customers/:id`, (req, res) => { res.json(repository.customerDetail(entityId(req), options.clock.today())); });
  app.put(`${API_BASE}/customers/:id`, (req, res) => { const value = V.validate(V.profileSchema, jsonBody(req)); if (value.customer.id !== entityId(req)) throw new V.DomainError(400, 'ID_MISMATCH', 'Path and payload IDs must match.'); res.json(repository.transaction(()=>{const saved=repository.saveCustomer(value);reevaluateCustomer(saved.customer.id);return saved;})); });
  // Do-not-disturb rewrites the customer's permissions, so it triggers the same re-evaluation as a profile save.
  app.post(`${API_BASE}/customers/:id/do-not-disturb`, (req, res) => { const id = entityId(req); const input = jsonBody(req); res.json(repository.transaction(()=>{const saved=repository.setDoNotDisturb(id,input,options.clock);reevaluateCustomer(saved.id);return saved;})); });
  app.get(`${API_BASE}/vehicles`, (req, res) => { res.json(repository.vehicles(V.validate(V.vehicleQuery, req.query))); });
  app.get(`${API_BASE}/vehicles/:id`, (req, res) => { res.json(repository.context(entityId(req), options.clock.today())); });
  app.put(`${API_BASE}/vehicles/:id`, (req, res) => { const value = V.validate(V.vehicleSchema, jsonBody(req)); if (value.id !== entityId(req)) throw new V.DomainError(400, 'ID_MISMATCH', 'Path and payload IDs must match.'); res.json(repository.transaction(()=>{const saved=repository.saveVehicle(value);if(coordinator.repository.enabled())service.reevaluateVehicle(saved.id);return saved;})); });
  app.post(`${API_BASE}/ownerships`, (req, res) => { res.status(201).json(repository.transaction(()=>{const saved=repository.saveOwnership(V.validate(V.ownershipSchema, jsonBody(req)));service.reevaluateVehicle(saved.vehicleId);coordinator.reevaluateCustomer(saved.customerId);return saved;})); });
  app.post(`${API_BASE}/odometer-observations`, (req, res) => { res.status(201).json(repository.transaction(()=>{const saved=repository.saveReading(V.validate(V.odometerSchema, jsonBody(req)));if(coordinator.repository.enabled())service.reevaluateVehicle(saved.vehicleId);return saved;})); });
  app.post(`${API_BASE}/service-history`, (req, res) => { res.status(201).json(repository.transaction(()=>{const saved=repository.saveHistory(V.validate(V.historySchema, jsonBody(req)));if(coordinator.repository.enabled())service.reevaluateVehicle(saved.vehicleId);return saved;})); });
  app.post(`${API_BASE}/service-policies`, (req, res) => { res.status(201).json(repository.savePolicy(V.validate(V.policySchema, jsonBody(req)))); });
  app.post(`${API_BASE}/policy-assignments`, (req, res) => { res.status(201).json(repository.assignPolicy(V.validate(V.assignmentSchema, jsonBody(req)))); });
  app.post(`${API_BASE}/milestone-transitions`, (req, res) => { res.status(201).json(repository.saveTransition(V.validate(V.transitionSchema, jsonBody(req)))); });
  app.get(`${API_BASE}/opportunities`, (req, res) => { res.json(repository.opportunities(V.validate(V.opportunityQuery, req.query))); });
  app.get(`${API_BASE}/aggregates`, (req, res) => { res.json(repository.aggregates(V.validate(V.opportunityQuery, req.query))); });
  app.post(`${API_BASE}/vehicles/:id/evaluate`, (req, res) => { V.validate(z.strictObject({}), jsonBody(req)); res.json({ opportunity: service.reevaluateVehicle(entityId(req)), businessDate: options.clock.today() }); });
  app.post(`${API_BASE}/opportunities/evaluate-batch`, (req, res) => {
    const input = V.validate(z.strictObject({ after: V.id.or(z.literal('')).default(''), limit: z.number().int().min(1).max(100).default(100) }), jsonBody(req));
    res.json(service.generateBatch(input.after, input.limit));
  });
}
