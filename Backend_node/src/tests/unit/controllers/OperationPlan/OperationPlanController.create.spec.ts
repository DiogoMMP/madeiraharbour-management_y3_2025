/**
 * Unit tests for OperationPlanController
 *
 * Tests the controller methods in isolation with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import OperationPlanController from '../../../../controllers/OperationPlanController.js';
import type IOperationPlanController from '../../../../controllers/IControllers/IOperationPlanController.js';
import type IOperationPlanService from '../../../../services/IServices/IOperationPlanService.js';

describe('OperationPlanController Unit Tests', () => {
  let controller: IOperationPlanController;
  let mockService: jest.Mocked<IOperationPlanService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  // Use dynamic dates to avoid test failures
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 3);
  const today = new Date();

  const validOperationPlanDTO = {
    imo: '1234567',
    day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() },
    author: 'user-123',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'dock-1' }],
    resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
    staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
    operations: [{
      imo: '1234567',
      operationType: 'Loading',
      dockId: 'dock-1',
      timeWindow: { startHour: 8, endHour: 12 },
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }],
    createdAt: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() }
  };

  beforeEach(() => {
    mockService = {
      createOperationPlan: jest.fn(),
      createOperationPlans: jest.fn(),
      generateFromCargoManifest: jest.fn(),
      getOperationPlanById: jest.fn(),
      getAllOperationPlans: jest.fn(),
    } as unknown as jest.Mocked<IOperationPlanService>;

    controller = new OperationPlanController(mockService);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('createOperationPlan', () => {
    it('should return 201 with created plan on success', async () => {
      const createdPlan = { ...validOperationPlanDTO, id: 'OP-1' };
      mockRequest = { body: validOperationPlanDTO };

      mockService.createOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => createdPlan,
        error: ''
      } as any);

      await controller.createOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.createOperationPlan).toHaveBeenCalledWith(validOperationPlanDTO);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith(createdPlan);
    });

    it('should return 400 when service fails', async () => {
      mockRequest = { body: { ...validOperationPlanDTO, docks: [] } };

      mockService.createOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Operation plan must include at least one dock',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.createOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Operation plan must include at least one dock'
      });
    });

    it('should call next on exception', async () => {
      mockRequest = { body: validOperationPlanDTO };
      const error = new Error('Database connection failed');

      mockService.createOperationPlan.mockRejectedValueOnce(error);

      await controller.createOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('getOperationPlanById', () => {
    it('should return 200 with plan when found', async () => {
      const plan = { ...validOperationPlanDTO, id: 'OP-1' };
      mockRequest = { params: { id: 'OP-1' } };

      mockService.getOperationPlanById.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => plan,
        error: ''
      } as any);

      await controller.getOperationPlanById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getOperationPlanById).toHaveBeenCalledWith('OP-1');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(plan);
    });

    it('should return 404 when plan not found', async () => {
      mockRequest = { params: { id: 'OP-999' } };

      mockService.getOperationPlanById.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'OperationPlan not found with id=OP-999',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.getOperationPlanById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'OperationPlan not found with id=OP-999'
      });
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = { params: {} };

      await controller.getOperationPlanById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'ID is required' });
    });

    it('should call next on exception', async () => {
      mockRequest = { params: { id: 'OP-1' } };
      const error = new Error('Database error');

      mockService.getOperationPlanById.mockRejectedValueOnce(error);

      await controller.getOperationPlanById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('getAllOperationPlans', () => {
    it('should return 200 with all plans', async () => {
      const plans = [
        { ...validOperationPlanDTO, id: 'OP-1' },
        { ...validOperationPlanDTO, id: 'OP-2' }
      ];
      mockRequest = {};

      mockService.getAllOperationPlans.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => plans,
        error: ''
      } as any);

      await controller.getAllOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.getAllOperationPlans).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(plans);
    });

    it('should return 200 with empty array when no plans', async () => {
      mockRequest = {};

      mockService.getAllOperationPlans.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [],
        error: ''
      } as any);

      await controller.getAllOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith([]);
    });

    it('should return 500 when service fails', async () => {
      mockRequest = {};

      mockService.getAllOperationPlans.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Database connection error',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.getAllOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Database connection error'
      });
    });

    it('should call next on exception', async () => {
      mockRequest = {};
      const error = new Error('Unexpected error');

      mockService.getAllOperationPlans.mockRejectedValueOnce(error);

      await controller.getAllOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('generateFromCargoManifest', () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 3);

    const validCargoManifestDTO = {
      imo: '1234567',
      day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() },
      author: 'user-123',
      algorithm: 'Heuristic',
      dockId: 'dock-1',
      resourceId: 'crane-1',
      staffId: 'staff-1',
      totalTimeHours: 6,
      preparingTimeHours: 1,
      unloadingTimeHours: 2,
      loadingTimeHours: 3,
      startHour: 8
    };

    it('should return 200 with generated plan DTO on success', async () => {
      const generatedDTO = { ...validOperationPlanDTO };
      mockRequest = { body: validCargoManifestDTO };

      mockService.generateFromCargoManifest.mockReturnValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => generatedDTO,
        error: ''
      } as any);

      await controller.generateFromCargoManifest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.generateFromCargoManifest).toHaveBeenCalledWith(validCargoManifestDTO);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(generatedDTO);
    });

    it('should return 400 when validation fails', async () => {
      mockRequest = { body: { ...validCargoManifestDTO, imo: 'invalid' } };

      mockService.generateFromCargoManifest.mockReturnValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Invalid IMO format. Expected 7 digits.',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.generateFromCargoManifest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid IMO format. Expected 7 digits.'
      });
    });

    it('should call next on exception', async () => {
      mockRequest = { body: validCargoManifestDTO };
      const error = new Error('Unexpected error');

      mockService.generateFromCargoManifest.mockImplementationOnce(() => {
        throw error;
      });

      await controller.generateFromCargoManifest(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('createOperationPlans (batch)', () => {
    it('should return 201 with created plans and groupId on success', async () => {
      const plan1 = { ...validOperationPlanDTO, id: 'OP-1', groupId: 'GP-1' };
      const plan2 = { ...validOperationPlanDTO, id: 'OP-2', groupId: 'GP-1', imo: '7654321' };
      mockRequest = { body: [validOperationPlanDTO, { ...validOperationPlanDTO, imo: '7654321' }] };

      mockService.createOperationPlans.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan1, plan2],
        error: ''
      } as any);

      await controller.createOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.createOperationPlans).toHaveBeenCalledWith([
        validOperationPlanDTO,
        { ...validOperationPlanDTO, imo: '7654321' }
      ]);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        groupId: 'GP-1',
        created: [plan1, plan2]
      });
    });

    it('should return 400 when body is not an array', async () => {
      mockRequest = { body: { notAnArray: true } };

      await controller.createOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Request body must be an array of operation plans or an object with a "plans" array'
      });
    });

    it('should return 400 when body is empty array', async () => {
      mockRequest = { body: [] };

      await controller.createOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Request body must be an array of operation plans or an object with a "plans" array'
      });
    });

    it('should accept object with plans array', async () => {
      const plan1 = { ...validOperationPlanDTO, id: 'OP-1', groupId: 'GP-1' };
      mockRequest = { body: { plans: [validOperationPlanDTO] } };

      mockService.createOperationPlans.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => [plan1],
        error: ''
      } as any);

      await controller.createOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.createOperationPlans).toHaveBeenCalledWith([validOperationPlanDTO]);
      expect(mockResponse.status).toHaveBeenCalledWith(201);
    });

    it('should return 400 when service fails', async () => {
      mockRequest = { body: [validOperationPlanDTO] };

      mockService.createOperationPlans.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Failed to convert DTO to domain',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.createOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Failed to convert DTO to domain'
      });
    });

    it('should call next on exception', async () => {
      mockRequest = { body: [validOperationPlanDTO] };
      const error = new Error('Database connection failed');

      mockService.createOperationPlans.mockRejectedValueOnce(error);

      await controller.createOperationPlans(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });
});

