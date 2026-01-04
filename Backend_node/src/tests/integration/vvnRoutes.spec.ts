/**
 * Integration tests for VVN Routes
 *
 * Tests the VVN endpoints:
 * - GET  /api/vvns
 * - GET  /api/vvns/approved
 * - GET  /api/vvns/without-plan
 * - GET  /api/vvns/without-plan/day
 * - POST /api/vvns/cleanup-plans
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import * as express from 'express';
import type { Application } from 'express';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { Container } from 'typedi';

// Mock fetch for authentication
const mockFetch = jest.fn<typeof fetch>();
(global as any).fetch = mockFetch;

// Mock logger
const mockLogger = {
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  silly: jest.fn(),
};

jest.mock('../../loaders/logger.js', () => ({
  default: mockLogger
}));

// Mock config
jest.mock('../../config/index.js', () => ({
  default: {
    mainApi: {
      baseUrl: 'http://localhost:5137'
    },
    api: {
      prefix: '/api'
    }
  }
}));

import vvnRoute from '../../api/routes/vvnRoute.js';

describe('VVN Routes Integration', () => {
  let app: Application;

  const mockAuthenticated = (role: 'Admin' | 'LogisticsOperator' = 'Admin') => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'user-123',
        name: 'Test User',
        role,
        isActive: true
      })
    } as globalThis.Response);
  };

  const mockUnauthenticated = () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401
    } as globalThis.Response);
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    // Mock controller with all route handlers
    const mockCtrl: any = {
      getAllVVNs: (req: any, res: any) => res.status(200).json([{ vvnId: 'VVN-1' }]),
      getApprovedVVNs: (req: any, res: any) => res.status(200).json([{ vvnId: 'VVN-1', status: 'Approved' }]),
      getVVNsWithoutOperationPlan: (req: any, res: any) => res.status(200).json({ vvnIds: ['VVN-2'] }),
      getVVNsWithoutOperationPlanByDay: (req: any, res: any) => res.status(200).json({ day: 1, month: 1, year: 2026, vvnIds: ['VVN-2'] }),
      checkAndCleanupOperationPlans: (req: any, res: any) => res.status(200).json({ day: 1, month: 1, year: 2026, dockId: 'D1', deleted: 1, message: 'ok' })
    };

    Container.reset();
    Container.set('VVNController', mockCtrl);
    Container.set('logger', mockLogger);

    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    const router = (express as any).default.Router();
    vvnRoute(router);
    app.use('/api', router);
  });

  describe('GET /api/vvns', () => {
    it('returns 200 when authenticated', async () => {
      mockAuthenticated('Admin');

      const resp = await (request as any).default(app)
        .get('/api/vvns')
        .set('Cookie', 'user-id=user-123');

      expect(resp.status).toBe(200);
      expect(Array.isArray(resp.body)).toBe(true);
    });

    it('returns 401 when not authenticated', async () => {
      mockUnauthenticated();

      const resp = await (request as any).default(app)
        .get('/api/vvns');

      expect(resp.status).toBe(401);
    });
  });

  describe('GET /api/vvns/approved', () => {
    it('returns 200', async () => {
      mockAuthenticated('LogisticsOperator');

      const resp = await (request as any).default(app)
        .get('/api/vvns/approved')
        .set('Cookie', 'user-id=user-123');

      expect(resp.status).toBe(200);
      expect(resp.body[0]).toHaveProperty('status', 'Approved');
    });
  });

  describe('GET /api/vvns/without-plan', () => {
    it('returns 200 with vvnIds', async () => {
      mockAuthenticated('Admin');

      const resp = await (request as any).default(app)
        .get('/api/vvns/without-plan')
        .set('Cookie', 'user-id=user-123');

      expect(resp.status).toBe(200);
      expect(resp.body).toHaveProperty('vvnIds');
    });
  });

  describe('GET /api/vvns/without-plan/day', () => {
    it('returns 200', async () => {
      mockAuthenticated('Admin');

      const resp = await (request as any).default(app)
        .get('/api/vvns/without-plan/day')
        .query({ day: 1, month: 1, year: 2026 })
        .set('Cookie', 'user-id=user-123');

      expect(resp.status).toBe(200);
      expect(resp.body).toHaveProperty('vvnIds');
    });
  });

  describe('POST /api/vvns/cleanup-plans', () => {
    it('returns 200', async () => {
      mockAuthenticated('Admin');

      const resp = await (request as any).default(app)
        .post('/api/vvns/cleanup-plans')
        .set('Cookie', 'user-id=user-123')
        .send({ day: 1, month: 1, year: 2026, dockId: 'D1' });

      expect(resp.status).toBe(200);
      expect(resp.body).toHaveProperty('deleted');
    });
  });
});

