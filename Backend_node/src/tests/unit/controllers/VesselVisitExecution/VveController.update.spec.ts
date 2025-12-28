/**
 * Unit tests for VveController - Update/Complete VVE
 *
 * Tests the controller's completeVve method with mocked services.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import VveController from '../../../../controllers/VveController.js';
import type IVveService from '../../../../services/IServices/IVveService.js';
import type IVVNService from '../../../../services/IServices/IVVNService.js';
import { Result } from '../../../../core/logic/Result.js';

describe('VveController - completeVve Unit Tests', () => {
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
    arrivalTime: new Date('2025-12-27T14:30:00Z'),
    userId: 'user123',
    status: 'Completed'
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
    it('should mark VVE as completed and return 200', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.ok(validVveDTO) as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.updateVveStatus).toHaveBeenCalledWith('2025-APRAM-VVE000001', 'Completed');
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Vessel Visit Execution marked as completed',
        data: validVveDTO
      });
    });

    it('should log completion', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.ok(validVveDTO) as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Marking VVE as completed'),
        '2025-APRAM-VVE000001'
      );
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Successfully completed VVE'),
        '2025-APRAM-VVE000001'
      );
    });
  });

  describe('Validation errors', () => {
    it('should return 400 when ID is missing', async () => {
      mockRequest = { params: {} } as any;

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VVE ID is required'
      });
      expect(mockVveService.updateVveStatus).not.toHaveBeenCalled();
    });

    it('should return 400 when service fails to update', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.fail('VesselVisitExecution not found with id=2025-APRAM-VVE000001') as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VesselVisitExecution not found with id=2025-APRAM-VVE000001'
      });
    });

    it('should return 400 when trying to complete non-existent VVE', async () => {
      mockRequest = { params: { id: 'VVE-99999' } } as any;

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.fail('VesselVisitExecution not found') as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VesselVisitExecution not found'
      });
    });
  });

  describe('Exception handling', () => {
    it('should call next when exception occurs', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;
      const error = new Error('Database connection failed');

      mockVveService.updateVveStatus.mockRejectedValueOnce(error);

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });

    it('should log error when exception occurs', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;
      const error = new Error('Unexpected error');

      mockVveService.updateVveStatus.mockRejectedValueOnce(error);

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('Unexpected error completing VVE'),
        expect.anything()
      );
    });
  });

  describe('Edge cases', () => {
    it('should handle empty string ID', async () => {
      mockRequest = { params: { id: '' } } as any;

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'VVE ID is required'
      });
    });

    it('should handle whitespace-only ID', async () => {
      mockRequest = { params: { id: '   ' } } as any;

      // Service should handle validation
      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.fail('ID is required') as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('Integration with service', () => {
    it('should pass correct parameters to service', async () => {
      mockRequest = { params: { id: 'VVE-12345' } } as any;

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.ok({ ...validVveDTO, vveId: 'VVE-12345' }) as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.updateVveStatus).toHaveBeenCalledWith('VVE-12345', 'Completed');
    });

    it('should handle service returning unexpected data structure', async () => {
      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;

      mockVveService.updateVveStatus.mockResolvedValueOnce(
        Result.ok(null as any) as any
      );

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Should still return 200 as service returned ok
      expect(mockResponse.status).toHaveBeenCalledWith(200);
    });
  });
});

