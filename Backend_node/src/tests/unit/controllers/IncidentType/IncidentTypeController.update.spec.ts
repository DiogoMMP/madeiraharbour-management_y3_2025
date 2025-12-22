/**
 * Unit tests for IncidentTypeController - UPDATE method
 *
 * Tests the update controller method with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentTypeController from '../../../../controllers/IncidentTypeController.js';
import type IIncidentTypeService from '../../../../services/IServices/IIncidentTypeService.js';

describe('IncidentTypeController - updateIncidentType', () => {
  let controller: IncidentTypeController;
  let mockService: jest.Mocked<IIncidentTypeService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validUpdateDTO = {
    name: 'Updated container damage',
    description: 'Updated description',
    severityLevel: 'Major'
  };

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

  it('should return 200 with updated incident type on success', async () => {
    const updated = {
      id: 'T-INC001',
      name: 'Updated container damage',
      description: 'Updated description',
      parentIncidentType: null,
      severityLevel: 'Major'
    };
    mockRequest = {
      params: { id: 'T-INC001' },
      body: validUpdateDTO
    };

    mockService.updateIncidentType.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => updated,
      error: ''
    } as any);

    await controller.updateIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockService.updateIncidentType).toHaveBeenCalled();
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith(updated);
  });

  it('should update parent and recalculate level', async () => {
    const updateWithParent = {
      ...validUpdateDTO,
      parentIncidentType: {
        parentIncidentTypeId: 'T-INC001'
      }
    };
    const updated = {
      id: 'T-INC002',
      ...validUpdateDTO,
      parentIncidentType: {
        parentIncidentTypeId: 'T-INC001',
        level: 1
      }
    };
    mockRequest = {
      params: { id: 'T-INC002' },
      body: updateWithParent
    };

    mockService.updateIncidentType.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => updated,
      error: ''
    } as any);

    await controller.updateIncidentType(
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

    await controller.updateIncidentType(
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
      body: validUpdateDTO
    };

    mockService.updateIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'IncidentType not found with id=T-INC999',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.updateIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'IncidentType not found with id=T-INC999'
    });
  });

  it('should return 400 when trying to set itself as parent', async () => {
    const invalidUpdate = {
      ...validUpdateDTO,
      parentIncidentType: {
        parentIncidentTypeId: 'T-INC001'
      }
    };
    mockRequest = {
      params: { id: 'T-INC001' },
      body: invalidUpdate
    };

    mockService.updateIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'An IncidentType cannot be its own parent',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.updateIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'An IncidentType cannot be its own parent'
    });
  });

  it('should return 400 when parent not found', async () => {
    const updateWithParent = {
      ...validUpdateDTO,
      parentIncidentType: {
        parentIncidentTypeId: 'T-INC999'
      }
    };
    mockRequest = {
      params: { id: 'T-INC001' },
      body: updateWithParent
    };

    mockService.updateIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Parent IncidentType not found with id=T-INC999',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.updateIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('should return 400 when validation fails', async () => {
    mockRequest = {
      params: { id: 'T-INC001' },
      body: { ...validUpdateDTO, name: '' }
    };

    mockService.updateIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Name is required',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.updateIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('should call next on exception', async () => {
    mockRequest = {
      params: { id: 'T-INC001' },
      body: validUpdateDTO
    };
    const error = new Error('Unexpected error');
    mockService.updateIncidentType.mockRejectedValueOnce(error);

    await controller.updateIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(error);
  });
});

