/**
 * Unit tests for ComplementaryTaskCategoryController - GET methods
 *
 * Tests the get controller methods with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskCategoryController from '../../../../controllers/ComplementaryTaskCategoryController.js';
import type IComplementaryTaskCategoryService from '../../../../services/IServices/IComplementaryTaskCategoryService.js';

describe('ComplementaryTaskCategoryController - GET methods', () => {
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

  describe('getComplementaryTaskCategoryById', () => {
    it('should return 200 with incident type when found', async () => {
      const incident = {
        id: 'CTC001',
        name: 'Documentation',
        description: 'Minor tasks',
        duration: { value: 30, unit: 'minutes' }
      };
      mockRequest = { params: { id: 'CTC001' } };

      mockService.getComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => incident,
        error: ''
      } as any);

      await controller.getComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getComplementaryTaskCategoryById).toHaveBeenCalledWith('CTC001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(incident);
    });

    it('should return 404 when incident type not found', async () => {
      mockRequest = { params: { id: 'CTC999' } };

      mockService.getComplementaryTaskCategoryById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'ComplementaryTaskCategory not found with id=CTC999',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.getComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'ComplementaryTaskCategory not found with id=CTC999'
      });
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = { params: {} };

      await controller.getComplementaryTaskCategoryById(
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
      mockRequest = { params: { id: 'CTC001' } };
      const error = new Error('Database error');
      mockService.getComplementaryTaskCategoryById.mockRejectedValueOnce(error);

      await controller.getComplementaryTaskCategoryById(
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
          id: 'CTC001',
          name: 'Documentation',
          description: 'Minor tasks',
          duration: { value: 30, unit: 'minutes' }
        },
        {
          id: 'CTC002',
          name: 'Reporting',
          description: 'Major tasks',
          duration: null
        }
      ];
      mockRequest = {};

      mockService.getAllComplementaryTaskCategories.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => incidents,
        error: ''
      } as any);

      await controller.getAllComplementaryTaskCategories(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getAllComplementaryTaskCategories).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ data: incidents });
    });

    it('should return empty array when no incident types exist', async () => {
      mockRequest = {};

      mockService.getAllComplementaryTaskCategories.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [],
        error: ''
      } as any);

      await controller.getAllComplementaryTaskCategories(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ data: [] });
    });

    it('should call next on exception', async () => {
      mockRequest = {};
      const error = new Error('Service error');
      mockService.getAllComplementaryTaskCategories.mockRejectedValueOnce(error);

      await controller.getAllComplementaryTaskCategories(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });
 });
