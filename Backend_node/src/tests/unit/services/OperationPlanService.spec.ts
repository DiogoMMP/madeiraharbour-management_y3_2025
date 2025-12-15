/**
 * Unit tests for OperationPlanService
 *
 * Tests the service methods in isolation with mocked repository.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import OperationPlanService from '../../../services/OperationPlanService.js';
import type IOperationPlanRepo from '../../../services/IRepos/IOperationPlanRepo.js';
import { OperationPlan } from '../../../domain/OperationPlan/Entities/OperationPlan.js';
import { DateVO } from '../../../domain/Shared/Date.js';
import { AuthorID } from '../../../domain/Shared/AuthorID.js';
import { Algorithm } from '../../../domain/OperationPlan/ValueObjects/Algorithm.js';
import { Dock } from '../../../domain/OperationPlan/ValueObjects/Dock.js';
import { Resource } from '../../../domain/OperationPlan/ValueObjects/Resource.js';
import { Staff } from '../../../domain/OperationPlan/ValueObjects/Staff.js';
import { Operation } from '../../../domain/OperationPlan/ValueObjects/Operation.js';
import { TimeWindow } from '../../../domain/OperationPlan/ValueObjects/TimeWindow.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('OperationPlanService Unit Tests', () => {
  let service: OperationPlanService;
  let mockRepo: jest.Mocked<IOperationPlanRepo>;
  let mockLogger: any;

  const validOperationPlanDTO = {
    day: { day: 20, month: 12, year: 2025 },
    author: 'user-123',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'dock-1' }],
    resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
    staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
    operations: [{
      imo: '1234567',
      dockId: 'dock-1',
      timeWindow: { startHour: 8, endHour: 12 },
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }],
    createdAt: { day: 15, month: 12, year: 2025 }
  };

  // Helper to create a valid domain OperationPlan
  const createValidDomainPlan = (id: string = 'OP-1'): OperationPlan => {
    const day = DateVO.createFromParts(20, 12, 2025).getValue();
    const createdAt = DateVO.createFromParts(15, 12, 2025, true).getValue();
    const author = AuthorID.create('user-123').getValue();
    const algorithm = Algorithm.create('Heuristic').getValue();
    const dock = Dock.create({ dockId: 'dock-1' }).getValue();
    const resource = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: 'staff-1'
    }).getValue();
    const staff = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: 'crane-1'
    }).getValue();
    const timeWindow = TimeWindow.create(8, 12).getValue();
    const operation = Operation.create({
      imo: '1234567',
      dockId: 'dock-1',
      timeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).getValue();

    return OperationPlan.create({
      day,
      author,
      algorithm,
      docks: [dock],
      resources: [resource],
      staff: [staff],
      operations: [operation],
      createdAt
    }, new UniqueEntityID(id)).getValue();
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn<any>(),
      exists: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
    } as unknown as jest.Mocked<IOperationPlanRepo>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    service = new OperationPlanService(mockRepo, mockLogger);
  });

  describe('createOperationPlan', () => {
    it('should create and return operation plan successfully', async () => {
      const savedPlan = createValidDomainPlan('OP-1');
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const result = await service.createOperationPlan(validOperationPlanDTO);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('OP-1');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should fail when DTO conversion fails', async () => {
      const invalidDTO = {
        ...validOperationPlanDTO,
        algorithm: 'InvalidAlgorithm' // Invalid algorithm
      };

      const result = await service.createOperationPlan(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Failed to create OperationPlan from DTO');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.save.mockRejectedValueOnce(new Error('Database connection failed'));

      const result = await service.createOperationPlan(validOperationPlanDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database connection failed');
    });

    it('should log creation steps', async () => {
      const savedPlan = createValidDomainPlan('OP-1');
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      await service.createOperationPlan(validOperationPlanDTO);

      expect(mockLogger.silly).toHaveBeenCalledWith('Creating OperationPlan');
      expect(mockLogger.silly).toHaveBeenCalledWith(
        'OperationPlan created successfully with ID: %s',
        'OP-1'
      );
    });
  });

  describe('getOperationPlanById', () => {
    it('should return operation plan when found', async () => {
      const plan = createValidDomainPlan('OP-1');
      mockRepo.findById.mockResolvedValueOnce(plan);

      const result = await service.getOperationPlanById('OP-1');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('OP-1');
      expect(mockRepo.findById).toHaveBeenCalledWith('OP-1');
    });

    it('should fail when operation plan not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.getOperationPlanById('OP-999');

      expect(result.isFailure).toBe(true);
      expect(result.error).toBe('OperationPlan not found with id=OP-999');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findById.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getOperationPlanById('OP-1');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');
    });

    it('should log retrieval', async () => {
      const plan = createValidDomainPlan('OP-1');
      mockRepo.findById.mockResolvedValueOnce(plan);

      await service.getOperationPlanById('OP-1');

      expect(mockLogger.silly).toHaveBeenCalledWith('Getting OperationPlan by ID: %s', 'OP-1');
    });
  });

  describe('getAllOperationPlans', () => {
    it('should return all operation plans', async () => {
      const plans = [
        createValidDomainPlan('OP-1'),
        createValidDomainPlan('OP-2')
      ];
      mockRepo.findAll.mockResolvedValueOnce(plans);

      const result = await service.getAllOperationPlans();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(result.getValue()[0]!.id).toBe('OP-1');
      expect(result.getValue()[1]!.id).toBe('OP-2');
    });

    it('should return empty array when no plans exist', async () => {
      mockRepo.findAll.mockResolvedValueOnce([]);

      const result = await service.getAllOperationPlans();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findAll.mockRejectedValueOnce(new Error('Database connection error'));

      const result = await service.getAllOperationPlans();

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database connection error');
    });

    it('should log retrieval', async () => {
      mockRepo.findAll.mockResolvedValueOnce([]);

      await service.getAllOperationPlans();

      expect(mockLogger.silly).toHaveBeenCalledWith('Getting all OperationPlans');
    });
  });
});

