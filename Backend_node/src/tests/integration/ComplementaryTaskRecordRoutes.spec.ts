/**
 * Integration tests for ComplementaryTaskRecord Routes
 *
 * Tests the ComplementaryTaskRecord endpoints:
 * - POST   /api/complementary-tasks
 * - GET    /api/complementary-tasks
 * - GET    /api/complementary-tasks/blocking/active
 * - GET    /api/complementary-tasks/:id
 * - GET    /api/complementary-tasks/vve/:vveId
 * - GET    /api/complementary-tasks/category/:categoryId
 * - PUT    /api/complementary-tasks/:id
 * - PATCH  /api/complementary-tasks/:id/status
 * - POST   /api/complementary-tasks/:id/cancel
 * - DELETE /api/complementary-tasks/:id
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import * as express from 'express';
import type { Application } from 'express';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { Container } from 'typedi';

import complementaryTaskRecordRoute from '../../api/routes/complementaryTaskRecordRoute.js';
import ComplementaryTaskRecordController from '../../controllers/ComplementaryTaskRecordController.js';

// Helper to produce future ISO dates
const futureISO = (minutesFromNow: number) => new Date(Date.now() + minutesFromNow * 60 * 1000).toISOString();

// Mock fetch for authentication
const mockFetch = jest.fn<typeof fetch>();
(global as any).fetch = mockFetch;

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

// Mock config
jest.mock('../../config/index.js', () => ({
  default: {
    mainApi: {
      baseUrl: 'http://localhost:5137'
    },
    api: {
      prefix: '/api'
    }
  }
}));

// Mock service for ComplementaryTaskRecord
const mockService = {
  createTask: jest.fn<any>(),
  getAllTasks: jest.fn<any>(),
  getTaskById: jest.fn<any>(),
  getTasksByStatus: jest.fn<any>(),
  getTasksByVVE: jest.fn<any>(),
  getTasksByCategory: jest.fn<any>(),
  getActiveBlockingTasks: jest.fn<any>(),
  getActiveBlockingTasksByVVE: jest.fn<any>(),
  updateTask: jest.fn<any>(),
  updateTaskStatus: jest.fn<any>(),
  cancelTask: jest.fn<any>(),
  deleteTask: jest.fn<any>(),
};

describe('ComplementaryTaskRecord Routes Integration', () => {
  let app: Application;

  const validCreateDTO = {
    taskCategoryId: 'CTC001',
    vveId: 'VVE001',
    createdBy: 'user-123',
    assignedStaff: ['staff-1', 'staff-2'],
    startTime: futureISO(60),
    executionMode: 'Parallel',
    notes: 'Test notes'
  };

  const createdTask = {
    taskRecordId: 'TR-2026-00001',
    ...validCreateDTO,
    status: 'Scheduled'
  };

  const mockAuthenticated = (role: 'Admin' | 'LogisticsOperator' = 'Admin') => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'user-123',
        name: 'Test User',
        role,
        isActive: true
      })
    } as globalThis.Response);
  };

  const mockUnauthenticated = () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401
    } as globalThis.Response);
  };

  beforeEach(() => {
    jest.clearAllMocks();

    Container.reset();
    Container.set('ComplementaryTaskRecordService', mockService);
    Container.set('logger', mockLogger);

    const controller = new ComplementaryTaskRecordController(mockService as any, mockLogger);
    Container.set('ComplementaryTaskRecordController', controller);
    Container.set(ComplementaryTaskRecordController, controller);

    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    const router = (express as any).default.Router();
    complementaryTaskRecordRoute(router);
    app.use('/api', router);
  });

  describe('POST /api/complementary-tasks', () => {
    it('should create task successfully (201)', async () => {
      mockAuthenticated('Admin');

      mockService.createTask.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => createdTask,
        error: ''
      });

      const response = await (request as any).default(app)
        .post('/api/complementary-tasks')
        .set('Cookie', 'user-id=user-123')
        .send(validCreateDTO);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toMatchObject({ taskRecordId: 'TR-2026-00001' });
      expect(mockService.createTask).toHaveBeenCalledWith(validCreateDTO);
    });

    it('should return 400 when service fails', async () => {
      mockAuthenticated('Admin');

      mockService.createTask.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Invalid input',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .post('/api/complementary-tasks')
        .set('Cookie', 'user-id=user-123')
        .send(validCreateDTO);

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid input');
    });

    it('should return 401 when not authenticated', async () => {
      mockUnauthenticated();

      const response = await (request as any).default(app)
        .post('/api/complementary-tasks')
        .send(validCreateDTO);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/complementary-tasks', () => {
    it('should return all tasks (200)', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getAllTasks.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [createdTask],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count', 1);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter by status when status query is present', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getTasksByStatus.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [createdTask],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks')
        .query({ status: 'Scheduled' })
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(mockService.getTasksByStatus).toHaveBeenCalledWith('Scheduled');
    });

    it('should return 500 when service fails', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getAllTasks.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'DB error',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(500);
      expect(response.body.error).toContain('DB error');
    });
  });

  describe('GET /api/complementary-tasks/blocking/active', () => {
    it('should return active blocking tasks (200)', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getActiveBlockingTasks.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [createdTask],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks/blocking/active')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('count');
    });

    it('should filter by vveId when query is present', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getActiveBlockingTasksByVVE.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [createdTask],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks/blocking/active')
        .query({ vveId: 'VVE001' })
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(mockService.getActiveBlockingTasksByVVE).toHaveBeenCalledWith('VVE001');
    });
  });

  describe('GET /api/complementary-tasks/:id', () => {
    it('should return task by id (200)', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getTaskById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => createdTask,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks/TR-2026-00001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('taskRecordId', 'TR-2026-00001');
    });

    it('should return 404 when not found', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getTaskById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Task not found',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks/TR-404')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('Task not found');
    });
  });

  describe('GET /api/complementary-tasks/vve/:vveId', () => {
    it('should return tasks by VVE (200)', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getTasksByVVE.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [createdTask],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks/vve/VVE001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('vveId', 'VVE001');
      expect(response.body).toHaveProperty('count', 1);
    });
  });

  describe('GET /api/complementary-tasks/category/:categoryId', () => {
    it('should return tasks by category (200)', async () => {
      mockAuthenticated('LogisticsOperator');

      mockService.getTasksByCategory.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [createdTask],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary-tasks/category/CTC001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('categoryId', 'CTC001');
      expect(response.body).toHaveProperty('count', 1);
    });
  });

  describe('PUT /api/complementary-tasks/:id', () => {
    it('should update task (200)', async () => {
      mockAuthenticated('Admin');

      const updateDTO = { assignedStaff: ['staff-9'], notes: 'updated' };
      const updated = { ...createdTask, ...updateDTO };

      mockService.updateTask.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updated,
        error: ''
      });

      const response = await (request as any).default(app)
        .put('/api/complementary-tasks/TR-2026-00001')
        .set('Cookie', 'user-id=user-123')
        .send(updateDTO);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(response.body.data).toMatchObject(updateDTO);
      expect(mockService.updateTask).toHaveBeenCalledWith('TR-2026-00001', updateDTO);
    });
  });

  describe('PATCH /api/complementary-tasks/:id/status', () => {
    it('should update task status (200)', async () => {
      mockAuthenticated('Admin');

      const statusDTO = { status: 'Completed', endTime: futureISO(180) };
      const updated = { ...createdTask, status: 'Completed', endTime: statusDTO.endTime };

      mockService.updateTaskStatus.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updated,
        error: ''
      });

      const response = await (request as any).default(app)
        .patch('/api/complementary-tasks/TR-2026-00001/status')
        .set('Cookie', 'user-id=user-123')
        .send(statusDTO);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(response.body.data).toHaveProperty('status', 'Completed');
      expect(mockService.updateTaskStatus).toHaveBeenCalledWith('TR-2026-00001', statusDTO);
    });
  });

  describe('POST /api/complementary-tasks/:id/cancel', () => {
    it('should cancel task (200)', async () => {
      mockAuthenticated('Admin');

      const cancelled = { ...createdTask, status: 'Cancelled' };

      mockService.cancelTask.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => cancelled,
        error: ''
      });

      const response = await (request as any).default(app)
        .post('/api/complementary-tasks/TR-2026-00001/cancel')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(response.body.data).toHaveProperty('status', 'Cancelled');
      expect(mockService.cancelTask).toHaveBeenCalledWith('TR-2026-00001');
    });
  });

  describe('DELETE /api/complementary-tasks/:id', () => {
    it('should delete task (200)', async () => {
      mockAuthenticated('Admin');

      mockService.deleteTask.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => ({ message: 'deleted' }),
        error: ''
      });

      const response = await (request as any).default(app)
        .delete('/api/complementary-tasks/TR-2026-00001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(mockService.deleteTask).toHaveBeenCalledWith('TR-2026-00001');
    });
  });
});
