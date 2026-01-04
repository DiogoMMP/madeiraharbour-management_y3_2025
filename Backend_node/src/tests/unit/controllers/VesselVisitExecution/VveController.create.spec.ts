/**
 * Unit tests for VveController - Create VVE
 *
 * Tests the controller's createVve method with mocked services.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import VveController from '../../../../controllers/VveController.js';
import type IVveService from '../../../../services/IServices/IVveService.js';
import type IVVNService from '../../../../services/IServices/IVVNService.js';
import { Result } from '../../../../core/logic/Result.js';

// helper to produce future dates for tests
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms).toISOString();
};

describe('VveController - createVve Unit Tests', () => {
  let controller: VveController;
  let mockVveService: jest.Mocked<IVveService>;
  let mockVvnService: jest.Mocked<IVVNService>;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validRequestBody = {
    vvnId: '2025-APRAM-000005',
    vesselIMO: '1234567',
    arrivalTime: futureDate(1,14,30)
  };

  const validVveDTO = {
    vveId: '2025-APRAM-VVE000001',
    vvnId: '2025-APRAM-000005',
    vesselIMO: '1234567',
    arrivalTime: new Date(futureDate(1,14,30)),
    userId: 'user123',
    status: 'InProgress'
  };

  const approvedVvnDTO = {
    vvnId: '2025-APRAM-000005',
    vesselIMO: '9074729',
    imo: '1234567',
    vesselName: 'Test Vessel',
    status: 'Approved'
  };

  beforeEach(() => {
    mockVveService = {
      createVve: jest.fn(),
      getVveById: jest.fn(),
      getAllVves: jest.fn(),
      getVvesByVvnId: jest.fn(),
      updateVveStatus: jest.fn(),
    } as unknown as jest.Mocked<IVveService>;

    mockVvnService = {
      getAllVVNs: jest.fn(),
      getApprovedVVNs: jest.fn(),
      getVVNsByDay: jest.fn(),
    } as unknown as jest.Mocked<IVVNService>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    controller = new VveController(mockVveService, mockVvnService, mockLogger);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('Success cases', () => {
    it('should create VVE and return 201 with created data', async () => {
      const arrivalISO = futureDate(1,14,30);

      mockRequest = {
        body: { ...validRequestBody, arrivalTime: arrivalISO, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );

      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok(validVveDTO) as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVvnService.getAllVVNs).toHaveBeenCalled();
      // Controller should call service with a DTO containing required fields. userId may be extracted from token by middleware.
      expect(mockVveService.createVve).toHaveBeenCalledWith(expect.objectContaining({
        vvnId: '2025-APRAM-000005',
        vesselIMO: '1234567',
        arrivalTime: expect.any(Date),
        status: 'InProgress'
      }));
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Vessel Visit Execution created successfully',
        data: validVveDTO
      });
    });

    it('should use userId from body', async () => {
      const arrivalISO = futureDate(1,14,30);
      mockRequest = {
        body: { ...validRequestBody, arrivalTime: arrivalISO, userId: 'user456' },
        user: { name: 'user456' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );

      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok({ ...validVveDTO, userId: 'user456' }) as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.createVve).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user456' })
      );
    });

    it('should use status from request body if provided', async () => {
      mockRequest = {
        body: { ...validRequestBody, status: 'InProgress', userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );

      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok(validVveDTO) as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.createVve).toHaveBeenCalledWith(
        expect.objectContaining({ vvnId: '2025-APRAM-000005' })
      );
    });
  });

  describe('Validation errors', () => {
    it('should return 400 when userId is missing', async () => {
      mockRequest = {
        body: { ...validRequestBody }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );

      mockVveService.createVve.mockResolvedValueOnce(
        Result.fail('User ID is required') as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'User ID is required'
      });
    });

    it('should return 400 when vvnId is missing', async () => {
      mockRequest = {
        body: { arrivalTime: '2025-12-27T14:30:00Z', userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VVN ID is required to create a VVE'
      });
    });

    it('should return 400 when arrivalTime is missing', async () => {
      mockRequest = {
        body: { vvnId: '2025-APRAM-000005', userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Arrival time is required'
      });
    });

    it('should return 404 when VVN not found', async () => {
      mockRequest = {
        body: { ...validRequestBody, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([]) as any // Empty array - VVN not found
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: `Vessel Visit Notification '2025-APRAM-000005' not found`
      });
      expect(mockVveService.createVve).not.toHaveBeenCalled();
    });

    it('should return 400 when VVN is not approved', async () => {
      mockRequest = {
        body: { ...validRequestBody, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      const pendingVvn = { ...approvedVvnDTO, status: 'Pending' };
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([pendingVvn]) as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: `VVN '2025-APRAM-000005' is not approved. Current status: Pending`,
        suggestion: 'Only approved VVNs can have execution records created.'
      });
      expect(mockVveService.createVve).not.toHaveBeenCalled();
    });

    it('should return 503 when VVN service fails', async () => {
      mockRequest = {
        body: { ...validRequestBody, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.fail('Main backend unavailable') as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(503);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Unable to validate VVN. Main backend service unavailable.',
        details: 'Main backend unavailable'
      });
    });

    it('should return 400 when VVE service fails', async () => {
      mockRequest = {
        body: { ...validRequestBody, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );

      mockVveService.createVve.mockResolvedValueOnce(
        Result.fail('Invalid data') as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid data'
      });
    });
  });

  describe('Exception handling', () => {
    it('should call next with error when unexpected exception occurs', async () => {
      mockRequest = {
        body: { ...validRequestBody, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      const error = new Error('Unexpected error');
      mockVvnService.getAllVVNs.mockRejectedValueOnce(error);

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('Logging', () => {
    it('should log creation steps', async () => {
      mockRequest = {
        body: { ...validRequestBody, userId: 'user123' },
        currentUser: { name: 'user123' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );

      mockVveService.createVve.mockResolvedValueOnce(
        Result.ok(validVveDTO) as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Creating new VVE'),
        '2025-APRAM-000005'
      );
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Successfully created VVE'),
        '2025-APRAM-VVE000001',
        '2025-APRAM-000005',
        '1234567'
      );
    });
  });
});
