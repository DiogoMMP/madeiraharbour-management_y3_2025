/**
 * Application/Use Case tests for VVN
 *
 * Tests the flow Controller -> Service with mocked repo + mocked fetch.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import { Result } from '../../core/logic/Result.js';
import VVNController from '../../controllers/VVNController.js';
import VVNService from '../../services/VVNService.js';

const mockFetch: any = jest.fn();
(globalThis as any).fetch = mockFetch;

jest.mock('../../config/index.js', () => ({
  default: {
    mainApi: {
      baseUrl: 'http://localhost:5137'
    }
  }
}));

describe('VVN Application Tests', () => {
  let controller: VVNController;
  let service: VVNService;
  let mockRepo: any;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.INTERNAL_API_KEY = 'test-internal-key';

    mockRepo = {
      findAll: jest.fn(),
      findByDay: jest.fn(),
      deleteByDayAndDock: jest.fn(),
    };

    mockLogger = {
      silly: jest.fn(),
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    service = new VVNService(mockRepo, mockLogger);
    controller = new VVNController(service);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  const getJsonResponse = () => {
    const calls = (mockResponse.json as jest.Mock).mock.calls;
    return calls[calls.length - 1]?.[0];
  };

  describe('UC1: Get All VVNs (approved only)', () => {
    it('returns 200 and list', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: new Date().toISOString() },
          { vesselVisitNotificationId: 'VVN-2', vesselIMO: '9074729', vvnStatus: 'Pending', expectedArrivalDate: new Date().toISOString() }
        ]),
        text: async () => ''
      } as any));

      await controller.getAllVVNs(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const body = getJsonResponse();
      expect(Array.isArray(body)).toBe(true);
      expect(body).toHaveLength(1);
    });

    it('returns 500 when service fails', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({ ok: false, status: 500, statusText: 'ERR', text: async () => 'boom' } as any));

      await controller.getAllVVNs(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(getJsonResponse()).toHaveProperty('error');
    });
  });

  describe('UC2: Get VVNs without plans', () => {
    it('returns vvnIds without plans', async () => {
      const when = new Date();
      when.setDate(when.getDate() + 5);

      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: when.toISOString() },
          { vesselVisitNotificationId: 'VVN-2', vesselIMO: '1234567', vvnStatus: 'Approved', expectedArrivalDate: when.toISOString() }
        ]),
        text: async () => ''
      } as any));

      mockRepo.findAll.mockResolvedValueOnce([
        { imo: '9074729', day: { day: when.getDate(), month: when.getMonth() + 1, year: when.getFullYear() } }
      ]);

      await controller.getVVNsWithoutOperationPlan(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(getJsonResponse()).toEqual({ vvnIds: ['VVN-2'] });
    });
  });

  describe('UC3: Cleanup operation plans', () => {
    it('validates request body and returns 400 when missing values', async () => {
      mockRequest = { body: { day: 1 } };
      await controller.checkAndCleanupOperationPlans(mockRequest as Request, mockResponse as Response, mockNext);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('returns 200 when cleanup performed', async () => {
      const when = new Date();
      when.setDate(when.getDate() + 10);
      const d = when.getDate();
      const m = when.getMonth() + 1;
      const y = when.getFullYear();

      mockRequest = { body: { day: d, month: m, year: y, dockId: 'D1' } };

      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: when.toISOString(), assignedDock: 'D1' },
          { vesselVisitNotificationId: 'VVN-2', vesselIMO: '1234567', vvnStatus: 'Approved', expectedArrivalDate: when.toISOString(), assignedDock: 'D1' },
        ]),
        text: async () => ''
      } as any));

      mockRepo.findByDay.mockResolvedValueOnce([
        { imo: '9074729', props: { docks: ['D1'] } } as any
      ]);
      mockRepo.deleteByDayAndDock.mockResolvedValueOnce(2);

      await controller.checkAndCleanupOperationPlans(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const body = getJsonResponse();
      expect(body).toHaveProperty('deleted', 2);
    });
  });
});
