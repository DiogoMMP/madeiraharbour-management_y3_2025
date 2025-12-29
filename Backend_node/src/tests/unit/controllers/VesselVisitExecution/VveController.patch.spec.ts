/**
 * Unit tests for VveController - updateBerthInfo (PATCH)
 *
 * Tests the controller's updateBerthInfo method with mocked services.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import VveController from '../../../../controllers/VveController.js';
import type IVveService from '../../../../services/IServices/IVveService.js';
import type IVVNService from '../../../../services/IServices/IVVNService.js';
import { Result } from '../../../../core/logic/Result.js';

describe('VveController - updateBerthInfo Unit Tests', () => {
  let controller: VveController;
  let mockVveService: jest.Mocked<IVveService>;
  let mockVvnService: jest.Mocked<IVVNService>;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const createdVveDTO = {
    vveId: '2025-APRAM-VVE000001',
    vvnId: '2025-APRAM-000005',
    vesselIMO: '1234567',
    arrivalTime: new Date('2025-12-27T14:30:00Z'),
    userId: 'operator-1',
    status: 'InProgress'
  };

  beforeEach(() => {
    mockVveService = {
      createVve: jest.fn(),
      getVveById: jest.fn(),
      getAllVves: jest.fn(),
      getVvesByVvnId: jest.fn(),
      updateVveStatus: jest.fn(),
      updateBerthInfo: jest.fn(),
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
    it('should update berth info and return 200 with data (auto timestamp)', async () => {
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: '2025-12-27T15:00:00Z',
          userId: 'operator-1',
          notes: 'Docked at berth 1'
        }
      } as any;

      mockVveService.updateBerthInfo.mockResolvedValueOnce(Result.ok(createdVveDTO) as any);

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.updateBerthInfo).toHaveBeenCalled();

      // inspect call args
      const calls = (mockVveService.updateBerthInfo as jest.Mock).mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      const args = calls[0]!;
      expect(args[0]).toBe('2025-APRAM-VVE000001');
      expect(args[1]).toBe('D00001');
      expect(args[2]).toBe('2025-12-27T15:00:00Z');
      // controller should inject a timestamp string as 4th argument
      expect(typeof args[3]).toBe('string');
      expect(!isNaN(Date.parse(String(args[3])))).toBe(true);
      expect(args[4]).toBe('operator-1');
      expect(args[5]).toBe('Docked at berth 1');

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ message: 'Berth information updated successfully', data: createdVveDTO });
    });
  });

  describe('Validation and error cases', () => {
    it('should return 400 when required fields missing', async () => {
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {}
      } as any;

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect((mockResponse.json as jest.Mock).mock.calls.pop()?.[0]).toMatchObject({ error: 'dockId, actualArrive and userId are required' });
      expect(mockVveService.updateBerthInfo).not.toHaveBeenCalled();
    });

    it('should return 400 when service returns failure', async () => {
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: '2025-12-27T15:00:00Z',
          userId: 'operator-1'
        }
      } as any;

      mockVveService.updateBerthInfo.mockResolvedValueOnce(Result.fail('Failed to update') as any);

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockVveService.updateBerthInfo).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect((mockResponse.json as jest.Mock).mock.calls.pop()?.[0]).toMatchObject({ error: 'Failed to update' });
    });

    it('should call next when service throws', async () => {
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: '2025-12-27T15:00:00Z',
          userId: 'operator-1'
        }
      } as any;

      const error = new Error('Unexpected DB error');
      mockVveService.updateBerthInfo.mockRejectedValueOnce(error);

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });
});
