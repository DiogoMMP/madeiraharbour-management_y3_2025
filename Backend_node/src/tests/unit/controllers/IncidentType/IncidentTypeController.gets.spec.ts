/**
 * Unit tests for IncidentTypeController - GET methods
 *
 * Tests the get controller methods with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentTypeController from '../../../../controllers/IncidentTypeController.js';
import type IIncidentTypeService from '../../../../services/IServices/IIncidentTypeService.js';

describe('IncidentTypeController - GET methods', () => {
  let controller: IncidentTypeController;
  let mockService: jest.Mocked<IIncidentTypeService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      createIncidentType: jest.fn(),
      getIncidentTypeById: jest.fn(),
      getAllIncidentTypes: jest.fn(),
      getIncidentTypesByParent: jest.fn(),
      updateIncidentType: jest.fn(),
      deleteIncidentTypeById: jest.fn(),
    } as unknown as jest.Mocked<IIncidentTypeService>;

    controller = new IncidentTypeController(mockService);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('getIncidentTypeById', () => {
    it('should return 200 with incident type when found', async () => {
      const incident = {
        id: 'T-INC001',
        name: 'Container damage',
        description: 'Minor damage',
        parentIncidentType: null,
        severityLevel: 'Minor'
      };
      mockRequest = { params: { id: 'T-INC001' } };

      mockService.getIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => incident,
        error: ''
      } as any);

      await controller.getIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getIncidentTypeById).toHaveBeenCalledWith('T-INC001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(incident);
    });

    it('should return 404 when incident type not found', async () => {
      mockRequest = { params: { id: 'T-INC999' } };

      mockService.getIncidentTypeById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'IncidentType not found with id=T-INC999',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.getIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'IncidentType not found with id=T-INC999'
      });
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = { params: {} };

      await controller.getIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'ID is required'
      });
    });

    it('should call next on exception', async () => {
      mockRequest = { params: { id: 'T-INC001' } };
      const error = new Error('Database error');
      mockService.getIncidentTypeById.mockRejectedValueOnce(error);

      await controller.getIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('getAllIncidentTypes', () => {
    it('should return 200 with all incident types', async () => {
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
      mockRequest = {};

      mockService.getAllIncidentTypes.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => incidents,
        error: ''
      } as any);

      await controller.getAllIncidentTypes(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getAllIncidentTypes).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(incidents);
    });

    it('should return empty array when no incident types exist', async () => {
      mockRequest = {};

      mockService.getAllIncidentTypes.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [],
        error: ''
      } as any);

      await controller.getAllIncidentTypes(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith([]);
    });

    it('should call next on exception', async () => {
      mockRequest = {};
      const error = new Error('Service error');
      mockService.getAllIncidentTypes.mockRejectedValueOnce(error);

      await controller.getAllIncidentTypes(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('getIncidentTypesByParent', () => {
    it('should return 200 with children of parent', async () => {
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
        },
        {
          id: 'T-INC003',
          name: 'Door failure',
          description: 'Critical failure',
          parentIncidentType: {
            parentIncidentTypeId: 'T-INC001',
            level: 1
          },
          severityLevel: 'Critical'
        }
      ];
      mockRequest = { params: { parentId: 'T-INC001' } };

      mockService.getIncidentTypesByParent.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => children,
        error: ''
      } as any);

      await controller.getIncidentTypesByParent(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getIncidentTypesByParent).toHaveBeenCalledWith('T-INC001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(children);
    });

    it('should return empty array when parent has no children', async () => {
      mockRequest = { params: { parentId: 'T-INC001' } };

      mockService.getIncidentTypesByParent.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [],
        error: ''
      } as any);

      await controller.getIncidentTypesByParent(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith([]);
    });

    it('should return 400 when parent ID is missing', async () => {
      mockRequest = { params: {} };

      await controller.getIncidentTypesByParent(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'parentIncidentTypeId is required'
      });
    });
  });
});

