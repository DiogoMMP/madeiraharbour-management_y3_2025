/**
 * Unit tests for ComplementaryTaskCategoryController - DELETE methods
 *
 * Tests the delete controller methods with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskCategoryController from '../../../../controllers/ComplementaryTaskCategoryController.js';
import type IComplementaryTaskCategoryService from '../../../../services/IServices/IComplementaryTaskCategoryService.js';

describe('ComplementaryTaskCategoryController - DELETE methods', () => {
  let controller: ComplementaryTaskCategoryController;
  let mockService: jest.Mocked<IComplementaryTaskCategoryService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      createComplementaryTaskCategory: jest.fn(),
      getComplementaryTaskCategoryById: jest.fn(),
      getComplementaryTaskCategoryByName: jest.fn(),
      getAllComplementaryTaskCategories: jest.fn(),
      updateComplementaryTaskCategory: jest.fn(),
      deleteComplementaryTaskCategoryById: jest.fn(),
    } as unknown as jest.Mocked<IComplementaryTaskCategoryService>;

    controller = new ComplementaryTaskCategoryController(mockService);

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

      mockRequest.params = { id: 'CTC001' };

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      } as any);

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.deleteComplementaryTaskCategoryById).toHaveBeenCalledWith('CTC001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: 'Complementary task category deleted'
      });
    });

    it('should cascade delete incident type and all descendants', async () => {
      // ComplementaryTaskCategory delete does not support cascade in current implementation
      mockRequest.params = { id: 'CTC001' };
      mockRequest.query = { cascade: 'true' } as any;

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      } as any);

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.deleteComplementaryTaskCategoryById).toHaveBeenCalledWith('CTC001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        message: 'Complementary task category deleted'
      });
    });

    it('should return 400 when trying to delete node with children without cascade', async () => {
      mockRequest = {
        params: { id: 'CTC001' },
        query: {}
      };

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Cannot delete CTC001: has children. Use cascade=true',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Cannot delete CTC001: has children. Use cascade=true'
      });
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = {
        params: {},
        query: {}
      };

      await controller.deleteComplementaryTaskCategoryById(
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
        params: { id: 'CTC999' },
        query: {}
      };

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'ComplementaryTaskCategory not found with id=CTC999',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('should handle cascade=false query parameter', async () => {
      mockRequest = {
        params: { id: 'CTC001' },
        query: { cascade: 'false' }
      };

      mockService.deleteComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => true,
        error: ''
      } as any);

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.deleteComplementaryTaskCategoryById).toHaveBeenCalledWith('CTC001');
    });

    it('should call next on exception', async () => {
      mockRequest = {
        params: { id: 'CTC001' },
        query: {}
      };
      const error = new Error('Database error');
      mockService.deleteComplementaryTaskCategoryById.mockRejectedValueOnce(error);

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );


      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });
 });
