import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentController from '../../../../controllers/IncidentController.js';

describe('IncidentController - createIncident', () => {
  let controller: IncidentController;
  let mockService: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 2);

  beforeEach(() => {
    mockService = {
      createIncident: jest.fn(),
    };

    controller = new IncidentController(mockService as any, console as any);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  it('returns 401 when creatorId missing', async () => {
    mockRequest = { body: { incidentTypeId: 'T-001', startTime: futureDate.toISOString() } };
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(401);
  });

  it('returns 400 when payload contains id', async () => {
    mockRequest = { body: { id: 'SOME', incidentTypeId: 'T-001', startTime: futureDate.toISOString(), creatorId: 'u1' } };
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 when startTime missing', async () => {
    mockRequest = { body: { incidentTypeId: 'T-INC001', creatorId: 'u1' } };
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('defaults severity to Minor when not provided', async () => {
    const created = { id: 'INC-2025-00002', incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'u1', severity: 'Minor' };
    mockRequest = { body: { incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'u1' } };
    mockService.createIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => created } as any);
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(201);
    expect(mockResponse.json).toHaveBeenCalledWith({ message: 'Incident created', data: created });
  });

  it('normalizes affectedVves to array when single string provided', async () => {
    const created = { id: 'INC-2025-00003', incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'u1', affectedVves: ['VVE-1'] };
    mockRequest = { body: { incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'u1', affectedVves: 'VVE-1' } };
    mockService.createIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => created } as any);
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(201);
  });

  it('calls service and returns 201 on success', async () => {
    const created = { id: 'INC-2025-00001', incidentTypeId: 'T-001', startTime: futureDate.toISOString(), creatorId: 'u1' };
    mockRequest = { body: { incidentTypeId: 'T-001', startTime: futureDate.toISOString(), creatorId: 'u1' } };
    mockService.createIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => created } as any);
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(201);
    expect(mockResponse.json).toHaveBeenCalledWith({ message: 'Incident created', data: created });
  });

  it('create - returns 400 when incidentTypeId invalid (service validation)', async () => {
    mockRequest = { body: { incidentTypeId: 'INVALID', startTime: new Date().toISOString(), creatorId: 'u1' } };
    mockService.createIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, errorValue: () => 'invalid incident type' } as any);
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('create - returns 400 when startTime is invalid date', async () => {
    mockRequest = { body: { incidentTypeId: 'T-INC001', startTime: 'not-a-date', creatorId: 'u1' } };
    // service will validate and return failure
    mockService.createIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, errorValue: () => 'startTime must be a valid date' } as any);
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('create - accepts creator from token', async () => {
    const created = { id: 'INC-2025-00004', incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'token-user' };
    mockRequest = { body: { incidentTypeId: 'T-INC001', startTime: new Date().toISOString() }, token: { userId: 'token-user' } } as any;
    mockService.createIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => created } as any);
    await controller.createIncident(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(201);
  });
});
