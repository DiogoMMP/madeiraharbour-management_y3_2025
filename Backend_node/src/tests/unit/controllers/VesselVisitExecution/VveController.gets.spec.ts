/**
 * Unit tests for VveController - Get VVEs
 *
 * Tests the controller's get methods with mocked services.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import VveController from '../../../../controllers/VveController.js';
import type IVveService from '../../../../services/IServices/IVveService.js';
import type IVVNService from '../../../../services/IServices/IVVNService.js';
import { Result } from '../../../../core/logic/Result.js';

describe('VveController - Get Methods Unit Tests', () => {
  let controller: VveController;
  let mockVveService: jest.Mocked<IVveService>;
  let mockVvnService: jest.Mocked<IVVNService>;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validVveDTO = {
    vveId: '2025-APRAM-VVE000001',
    vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
    arrivalTime: new Date('2025-12-27T14:30:00Z'),
    userId: 'user123',
    status: 'InProgress'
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

  describe('getVveById', () => {
    it('should return 200 with VVE when found', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;

      mockVveService.getVveById.mockResolvedValueOnce(
        Result.ok(validVveDTO) as any
      );

      await controller.getVveById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.getVveById).toHaveBeenCalledWith('2025-APRAM-VVE000001');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(validVveDTO);
    });

    it('should return 400 when ID is missing', async () => {
      mockRequest = { params: {} } as any;

      await controller.getVveById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VVE ID is required'
      });
      expect(mockVveService.getVveById).not.toHaveBeenCalled();
    });

    it('should return 404 when VVE not found', async () => {
      mockRequest = { params: { id: 'VVE-99999' } } as any;

      mockVveService.getVveById.mockResolvedValueOnce(
        Result.fail('VesselVisitExecution not found with id=VVE-99999') as any
      );

      await controller.getVveById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VesselVisitExecution not found with id=VVE-99999'
      });
    });

    it('should call next when exception occurs', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;
      const error = new Error('Database error');

      mockVveService.getVveById.mockRejectedValueOnce(error);

      await controller.getVveById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('getAllVves', () => {
    it('should return 200 with all VVEs', async () => {
      mockRequest = {} as any;
      const vves = [
        validVveDTO,
        { ...validVveDTO, vveId: '2025-APRAM-VVE000002' },
        { ...validVveDTO, vveId: '2025-APRAM-VVE000003' }
      ];

      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.ok(vves) as any
      );

      await controller.getAllVves(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.getAllVves).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        count: 3,
        data: vves
      });
    });

    it('should return 200 with empty array when no VVEs exist', async () => {
      mockRequest = {} as any;

      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.ok([]) as any
      );

      await controller.getAllVves(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        count: 0,
        data: []
      });
    });

    it('should return 500 when service fails', async () => {
      mockRequest = {} as any;

      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.fail('Database connection failed') as any
      );

      await controller.getAllVves(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Database connection failed'
      });
    });

    it('should call next when exception occurs', async () => {
      mockRequest = {} as any;
      const error = new Error('Unexpected error');

      mockVveService.getAllVves.mockRejectedValueOnce(error);

      await controller.getAllVves(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should log retrieval', async () => {
      mockRequest = {} as any;
      const vves = [validVveDTO, { ...validVveDTO, vveId: '2025-APRAM-VVE000002' }];

      mockVveService.getAllVves.mockResolvedValueOnce(
        Result.ok(vves) as any
      );

      await controller.getAllVves(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Retrieved'),
        2
      );
    });
  });

  describe('getVvesByVvnId', () => {
    it('should return 200 with VVEs for specific VVN', async () => {
      mockRequest = { params: { vvnId: '2025-APRAM-000005' } } as any;
      const vves = [
        validVveDTO,
        { ...validVveDTO, vveId: '2025-APRAM-VVE000002' }
      ];

      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.ok(vves) as any
      );

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.getVvesByVvnId).toHaveBeenCalledWith('2025-APRAM-000005');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
        count: 2,
        data: vves
      });
    });

    it('should return 400 when VVN ID is missing', async () => {
      mockRequest = { params: {} } as any;

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VVN ID is required'
      });
      expect(mockVveService.getVvesByVvnId).not.toHaveBeenCalled();
    });

    it('should return 200 with empty array when no VVEs found for VVN', async () => {
      mockRequest = { params: { vvnId: 'VVN-99999' } } as any;

      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.ok([]) as any
      );

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        vvnId: 'VVN-99999',
        count: 0,
        data: []
      });
    });

    it('should return 500 when service fails', async () => {
      mockRequest = { params: { vvnId: 'VVN-12345' } } as any;

      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.fail('Database error') as any
      );

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Database error'
      });
    });

    it('should call next when exception occurs', async () => {
      mockRequest = { params: { vvnId: '2025-APRAM-000005' } } as any;
      const error = new Error('Unexpected error');

      mockVveService.getVvesByVvnId.mockRejectedValueOnce(error);

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should log retrieval', async () => {
      mockRequest = { params: { vvnId: '2025-APRAM-000005' } } as any;
      const vves = [validVveDTO];

      mockVveService.getVvesByVvnId.mockResolvedValueOnce(
        Result.ok(vves) as any
      );

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Found'),
        1,
        '2025-APRAM-000005'
      );
    });
  });
});

