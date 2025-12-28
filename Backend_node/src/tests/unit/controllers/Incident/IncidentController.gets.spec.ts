import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import IncidentController from '../../../../controllers/IncidentController.js';

describe('IncidentController - GET methods', () => {
  let controller: IncidentController;
  let mockService: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const futureDate = new Date(); futureDate.setDate(futureDate.getDate() + 2);

  beforeEach(() => {
    mockService = {
      getIncident: jest.fn(),
      getIncidentsByVveId: jest.fn(),
      getIncidentsByDateRange: jest.fn(),
      getAllIncidents: jest.fn(),
      getFilteredIncidents: jest.fn(),
      getIncidentsBySeverity: jest.fn(),
      getIncidentsByStatus: jest.fn(),
      getIncidentsByType: jest.fn(),
    };
    controller = new IncidentController(mockService as any, console as any);
    mockResponse = { status: jest.fn().mockReturnThis() as any, json: jest.fn().mockReturnThis() as any };
    mockNext = jest.fn();
  });

  it('getIncidentById returns 400 when id missing', async () => {
    mockRequest = { params: {} };
    await controller.getIncidentById(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('getIncidentById returns 200 when service finds incident', async () => {
    const dto = { id: 'INC-2025-00001' };
    mockRequest = { params: { id: 'INC-2025-00001' } };
    mockService.getIncident.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => dto } as any);
    await controller.getIncidentById(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith(dto);
  });

  it('getIncidentById - handles not found', async () => {
    const dto = { id: 'NOT-FOUND' };
    mockRequest = { params: { id: 'NOT-FOUND' } };
    mockService.getIncident.mockResolvedValueOnce({ isFailure: true, isSuccess: false, errorValue: () => 'Incident not found' } as any);
    await controller.getIncidentById(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(404);
  });

  it('getByVve returns 400 when vveId missing', async () => {
    mockRequest = { query: {} };
    await controller.getByVve(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('getByVve returns 200 on success', async () => {
    const list = [{ id: 'INC-2025-00001' }];
    mockRequest = { query: { vveId: 'VVE-1' } };
    mockService.getIncidentsByVveId.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => list } as any);
    await controller.getByVve(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith(list);
  });

  it('getByDateRange returns 400 when start or end missing', async () => {
    mockRequest = { query: { start: futureDate.toISOString() } };
    await controller.getByDateRange(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('getByDateRange returns 200 on success', async () => {
    const s = new Date(); s.setDate(s.getDate() + 1);
    const e = new Date(); e.setDate(e.getDate() + 2);
    const list = [{ id: 'INC-2025-00002' }];
    mockRequest = { query: { start: s.toISOString(), end: e.toISOString() } };
    mockService.getIncidentsByDateRange.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => list } as any);
    await controller.getByDateRange(mockRequest as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith(list);
  });

  it('getAllIncidents - returns empty list when none', async () => {
    mockService.getAllIncidents.mockResolvedValueOnce({ isFailure: false, isSuccess: true, getValue: () => [] } as any);
    await controller.getAllIncidents({} as any, mockResponse as any, mockNext);
    expect(mockResponse.status).toHaveBeenCalledWith(200);
    expect(mockResponse.json).toHaveBeenCalledWith({ count: 0, data: [] });
  });
});
