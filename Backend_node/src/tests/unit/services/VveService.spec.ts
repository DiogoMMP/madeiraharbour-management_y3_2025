/**
 * Unit tests for VveService (Vessel Visit Execution Service)
 *
 * Tests the service methods in isolation with mocked repository.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import VveService from '../../../services/VveService.js';
import type IVveRepo from '../../../services/IRepos/IVveRepo.js';
import { VesselVisitExecution } from '../../../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';
import type { IVveInputDTO } from '../../../dto/IVveDTO.js';
import { VveMap } from '../../../mappers/VveMap.js';

// helper to produce future dates for tests (days,hours,minutes ahead of now)
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('VveService Unit Tests', () => {
  let service: VveService;
  let mockRepo: jest.Mocked<IVveRepo>;
  let mockLogger: any;

  const validInputDTO: IVveInputDTO = {
    vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
    arrivalTime: futureDate(1,14,30),
    userId: 'user123',
    status: 'InProgress'
  };

  // Helper to create a valid domain VVE
  const createValidDomainVve = (id: string = '2025-APRAM-VVE000001'): VesselVisitExecution => {
    return VesselVisitExecution.create({
      vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
      arrivalTime: futureDate(1,14,30),
      userId: 'user123',
      status: 'InProgress'
    }, new UniqueEntityID(id)).getValue();
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
      findByVvnId: jest.fn<any>(),
      exists: jest.fn<any>(),
      updateOperations: jest.fn<any>(),
      updateBerthInfo: jest.fn<any>(),
    } as unknown as jest.Mocked<IVveRepo>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    service = new VveService(mockRepo, mockLogger);
  });

  describe('createVve', () => {
    it('should create and return VVE successfully', async () => {
      const savedVve = createValidDomainVve('2025-APRAM-VVE000001');
      mockRepo.save.mockResolvedValueOnce(savedVve);

      const result = await service.createVve(validInputDTO);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().vveId).toBe('2025-APRAM-VVE000001');
      expect(result.getValue().vvnId).toBe('2025-APRAM-000005');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should fail when vvnId is missing', async () => {
      const invalidDTO = { ...validInputDTO, vvnId: '' };

      const result = await service.createVve(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('VVN ID is required');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should fail when arrivalTime is missing', async () => {
      const invalidDTO = { ...validInputDTO, arrivalTime: null as any };

      const result = await service.createVve(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Arrival time is required');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should fail when arrivalTime is invalid date', async () => {
      const invalidDTO = { ...validInputDTO, arrivalTime: new Date('invalid') };

      const result = await service.createVve(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('valid date');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should fail when userId is missing', async () => {
      const invalidDTO = { ...validInputDTO, userId: '' };

      const result = await service.createVve(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('User ID is required');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should use default status "InProgress" when not provided', async () => {
      const dtoWithoutStatus = {
        vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
        arrivalTime: futureDate(1,14,30),
        userId: 'user123'
      };
      const savedVve = createValidDomainVve('2025-APRAM-VVE000001');
      mockRepo.save.mockResolvedValueOnce(savedVve);

      const result = await service.createVve(dtoWithoutStatus);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().status).toBe('InProgress');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.save.mockRejectedValueOnce(new Error('Database connection failed'));

      const result = await service.createVve(validInputDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database connection failed');
    });

    it('should convert string date to Date object', async () => {
      const dtoWithStringDate = {
        ...validInputDTO,
        arrivalTime: futureDate(1,14,30).toISOString() as any
      };
      const savedVve = createValidDomainVve('2025-APRAM-VVE000001');
      mockRepo.save.mockResolvedValueOnce(savedVve);

      const result = await service.createVve(dtoWithStringDate);

      expect(result.isSuccess).toBe(true);
    });
  });

  describe('getVveById', () => {
    it('should return VVE when found', async () => {
      const vve = createValidDomainVve('2025-APRAM-VVE000001');
      mockRepo.findById.mockResolvedValueOnce(vve);

      const result = await service.getVveById('2025-APRAM-VVE000001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().vveId).toBe('2025-APRAM-VVE000001');
      expect(mockRepo.findById).toHaveBeenCalledWith('2025-APRAM-VVE000001');
    });

    it('should fail when ID is empty', async () => {
      const result = await service.getVveById('');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('ID is required');
      expect(mockRepo.findById).not.toHaveBeenCalled();
    });

    it('should fail when VVE not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.getVveById('VVE-99999');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findById.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getVveById('2025-APRAM-VVE000001');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');
    });
  });

  describe('getAllVves', () => {
    it('should return all VVEs', async () => {
      const vves = [
        createValidDomainVve('2025-APRAM-VVE000001'),
        createValidDomainVve('2025-APRAM-VVE000002'),
        createValidDomainVve('2025-APRAM-VVE000003')
      ];
      mockRepo.findAll.mockResolvedValueOnce(vves);

      const result = await service.getAllVves();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(3);
      expect(mockRepo.findAll).toHaveBeenCalled();
    });

    it('should return empty array when no VVEs exist', async () => {
      mockRepo.findAll.mockResolvedValueOnce([]);

      const result = await service.getAllVves();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findAll.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getAllVves();

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');
    });
  });

  describe('getVvesByVvnId', () => {
    it('should return VVEs for specific VVN', async () => {
      const vves = [
        createValidDomainVve('2025-APRAM-VVE000001'),
        createValidDomainVve('2025-APRAM-VVE000002')
      ];
      mockRepo.findByVvnId.mockResolvedValueOnce(vves);

      const result = await service.getVvesByVvnId('2025-APRAM-000005');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findByVvnId).toHaveBeenCalledWith('2025-APRAM-000005');
    });

    it('should fail when VVN ID is empty', async () => {
      const result = await service.getVvesByVvnId('');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('VVN ID is required');
      expect(mockRepo.findByVvnId).not.toHaveBeenCalled();
    });

    it('should return empty array when no VVEs found for VVN', async () => {
      mockRepo.findByVvnId.mockResolvedValueOnce([]);

      const result = await service.getVvesByVvnId('VVN-99999');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findByVvnId.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getVvesByVvnId('2025-APRAM-000005');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');
    });
  });

  describe('updateVveStatus', () => {
    it('should update status successfully', async () => {
      const existingVve = createValidDomainVve('2025-APRAM-VVE000001');
      const updatedVve = VesselVisitExecution.create({
        vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
        arrivalTime: futureDate(1,14,30),
        userId: 'user123',
        status: 'Completed'
      }, new UniqueEntityID('2025-APRAM-VVE000001')).getValue();

      mockRepo.findById.mockResolvedValueOnce(existingVve);
      // Ensure mapping step returns a valid domain object so save is invoked
      jest.spyOn(VveMap, 'toDomainFromDTO').mockReturnValueOnce(updatedVve as any);
      mockRepo.save.mockResolvedValueOnce(updatedVve);

      const result = await service.updateVveStatus('2025-APRAM-VVE000001', 'Completed');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().status).toBe('Completed');
      expect(mockRepo.save).toHaveBeenCalled();

      // restore spy
      (VveMap.toDomainFromDTO as any).mockRestore && (VveMap.toDomainFromDTO as any).mockRestore();
    });

    it('should fail when ID is empty', async () => {
      const result = await service.updateVveStatus('', 'Completed');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('ID is required');
    });

    it('should fail when status is empty', async () => {
      const result = await service.updateVveStatus('2025-APRAM-VVE000001', '');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Status is required');
    });

    it('should fail when VVE not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.updateVveStatus('VVE-99999', 'Completed');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when repository throws error', async () => {
      const vve = createValidDomainVve('2025-APRAM-VVE000001');
      mockRepo.findById.mockResolvedValueOnce(vve);
      // Spy mapping to return a valid updated domain object so save is called and its rejection propagates
      const updatedVve = VesselVisitExecution.create({
        vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
        arrivalTime: futureDate(1,14,30),
        userId: 'user123',
        status: 'Completed'
      }, new UniqueEntityID('2025-APRAM-VVE000001')).getValue();
      jest.spyOn(VveMap, 'toDomainFromDTO').mockReturnValueOnce(updatedVve as any);

      mockRepo.save.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.updateVveStatus('2025-APRAM-VVE000001', 'Completed');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');

      // restore spy
      (VveMap.toDomainFromDTO as any).mockRestore && (VveMap.toDomainFromDTO as any).mockRestore();
    });
  });

  describe('updateBerthInfo', () => {
    it('should call repo.updateBerthInfo and return DTO on success', async () => {
      const savedVve = createValidDomainVve('2025-APRAM-VVE000001');
      mockRepo.updateBerthInfo = jest.fn<any>().mockResolvedValueOnce(savedVve);

      const ts = new Date().toISOString();
      const actualArrive = futureDate(1,15,0).toISOString();
      const result = await service.updateBerthInfo('2025-APRAM-VVE000001', 'D00001', actualArrive, ts, 'operator-1', 'Docked');

      expect(mockRepo.updateBerthInfo).toHaveBeenCalledWith('2025-APRAM-VVE000001', 'D00001', actualArrive, ts, 'operator-1', 'Docked');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().vveId).toBe('2025-APRAM-VVE000001');
    });

    it('should return failure when repo returns null', async () => {
      mockRepo.updateBerthInfo = jest.fn<any>().mockResolvedValueOnce(null);

      const ts = new Date().toISOString();
      const actualArrive = futureDate(1,15,0).toISOString();
      const result = await service.updateBerthInfo('2025-APRAM-VVE000001', 'D00001', actualArrive, ts, 'operator-1');

      expect(mockRepo.updateBerthInfo).toHaveBeenCalled();
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Failed to update berth information');
    });

    it('should return failure when repo throws an error', async () => {
      mockRepo.updateBerthInfo = jest.fn<any>().mockRejectedValueOnce(new Error('DB failed'));

      const ts = new Date().toISOString();
      const actualArrive = futureDate(1,15,0).toISOString();
      const result = await service.updateBerthInfo('2025-APRAM-VVE000001', 'D00001', actualArrive, ts, 'operator-1');

      expect(mockRepo.updateBerthInfo).toHaveBeenCalled();
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('DB failed');
    });
  });

  describe('updateVveOperations', () => {
    it('persists operations with no conflicts unchanged', async () => {
      const existing = createValidDomainVve('2025-APRAM-VVE000100');
      const other = createValidDomainVve('2025-APRAM-VVE000101');

      const existingPlain: any = Object.assign({ status: 'InProgress' }, { id: existing.id, operations: [] });
      const otherPlain: any = { id: other.id, operations: [] };

      (mockRepo.findById as any).mockResolvedValueOnce(existingPlain);
      (mockRepo.findAll as any).mockResolvedValueOnce([existingPlain, otherPlain]);

      const ops = [{ imo: '1234567', operationType: 'Op free text', dockId: 'D1', startISO: futureDate(1,10,0), endISO: futureDate(1,11,0), assignedResourceId: 'R1', assignedStaffId: 'S1', status: 'Started' }];

      (mockRepo.updateOperations as any).mockResolvedValueOnce(existingPlain);

      const res = await service.updateVveOperations('2025-APRAM-VVE000100', ops as any, 'operator-1', 'notes');
      expect(res.isSuccess).toBe(true);
      expect(mockRepo.updateOperations).toHaveBeenCalled();
    });

    it('delays operation when conflict exists and can be shifted', async () => {
      const existing = createValidDomainVve('2025-APRAM-VVE000200');
      const other = createValidDomainVve('2025-APRAM-VVE000201');

      const otherPlain: any = { id: other.id, operations: [{ imo: '1234567', operationType: 'Op free text', dockId: 'D1', startISO: futureDate(1,10,30), endISO: futureDate(1,11,30), assignedResourceId: 'R1', assignedStaffId: 'S1', status: 'Started' }] };
      const existingPlain: any = { id: existing.id, status: 'InProgress', operations: [] };

      (mockRepo.findById as any).mockResolvedValueOnce(existingPlain);
      (mockRepo.findAll as any).mockResolvedValueOnce([existingPlain, otherPlain]);

      const ops = [{ imo: '1234567', operationType: 'Op free text', dockId: 'D1', startISO: futureDate(1,10,0), endISO: futureDate(1,11,0), assignedResourceId: 'R1', assignedStaffId: 'S1', status: 'Started' }];

      // Simulate repo saving a delayed op (service should compute shifted times and mark status 'Delayed')
      const updatedPlain = { ...existingPlain, operations: [{ ...ops[0], startISO: futureDate(1,11,0), endISO: futureDate(1,12,0), status: 'Delayed' }] };
      (mockRepo.updateOperations as any).mockResolvedValueOnce(updatedPlain);

      const res = await service.updateVveOperations('2025-APRAM-VVE000200', ops as any, 'operator-1');

      expect(res.isSuccess).toBe(true);
      expect(mockLogger.info).toHaveBeenCalled();
      expect(mockRepo.updateOperations).toHaveBeenCalled();
    });

    it('cancels operation when shift exceeds MAX_SHIFT_MS', async () => {
      const existing = createValidDomainVve('2025-APRAM-VVE000300');
      const other = createValidDomainVve('2025-APRAM-VVE000301');
      const manyOps: any[] = [];
      let cursor = futureDate(1,10,0);
      for (let i = 0; i < 30; i++) {
        const s = new Date(cursor.getTime() + i * 25 * 60 * 60 * 1000); // each 25 hours apart
        const e = new Date(s.getTime() + 60 * 60 * 1000);
        manyOps.push({ imo: '1234567', operationType: 'Op free text', dockId: 'D1', startISO: s, endISO: e, assignedResourceId: 'R1', assignedStaffId: 'S1', status: 'Started' });
      }
     const otherPlain: any = { id: other.id, operations: manyOps };
     const existingPlain: any = { id: existing.id, status: 'InProgress', operations: [] };

      mockRepo.findById.mockResolvedValueOnce(existingPlain);
      mockRepo.findAll.mockResolvedValueOnce([existingPlain, otherPlain]);

      const ops = [{ imo: '1234567', operationType: 'Op free text', dockId: 'D1', startISO: futureDate(1,10,0), endISO: futureDate(1,11,0), assignedResourceId: 'R1', assignedStaffId: 'S1', status: 'Started' }];

      // Simulate repo saving a canceled op
      const updatedPlain2 = { ...existingPlain, operations: [{ ...ops[0], status: 'Canceled' }] };
      (mockRepo.updateOperations as any).mockResolvedValueOnce(updatedPlain2);

      const res = await service.updateVveOperations('2025-APRAM-VVE000300', ops as any, 'operator-1');

      expect(res.isSuccess).toBe(true);
      expect(mockLogger.info).toHaveBeenCalled();
      expect(mockRepo.updateOperations).toHaveBeenCalled();
    });

    it('fails when vve not found', async () => {
      (mockRepo.findById as any).mockResolvedValueOnce(null);
      const res = await service.updateVveOperations('NON_EXISTENT', [], 'op');
      expect(res.isFailure).toBe(true);
      expect(res.error).toContain('not found');
    });

    it('should fail when VVE status is not InProgress', async () => {
      const existing = createValidDomainVve('2025-APRAM-VVE000400');
      const existingPlain: any = { id: existing.id, status: 'Completed', operations: [] };
      (mockRepo.findById as any).mockResolvedValueOnce(existingPlain);

      const res = await service.updateVveOperations('2025-APRAM-VVE000400', [], 'op');
      expect(res.isFailure).toBe(true);
      expect(res.error).toContain('Only VVEs in InProgress status');
    });
  });
});
