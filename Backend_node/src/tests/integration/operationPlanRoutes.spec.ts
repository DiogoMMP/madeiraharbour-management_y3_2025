/**
 * Integration tests for OperationPlan Routes
 *
 * Tests the OperationPlan endpoints:
 * - POST /api/operationplans (create)
 * - GET /api/operationplans (list all)
 * - GET /api/operationplans/:id (get by ID)
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import * as express from 'express';
import type { Application } from 'express';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { Container } from 'typedi';

// Mock fetch for authentication
const mockFetch = jest.fn<typeof fetch>();
global.fetch = mockFetch;

// Mock logger
const mockLogger = {
  debug: jest.fn(),
  info: jest.fn(),
  error: jest.fn(),
  silly: jest.fn(),
};

jest.mock('../../loaders/logger.js', () => ({
  default: mockLogger
}));

// Mock config
jest.mock('../../config/index.js', () => ({
  default: {
    mainApi: {
      baseUrl: 'http://localhost:5137'
    },
    api: {
      prefix: '/api'
    },
    idGeneration: {
      operationPlan: {
        prefix: 'OP'
      },
      complementaryTask: {
        prefix: 'CT'
      },
      incident: {
        prefix: 'INC'
      }
    }
  }
}));

// Mock OperationPlanService
const mockOperationPlanService = {
  createOperationPlan: jest.fn<any>(),
  getOperationPlanById: jest.fn<any>(),
  getAllOperationPlans: jest.fn<any>(),
};

import operationPlanRoute from '../../api/routes/operationPlanRoute.js';
import OperationPlanController from '../../controllers/OperationPlanController.js';

describe('OperationPlan Routes Integration', () => {
  let app: Application;

  // Use dynamic dates to avoid test failures
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 3);
  const today = new Date();

  const validOperationPlanDTO = {
    imo: '1234567',
    day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() },
    author: 'user-123',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'dock-1' }],
    resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
    staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
    operations: [{
      imo: '1234567',
      operationType: 'Loading',
      dockId: 'dock-1',
      timeWindow: { startHour: 8, endHour: 12 },
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }],
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset Container and register mock service
    Container.reset();
    Container.set('OperationPlanService', mockOperationPlanService);
    Container.set('logger', mockLogger);

    // Create fresh controller with mocked service
    const controller = new OperationPlanController(mockOperationPlanService as any);
    Container.set(OperationPlanController, controller);

    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    const router = (express as any).default.Router();
    operationPlanRoute(router);
    app.use('/api', router);
  });

  /**
   * Helper to mock authenticated user with Admin role
   */
  const mockAuthenticatedAdmin = () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'user-123',
        name: 'Admin User',
        role: 'Admin',
        isActive: true
      })
    } as globalThis.Response);
  };

  /**
   * Helper to mock authenticated user with LogisticsOperator role
   */
  const mockAuthenticatedLogisticsOperator = () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'user-456',
        name: 'Logistics User',
        role: 'LogisticsOperator',
        isActive: true
      })
    } as globalThis.Response);
  };

  /**
   * Helper to mock authenticated user with unauthorized role
   */
  const mockAuthenticatedGuest = () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'user-789',
        name: 'Guest User',
        role: 'Guest',
        isActive: true
      })
    } as globalThis.Response);
  };

  describe('POST /api/operationplans', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await (request as any).default(app)
        .post('/api/operationplans')
        .send(validOperationPlanDTO)
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });

    it('should return 403 when user role is not authorized', async () => {
      mockAuthenticatedGuest();

      const response = await (request as any).default(app)
        .post('/api/operationplans')
        .set('Cookie', 'user-id=user-789')
        .send(validOperationPlanDTO)
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });

    it('should create operation plan when authenticated as Admin', async () => {
      mockAuthenticatedAdmin();

      const createdPlan = { ...validOperationPlanDTO, id: 'OP-2025-00001' };
      mockOperationPlanService.createOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => createdPlan
      });

      const response = await (request as any).default(app)
        .post('/api/operationplans')
        .set('Cookie', 'user-id=user-123')
        .send(validOperationPlanDTO)
        .expect(201);

      expect(response.body.id).toBe('OP-2025-00001');
      expect(mockOperationPlanService.createOperationPlan).toHaveBeenCalledWith(validOperationPlanDTO);
    });

    it('should create operation plan when authenticated as LogisticsOperator', async () => {
      mockAuthenticatedLogisticsOperator();

      const createdPlan = { ...validOperationPlanDTO, id: 'OP-2025-00002' };
      mockOperationPlanService.createOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => createdPlan
      });

      const response = await (request as any).default(app)
        .post('/api/operationplans')
        .set('Cookie', 'user-id=user-456')
        .send(validOperationPlanDTO)
        .expect(201);

      expect(response.body.id).toBe('OP-2025-00002');
    });

    it('should return 400 when service returns failure', async () => {
      mockAuthenticatedAdmin();

      mockOperationPlanService.createOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Operation plan must include at least one dock'
      });

      const response = await (request as any).default(app)
        .post('/api/operationplans')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validOperationPlanDTO, docks: [] })
        .expect(400);

      expect(response.body.error).toBe('Operation plan must include at least one dock');
    });
  });

  describe('GET /api/operationplans', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await (request as any).default(app)
        .get('/api/operationplans')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });

    it('should return 403 when user role is not authorized', async () => {
      mockAuthenticatedGuest();

      const response = await (request as any).default(app)
        .get('/api/operationplans')
        .set('Cookie', 'user-id=user-789')
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });

    it('should return all operation plans when authenticated', async () => {
      mockAuthenticatedAdmin();

      const plans = [
        { ...validOperationPlanDTO, id: 'OP-2025-00001' },
        { ...validOperationPlanDTO, id: 'OP-2025-00002' }
      ];
      mockOperationPlanService.getAllOperationPlans.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => plans
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans')
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(response.body).toHaveLength(2);
      expect(response.body[0].id).toBe('OP-2025-00001');
      expect(response.body[1].id).toBe('OP-2025-00002');
    });

    it('should return empty array when no plans exist', async () => {
      mockAuthenticatedAdmin();

      mockOperationPlanService.getAllOperationPlans.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => []
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans')
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(response.body).toHaveLength(0);
    });
  });

  describe('GET /api/operationplans/:id', () => {
    it('should return 401 when not authenticated', async () => {
      const response = await (request as any).default(app)
        .get('/api/operationplans/OP-2025-00001')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });

    it('should return 403 when user role is not authorized', async () => {
      mockAuthenticatedGuest();

      const response = await (request as any).default(app)
        .get('/api/operationplans/OP-2025-00001')
        .set('Cookie', 'user-id=user-789')
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });

    it('should return operation plan when found', async () => {
      mockAuthenticatedAdmin();

      const plan = { ...validOperationPlanDTO, id: 'OP-2025-00001' };
      mockOperationPlanService.getOperationPlanById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => plan
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(response.body.id).toBe('OP-2025-00001');
      expect(mockOperationPlanService.getOperationPlanById).toHaveBeenCalledWith('OP-2025-00001');
    });

    it('should return 404 when operation plan not found', async () => {
      mockAuthenticatedAdmin();

      mockOperationPlanService.getOperationPlanById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'OperationPlan not found with id=OP-2025-99999'
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/OP-2025-99999')
        .set('Cookie', 'user-id=user-123')
        .expect(404);

      expect(response.body.error).toBe('OperationPlan not found with id=OP-2025-99999');
    });
  });

  describe('PUT /api/operationplans/update/:id (US 4.1.4)', () => {
    const mockUpdateOperationPlan = () => {
      (mockOperationPlanService as any).updateOperationPlan = jest.fn<any>();
    };

    beforeEach(() => {
      mockUpdateOperationPlan();
    });

    it('should return 401 when not authenticated', async () => {
      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .send({ ...validOperationPlanDTO, changeReason: 'Test update' })
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });

    it('should return 403 when user role is not authorized', async () => {
      mockAuthenticatedGuest();

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-789')
        .send({ ...validOperationPlanDTO, changeReason: 'Test update' })
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });

    it('should update operation plan when authenticated as Admin', async () => {
      mockAuthenticatedAdmin();

      const updatedPlan = {
        ...validOperationPlanDTO,
        id: 'OP-2025-00001',
        operations: [{
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'dock-1',
          timeWindow: { startHour: 10, endHour: 14 },
          assignedResourceId: 'crane-2',
          assignedStaffId: 'staff-1'
        }],
        changeLogs: [{
          date: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() },
          author: 'user-123',
          reason: 'Crane reassignment'
        }]
      };

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send({
          ...validOperationPlanDTO,
          resources: [{ resourceId: 'crane-2', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
          changeReason: 'Crane reassignment'
        })
        .expect(200);

      expect(response.body.id).toBe('OP-2025-00001');
      expect(response.body.changeLogs).toBeDefined();
      expect(response.body.changeLogs.length).toBeGreaterThan(0);
    });

    it('should update operation plan when authenticated as LogisticsOperator', async () => {
      mockAuthenticatedLogisticsOperator();

      const updatedPlan = {
        ...validOperationPlanDTO,
        id: 'OP-2025-00001',
        changeLogs: [{
          date: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() },
          author: 'user-456',
          reason: 'Time window adjustment'
        }]
      };

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-456')
        .send({ ...validOperationPlanDTO, changeReason: 'Time window adjustment' })
        .expect(200);

      expect(response.body.id).toBe('OP-2025-00001');
    });

    it('should return 400 when changeReason is missing', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send(validOperationPlanDTO) // No changeReason
        .expect(400);

      expect(response.body.error).toBe('Change reason is required for updates');
    });

    it('should return 400 when operation plan not found', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'OperationPlan not found with id=OP-2025-99999'
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-99999')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validOperationPlanDTO, changeReason: 'Test update' })
        .expect(400);

      expect(response.body.error).toBe('OperationPlan not found with id=OP-2025-99999');
    });

    it('should return 400 with conflict notification when resource is double-booked', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: "Conflicts detected: Resource 'crane-1' double-booked between plan OP-2025-00001 and OP-2025-00002 for IMO 1234567"
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validOperationPlanDTO, changeReason: 'Reschedule' })
        .expect(400);

      expect(response.body.error).toContain('Conflicts detected');
      expect(response.body.error).toContain('crane-1');
      expect(response.body.error).toContain('double-booked');
    });

    it('should return 400 with conflict notification when staff is double-booked', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: "Conflicts detected: Staff 'staff-1' double-booked between plan OP-2025-00001 and OP-2025-00003 for IMO 7654321"
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validOperationPlanDTO, changeReason: 'Staff reassignment' })
        .expect(400);

      expect(response.body.error).toContain('Conflicts detected');
      expect(response.body.error).toContain('staff-1');
      expect(response.body.error).toContain('double-booked');
    });

    it('should preserve original author, algorithm, and createdAt', async () => {
      mockAuthenticatedAdmin();

      const updatedPlan = {
        ...validOperationPlanDTO,
        id: 'OP-2025-00001',
        author: 'original-author', // Preserved
        algorithm: 'Heuristic', // Preserved
        createdAt: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() }, // Preserved
        changeLogs: [{
          date: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() },
          author: 'user-123',
          reason: 'Time adjustment'
        }]
      };

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send({
          ...validOperationPlanDTO,
          author: 'attempt-to-change',
          algorithm: 'Genetic',
          createdAt: { day: 1, month: 1, year: 2020 },
          changeReason: 'Time adjustment'
        })
        .expect(200);

      expect(response.body.author).toBe('original-author');
      expect(response.body.algorithm).toBe('Heuristic');
      expect(response.body.createdAt.day).toBe(today.getDate());
    });

    it('should include change logs in response for audit trail', async () => {
      mockAuthenticatedAdmin();

      const updatedPlan = {
        ...validOperationPlanDTO,
        id: 'OP-2025-00001',
        changeLogs: [
          {
            date: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() },
            author: 'first-user',
            reason: 'Initial adjustment'
          },
          {
            date: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() },
            author: 'user-123',
            reason: 'Second adjustment'
          }
        ]
      };

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validOperationPlanDTO, changeReason: 'Second adjustment' })
        .expect(200);

      expect(response.body.changeLogs).toBeDefined();
      expect(response.body.changeLogs.length).toBe(2);
      expect(response.body.changeLogs[1].reason).toBe('Second adjustment');
    });

    it('should return 400 when validation fails (e.g., empty docks)', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Operation plan must include at least one dock'
      });

      const response = await (request as any).default(app)
        .put('/api/operationplans/update/OP-2025-00001')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validOperationPlanDTO, docks: [], changeReason: 'Remove docks' })
        .expect(400);

      expect(response.body.error).toBe('Operation plan must include at least one dock');
    });
  });

  describe('GET /api/operationplans/date-range', () => {
    const mockGetOperationPlansByDateRange = () => {
      (mockOperationPlanService as any).getOperationPlansByDateRange = jest.fn<any>();
    };

    beforeEach(() => {
      mockGetOperationPlansByDateRange();
    });

    it('should return 200 and operation plans within date range', async () => {
      mockAuthenticatedAdmin();

      const plan1 = { ...validOperationPlanDTO, id: 'OP-2025-00001', day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };
      const plan2 = { ...validOperationPlanDTO, id: 'OP-2025-00002', day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };
      const plan3 = { ...validOperationPlanDTO, id: 'OP-2025-00003', day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };

      (mockOperationPlanService as any).getOperationPlansByDateRange.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan1, plan2, plan3]
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/date-range')
        .query({ startDate: '2025-12-17', endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3);
    });

    it('should return plans for single day when endDate not provided', async () => {
      mockAuthenticatedAdmin();

      const plan = { ...validOperationPlanDTO, id: 'OP-2025-00001', day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };

      (mockOperationPlanService as any).getOperationPlansByDateRange.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan]
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/date-range')
        .query({ startDate: '2025-12-17' })
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
    });

    it('should return 400 when startDate is missing', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/date-range')
        .query({ endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return 400 when startDate format is invalid', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/date-range')
        .query({ startDate: 'invalid-date', endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return empty array when no plans in date range', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).getOperationPlansByDateRange.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => []
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/date-range')
        .query({ startDate: '2026-12-17', endDate: '2026-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });

    it('should return 401 when not authenticated', async () => {
      await (request as any).default(app)
        .get('/api/operationplans/date-range')
        .query({ startDate: '2025-12-17', endDate: '2025-12-20' })
        .expect(401);
    });
  });

  describe('GET /api/operationplans/vvn/:imo', () => {
    const mockGetOperationPlansByVvnImo = () => {
      (mockOperationPlanService as any).getOperationPlansByVvnImo = jest.fn<any>();
    };

    beforeEach(() => {
      mockGetOperationPlansByVvnImo();
    });

    it('should return 200 and operation plans for specific IMO', async () => {
      mockAuthenticatedAdmin();

      const imo1 = '1234567';
      const plan1 = { ...validOperationPlanDTO, id: 'OP-2025-00001', imo: imo1 };
      const plan2 = { ...validOperationPlanDTO, id: 'OP-2025-00002', imo: imo1 };

      (mockOperationPlanService as any).getOperationPlansByVvnImo.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan1, plan2]
      });

      const response = await (request as any).default(app)
        .get(`/api/operationplans/vvn/${imo1}`)
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);

      response.body.forEach((plan: any) => {
        expect(plan.imo).toBe(imo1);
      });
    });

    it('should return 400 when IMO format is invalid (too short)', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/123')
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return 400 when IMO contains non-numeric characters', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/12345AB')
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return empty array when no plans exist for IMO', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).getOperationPlansByVvnImo.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => []
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/9999999')
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });

    it('should return 401 when not authenticated', async () => {
      await (request as any).default(app)
        .get('/api/operationplans/vvn/1234567')
        .expect(401);
    });
  });

  describe('GET /api/operationplans/vvn/:imo/date-range', () => {
    const mockGetOperationPlansByDateAndVvnImo = () => {
      (mockOperationPlanService as any).getOperationPlansByDateAndVvnImo = jest.fn<any>();
    };

    beforeEach(() => {
      mockGetOperationPlansByDateAndVvnImo();
    });

    it('should return 200 and operation plans for IMO within date range', async () => {
      mockAuthenticatedAdmin();

      const imo1 = '1234567';
      const plan1 = { ...validOperationPlanDTO, id: 'OP-2025-00001', imo: imo1, day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };
      const plan2 = { ...validOperationPlanDTO, id: 'OP-2025-00002', imo: imo1, day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };

      (mockOperationPlanService as any).getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan1, plan2]
      });

      const response = await (request as any).default(app)
        .get(`/api/operationplans/vvn/${imo1}/date-range`)
        .query({ startDate: '2025-12-17', endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);

      response.body.forEach((plan: any) => {
        expect(plan.imo).toBe(imo1);
      });
    });

    it('should work with single day when endDate not provided', async () => {
      mockAuthenticatedAdmin();

      const imo = '1234567';
      const plan1 = { ...validOperationPlanDTO, id: 'OP-2025-00001', imo, day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() } };

      (mockOperationPlanService as any).getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan1]
      });

      const response = await (request as any).default(app)
        .get(`/api/operationplans/vvn/${imo}/date-range`)
        .query({ startDate: '2025-12-17' })
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
    });

    it('should return 400 when startDate is missing', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/1234567/date-range')
        .query({ endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return 400 when IMO format is invalid', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/invalid/date-range')
        .query({ startDate: '2025-12-17', endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return 400 when date format is invalid', async () => {
      mockAuthenticatedAdmin();

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/1234567/date-range')
        .query({ startDate: 'invalid-date', endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(400);

      expect(response.body.error).toBeDefined();
    });

    it('should return empty array when no plans match both IMO and date range', async () => {
      mockAuthenticatedAdmin();

      (mockOperationPlanService as any).getOperationPlansByDateAndVvnImo.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => []
      });

      const response = await (request as any).default(app)
        .get('/api/operationplans/vvn/9999999/date-range')
        .query({ startDate: '2025-12-17', endDate: '2025-12-20' })
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });

    it('should return 401 when not authenticated', async () => {
      await (request as any).default(app)
        .get('/api/operationplans/vvn/1234567/date-range')
        .query({ startDate: '2025-12-17', endDate: '2025-12-20' })
        .expect(401);
    });
  });
});
