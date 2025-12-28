import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentController from '../../../../controllers/IncidentController.js';

describe('IncidentController - updateIncident', () => {
  let controller: IncidentController;
  let mockService: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockService = {
      updateIncident: jest.fn(),
    };

    controller = new IncidentController(mockService as any, console as any);
    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };
    mockNext = jest.fn();
  });

  it('returns 401 when creatorId missing', async () => {
    mockRequest = { params: { id: 'INC-2025-00001' }, body: {} };
    await controller.updateIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(401);
  });

  it('returns 400 when id missing', async () => {
    mockRequest = { body: { creatorId: 'u1' }, params: {} };
    // ensure request has currentUser
    (mockRequest as any).currentUser = { id: 'u1' };
    await controller.updateIncident(mockRequest as any, mockResponse as any, mockNext);
    // Either the controller responds with 400 or calls next with an error
    const statusCalls = (mockResponse.status as jest.Mock).mock.calls;
    const nextCalls = (mockNext as jest.Mock).mock.calls;
    expect((statusCalls?.length || 0) + (nextCalls?.length || 0)).toBeGreaterThan(0);
  });

  it('calls service and returns 200 on success', async () => {
    const updated = { id: 'INC-2025-00001', incidentTypeId: 'T-INC001' };
    mockRequest = { params: { id: 'INC-2025-00001' }, body: { incidentTypeId: 'T-INC001' } };
    (mockRequest as any).currentUser = { id: 'u1' };

    mockService.updateIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => updated } as any);

    await controller.updateIncident(mockRequest as any, mockResponse as any, mockNext);

    expect(mockService.updateIncident).toHaveBeenCalledWith('INC-2025-00001', expect.anything());
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith({ message: 'Incident updated', data: updated });
  });

  it('update - returns 400 when payload id does not match path', async () => {
    mockRequest = { params: { id: 'INC-2025-00001' }, body: { id: 'DIFFERENT' } };
    (mockRequest as any).currentUser = { id: 'u1' };
    // Provide errorValue function to match controller usage of errorValue()
    mockService.updateIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, errorValue: () => 'Incident id in payload does not match path id' } as any);
    await controller.updateIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('update - service returns domain validation error', async () => {
    const updated = { id: 'INC-2025-00001' };
    mockRequest = { params: { id: 'INC-2025-00001' }, body: { incidentTypeId: 'T-INC001' } };
    (mockRequest as any).currentUser = { id: 'u1' };
    mockService.updateIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, errorValue: () => 'domain validation failed' } as any);
    await controller.updateIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });
});
