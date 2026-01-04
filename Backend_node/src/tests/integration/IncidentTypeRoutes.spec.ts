/**
 * Integration tests for IncidentType Routes
 *
 * Tests the IncidentType endpoints:
 * - POST /api/incident_types (create)
 * - GET /api/incident_types (list all)
 * - GET /api/incident_types/:id (get by ID)
 * - GET /api/incident_types/parent/:parentId (get by parent)
 * - PUT /api/incident_types/:id (update)
 * - DELETE /api/incident_types/:id (delete with cascade option)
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

// Mock IncidentTypeService
const mockIncidentTypeService = {
  createIncidentType: jest.fn<any>(),
  getIncidentTypeById: jest.fn<any>(),
  getAllIncidentTypes: jest.fn<any>(),
  getIncidentTypesByParent: jest.fn<any>(),
  updateIncidentType: jest.fn<any>(),
  deleteIncidentTypeById: jest.fn<any>(),
};

import incidentTypeRoute from '../../api/routes/incidentTypeRoute.js';
import IncidentTypeController from '../../controllers/IncidentTypeController.js';

describe('IntacidentType Routes Integration', () => {
  let app: Application;

  const validInputDTO = {
    name: 'Container damage',
    description: 'Minor damage to container side',
    severityLevel: 'Minor'
  };

  const validInputDTOWithParent = {
    name: 'Structural damage',
    description: 'Critical structural failure',
    parentIncidentType: {
      parentIncidentTypeId: 'T-INC001'
    },
    severityLevel: 'Critical'
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset Container and register mock service
    Container.reset();
    Container.set('IncidentTypeService', mockIncidentTypeService);
    Container.set('logger', mockLogger);

    // Create fresh controller with mocked service
    const controller = new IncidentTypeController(mockIncidentTypeService as any);
    Container.set(IncidentTypeController, controller);

    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    const router = (express as any).default.Router();
    incidentTypeRoute(router);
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

  describe('POST /api/incident_types', () => {
    it('should create incident type successfully with Admin role', async () => {
      mockAuthenticatedAdmin();

      const created = {
        id: 'T-INC001',
        ...validInputDTO,
        parentIncidentType: null
      };

      mockIncidentTypeService.createIncidentType.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => created,
        error: ''
      });

      const response = await (request as any).default(app)
        .post('/api/incident_types')
        .set('Cookie', 'user-id=user-123')
        .send(validInputDTO);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject(created);
      expect(mockIncidentTypeService.createIncidentType).toHaveBeenCalledWith(validInputDTO);
    });

    it('should create incident type with parent successfully', async () => {
      mockAuthenticatedAdmin();

      const created = {
        id: 'T-INC002',
        name: 'Structural damage',
        description: 'Critical structural failure',
        parentIncidentType: {
          parentIncidentTypeId: 'T-INC001',
          level: 1
        },
        severityLevel: 'Critical'
      };

      mockIncidentTypeService.createIncidentType.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => created,
        error: ''
      });

      const response = await (request as any).default(app)
        .post('/api/incident_types')
        .set('Cookie', 'user-id=user-123')
        .send(validInputDTOWithParent);

      expect(response.status).toBe(201);
      expect(response.body.parentIncidentType).toBeDefined();
      expect(response.body.parentIncidentType.level).toBe(1);
    });

    it('should return 400 when validation fails', async () => {
      mockAuthenticatedAdmin();

      mockIncidentTypeService.createIncidentType.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Name is required',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .post('/api/incident_types')
        .set('Cookie', 'user-id=user-123')
        .send({ ...validInputDTO, name: '' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Name is required');
    });

    it('should return 401 when not authenticated', async () => {
      mockUnauthenticated();

      const response = await (request as any).default(app)
        .post('/api/incident_types')
        .send(validInputDTO);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/incident_types', () => {
    it('should return all incident types', async () => {
      mockAuthenticatedLogisticsOperator();

      const incidents = [
        {
          id: 'T-INC001',
          name: 'Container damage',
          description: 'Minor damage',
          parentIncidentType: null,
          severityLevel: 'Minor'
        },
        {
          id: 'T-INC002',
          name: 'Structural damage',
          description: 'Major damage',
          parentIncidentType: {
            parentIncidentTypeId: 'T-INC001',
            level: 1
          },
          severityLevel: 'Major'
        }
      ];

      mockIncidentTypeService.getAllIncidentTypes.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => incidents,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/incident_types')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body[0].id).toBe('T-INC001');
    });

    it('should return empty array when no incidents exist', async () => {
      mockAuthenticatedLogisticsOperator();

      mockIncidentTypeService.getAllIncidentTypes.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [],
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/incident_types')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(0);
    });
  });

  describe('GET /api/incident_types/:id', () => {
    it('should return incident type by ID', async () => {
      mockAuthenticatedLogisticsOperator();

      const incident = {
        id: 'T-INC001',
        name: 'Container damage',
        description: 'Minor damage',
        parentIncidentType: null,
        severityLevel: 'Minor'
      };

      mockIncidentTypeService.getIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => incident,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/incident_types/T-INC001')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body.id).toBe('T-INC001');
    });

    it('should return 404 when incident type not found', async () => {
      mockAuthenticatedLogisticsOperator();

      mockIncidentTypeService.getIncidentTypeById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'IncidentType not found with id=T-INC999',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .get('/api/incident_types/T-INC999')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/incident_types/parent/:parentId', () => {
    it('should return children of parent', async () => {
      mockAuthenticatedLogisticsOperator();

      const children = [
        {
          id: 'T-INC002',
          name: 'Structural damage',
          description: 'Major damage',
          parentIncidentType: {
            parentIncidentTypeId: 'T-INC001',
            level: 1
          },
          severityLevel: 'Major'
        }
      ];

      mockIncidentTypeService.getIncidentTypesByParent.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => children,
        error: ''
      });

      const response = await (request as any).default(app)
        .get('/api/incident_types/parent/T-INC001')
        .set('Cookie', 'user-id=user-456');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].parentIncidentType.parentIncidentTypeId).toBe('T-INC001');
    });
  });

  describe('PUT /api/incident_types/:id', () => {
    it('should update incident type successfully', async () => {
      mockAuthenticatedAdmin();

      const updated = {
        id: 'T-INC001',
        name: 'Updated container damage',
        description: 'Updated description',
        parentIncidentType: null,
        severityLevel: 'Major'
      };

      mockIncidentTypeService.updateIncidentType.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updated,
        error: ''
      });

      const response = await (request as any).default(app)
        .put('/api/incident_types/T-INC001')
        .set('Cookie', 'user-id=user-123')
        .send({
          name: 'Updated container damage',
          description: 'Updated description',
          severityLevel: 'Major'
        });

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Updated container damage');
    });
  });

  describe('DELETE /api/incident_types/:id', () => {
    it('should delete incident type without cascade', async () => {
      mockAuthenticatedAdmin();

      mockIncidentTypeService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      });

      const response = await (request as any).default(app)
        .delete('/api/incident_types/T-INC001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockIncidentTypeService.deleteIncidentTypeById).toHaveBeenCalledWith('T-INC001', false);
    });

    it('should cascade delete incident type and descendants', async () => {
      mockAuthenticatedAdmin();

      mockIncidentTypeService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => 4,
        error: ''
      });

      const response = await (request as any).default(app)
        .delete('/api/incident_types/T-INC001?cascade=true')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(200);
      expect(response.body.deletedCount).toBe(4);
      expect(mockIncidentTypeService.deleteIncidentTypeById).toHaveBeenCalledWith('T-INC001', true);
    });

    it('should return 400 when trying to delete node with children without cascade', async () => {
      mockAuthenticatedAdmin();

      mockIncidentTypeService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Cannot delete IncidentType T-INC001: it has 2 child(ren). Use cascade=true to delete all descendants.',
        getValue: () => { throw new Error('No value'); }
      });

      const response = await (request as any).default(app)
        .delete('/api/incident_types/T-INC001')
        .set('Cookie', 'user-id=user-123');

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('cascade=true');
    });
  });
});

