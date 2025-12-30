/**
 * Integration tests for VVE Routes
 *
 * Tests the VVE endpoints:
 * - POST /api/vessel-visit-executions (create)
 * - GET /api/vessel-visit-executions (list all)
 * - GET /api/vessel-visit-executions/:id (get by ID)
 * - GET /api/vessel-visit-executions/by-vvn/:vvnId (get by VVN)
 * - PUT /api/vessel-visit-executions/:id/complete (mark as completed)
 */

process.env.NODE_ENV = 'development';

import { describe, it, expect, beforeEach, jest, afterEach } from '@jest/globals';
import * as express from 'express';
import type { Application } from 'express';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { Container } from 'typedi';
import { Result } from '../../core/logic/Result.js';

// Mock logger
const mockLogger = {
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  silly: jest.fn(),
};

jest.mock('../../loaders/logger.js', () => ({
  default: mockLogger
}));

// Mock VveService
const mockVveService = {
  createVve: jest.fn<any>(),
  getVveById: jest.fn<any>(),
  getAllVves: jest.fn<any>(),
  getVvesByVvnId: jest.fn<any>(),
  updateVveStatus: jest.fn<any>(),
  updateBerthInfo: jest.fn<any>(),
  updateVveOperations: jest.fn<any>(),
};

// Mock VVNService
const mockVvnService = {
  getAllVVNs: jest.fn<any>(),
  getApprovedVVNs: jest.fn<any>(),
  getVVNsByDay: jest.fn<any>(),
};

import vveRoute from '../../api/routes/vveRoute.js';
import VveController from '../../controllers/VveController.js';

