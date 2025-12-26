/**
 * Unit tests for ComplementaryTaskCategoryController - UPDATE method
 *
 * Tests the update controller method with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import ComplementaryTaskCategoryController from '../../../../controllers/ComplementaryTaskCategoryController.js';
import type IComplementaryTaskCategoryService from '../../../../services/IServices/IComplementaryTaskCategoryService.js';

describe('ComplementaryTaskCategoryController - updateComplementaryTaskCategory', () => {
  let controller: ComplementaryTaskCategoryController;
  let mockService: jest.Mocked<IComplementaryTaskCategoryService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validUpdateDTO = {
    name: 'Updated Documentation',
    description: 'Updated description',
    duration: { duration: 45, unit: 'minutes' }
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

  it('should return 200 with updated category on success', async () => {
    const updated = {
      id: 'CTC001',
      ...validUpdateDTO
    };
    mockRequest = {
      params: { id: 'CTC001' },
      body: validUpdateDTO
    };

    mockService.updateComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => updated,
      error: ''
    } as any);

    await controller.updateComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockService.updateComplementaryTaskCategory).toHaveBeenCalled();
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith(updated);
  });

  it('should update duration successfully', async () => {
    const updateDTO = { ...validUpdateDTO, duration: { duration: 90, unit: 'minutes' } };
    const updated = { id: 'CTC002', ...updateDTO };

    mockRequest = { params: { id: 'CTC002' }, body: updateDTO };

    mockService.updateComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => updated,
      error: ''
    } as any);

    await controller.updateComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith(updated);
  });

  it('should return 400 when ID is missing', async () => {
    mockRequest = {
      params: {},
      body: validUpdateDTO
    };

    await controller.updateComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'ID is required'
    });
  });

  it('should return 400 when category not found', async () => {
    mockRequest = {
      params: { id: 'CTC999' },
      body: validUpdateDTO
    };

    mockService.updateComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'ComplementaryTaskCategory not found with id=CTC999',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.updateComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'ComplementaryTaskCategory not found with id=CTC999'
    });
  });

  it('should return 400 when validation fails', async () => {
    mockRequest = {
      params: { id: 'CTC001' },
      body: { ...validUpdateDTO, name: '' }
    };

    mockService.updateComplementaryTaskCategory.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'TaskCategoryName cannot be empty',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.updateComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('should call next on exception', async () => {
    mockRequest = {
      params: { id: 'CTC001' },
      body: validUpdateDTO
    };
    const error = new Error('Unexpected error');
    mockService.updateComplementaryTaskCategory.mockRejectedValueOnce(error);

    await controller.updateComplementaryTaskCategory(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(error);
  });
});

