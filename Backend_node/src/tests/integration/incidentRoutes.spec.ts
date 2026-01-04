import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import * as supertest from 'supertest';
const request = (supertest as any).default || supertest as any;
// Note: we'll mount the real incidentRoute but mock the controller via Container
import { Container } from 'typedi';
import IncidentController from '../../controllers/IncidentController.js';

// Replace auth middlewares with no-op for tests
jest.mock('../../api/middlewares/index.js', () => ({
  isAuth: (req: any, res: any, next: any) => next(),
  authorize: () => (req: any, res: any, next: any) => next(),
  Role: { LogisticsOperator: 'log', Admin: 'admin' }
}));
jest.setTimeout(10000);

describe('Incident Routes Integration (with mocked controller)', () => {
  let app: any;
  const created = { id: 'INC-2025-00001', incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'u1' };

  beforeEach(async () => {
    const mod = await import('express');
    const exp: any = (mod as any).default || mod;
    app = exp();
    app.use(exp.json());

    // Ensure cookies are parsed in the test app so isAuth can read req.cookies
    const cpMod = await import('cookie-parser');
    const cookieParser = (cpMod as any).default || cpMod;
    app.use(cookieParser());

    // Force a development-mode authenticated user for tests to bypass external auth calls
    process.env.NODE_ENV = 'development';
    app.use((req: any, res: any, next: any) => {
      req.currentUser = { id: 'user-1', name: 'Swagger Dev', role: 'Admin', isActive: true };
      next();
    });

    // Build a full mock controller with all methods used by the router
    const mockCtrl: Partial<IncidentController> = {
      createIncident: (req: any, res: any) => res.status(201).json({ message: 'Incident created', data: created }),
      getAllIncidents: (req: any, res: any) => res.status(200).json({ count: 1, data: [created] }),
      getByDateRange: (req: any, res: any) => res.status(200).json([{ id: 'DR-1' }]),
      getBySeverity: (req: any, res: any) => res.status(200).json([{ id: 'SV-1' }]),
      getByStatus: (req: any, res: any) => res.status(200).json([{ id: 'ST-1' }]),
      getByType: (req: any, res: any) => res.status(200).json([{ id: 'TP-1' }]),
      getByVve: (req: any, res: any) => res.status(200).json([{ id: 'VVE-1' }]),
      getIncidentById: (req: any, res: any) => res.status(200).json({ id: req.params.id || 'INC-000' }),
      updateIncident: (req: any, res: any) => res.status(200).json({ message: 'Incident updated', data: { id: req.params.id } }),
      deleteIncident: (req: any, res: any) => res.status(200).json({ message: 'Incident deleted' }),
      getFilteredIncidents: (req: any, res: any) => res.status(200).json([]),
    };

    // Put the mock controller into the Container before importing the route
    Container.set(IncidentController, mockCtrl as any);

    // Mock global fetch used by isAuth middleware so if it's invoked it will validate the cookie
    (global as any).fetch = async () => ({ ok: true, json: async () => ({ id: 'user-1', name: 'Swagger Dev', role: 'Admin', isActive: true }) }) as any;

    // Now import and mount the real incidentRoute into the app
    const routeMod = await import('../../api/routes/incidentRoute.js');
    // routeMod.default is a function that accepts the top-level app/router
    routeMod.default(app);
  });

  it('POST /incidents returns 201', async () => {
    const resp = await request(app).post('/incidents').set('Cookie', ['user-id=swagger-dev']).send({ incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), severity: 'Minor' });
    expect(resp.status).toBe(201);
    expect(resp.body).toHaveProperty('message', 'Incident created');
    expect(resp.body.data.id).toBe(created.id);
  });

  it('GET /incidents returns 200 with count', async () => {
    const resp = await request(app).get('/incidents').set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
    expect(resp.body).toHaveProperty('count', 1);
    expect(Array.isArray(resp.body.data)).toBe(true);
  });

  it('GET /incidents/date-range returns 200', async () => {
    const s = new Date(); s.setDate(s.getDate()+1);
    const e = new Date(); e.setDate(e.getDate()+2);
    const resp = await request(app).get('/incidents/date-range').query({ start: s.toISOString(), end: e.toISOString() }).set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
    expect(Array.isArray(resp.body)).toBe(true);
  });

  it('GET /incidents/severity returns 200', async () => {
    const resp = await request(app).get('/incidents/severity').query({ severity: 'Minor' }).set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
  });

  it('GET /incidents/status returns 200', async () => {
    const resp = await request(app).get('/incidents/status').query({ status: 'Active' }).set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
  });

  it('GET /incidents/type returns 200', async () => {
    const resp = await request(app).get('/incidents/type').query({ incidentTypeId: 'T-INC001' }).set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
  });

  it('GET /incidents/vve returns 200', async () => {
    const resp = await request(app).get('/incidents/vve').query({ vveId: 'VVE-1' }).set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
  });

  it('GET /incidents/:id, PUT /incidents/:id, DELETE /incidents/:id work', async () => {
    const gid = await request(app).get('/incidents/INC-2025-00001').set('Cookie', ['user-id=swagger-dev']);
    expect(gid.status).toBe(200);
    const put = await request(app).put('/incidents/INC-2025-00001').set('Cookie', ['user-id=swagger-dev']).send({ incidentTypeId: 'T-INC001' });
    expect(put.status).toBe(200);
    const del = await request(app).delete('/incidents/INC-2025-00001').set('Cookie', ['user-id=swagger-dev']);
    expect(del.status).toBe(200);
  });

  it('GET /incidents (filtered) endpoint returns 200 for filtered', async () => {
    const resp = await request(app).get('/incidents').query({ severity: 'Minor' }).set('Cookie', ['user-id=swagger-dev']);
    expect(resp.status).toBe(200);
  });
});
