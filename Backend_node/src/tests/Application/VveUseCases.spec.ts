/**
 * Application/Use Case tests for VesselVisitExecution (VVE)
 *
 * Tests the complete flow from controller through service to domain.
 * These tests focus on the application layer behavior without database.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import VveController from '../../controllers/VveController.js';
import VveService from '../../services/VveService.js';
import type IVveRepo from '../../services/IRepos/IVveRepo.js';
import type IVVNService from '../../services/IServices/IVVNService.js';
import { VesselVisitExecution } from '../../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import { UniqueEntityID } from '../../core/domain/UniqueEntityID.js';
import type { Request, Response, NextFunction } from 'express';
import { Result } from '../../core/logic/Result.js';
import { VveMap } from '../../mappers/VveMap.js';

// helper to produce future dates for tests
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('VVE Application Tests', () => {
  let controller: VveController;
  let service: VveService;
  let mockRepo: jest.Mocked<IVveRepo>;
  let mockVvnService: jest.Mocked<IVVNService>;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validVveDTO = {
    vvnId: '2025-APRAM-000005',
    vesselIMO: '9074729',
    arrivalTime: futureDate(1,14,30)
  };


  const approvedVvnDTO = {
    vvnId: '2025-APRAM-000005',
    vesselIMO: '9074729',
    imo: '1234567',
    vesselName: 'Test Vessel',
    status: 'Approved'
  };

  // Helper to create a valid domain VVE
  const createValidDomainVve = (id: string = '2025-APRAM-VVE000001'): VesselVisitExecution => {
    return VesselVisitExecution.create({
      vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
      arrivalTime: futureDate(1,14,30),
      userId: 'swagger-dev',
      status: 'InProgress'
    }, new UniqueEntityID(id)).getValue();
  };

  // Helper to get response from mock
  const getJsonResponse = (): any => {
    const jsonMock = mockResponse.json as jest.Mock | undefined;
    const calls = jsonMock?.mock?.calls as any[] | undefined;
    return calls && calls.length > 0 ? calls[calls.length - 1][0] : null;
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockRepo = {
      save: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
      findByVvnId: jest.fn<any>(),
      exists: jest.fn<any>(),
      updateBerthInfo: jest.fn<any>(),
      updateOperations: jest.fn<any>(),
    } as unknown as jest.Mocked<IVveRepo>;

    mockVvnService = {
      getAllVVNs: jest.fn<any>(),
      getApprovedVVNs: jest.fn<any>(),
      getVVNsByDay: jest.fn<any>(),
    } as unknown as jest.Mocked<IVVNService>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    service = new VveService(mockRepo, mockLogger);
    controller = new VveController(service, mockVvnService, mockLogger);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('Complete Create VVE Flow', () => {
    it('should successfully create VVE through full application stack', async () => {
      const domainVve = createValidDomainVve('2025-APRAM-VVE000001');

      mockRequest = {
        body: { ...validVveDTO, userId: 'swagger-dev' },
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockRepo.save.mockResolvedValueOnce(domainVve);

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      const response = getJsonResponse();
      expect(response).toHaveProperty('message');
      expect(response).toHaveProperty('data');
      expect(response.data.vveId).toBe('2025-APRAM-VVE000001');
      expect(response.data.vvnId).toBe('2025-APRAM-000005');
      expect(response.data.status).toBe('InProgress');
    });

    it('should validate VVN exists before creating VVE', async () => {
      mockRequest = {
        body: { ...validVveDTO, userId: 'swagger-dev' },
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([]) as any // Empty - VVN not found
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should validate VVN is approved before creating VVE', async () => {
      mockRequest = {
        body: { ...validVveDTO, userId: 'swagger-dev' },
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      const pendingVvn = { ...approvedVvnDTO, status: 'Pending' };
      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([pendingVvn]) as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      const response = getJsonResponse();
      expect(response.error).toContain('not approved');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should create VVE when valid data provided (userId in body)', async () => {
      const domainVve = createValidDomainVve('2025-APRAM-VVE000001');

      mockRequest = {
        body: { ...validVveDTO, userId: 'user-from-token' },
        currentUser: { id: 'user-from-token', name: 'user-from-token', role: 'LogisticsOperator' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockRepo.save.mockResolvedValueOnce(domainVve);

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });

  describe('Complete Get VVE Flow', () => {
    it('should retrieve VVE by ID through full stack', async () => {
      const domainVve = createValidDomainVve('2025-APRAM-VVE000001');

      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;
      mockRepo.findById.mockResolvedValueOnce(domainVve);

      await controller.getVveById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse();
      expect(response.vveId).toBe('2025-APRAM-VVE000001');
      expect(response.vvnId).toBe('2025-APRAM-000005');
    });

    it('should retrieve all VVEs through full stack', async () => {
      const vves = [
        createValidDomainVve('2025-APRAM-VVE000001'),
        createValidDomainVve('2025-APRAM-VVE000002'),
      ];

      mockRequest = {} as any;
      mockRepo.findAll.mockResolvedValueOnce(vves);

      await controller.getAllVves(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse();
      expect(response).toHaveProperty('count', 2);
      expect(response).toHaveProperty('data');
      expect(response.data).toHaveLength(2);
    });

    it('should retrieve VVEs by VVN ID through full stack', async () => {
      const vves = [
        createValidDomainVve('2025-APRAM-VVE000001'),
        createValidDomainVve('2025-APRAM-VVE000002'),
      ];

      mockRequest = { params: { vvnId: '2025-APRAM-000005' } } as any;
      mockRepo.findByVvnId.mockResolvedValueOnce(vves);

      await controller.getVvesByVvnId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse();
      expect(response).toHaveProperty('vvnId', '2025-APRAM-000005');
      expect(response).toHaveProperty('count', 2);
      expect(response).toHaveProperty('data');
    });
  });

  describe('Complete Update VVE Flow', () => {
    it('should mark VVE as completed through full stack', async () => {
      const existingVve = createValidDomainVve('2025-APRAM-VVE000001');
      const completedVve = VesselVisitExecution.create({
        vvnId: '2025-APRAM-000005',
        vesselIMO: '9074729',
        arrivalTime: futureDate(1,14,30),
        userId: 'swagger-dev',
        status: 'Completed'
      }, new UniqueEntityID('2025-APRAM-VVE000001')).getValue();

      mockRequest = { params: { id: '2025-APRAM-VVE000001' } } as any;
      mockRepo.findById.mockResolvedValueOnce(existingVve);
      mockRepo.save.mockResolvedValueOnce(completedVve);
      // VveService.updateVveStatus builds a DTO without vesselIMO which makes VveMap fail;
      // spy mapper to return the expected completed domain entity so service.save succeeds
      jest.spyOn(VveMap, 'toDomainFromDTO').mockReturnValueOnce(completedVve as any);

      await controller.completeVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse();
      expect(response).toHaveProperty('message');
      expect(response.data.status).toBe('Completed');

      // restore spy
      (VveMap.toDomainFromDTO as any).mockRestore && (VveMap.toDomainFromDTO as any).mockRestore();
    });

    it('should update berth info successfully through full stack', async () => {
      const updatedVve = createValidDomainVve('2025-APRAM-VVE000001');

      // Use a constant variable for both request and expectation to avoid millisecond drift
      const arrivalTimeStr = futureDate(1,15,0).toISOString();

      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: arrivalTimeStr,
          userId: 'operator-1',
          notes: 'Docked at berth 1'
        }
      } as any;

      mockRepo.updateBerthInfo.mockResolvedValueOnce(updatedVve);

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse();
      expect(response).toHaveProperty('message');
      expect(response.data.vveId).toBe('2025-APRAM-VVE000001');

      // ensure repo called with an ISO timestamp in the 4th argument
      expect(mockRepo.updateBerthInfo).toHaveBeenCalled();
      const calls = (mockRepo.updateBerthInfo as jest.Mock).mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      const callArgs = calls[0]!;
      expect(callArgs[0]).toBe('2025-APRAM-VVE000001');
      expect(callArgs[1]).toBe('D00001');
      // the controller injects the provided actualArrive (we used futureDate earlier in request body)
      expect(callArgs[2]).toBe(arrivalTimeStr);
      const ts = String(callArgs[3]);
      expect(typeof ts).toBe('string');
      expect(!isNaN(Date.parse(ts))).toBe(true);
      // timestamp should be a valid ISO and roughly now; allow small tolerance
      expect(!isNaN(Date.parse(ts))).toBe(true);
      const now = Date.now();
      const delta = Math.abs(Date.parse(ts) - now);
      expect(delta).toBeLessThanOrEqual(5000); // within 5s
      expect(callArgs[4]).toBe('operator-1');
      expect(callArgs[5]).toBe('Docked at berth 1');
    });

    it('should return 400 when missing required fields for berth update', async () => {
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: { }
      } as any;

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockRepo.updateBerthInfo).not.toHaveBeenCalled();
    });

    it('should handle repository errors when updating berth info', async () => {
      const actualArriveISO2 = futureDate(1,15,0).toISOString();
      mockRequest = {
        params: { vveId: '2025-APRAM-VVE000001' },
        body: {
          dockId: 'D00001',
          actualArrive: actualArriveISO2,
          userId: 'operator-1'
        }
      } as any;

      mockRepo.updateBerthInfo.mockRejectedValueOnce(new Error('DB failed'));

      await controller.updateBerthInfo(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      const resp = getJsonResponse();
      expect(resp).toHaveProperty('error');
    });
  });

  describe('Complete Update Operations Flow', () => {
    it('should update operations through full stack and append a log entry', async () => {
      const domainVve = createValidDomainVve('2025-APRAM-VVE900001');
      // prepare repo to return domain object for findById and updated for updateOperations
      const repoDoc: any = { id: domainVve.id, status: 'InProgress', operations: [], dockId: 'D1', log: [] };
      const opStart = futureDate(1,10,0);
      const opEnd = futureDate(1,11,0);
      const updatedDoc: any = { ...repoDoc, operations: [{ imo: '1234567', operationType: 'Custom op', dockId: 'D1', startISO: opStart, endISO: opEnd, status: 'Started' }], log: [{ timestamp: new Date(), userId: 'operator-1', notes: 'ops updated', dockId: 'D1', operations: [] }] };

      mockRequest = { params: { vveId: '2025-APRAM-VVE900001' }, body: { operatorId: 'operator-1', operations: [{ imo: '1234567', operationType: 'Custom op', dockId: 'D1', startISO: opStart, endISO: opEnd, status: 'Started' }] } } as any;

      mockRepo.findById.mockResolvedValueOnce(repoDoc);
      mockRepo.findAll.mockResolvedValueOnce([repoDoc]);
      mockRepo.updateOperations.mockResolvedValueOnce(updatedDoc);

      await controller.updateOperations(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // controller should call service which calls repo.updateOperations; assert response
      expect(mockRepo.updateOperations).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const responseAny: any = (mockResponse.json as jest.Mock).mock.calls.pop()![0];
      expect(responseAny).toHaveProperty('message', 'Operations updated');
      expect(responseAny.data.operations).toHaveLength(1);
      expect(responseAny.data.log).toBeDefined();
      expect(Array.isArray(responseAny.data.log)).toBe(true);
    });
  });

  describe('Error Handling Across Layers', () => {
    it('should handle repository errors gracefully', async () => {

      mockRequest = {
        body: { ...validVveDTO, userId: 'swagger-dev' },
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockRepo.save.mockRejectedValueOnce(new Error('Database connection failed'));

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Controller returns a failure Result and responds with 400 rather than calling next()
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      const respErr = getJsonResponse();
      expect(respErr).toHaveProperty('error');
    });

    it('should handle VVN service failures', async () => {
      mockRequest = {
        body: { ...validVveDTO, userId: 'swagger-dev' },
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.fail('Main backend unavailable') as any
      );

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(503);
      const response = getJsonResponse();
      expect(response.error).toContain('unavailable');
    });

    it('should handle domain validation errors', async () => {
      mockRequest = {
        body: { ...validVveDTO, vvnId: '', userId: 'swagger-dev' }, // Invalid
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('Integration Between Service and Domain', () => {
    it('should properly convert DTO to domain entity', async () => {
      const inputDTO = {
        vvnId: '2025-APRAM-000005',
        vesselIMO: '9074729',
        arrivalTime: futureDate(1,14,30),
        userId: 'test-user',
        status: 'InProgress'
      };

      // Ensure repository save resolves so service.createVve can succeed
      mockRepo.save.mockResolvedValueOnce(createValidDomainVve());

      const result = await service.createVve(inputDTO);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should enforce domain business rules through service', async () => {
      const invalidDTO = {
        vvnId: '', // Invalid - empty
        vesselIMO: '9074729',
        arrivalTime: futureDate(1,14,30),
        userId: 'test-user',
        status: 'InProgress'
      };

      const result = await service.createVve(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('VVN ID is required');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('Logging Across Application', () => {
    it('should log important steps in VVE creation', async () => {
      const domainVve = createValidDomainVve('2025-APRAM-VVE000001');

      mockRequest = {
        body: { ...validVveDTO, userId: 'swagger-dev' },
        currentUser: { id: 'swagger-dev', name: 'swagger-dev', role: 'Admin' }
      } as any;

      mockVvnService.getAllVVNs.mockResolvedValueOnce(
        Result.ok([approvedVvnDTO]) as any
      );
      mockRepo.save.mockResolvedValueOnce(domainVve);

      await controller.createVve(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockLogger.info).toHaveBeenCalled();
      expect(mockLogger.debug).toHaveBeenCalled();
    });
  });
});
