import { describe, it, expect, beforeEach, jest } from '@jest/globals';

const mockFetch: any = jest.fn();
(globalThis as any).fetch = mockFetch;

import VVNService from '../../../services/VVNService.js';

// Mock config imported dynamically inside the service
jest.mock('../../../config/index.js', () => ({
  default: {
    mainApi: {
      baseUrl: 'http://localhost:5137'
    }
  }
}));

describe('VVNService', () => {
  let service: VVNService;
  let mockOperationPlanRepo: any;
  let logger: any;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.INTERNAL_API_KEY = 'test-internal-key';

    mockOperationPlanRepo = {
      findAll: jest.fn(),
      findByDay: jest.fn(),
      deleteByDayAndDock: jest.fn(),
    };

    logger = {
      silly: jest.fn(),
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    service = new VVNService(mockOperationPlanRepo, logger);
  });

  describe('getAllVVNs', () => {
    it('returns only approved VVNs', async () => {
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

      const res = await service.getAllVVNs();
      expect(res.isSuccess).toBe(true);
      expect(res.getValue()).toHaveLength(1);
      expect(res.getValue()[0]!.vvnId).toBe('VVN-1');
    });

    it('returns failure when main backend returns non-OK', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: false,
        status: 500,
        statusText: 'ERR',
        text: async () => 'boom'
      } as any));

      const res = await service.getAllVVNs();
      expect(res.isFailure).toBe(true);
    });
  });

  describe('getApprovedVVNs', () => {
    it('returns approved VVNs (same filter)', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: new Date().toISOString() },
          { vesselVisitNotificationId: 'VVN-2', vesselIMO: '9074729', vvnStatus: 'Rejected', expectedArrivalDate: new Date().toISOString() }
        ]),
        text: async () => ''
      } as any));

      const res = await service.getApprovedVVNs();
      expect(res.isSuccess).toBe(true);
      expect(res.getValue()).toHaveLength(1);
      expect(res.getValue()[0]!.vvnId).toBe('VVN-1');
    });
  });

  describe('getVVNsWithoutOperationPlan', () => {
    it('returns approved VVN IDs without a matching operation plan', async () => {
      const date = new Date();
      date.setDate(date.getDate() + 5);

      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          {
            vesselVisitNotificationId: 'VVN-1',
            vesselIMO: '9074729',
            vvnStatus: 'Approved',
            expectedArrivalDate: date.toISOString(),
          },
          {
            vesselVisitNotificationId: 'VVN-2',
            vesselIMO: '1234567',
            vvnStatus: 'Approved',
            expectedArrivalDate: date.toISOString(),
          }
        ]),
        text: async () => ''
      } as any));

      // One plan matches VVN-1; VVN-2 should be returned
      mockOperationPlanRepo.findAll.mockResolvedValueOnce([
        { imo: '9074729', day: { day: date.getDate(), month: date.getMonth() + 1, year: date.getFullYear() } }
      ]);

      const res = await service.getVVNsWithoutOperationPlan();
      expect(res.isSuccess).toBe(true);
      expect(res.getValue()).toEqual(['VVN-2']);
    });
  });

  describe('getVVNsWithoutOperationPlanByDay', () => {
    it('returns vvnIds for a day that do not have operation plans', async () => {
      const date = new Date();
      date.setDate(date.getDate() + 7);
      const d = date.getDate();
      const m = date.getMonth() + 1;
      const y = date.getFullYear();

      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: date.toISOString() },
          { vesselVisitNotificationId: 'VVN-2', vesselIMO: '1234567', vvnStatus: 'Approved', expectedArrivalDate: date.toISOString() },
        ]),
        text: async () => ''
      } as any));

      mockOperationPlanRepo.findByDay.mockResolvedValueOnce([
        { imo: '9074729' } as any
      ]);

      const res = await service.getVVNsWithoutOperationPlanByDay(d, m, y);
      expect(res.isSuccess).toBe(true);
      expect(res.getValue()).toEqual(['VVN-2']);
    });
  });

  describe('checkAndCleanupOperationPlans', () => {
    it('deletes plans when planning is incomplete', async () => {
      const date = new Date();
      date.setDate(date.getDate() + 10);
      const d = date.getDate();
      const m = date.getMonth() + 1;
      const y = date.getFullYear();

      // Two VVNs for same date/dock; only one has plan => cleanup
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: date.toISOString(), assignedDock: 'D1' },
          { vesselVisitNotificationId: 'VVN-2', vesselIMO: '1234567', vvnStatus: 'Approved', expectedArrivalDate: date.toISOString(), assignedDock: 'D1' },
        ]),
        text: async () => ''
      } as any));

      mockOperationPlanRepo.findByDay.mockResolvedValueOnce([
        { imo: '9074729', props: { docks: ['D1'] } } as any
      ]);

      mockOperationPlanRepo.deleteByDayAndDock.mockResolvedValueOnce(3);

      const res = await service.checkAndCleanupOperationPlans(d, m, y, 'D1');
      expect(res.isSuccess).toBe(true);
      expect(res.getValue().deleted).toBe(3);
      expect(mockOperationPlanRepo.deleteByDayAndDock).toHaveBeenCalledWith(d, m, y, 'D1');
    });

    it('does not delete plans when no cleanup needed', async () => {
      const date = new Date();
      date.setDate(date.getDate() + 10);
      const d = date.getDate();
      const m = date.getMonth() + 1;
      const y = date.getFullYear();

      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ([
          { vesselVisitNotificationId: 'VVN-1', vesselIMO: '9074729', vvnStatus: 'Approved', expectedArrivalDate: date.toISOString(), assignedDock: 'D1' },
        ]),
        text: async () => ''
      } as any));

      mockOperationPlanRepo.findByDay.mockResolvedValueOnce([]);

      const res = await service.checkAndCleanupOperationPlans(d, m, y, 'D1');
      expect(res.isSuccess).toBe(true);
      expect(res.getValue().deleted).toBe(0);
      expect(mockOperationPlanRepo.deleteByDayAndDock).not.toHaveBeenCalled();
    });
  });
});
