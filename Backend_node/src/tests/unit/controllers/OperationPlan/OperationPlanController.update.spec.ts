/**
 * Unit tests for OperationPlanController - Update Operations
 *
 * Tests the updateOperationPlan controller method in isolation with mocked service.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import OperationPlanController from '../../../../controllers/OperationPlanController.js';
import type IOperationPlanController from '../../../../controllers/IControllers/IOperationPlanController.js';
import type IOperationPlanService from '../../../../services/IServices/IOperationPlanService.js';

describe('OperationPlanController Update Unit Tests', () => {
  let controller: IOperationPlanController;
  let mockService: jest.Mocked<IOperationPlanService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  // Use dynamic dates to avoid test failures
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 3);
  const today = new Date();

  const validUpdateDTO = {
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
      generateFromCargoManifest: jest.fn(),
      getOperationPlanById: jest.fn(),
      getAllOperationPlans: jest.fn(),
      getOperationPlansByDay: jest.fn(),
      getVvnsWithoutPlan: jest.fn(),
      regeneratePlansForDay: jest.fn(),
      updateOperationPlan: jest.fn(),
    } as unknown as jest.Mocked<IOperationPlanService>;

    controller = new OperationPlanController(mockService);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('updateOperationPlan', () => {
    it('should return 200 with updated plan on success', async () => {
      const updatedPlan = { ...validUpdateDTO, id: 'OP-1' };
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          changeReason: 'Correcting dock assignment'
        },
        currentUser: { id: 'current-user-456' }
      } as any;

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.updateOperationPlan).toHaveBeenCalledWith(
        'OP-1',
        expect.objectContaining({ imo: '1234567' }),
        'Correcting dock assignment'
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(updatedPlan);
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = {
        params: {},
        body: {
          ...validUpdateDTO,
          changeReason: 'Some reason'
        }
      };

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'ID is required' });
      expect(mockService.updateOperationPlan).not.toHaveBeenCalled();
    });

    it('should return 400 when changeReason is missing', async () => {
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO
          // No changeReason
        }
      };

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Change reason is required for updates' });
      expect(mockService.updateOperationPlan).not.toHaveBeenCalled();
    });

    it('should return 400 when changeReason is empty string', async () => {
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          changeReason: '   '
        }
      };

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({ error: 'Change reason is required for updates' });
      expect(mockService.updateOperationPlan).not.toHaveBeenCalled();
    });

    it('should return 400 when service fails with validation error', async () => {
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          docks: [], // Invalid - no docks
          changeReason: 'Testing validation'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'Operation plan must include at least one dock',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Operation plan must include at least one dock'
      });
    });

    it('should return 400 when plan not found', async () => {
      mockRequest = {
        params: { id: 'OP-999' },
        body: {
          ...validUpdateDTO,
          changeReason: 'Updating non-existent plan'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: 'OperationPlan not found with id=OP-999',
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'OperationPlan not found with id=OP-999'
      });
    });

    it('should return 400 when conflicts detected', async () => {
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          changeReason: 'Testing conflict detection'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: true,
        isSuccess: false,
        error: "Conflicts detected: Resource 'crane-1' double-booked between plan OP-1 and OP-2",
        getValue: () => { throw new Error('No value'); }
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: "Conflicts detected: Resource 'crane-1' double-booked between plan OP-1 and OP-2"
      });
    });

    it('should use currentUser.id as author when available', async () => {
      const updatedPlan = { ...validUpdateDTO, id: 'OP-1' };
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          changeReason: 'Testing currentUser'
        },
        currentUser: { id: 'current-user-456' }
      } as any;

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.updateOperationPlan).toHaveBeenCalledWith(
        'OP-1',
        expect.objectContaining({ author: 'current-user-456' }),
        'Testing currentUser'
      );
    });

    it('should use unknown as author when currentUser is not available', async () => {
      const updatedPlan = { ...validUpdateDTO, id: 'OP-1' };
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          changeReason: 'Testing without currentUser'
        }
        // No currentUser
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockService.updateOperationPlan).toHaveBeenCalledWith(
        'OP-1',
        expect.objectContaining({ author: 'unknown' }),
        'Testing without currentUser'
      );
    });

    it('should call next on exception', async () => {
      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          changeReason: 'Testing exception'
        }
      };
      const error = new Error('Database connection failed');

      mockService.updateOperationPlan.mockRejectedValueOnce(error);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should update operations with new time windows', async () => {
      const updatedOperations = [{
        imo: '1234567',
        operationType: 'Loading',
        dockId: 'dock-1',
        timeWindow: { startHour: 14, endHour: 18 }, // Changed time
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }];
      const updatedPlan = {
        ...validUpdateDTO,
        id: 'OP-1',
        operations: updatedOperations
      };

      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          operations: updatedOperations,
          changeReason: 'Rescheduling operations'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          operations: updatedOperations
        })
      );
    });

    it('should update day field', async () => {
      const newDay = { day: futureDate.getDate() + 2, month: futureDate.getMonth() + 1, year: futureDate.getFullYear() };
      const updatedPlan = {
        ...validUpdateDTO,
        id: 'OP-1',
        day: newDay
      };

      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          day: newDay,
          changeReason: 'Moving plan to different day'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({ day: newDay })
      );
    });

    it('should update staff assignments', async () => {
      const newStaff = [{ staffId: 'staff-2', dockId: 'dock-1', assignedResourceId: 'crane-1' }];
      const updatedPlan = {
        ...validUpdateDTO,
        id: 'OP-1',
        staff: newStaff
      };

      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          staff: newStaff,
          changeReason: 'Changing staff assignment'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({ staff: newStaff })
      );
    });

    it('should update resource assignments', async () => {
      const newResources = [{ resourceId: 'crane-2', dockId: 'dock-1', assignedStaffId: 'staff-1' }];
      const updatedPlan = {
        ...validUpdateDTO,
        id: 'OP-1',
        resources: newResources
      };

      mockRequest = {
        params: { id: 'OP-1' },
        body: {
          ...validUpdateDTO,
          resources: newResources,
          changeReason: 'Changing resource assignment'
        }
      };

      mockService.updateOperationPlan.mockResolvedValueOnce({
        isFailure: false,
        isSuccess: true,
        getValue: () => updatedPlan,
        error: ''
      } as any);

      await controller.updateOperationPlan(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({ resources: newResources })
      );
    });
  });
});
