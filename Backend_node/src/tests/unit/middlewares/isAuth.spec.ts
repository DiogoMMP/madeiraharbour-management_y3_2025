/**
 * Unit tests for isAuth middleware
 *
 * The isAuth middleware validates user sessions by:
 * 1. Reading the "user-id" cookie from requests
 * 2. Calling the main API's /api/me endpoint to validate the session
 * 3. Attaching user information to the request object
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock fetch globally
const mockFetch = jest.fn<typeof fetch>();
global.fetch = mockFetch;

// Mock logger
jest.mock('../../../loaders/logger.js', () => ({
  default: {
    debug: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  }
}));

// Mock config
jest.mock('../../../config/index.js', () => ({
  default: {
    mainApi: {
      baseUrl: 'http://localhost:5137'
    }
  }
}));

import isAuth from '../../../api/middlewares/isAuth.js';
import type { AuthenticatedRequest } from '../../../api/middlewares/isAuth.js';
import type { Response, NextFunction } from 'express';

describe('isAuth Middleware', () => {
  let mockReq: Partial<AuthenticatedRequest>;
  let mockRes: Partial<Response>;
  let mockNext: jest.Mock;
  let jsonMock: jest.Mock;
  let statusMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    jsonMock = jest.fn().mockReturnThis() as jest.Mock;
    statusMock = jest.fn().mockReturnValue({ json: jsonMock }) as jest.Mock;

    mockReq = {
      cookies: {}
    };

    mockRes = {
      status: statusMock as any,
      json: jsonMock as any
    };

    mockNext = jest.fn();
  });

  describe('when no user-id cookie is present', () => {
    it('should return 401 Unauthorized', async () => {
      mockReq.cookies = {};

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        status: 401,
        error: 'Unauthorized',
        message: 'No authentication token provided'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when cookie is empty string', async () => {
      mockReq.cookies = { 'user-id': '' };

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('when user-id cookie is present', () => {
    beforeEach(() => {
      mockReq.cookies = { 'user-id': 'test-user-123' };
    });

    it('should call the main API /api/me endpoint with the cookie', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'test-user-123',
          name: 'Test User',
          role: 'Admin',
          isActive: true
        })
      } as globalThis.Response);

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/me'),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'Cookie': 'user-id=test-user-123'
          }),
          credentials: 'include'
        })
      );
    });

    it('should attach user to request and call next() on successful validation', async () => {
      const mockUser = {
        id: 'test-user-123',
        name: 'Test User',
        role: 'Admin',
        locale: 'en',
        isActive: true
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser
      } as globalThis.Response);

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect((mockReq as AuthenticatedRequest).currentUser).toEqual(mockUser);
      expect(mockNext).toHaveBeenCalled();
      expect(statusMock).not.toHaveBeenCalled();
    });

    it('should return 401 when main API returns non-ok response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401
      } as globalThis.Response);

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid or expired session'
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 401 when main API returns user without id', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ name: 'Test', role: 'Admin' }) // missing id
      } as globalThis.Response);

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid user session'
      });
    });

    it('should return 403 Forbidden when user is not active', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'test-user-123',
          name: 'Test User',
          role: 'Pending',
          isActive: false
        })
      } as globalThis.Response);

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(statusMock).toHaveBeenCalledWith(403);
      expect(jsonMock).toHaveBeenCalledWith({
        status: 403,
        error: 'Forbidden',
        message: 'User account is not active'
      });
    });

    it('should return 500 when fetch throws an error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await isAuth(mockReq as AuthenticatedRequest, mockRes as Response, mockNext as unknown as NextFunction);

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        status: 500,
        error: 'Internal Server Error',
        message: 'Authentication service unavailable'
      });
    });
  });
});
