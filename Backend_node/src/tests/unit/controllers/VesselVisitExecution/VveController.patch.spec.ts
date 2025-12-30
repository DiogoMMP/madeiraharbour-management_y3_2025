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

// helper to produce future dates
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms).toISOString();
};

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
    arrivalTime: new Date(futureDate(1,14,30)),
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
      const actualArriveISO = futureDate(1,15,0);
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: actualArriveISO,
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
      expect(args[2]).toBe(actualArriveISO);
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
      const actualArriveISO2 = futureDate(1,15,0);
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: actualArriveISO2,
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
      const actualArriveISO3 = futureDate(1,15,0);
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: actualArriveISO3,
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

  describe('VveController.updateOperations', () => {
    let controller: VveController;
    let mockVveService: any;
    let mockVvnService: any;
    let mockLogger: any;
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;

    beforeEach(() => {
      mockVveService = {
        updateVveStatus: jest.fn(),
        updateBerthInfo: jest.fn(),
        updateVveOperations: jest.fn()
      };
      mockVvnService = {};
      mockLogger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

      controller = new VveController(mockVveService as any, mockVvnService as any, mockLogger);

      mockResponse = {
        status: jest.fn().mockReturnThis() as any,
        json: jest.fn().mockReturnThis() as any
      };

      mockNext = jest.fn();
    });

    it('returns 400 when vveId missing', async () => {
      mockRequest = { params: {}, body: {} } as any;
      await controller.updateOperations(mockRequest as any, mockResponse as any, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('returns 401 when operatorId missing', async () => {
      mockRequest = { params: { vveId: 'VVE-1' }, body: { operations: [] } } as any;
      await controller.updateOperations(mockRequest as any, mockResponse as any, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(401);
    });

    it('returns 400 when operations not array', async () => {
      mockRequest = { params: { vveId: 'VVE-1' }, body: { operatorId: 'op', operations: 'invalid' } } as any;
      await controller.updateOperations(mockRequest as any, mockResponse as any, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('calls service and returns 200 on success', async () => {
      mockRequest = { params: { vveId: 'VVE-1' }, body: { operatorId: 'op', operations: [] } } as any;
      mockVveService.updateVveOperations.mockResolvedValueOnce(Result.ok({ vveId: 'VVE-1' }));

      await controller.updateOperations(mockRequest as any, mockResponse as any, mockNext);

      expect(mockVveService.updateVveOperations).toHaveBeenCalledWith('VVE-1', [], 'op', undefined);
      expect(mockResponse.status).toHaveBeenCalledWith(200);
    });

    it('returns 400 when service returns failure', async () => {
      mockRequest = { params: { vveId: 'VVE-1' }, body: { operatorId: 'op', operations: [] } } as any;
      mockVveService.updateVveOperations.mockResolvedValueOnce(Result.fail('error'));

      await controller.updateOperations(mockRequest as any, mockResponse as any, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });
});
