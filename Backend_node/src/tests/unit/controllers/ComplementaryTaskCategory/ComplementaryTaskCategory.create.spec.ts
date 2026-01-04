/**
 * Unit tests for ComplementaryTaskCategoryController - CREATE method
 *
 * Tests the create controller method with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskCategoryController from '../../../../controllers/ComplementaryTaskCategoryController.js';
import type IComplementaryTaskCategoryService from '../../../../services/IServices/IComplementaryTaskCategoryService.js';

describe('ComplementaryTaskCategoryController - createComplementaryTaskCategory', () => {
  let controller: ComplementaryTaskCategoryController;
  let mockService: jest.Mocked<IComplementaryTaskCategoryService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validInputDTO = {
    name: 'Documentation',
    description: 'Tasks related to documentation and reports',
    duration: { duration: 30, unit: 'minutes' }
  };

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

  it('should return 201 with created incident type on success', async () => {
    const created = {
      id: 'CTC001',
      ...validInputDTO
    };
    mockRequest = { body: validInputDTO };

    mockService.createComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => created,
      error: ''
    } as any);

    await controller.createComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockService.createComplementaryTaskCategory).toHaveBeenCalledWith(validInputDTO);
    expect(mockResponse.status).toHaveBeenCalledWith(201);
    expect(mockResponse.json).toHaveBeenCalledWith(created);
  });

  it('should return 400 when name is missing', async () => {
    mockRequest = { body: { ...validInputDTO, name: '' } };

    mockService.createComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Name is required',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'Name is required'
    });
  });

  it('should return 400 when name exceeds max length', async () => {
    mockRequest = { body: { ...validInputDTO, name: 'A'.repeat(101) } };

    mockService.createComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'TaskCategoryName must not exceed 100 characters',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'TaskCategoryName must not exceed 100 characters'
    });
  });

  it('should return 400 when duration invalid', async () => {
    mockRequest = { body: { ...validInputDTO, duration: { duration: 'invalid', unit: 'minutes' } } as any };

    mockService.createComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'TaskDuration value must be a number',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('should call next on exception', async () => {
    mockRequest = { body: validInputDTO };
    const error = new Error('Unexpected error');
    mockService.createComplementaryTaskCategory.mockRejectedValueOnce(error);

    await controller.createComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(error);
  });
});

