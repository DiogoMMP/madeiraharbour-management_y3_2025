import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import VVNController from '../../../../controllers/VVNController.js';
import { Result } from '../../../../core/logic/Result.js';

describe('VVNController (unit)', () => {
  let controller: VVNController;
  let mockService: any;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    mockService = {
      getAllVVNs: jest.fn(),
      getApprovedVVNs: jest.fn(),
      getVVNsWithoutOperationPlan: jest.fn(),
      getVVNsWithoutOperationPlanByDay: jest.fn(),
      checkAndCleanupOperationPlans: jest.fn(),
    };

    controller = new VVNController(mockService);

    res = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    next = jest.fn();
  });

  describe('getAllVVNs', () => {
    it('returns 200 with vvns when service succeeds', async () => {
      mockService.getAllVVNs.mockResolvedValueOnce(Result.ok([{ vvnId: 'VVN-1' }]) as any);

      await controller.getAllVVNs(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith([{ vvnId: 'VVN-1' }]);
    });

    it('returns 500 when service fails', async () => {
      mockService.getAllVVNs.mockResolvedValueOnce(Result.fail('boom') as any);

      await controller.getAllVVNs(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: 'boom' });
    });
  });

  describe('getApprovedVVNs', () => {
    it('returns 200 when service succeeds', async () => {
      mockService.getApprovedVVNs.mockResolvedValueOnce(Result.ok([{ vvnId: 'VVN-1' }]) as any);

      await controller.getApprovedVVNs(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('returns 500 when service fails', async () => {
      mockService.getApprovedVVNs.mockResolvedValueOnce(Result.fail('boom') as any);

      await controller.getApprovedVVNs(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getVVNsWithoutOperationPlanByDay', () => {
    it('returns 400 when query params are missing/invalid', async () => {
      req = { query: { day: 'x', month: '1', year: '2025' } } as any;

      await controller.getVVNsWithoutOperationPlanByDay(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('returns 200 with vvnIds when service succeeds', async () => {
      req = { query: { day: '1', month: '1', year: '2026' } } as any;
      mockService.getVVNsWithoutOperationPlanByDay.mockResolvedValueOnce(Result.ok(['VVN-1']) as any);

      await controller.getVVNsWithoutOperationPlanByDay(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ day: 1, month: 1, year: 2026, vvnIds: ['VVN-1'] });
    });
  });

  describe('checkAndCleanupOperationPlans', () => {
    it('returns 400 when body missing required fields', async () => {
      req = { body: { day: 1 } } as any;

      await controller.checkAndCleanupOperationPlans(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('returns 200 with deleted/message when service succeeds', async () => {
      req = { body: { day: 1, month: 1, year: 2026, dockId: 'D1' } } as any;
      mockService.checkAndCleanupOperationPlans.mockResolvedValueOnce(Result.ok({ deleted: 2, message: 'ok' }) as any);

      await controller.checkAndCleanupOperationPlans(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ day: 1, month: 1, year: 2026, dockId: 'D1', deleted: 2, message: 'ok' });
    });
  });
});

