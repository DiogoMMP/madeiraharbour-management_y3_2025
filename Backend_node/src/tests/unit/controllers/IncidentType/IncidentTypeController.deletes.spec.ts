/**
 * Unit tests for IncidentTypeController - DELETE methods
 *
 * Tests the delete controller methods with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentTypeController from '../../../../controllers/IncidentTypeController.js';
import type IIncidentTypeService from '../../../../services/IServices/IIncidentTypeService.js';

describe('IncidentTypeController - DELETE methods', () => {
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

  describe('deleteIncidentTypeById', () => {
    it('should delete incident type without cascade successfully', async () => {
      mockRequest = {
        params: { id: 'T-INC001' },
        query: {}
      };

      mockService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      } as any);

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.deleteIncidentTypeById).toHaveBeenCalledWith('T-INC001', false);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: 'Incident type deleted successfully'
      });
    });

    it('should cascade delete incident type and all descendants', async () => {
      mockRequest = {
        params: { id: 'T-INC001' },
        query: { cascade: 'true' }
      };

      mockService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => 4, // deleted 4 nodes
        error: ''
      } as any);

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.deleteIncidentTypeById).toHaveBeenCalledWith('T-INC001', true);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        deletedCount: 4,
        message: 'Successfully deleted 4 incident type(s) in cascade'
      });
    });

    it('should return 400 when trying to delete node with children without cascade', async () => {
      mockRequest = {
        params: { id: 'T-INC001' },
        query: {}
      };

      mockService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Cannot delete IncidentType T-INC001: it has 2 child(ren). Use cascade=true to delete all descendants.',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Cannot delete IncidentType T-INC001: it has 2 child(ren). Use cascade=true to delete all descendants.'
      });
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = {
        params: {},
        query: {}
      };

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'ID is required'
      });
    });

    it('should return 400 when incident type not found', async () => {
      mockRequest = {
        params: { id: 'T-INC999' },
        query: {}
      };

      mockService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'IncidentType not found with id=T-INC999',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('should handle cascade=false query parameter', async () => {
      mockRequest = {
        params: { id: 'T-INC001' },
        query: { cascade: 'false' }
      };

      mockService.deleteIncidentTypeById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      } as any);

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.deleteIncidentTypeById).toHaveBeenCalledWith('T-INC001', false);
    });

    it('should call next on exception', async () => {
      mockRequest = {
        params: { id: 'T-INC001' },
        query: {}
      };
      const error = new Error('Database error');
      mockService.deleteIncidentTypeById.mockRejectedValueOnce(error);

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );


      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });
});

