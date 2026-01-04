import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentController from '../../../../controllers/IncidentController.js';

describe('IncidentController - deleteIncident', () => {
  let controller: IncidentController;
  let mockService: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = { deleteIncident: jest.fn() };
    controller = new IncidentController(mockService as any, console as any);
    mockResponse = { status: jest.fn().mockReturnThis() as any, json: jest.fn().mockReturnThis() as any };
    mockNext = jest.fn();
  });

  it('deleteIncident returns 400 when id missing', async () => {
    mockRequest = { params: {} };
    await controller.deleteIncident(mockRequest as any, mockResponse as any, mockNext);
    const calls = (mockResponse.status as jest.Mock).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    // Safely assert the first status call was with 400
    expect(calls[0] && calls[0][0]).toBe(400);
  });

  it('deleteIncident returns 404 when not found', async () => {
    mockRequest = { params: { id: 'INC-2025-00099' } };
    mockService.deleteIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, error: 'not found', errorValue: () => 'not found' } as any);
    await controller.deleteIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(404);
  });

  it('deleteIncident returns 200 on success', async () => {
    mockRequest = { params: { id: 'INC-2025-00001' } };
    mockService.deleteIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => true } as any);
    await controller.deleteIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith({ message: 'Incident deleted' });
  });

  it('delete - returns 400 when non-not-found error', async () => {
    mockRequest = { params: { id: 'BAD' } };
    mockService.deleteIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, error: 'some problem', errorValue: () => 'some problem' } as any);
    await controller.deleteIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('delete - returns 400 when delete fails with unknown error', async () => {
    mockRequest = { params: { id: 'INC-ERR' } };
    mockService.deleteIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, errorValue: () => 'database error' } as any);
    await controller.deleteIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });
});
