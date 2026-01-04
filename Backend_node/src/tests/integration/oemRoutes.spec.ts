/**
 * Integration tests for OEM Routes
 *
 * Tests the Operations & Execution Management module endpoints:
 * - Health check (public)
 * - Authenticated user info (/me)
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import * as express from 'express';
import type { Application } from 'express';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';

// Mock fetch for authentication
const mockFetch = jest.fn<typeof fetch>();
global.fetch = mockFetch;

// Mock logger
jest.mock('../../loaders/logger.js', () => ({
  default: {
    debug: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  }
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

import oemRoute from '../../api/routes/oemRoute.js';

describe('OEM Routes', () => {
  let app: Application;

  beforeEach(() => {
    jest.clearAllMocks();

    app = (express as any).default();
    app.use((express as any).default.json());
    app.use((cookieParser as any).default());

    const router = (express as any).default.Router();
    oemRoute(router);
    app.use('/api', router);
  });

  /**
   * Helper to mock authenticated user (simulates C# AuthController /api/me response)
   */
  const mockAuthenticatedUser = (user: { id: string; name: string; role: string; locale?: string; isActive?: boolean }) => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ...user,
        isActive: user.isActive ?? true
      })
    } as globalThis.Response);
  };

  describe('GET /api/oem/health', () => {
    it('should return health status without authentication', async () => {
      const response = await (request as any).default(app)
        .get('/api/oem/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'healthy',
        module: 'Operations & Execution Management (OEM)'
      });
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('GET /api/oem/me', () => {
    it('should return 401 when not authenticated (no cookie)', async () => {
      const response = await (request as any).default(app)
        .get('/api/oem/me')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('No authentication token provided');
    });

    it('should return current user when authenticated', async () => {
      const user = { id: 'user-123', name: 'Test User', role: 'Admin', locale: 'en' };
      mockAuthenticatedUser(user);

      const response = await (request as any).default(app)
        .get('/api/oem/me')
        .set('Cookie', 'user-id=user-123')
        .expect(200);

      expect(response.body.message).toBe('Authenticated user from OEM module');
      expect(response.body.user).toMatchObject(user);
    });

    it('should return 403 when user is not active', async () => {
      mockAuthenticatedUser({ id: 'inactive-123', name: 'Inactive User', role: 'Admin', isActive: false });

      const response = await (request as any).default(app)
        .get('/api/oem/me')
        .set('Cookie', 'user-id=inactive-123')
        .expect(403);

      expect(response.body.message).toBe('User account is not active');
    });

    it('should return 401 when main API session is invalid', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401
      } as globalThis.Response);

      const response = await (request as any).default(app)
        .get('/api/oem/me')
        .set('Cookie', 'user-id=invalid-session')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
    });
  });
});
