/**
 * Integration tests for ComplementaryTaskCategory Routes
 *
 * Tests the ComplementaryTaskCategory endpoints:
 * - POST /api/complementary_task_categories (create)
 * - GET /api/complementary_task_categories (list all)
 * - GET /api/complementary_task_categories/:id (get by ID)
 * - PUT /api/complementary_task_categories/:id (update)
 * - DELETE /api/complementary_task_categories/:id (delete with cascade option)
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
    }
  }
}));

// Mock service for ComplementaryTaskCategory
const mockService = {
  createComplementaryTaskCategory: jest.fn<any>(),
  getComplementaryTaskCategoryById: jest.fn<any>(),
  getComplementaryTaskCategoryByName: jest.fn<any>(),
  getAllComplementaryTaskCategories: jest.fn<any>(),
  updateComplementaryTaskCategory: jest.fn<any>(),
  deleteComplementaryTaskCategoryById: jest.fn<any>(),
};

import complementaryTaskCategoryRoute from '../../api/routes/complementaryTaskCategoryRoute.js';
import ComplementaryTaskCategoryController from '../../controllers/ComplementaryTaskCategoryController.js';

describe('ComplementaryTaskCategory Routes Integration', () => {
  let app: Application;

  const validInputDTO = {
    name: 'Documentation',
    description: 'Tasks related to documentation and reports',
    duration: { duration: 30, unit: 'minutes' }
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset Container and register mock service
    Container.reset();
    Container.set('ComplementaryTaskCategoryService', mockService);
    Container.set('logger', mockLogger);

    // Create fresh controller with mocked service
    const controller = new ComplementaryTaskCategoryController(mockService as any);
    Container.set(ComplementaryTaskCategoryController, controller);

    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    const router = (express as any).default.Router();
    complementaryTaskCategoryRoute(router);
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
   * Helper to mock unauthenticated request
   */
  const mockUnauthenticated = () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401
    } as globalThis.Response);
  };

  describe('POST /api/complementary_task_categories', () => {
    it('should create complementary task category successfully with Admin role', async () => {
      mockAuthenticatedAdmin();

      const created = {
        id: 'CTC001',
        ...validInputDTO
      };

      mockService.createComplementaryTaskCategory.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => created,
        error: ''
      });

      const response = await (request as any).default(app)
        .post('/api/complementary_task_categories')
        .set('Cookie', 'user-id=user-123')
        .send(validInputDTO);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject(created);
      expect(mockService.createComplementaryTaskCategory).toHaveBeenCalledWith(validInputDTO);
    });

    it('should return 400 when validation fails', async () => {
      mockAuthenticatedAdmin();

      mockService.createComplementaryTaskCategory.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Name is required',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .post('/api/complementary_task_categories')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validInputDTO, name: '' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Name is required');
    });

    it('should return 401 when not authenticated', async () => {
      mockUnauthenticated();

      const response = await (request as any).default(app)
        .post('/api/complementary_task_categories')
        .send(validInputDTO);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/complementary_task_categories', () => {
    it('should return all categories', async () => {
      mockAuthenticatedLogisticsOperator();

      const cats = [
        { id: 'CTC001', name: 'Documentation', description: 'Tasks', duration: { value: 30, unit: 'minutes' } },
        { id: 'CTC002', name: 'Reporting', description: 'Reports', duration: null }
      ];

      mockService.getAllComplementaryTaskCategories.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => cats,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary_task_categories')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
    });
  });

  describe('GET /api/complementary_task_categories/:id', () => {
    it('should return category by ID', async () => {
      mockAuthenticatedLogisticsOperator();

      const cat = { id: 'CTC001', name: 'Documentation', description: 'Tasks', duration: { value: 30, unit: 'minutes' } };

      mockService.getComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => cat,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary_task_categories/CTC001')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body.id).toBe('CTC001');
    });

    it('should return 404 when not found', async () => {
      mockAuthenticatedLogisticsOperator();

      mockService.getComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'ComplementaryTaskCategory not found with id=CTC999',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .get('/api/complementary_task_categories/CTC999')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/complementary_task_categories/name/:name', () => {
    it('should return category by name', async () => {
      mockAuthenticatedLogisticsOperator();

      const cat = { id: 'CTC001', name: 'Documentation', description: 'Tasks', duration: { value: 30, unit: 'minutes' } };

      mockService.getComplementaryTaskCategoryByName.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => cat,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary_task_categories/name/Documentation')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body.id).toBe('CTC001');
    });

    it('should return null when name not found', async () => {
      mockAuthenticatedLogisticsOperator();

      mockService.getComplementaryTaskCategoryByName.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => null,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/complementary_task_categories/name/NonExistent')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body).toBeNull();
    });
  });

  describe('PUT /api/complementary_task_categories/:id', () => {
    it('should update category successfully', async () => {
      mockAuthenticatedAdmin();

      const updated = { id: 'CTC001', name: 'Docs updated', description: 'Updated', duration: { value: 45, unit: 'minutes' } };

      mockService.updateComplementaryTaskCategory.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updated,
        error: ''
      });

      const response = await (request as any).default(app)
        .put('/api/complementary_task_categories/CTC001')
        .set('Cookie', 'user-id=user-123')
        .send({ name: 'Docs updated', description: 'Updated', duration: { duration: 45, unit: 'minutes' } });

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Docs updated');
    });
  });

  describe('DELETE /api/complementary_task_categories/:id', () => {
    it('should delete category without cascade', async () => {
      mockAuthenticatedAdmin();

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      });

      const response = await (request as any).default(app)
        .delete('/api/complementary_task_categories/CTC001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should return 400 when cannot delete node with children without cascade', async () => {
      mockAuthenticatedAdmin();

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Cannot delete CTC001: has children. Use cascade=true',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .delete('/api/complementary_task_categories/CTC001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('cascade=true');
    });
  });
});
