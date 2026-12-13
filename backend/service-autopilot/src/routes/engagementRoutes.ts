import type { Express, Request } from 'express';
import { z } from 'zod';
import { API_BASE } from '@service-autopilot/contracts';
import { EngagementService } from '../services/engagementService.js';
import type { SqliteCrmRepository } from '../repositories/crmRepository.js';
import type { BusinessClock } from '../domain/serviceEngine.js';
import * as V from '../domain/validation.js';

export function registerEngagementRoutes(app: Express, core: SqliteCrmRepository, clock: BusinessClock) {
  const service = new EngagementService(core, clock);
  const json = (req: Request): unknown => { if (!req.is('application/json')) throw new V.DomainError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json.'); return req.body; };
  const customerQuery = z.strictObject({ customerId: V.id, vehicleId: V.id.optional() });
  app.get(`${API_BASE}/operations/context`, (_req, res) => res.json(service.context()));
  app.get(`${API_BASE}/operations/draft-context`, (req, res) => {
    const v = V.validate(customerQuery, req.query); res.json(service.draftContext(v.customerId, v.vehicleId ?? null));
  });
  app.get(`${API_BASE}/operations/activity`, (req, res) => {
    const v = V.validate(customerQuery, req.query); res.json(service.activity(v.customerId, v.vehicleId ?? null));
  });
  app.get(`${API_BASE}/operations/calendar`, (req, res) => {
    const v = V.validate(z.strictObject({ from: V.date, to: V.date, actorId: V.id }), req.query);
    res.json(service.calendar(v.from, v.to, v.actorId));
  });
  app.post(`${API_BASE}/operations/engagements`, (req, res) => res.status(201).json(service.save(json(req))));
  app.post(`${API_BASE}/operations/calendar-configuration`, (req, res) => res.json(service.configureCalendar(json(req))));
  app.post(`${API_BASE}/operations/appointments/:id/actions`, (req, res) => res.json(service.transitionAppointment(V.validate(V.id, req.params.id), json(req))));
  app.post(`${API_BASE}/operations/tasks/:id/actions`, (req, res) => res.json(service.transitionTask(V.validate(V.id, req.params.id), json(req))));
}