// helper to produce future dates for tests
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('VVE Routes Integration', () => {
  let app: Application;

  const futureArrivalISO = futureDate(1,14,30).toISOString();
  const futureBerthISO = futureDate(1,15,0).toISOString();

  const validVveRequestBody = {
    vvnId: '2025-APRAM-000005',
    vesselIMO: '9074729',
    arrivalTime: futureArrivalISO
  };

  const createdVveResponse = {
    vveId: '2025-APRAM-VVE000001',
    vvnId: '2025-APRAM-000005',
    vesselIMO: '9074729',
    arrivalTime: new Date(futureArrivalISO),
    userId: 'test-user',
    status: 'InProgress'
  };

  const approvedVvnDTO = {
    vvnId: '2025-APRAM-000005',
    vesselIMO: '9074729',
    imo: '1234567',
    vesselName: 'Test Vessel',
    status: 'Approved'
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset Container and register mock services
    Container.reset();
    Container.set('VveService', mockVveService);
    Container.set('VVNService', mockVvnService);
    Container.set('logger', mockLogger);

    // Create fresh controller with mocked services
    const controller = new VveController(mockVveService as any, mockVvnService as any, mockLogger);
    Container.set(VveController, controller);

    // Setup Express app
    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    // Mock authentication middleware - auto-authenticate all requests
    app.use((req: any, res, next) => {
      req.currentUser = {
        id: 'test-user',
        name: 'Test User',
        role: 'Admin',
        isActive: true
      };
      next();
    });

    const router = (express as any).default.Router();
    vveRoute(router);
    app.use('/api', router);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/vessel-visit-executions', () => {
    it('should create VVE and return 201', async () => {
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok(createdVveResponse) as any
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(validVveRequestBody)
        .expect(201);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('vveId');
      expect(response.body.data.vvnId).toBe('2025-APRAM-000005');
      expect(response.body.data.status).toBe('InProgress');
    });

    it('should return 400 when vvnId is missing', async () => {
      const invalidBody = { arrivalTime: '2025-12-27T14:30:00Z' };

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(invalidBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('VVN ID is required');
    });

    it('should return 400 when arrivalTime is missing', async () => {
      const invalidBody = { vvnId: '2025-APRAM-000005' };

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(invalidBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Arrival time is required');
    });

    it('should return 404 when VVN does not exist', async () => {
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([]) as any // Empty array - VVN not found
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(validVveRequestBody)
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('not found');
    });

    it('should return 400 when VVN is not approved', async () => {
      const pendingVvn = { ...approvedVvnDTO, status: 'Pending' };
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([pendingVvn]) as any
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(validVveRequestBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('not approved');
    });

    it('should return 503 when VVN service is unavailable', async () => {
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.fail('Main backend unavailable') as any
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(validVveRequestBody)
        .expect(503);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('unavailable');
    });

    it('should return 400 when service fails to create VVE', async () => {
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockVveService.createVve.mockResolvedValueOnce(
        Result.fail('Invalid data') as any
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(validVveRequestBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/vessel-visit-executions', () => {
    it('should return all VVEs with 200', async () => {
      const vves = [
        createdVveResponse,
        { ...createdVveResponse, vveId: '2025-APRAM-VVE000002' }
      ];

      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.ok(vves) as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions')
        .expect(200);

      expect(response.body).toHaveProperty('count', 2);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveLength(2);
    });

    it('should return empty array when no VVEs exist', async () => {
      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.ok([]) as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions')
        .expect(200);

      expect(response.body).toHaveProperty('count', 0);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveLength(0);
    });

    it('should return 500 when service fails', async () => {
      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.fail('Database error') as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions')
        .expect(500);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/vessel-visit-executions/:id', () => {
    it('should return VVE by ID with 200', async () => {
      mockVveService.getVveById.mockResolvedValueOnce(
        Result.ok(createdVveResponse) as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions/2025-APRAM-VVE000001')
        .expect(200);

      expect(response.body).toHaveProperty('vveId', '2025-APRAM-VVE000001');
      expect(response.body).toHaveProperty('vvnId');
      expect(response.body).toHaveProperty('status');
    });

    it('should return 404 when VVE not found', async () => {
      mockVveService.getVveById.mockResolvedValueOnce(
        Result.fail('VesselVisitExecution not found') as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions/2025-APRAM-VVE999999')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('not found');
    });
  });

  describe('GET /api/vessel-visit-executions/by-vvn/:vvnId', () => {
    it('should return VVEs for specific VVN with 200', async () => {
      const vves = [
        createdVveResponse,
        { ...createdVveResponse, vveId: '2025-APRAM-VVE000002' }
      ];

      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.ok(vves) as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions/by-vvn/2025-APRAM-000005')
        .expect(200);

      expect(response.body).toHaveProperty('vvnId', '2025-APRAM-000005');
      expect(response.body).toHaveProperty('count', 2);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveLength(2);
    });

    it('should return empty array when no VVEs found for VVN', async () => {
      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.ok([]) as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions/by-vvn/2025-APRAM-999999')
        .expect(200);

      expect(response.body).toHaveProperty('count', 0);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveLength(0);
    });

    it('should return 500 when service fails', async () => {
      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.fail('Database error') as any
      );

      const response = await (request as any).default(app)
        .get('/api/vessel-visit-executions/by-vvn/2025-APRAM-000005')
        .expect(500);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('PUT /api/vessel-visit-executions/:id/complete', () => {
    it('should mark VVE as completed and return 200', async () => {
      const completedVve = { ...createdVveResponse, status: 'Completed' };

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.ok(completedVve) as any
      );

      const response = await (request as any).default(app)
        .put('/api/vessel-visit-executions/2025-APRAM-VVE000001/complete')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toContain('completed');
      expect(response.body).toHaveProperty('data');
      expect(response.body.data.status).toBe('Completed');
    });

    it('should return 400 when VVE not found', async () => {
      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.fail('VesselVisitExecution not found') as any
      );

      const response = await (request as any).default(app)
        .put('/api/vessel-visit-executions/2025-APRAM-VVE999999/complete')
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    it('should return 400 when update fails', async () => {
      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.fail('Failed to update status') as any
      );

      const response = await (request as any).default(app)
        .put('/api/vessel-visit-executions/2025-APRAM-VVE000001/complete')
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('PATCH /api/vessel-visit-executions/:vveId/berth-info', () => {
    it('should update berth info and return 200 (auto timestamp)', async () => {
      mockVveService.updateBerthInfo.mockResolvedValueOnce(
        Result.ok(createdVveResponse) as any
      );

      const res = await (request as any).default(app)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/berth-info')
        .send({
          dockId: 'D00001',
          actualArrive: futureBerthISO,
           userId: 'operator-1',
           notes: 'Docked at berth 1'
         })
         .expect(200);

      expect(res.body).toHaveProperty('message');
      expect(res.body).toHaveProperty('data');

      // ensure service called and timestamp was provided by controller
      expect(mockVveService.updateBerthInfo).toHaveBeenCalled();
      const calls = mockVveService.updateBerthInfo.mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      const args = calls[0]!;
      expect(args[0]).toBe('2025-APRAM-VVE000001');
      expect(args[1]).toBe('D00001');
      expect(args[2]).toBe(futureBerthISO);
      const ts = String(args[3]);
      expect(typeof ts).toBe('string');
      expect(!isNaN(Date.parse(ts))).toBe(true);
      expect(args[4]).toBe('operator-1');
      expect(args[5]).toBe('Docked at berth 1');
    });

    it('should return 400 when required fields missing', async () => {
      const res = await (request as any).default(app)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/berth-info')
        .send({})
        .expect(400);

      expect(res.body).toHaveProperty('error');
      expect(mockVveService.updateBerthInfo).not.toHaveBeenCalled();
    });

    it('should return 400 when service fails to update berth info', async () => {
      mockVveService.updateBerthInfo.mockResolvedValueOnce(Result.fail('Failed') as any);

      const res = await (request as any).default(app)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/berth-info')
        .send({ dockId: 'D00001', actualArrive: futureBerthISO, userId: 'operator-1' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
    });
  });

  describe('PATCH /api/vessel-visit-executions/:vveId/operations', () => {
    it('should update operations and return 200', async () => {
      const opsPayload = [{
        imo: '1234567',
        operationType: 'Custom op',
        dockId: 'D1',
        startISO: futureDate(1,10,0).toISOString(),
        endISO: futureDate(1,11,0).toISOString(),
        assignedResourceId: 'R1',
        assignedStaffId: 'S1',
        status: 'Started'
      }];

      // Service returns updated VVE
      mockVveService.updateVveOperations.mockResolvedValueOnce(Result.ok(createdVveResponse) as any);

      const res = await (request as any).default(app)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/operations')
        .send({ operatorId: 'operator-1', operations: opsPayload, notes: 'ops updated' })
        .expect(200);

      expect(res.body).toHaveProperty('message', 'Operations updated');
      expect(res.body).toHaveProperty('data');

      // ensure service called with expected args
      expect(mockVveService.updateVveOperations).toHaveBeenCalled();
      const callArgs = mockVveService.updateVveOperations.mock.calls[0]!;
      expect(callArgs[0]).toBe('2025-APRAM-VVE000001');
      expect(Array.isArray(callArgs[1])).toBe(true);
      // operatorId may come from body.operatorId or from authenticated currentUser.name depending on middleware order
      expect(['operator-1', 'Test User']).toContain(callArgs[2]);
      expect(callArgs[3]).toBe('ops updated');
    });

    it('should return 400 when operations missing or invalid', async () => {
      // missing operations
      const res1 = await (request as any).default(app)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/operations')
        .send({ operatorId: 'operator-1' })
        .expect(400);

      expect(res1.body).toHaveProperty('error');

      // operations not an array
      const res2 = await (request as any).default(app)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/operations')
        .send({ operatorId: 'operator-1', operations: 'invalid' })
        .expect(400);

      expect(res2.body).toHaveProperty('error');
    });

    it('should return 401 when unauthenticated and operatorId not provided', async () => {
      // Create app without auth middleware so currentUser is not injected
      const unauthApp = (express as any).default();
      unauthApp.use((express as any).default.json());

      const router = (express as any).default.Router();
      vveRoute(router);
      unauthApp.use('/api', router);

      await (request as any).default(unauthApp)
        .patch('/api/vessel-visit-executions/2025-APRAM-VVE000001/operations')
        .send({ operations: [] })
        .expect(401);
    });
  });

  describe('Authentication and Authorization', () => {
    it('should require authentication for all endpoints', async () => {
      // Create app without auth middleware
      const unauthApp = (express as any).default();
      unauthApp.use((express as any).default.json());

      const router = (express as any).default.Router();
      vveRoute(router);
      unauthApp.use('/api', router);

      // This will fail because isAuth middleware expects currentUser
      await (request as any).default(unauthApp)
        .get('/api/vessel-visit-executions')
        .expect(401);
    });
  });

  describe('Request Validation', () => {
    it('should validate request body format', async () => {
      const malformedBody = { invalid: 'data' };

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(malformedBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    it('should handle invalid date format', async () => {
      const invalidDateBody = {
        vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
        arrivalTime: 'invalid-date'
      };

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockVveService.createVve.mockResolvedValueOnce(
        Result.fail('Arrival time must be a valid date') as any
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(invalidDateBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Content-Type Handling', () => {
    it('should accept application/json content type', async () => {
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok(createdVveResponse) as any
      );

      await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .set('Content-Type', 'application/json')
        .send(validVveRequestBody)
        .expect(201);
    });
  });

  describe('Response Format', () => {
    it('should return consistent response format for success', async () => {
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok(createdVveResponse) as any
      );

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(validVveRequestBody)
        .expect(201);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('data');
      expect(typeof response.body.message).toBe('string');
      expect(typeof response.body.data).toBe('object');
    });

    it('should return consistent error format', async () => {
      const invalidBody = { vvnId: '2025-APRAM-000005' };

      const response = await (request as any).default(app)
        .post('/api/vessel-visit-executions')
        .send(invalidBody)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(typeof response.body.error).toBe('string');
    });
  });
});

