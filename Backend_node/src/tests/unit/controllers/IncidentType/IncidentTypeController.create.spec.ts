/**
 * Unit tests for IncidentTypeController - CREATE method
 *
 * Tests the create controller method with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentTypeController from '../../../../controllers/IncidentTypeController.js';
import type IIncidentTypeService from '../../../../services/IServices/IIncidentTypeService.js';

describe('IncidentTypeController - createIncidentType', () => {
  let controller: IncidentTypeController;
  let mockService: jest.Mocked<IIncidentTypeService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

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

  it('should return 201 with created incident type on success', async () => {
    const createdIncident = {
      id: 'T-INC001',
      name: 'Container damage',
      description: 'Minor damage to container side',
      parentIncidentType: null,
      severityLevel: 'Minor'
    };
    mockRequest = { body: validInputDTO };

    mockService.createIncidentType.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => createdIncident,
      error: ''
    } as any);

    await controller.createIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockService.createIncidentType).toHaveBeenCalledWith(validInputDTO);
    expect(mockResponse.status).toHaveBeenCalledWith(201);
    expect(mockResponse.json).toHaveBeenCalledWith(createdIncident);
  });

  it('should create incident type with parent successfully', async () => {
    const createdIncident = {
      id: 'T-INC002',
      name: 'Structural damage',
      description: 'Critical structural failure',
      parentIncidentType: {
        parentIncidentTypeId: 'T-INC001',
        level: 1
      },
      severityLevel: 'Critical'
    };
    mockRequest = { body: validInputDTOWithParent };

    mockService.createIncidentType.mockResolvedValueOnce({
      isFailure: false,
      isSuccess: true,
      getValue: () => createdIncident,
      error: ''
    } as any);

    await controller.createIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(201);
    expect(mockResponse.json).toHaveBeenCalledWith(createdIncident);
  });

  it('should return 400 when name is missing', async () => {
    mockRequest = { body: { ...validInputDTO, name: '' } };

    mockService.createIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Name is required',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createIncidentType(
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

    mockService.createIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Name must be at most 100 characters',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'Name must be at most 100 characters'
    });
  });

  it('should return 400 when severity level is invalid', async () => {
    mockRequest = { body: { ...validInputDTO, severityLevel: 'Invalid' } };

    mockService.createIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Invalid severity level',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('should return 400 when parent not found', async () => {
    mockRequest = { body: validInputDTOWithParent };

    mockService.createIncidentType.mockResolvedValueOnce({
      isFailure: true,
      isSuccess: false,
      error: 'Parent IncidentType not found with id=T-INC001',
      getValue: () => { throw new Error('No value'); }
    } as any);

    await controller.createIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith({
      error: 'Parent IncidentType not found with id=T-INC001'
    });
  });

  it('should call next on exception', async () => {
    mockRequest = { body: validInputDTO };
    const error = new Error('Unexpected error');
    mockService.createIncidentType.mockRejectedValueOnce(error);

    await controller.createIncidentType(
      mockRequest as Request,
      mockResponse as Response,
      mockNext
    );

    expect(mockNext).toHaveBeenCalledWith(error);
  });
});

