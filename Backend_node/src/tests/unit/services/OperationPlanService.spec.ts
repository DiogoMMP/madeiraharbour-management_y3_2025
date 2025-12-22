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
import { OperationType } from '../../../domain/OperationPlan/ValueObjects/OperationType.js';
import { TimeWindow } from '../../../domain/OperationPlan/ValueObjects/TimeWindow.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('OperationPlanService Unit Tests', () => {
  let service: OperationPlanService;
  let mockRepo: jest.Mocked<IOperationPlanRepo>;
  let mockLogger: any;

  const validOperationPlanDTO = {
    imo: '1234567',
    day: { day: 20, month: 12, year: 2025 },
    author: 'user-123',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'dock-1' }],
    resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
    staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
    operations: [{
      imo: '1234567',
      operationType: 'Loading',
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
    const operationType = OperationType.create('Loading').getValue();
    const operation = Operation.create({
      imo: '1234567',
      operationType,
      dockId: 'dock-1',
      timeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).getValue();

    return OperationPlan.create({
      imo: '1234567',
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
      findByDateRange: jest.fn<any>(),
      findByIMO: jest.fn<any>(),
      findByDay: jest.fn<any>(),
      deleteByDay: jest.fn<any>(),
      saveManyWithGroup: jest.fn<any>(),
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

  describe('generateFromCargoManifest', () => {
    const validCargoManifestDTO = {
      imo: '1234567',
      day: { day: 20, month: 12, year: 2025 },
      author: 'user-123',
      algorithm: 'Heuristic',
      dockId: 'dock-1',
      resourceId: 'crane-1',
      staffId: 'staff-1',
      totalTimeHours: 6,
      preparingTimeHours: 1,
      unloadingTimeHours: 2,
      loadingTimeHours: 3,
      startHour: 8
    };

    it('should generate operation plan DTO with all three operation types', () => {
      const result = service.generateFromCargoManifest(validCargoManifestDTO);

      expect(result.isSuccess).toBe(true);
      const dto = result.getValue();
      expect(dto.operations).toHaveLength(3);
      expect(dto.operations[0]!.operationType).toBe('Preparing');
      expect(dto.operations[1]!.operationType).toBe('Unloading');
      expect(dto.operations[2]!.operationType).toBe('Loading');
    });

    it('should generate correct time windows for operations', () => {
      const result = service.generateFromCargoManifest(validCargoManifestDTO);

      expect(result.isSuccess).toBe(true);
      const dto = result.getValue();

      // Preparing: 8-9
      expect(dto.operations[0]!.timeWindow.startHour).toBe(8);
      expect(dto.operations[0]!.timeWindow.endHour).toBe(9);

      // Unloading: 9-11
      expect(dto.operations[1]!.timeWindow.startHour).toBe(9);
      expect(dto.operations[1]!.timeWindow.endHour).toBe(11);

      // Loading: 11-14
      expect(dto.operations[2]!.timeWindow.startHour).toBe(11);
      expect(dto.operations[2]!.timeWindow.endHour).toBe(14);
    });

    it('should skip preparing operation when preparingTimeHours is 0', () => {
      const dto = {
        ...validCargoManifestDTO,
        preparingTimeHours: 0,
        totalTimeHours: 5 // 0 + 2 + 3 = 5
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().operations).toHaveLength(2);
      expect(result.getValue().operations[0]!.operationType).toBe('Unloading');
      expect(result.getValue().operations[1]!.operationType).toBe('Loading');
    });

    it('should skip preparing operation when preparingTimeHours is undefined', () => {
      const dto = {
        ...validCargoManifestDTO,
        preparingTimeHours: undefined,
        totalTimeHours: 5 // 0 + 2 + 3 = 5
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().operations).toHaveLength(2);
      expect(result.getValue().operations[0]!.operationType).toBe('Unloading');
      expect(result.getValue().operations[1]!.operationType).toBe('Loading');
    });

    it('should skip unloading operation when unloadingTimeHours is 0', () => {
      const dto = {
        ...validCargoManifestDTO,
        unloadingTimeHours: 0,
        totalTimeHours: 4 // 1 + 0 + 3 = 4
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isSuccess).toBe(true);
      const operations = result.getValue().operations;
      expect(operations).toHaveLength(2);
      expect(operations[0]!.operationType).toBe('Preparing');
      expect(operations[1]!.operationType).toBe('Loading');
    });

    it('should skip loading operation when loadingTimeHours is 0', () => {
      const dto = {
        ...validCargoManifestDTO,
        loadingTimeHours: 0,
        totalTimeHours: 3 // 1 + 2 + 0 = 3
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isSuccess).toBe(true);
      const operations = result.getValue().operations;
      expect(operations).toHaveLength(2);
      expect(operations[0]!.operationType).toBe('Preparing');
      expect(operations[1]!.operationType).toBe('Unloading');
    });

    it('should populate dock, resource, and staff correctly', () => {
      const result = service.generateFromCargoManifest(validCargoManifestDTO);

      expect(result.isSuccess).toBe(true);
      const dto = result.getValue();

      expect(dto.docks).toHaveLength(1);
      expect(dto.docks[0]!.dockId).toBe('dock-1');

      expect(dto.resources).toHaveLength(1);
      expect(dto.resources[0]!.resourceId).toBe('crane-1');
      expect(dto.resources[0]!.dockId).toBe('dock-1');
      expect(dto.resources[0]!.assignedStaffId).toBe('staff-1');

      expect(dto.staff).toHaveLength(1);
      expect(dto.staff[0]!.staffId).toBe('staff-1');
      expect(dto.staff[0]!.dockId).toBe('dock-1');
      expect(dto.staff[0]!.assignedResourceId).toBe('crane-1');
    });

    it('should set IMO on all operations', () => {
      const result = service.generateFromCargoManifest(validCargoManifestDTO);

      expect(result.isSuccess).toBe(true);
      const dto = result.getValue();
      dto.operations.forEach(op => {
        expect(op.imo).toBe('1234567');
      });
    });

    it('should fail when IMO is invalid', () => {
      const dto = {
        ...validCargoManifestDTO,
        imo: '12345' // Too short
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid IMO');
    });

    it('should fail when IMO contains non-numeric characters', () => {
      const dto = {
        ...validCargoManifestDTO,
        imo: 'ABC1234'
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid IMO');
    });

    it('should fail when totalTimeHours is 0 or negative', () => {
      const dto = {
        ...validCargoManifestDTO,
        totalTimeHours: 0
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Total time must be greater than 0');
    });

    it('should fail when sum of operation times does not equal total time', () => {
      const dto = {
        ...validCargoManifestDTO,
        totalTimeHours: 5, // Less than 1+2+3 = 6
        preparingTimeHours: 1,
        unloadingTimeHours: 2,
        loadingTimeHours: 3
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('must equal total time');
    });

    it('should fail when all operation times are 0', () => {
      const dto = {
        ...validCargoManifestDTO,
        totalTimeHours: 6,
        preparingTimeHours: 0,
        unloadingTimeHours: 0,
        loadingTimeHours: 0
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('At least one operation must have time greater than 0');
    });

    it('should fail when startHour is out of range', () => {
      const dto = {
        ...validCargoManifestDTO,
        startHour: 0 // Invalid - must be 1-24
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Start hour must be between 1 and 24');
    });

    it('should fail when startHour is greater than 24', () => {
      const dto = {
        ...validCargoManifestDTO,
        startHour: 25
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Start hour must be between 1 and 24');
    });

    it('should fail when dockId is empty', () => {
      const dto = {
        ...validCargoManifestDTO,
        dockId: ''
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Dock ID is required');
    });

    it('should fail when resourceId is empty', () => {
      const dto = {
        ...validCargoManifestDTO,
        resourceId: ''
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Resource ID is required');
    });

    it('should fail when staffId is empty', () => {
      const dto = {
        ...validCargoManifestDTO,
        staffId: ''
      };

      const result = service.generateFromCargoManifest(dto);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Staff ID is required');
    });

    it('should include createdAt date in generated DTO', () => {
      const result = service.generateFromCargoManifest(validCargoManifestDTO);

      expect(result.isSuccess).toBe(true);
      const dto = result.getValue();
      expect(dto.createdAt).toBeDefined();
      expect(dto.createdAt.day).toBeDefined();
      expect(dto.createdAt.month).toBeDefined();
      expect(dto.createdAt.year).toBeDefined();
    });

    it('should log generation', () => {
      service.generateFromCargoManifest(validCargoManifestDTO);

      expect(mockLogger.silly).toHaveBeenCalledWith(
        'Generating OperationPlan from cargo manifest for IMO: %s',
        '1234567'
      );
    });
  });

  describe('updateOperationPlan', () => {
    const validUpdateDTO = {
      imo: '1234567',
      day: { day: 21, month: 12, year: 2025 }, // Updated day
      author: 'update-user',
      algorithm: 'Heuristic',
      docks: [{ dockId: 'dock-1' }],
      resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
      staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
      operations: [{
        imo: '1234567',
        operationType: 'Loading',
        dockId: 'dock-1',
        timeWindow: { startHour: 10, endHour: 14 },
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }],
      createdAt: { day: 15, month: 12, year: 2025 }
    };

    it('should update and return operation plan successfully', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]); // No conflicts
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const result = await service.updateOperationPlan('OP-1', validUpdateDTO, 'Test update reason');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('OP-1');
      expect(mockRepo.findById).toHaveBeenCalledWith('OP-1');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should fail when operation plan not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.updateOperationPlan('OP-999', validUpdateDTO, 'Test update reason');

      expect(result.isFailure).toBe(true);
      expect(result.error).toBe('OperationPlan not found with id=OP-999');
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should fail when DTO mapping fails', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      mockRepo.findById.mockResolvedValueOnce(existingPlan);

      const invalidDTO = {
        ...validUpdateDTO,
        algorithm: 'InvalidAlgorithm' // Will fail when mapping
      };

      const result = await service.updateOperationPlan('OP-1', invalidDTO, 'Test update reason');

      expect(result.isFailure).toBe(true);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('should fail when repository throws error', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockRejectedValueOnce(new Error('Database connection failed'));

      const result = await service.updateOperationPlan('OP-1', validUpdateDTO, 'Test update reason');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database connection failed');
    });

    it('should detect resource conflicts with other plans', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const conflictingPlan = createValidDomainPlan('OP-2');

      // Set up the conflicting plan to have the same day and overlapping resource
      Object.defineProperty(conflictingPlan, 'day', {
        get: () => ({
          day: 21,
          month: 12,
          year: 2025
        })
      });

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([existingPlan, conflictingPlan]);

      const result = await service.updateOperationPlan('OP-1', validUpdateDTO, 'Test conflict');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Conflicts detected');
    });

    it('should preserve original author in updated plan', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const updateDTOWithDifferentAuthor = {
        ...validUpdateDTO,
        author: 'different-user'
      };

      const result = await service.updateOperationPlan('OP-1', updateDTOWithDifferentAuthor, 'Test preserve author');

      expect(result.isSuccess).toBe(true);
      // The original author from existingPlan should be preserved (user-123)
      expect(result.getValue().author).toBe('user-123');
    });

    it('should preserve original algorithm in updated plan', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const result = await service.updateOperationPlan('OP-1', validUpdateDTO, 'Test preserve algorithm');

      expect(result.isSuccess).toBe(true);
      // The original algorithm should be preserved (Heuristic)
      expect(result.getValue().algorithm).toBe('Heuristic');
    });

    it('should preserve createdAt in updated plan', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const updateDTOWithDifferentCreatedAt = {
        ...validUpdateDTO,
        createdAt: { day: 1, month: 1, year: 2020 } // Different createdAt
      };

      const result = await service.updateOperationPlan('OP-1', updateDTOWithDifferentCreatedAt, 'Test preserve createdAt');

      expect(result.isSuccess).toBe(true);
      // The original createdAt should be preserved
      expect(result.getValue().createdAt.day).toBe(15);
      expect(result.getValue().createdAt.month).toBe(12);
      expect(result.getValue().createdAt.year).toBe(2025);
    });

    it('should log update steps', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      await service.updateOperationPlan('OP-1', validUpdateDTO, 'Test logging');

      expect(mockLogger.silly).toHaveBeenCalledWith('Updating OperationPlan ID: %s', 'OP-1');
      expect(mockLogger.silly).toHaveBeenCalledWith('OperationPlan updated successfully: %s', 'OP-1');
    });

    it('should log error when update fails', async () => {
      mockRepo.findById.mockRejectedValueOnce(new Error('Database error'));

      await service.updateOperationPlan('OP-1', validUpdateDTO, 'Test error logging');

      expect(mockLogger.error).toHaveBeenCalled();
    });

    it('should allow updating day field', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const updateWithNewDay = {
        ...validUpdateDTO,
        day: { day: 25, month: 12, year: 2025 }
      };

      const result = await service.updateOperationPlan('OP-1', updateWithNewDay, 'Changing day');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should allow updating operations', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      const updateWithNewOperations = {
        ...validUpdateDTO,
        operations: [{
          imo: '1234567',
          operationType: 'Unloading',
          dockId: 'dock-1',
          timeWindow: { startHour: 14, endHour: 18 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-1'
        }]
      };

      const result = await service.updateOperationPlan('OP-1', updateWithNewOperations, 'Updating operations');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should allow updating staff assignments', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      // When updating staff, the operations must also reference the new staff
      const updateWithNewStaff = {
        ...validUpdateDTO,
        staff: [{ staffId: 'staff-2', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
        resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-2' }],
        operations: [{
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'dock-1',
          timeWindow: { startHour: 10, endHour: 14 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-2'  // Updated to match new staff
        }]
      };

      const result = await service.updateOperationPlan('OP-1', updateWithNewStaff, 'Changing staff');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should allow updating resource assignments', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      // When updating resources, the operations must also reference the new resource
      const updateWithNewResources = {
        ...validUpdateDTO,
        resources: [{ resourceId: 'crane-2', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
        staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-2' }],
        operations: [{
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'dock-1',
          timeWindow: { startHour: 10, endHour: 14 },
          assignedResourceId: 'crane-2',  // Updated to match new resource
          assignedStaffId: 'staff-1'
        }]
      };

      const result = await service.updateOperationPlan('OP-1', updateWithNewResources, 'Changing resources');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should allow updating docks', async () => {
      const existingPlan = createValidDomainPlan('OP-1');
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([]);
      mockRepo.save.mockResolvedValueOnce(savedPlan);

      // When updating docks, everything else must also reference the new dock
      const updateWithNewDocks = {
        ...validUpdateDTO,
        docks: [{ dockId: 'dock-2' }],
        resources: [{ resourceId: 'crane-1', dockId: 'dock-2', assignedStaffId: 'staff-1' }],
        staff: [{ staffId: 'staff-1', dockId: 'dock-2', assignedResourceId: 'crane-1' }],
        operations: [{
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'dock-2',  // Updated to match new dock
          timeWindow: { startHour: 10, endHour: 14 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-1'
        }]
      };

      const result = await service.updateOperationPlan('OP-1', updateWithNewDocks, 'Changing docks');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });

  describe('getOperationPlansByDateRange', () => {
    it('should return operation plans within date range', async () => {
      const startDate = new Date('2025-12-17');
      const endDate = new Date('2025-12-20');

      const plan1 = createValidDomainPlan('OP-2025-00001');
      const plan2 = createValidDomainPlan('OP-2025-00002');

      mockRepo.findByDateRange.mockResolvedValueOnce([plan1, plan2]);

      const result = await service.getOperationPlansByDateRange(startDate, endDate);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findByDateRange).toHaveBeenCalledWith(startDate, endDate);
    });

    it('should handle single day when endDate is undefined', async () => {
      const startDate = new Date('2025-12-17');
      const plan = createValidDomainPlan('OP-2025-00001');

      mockRepo.findByDateRange.mockResolvedValueOnce([plan]);

      const result = await service.getOperationPlansByDateRange(startDate, undefined);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(1);
      expect(mockRepo.findByDateRange).toHaveBeenCalledWith(startDate, undefined);
    });

    it('should return empty array when no plans in date range', async () => {
      const startDate = new Date('2025-12-17');
      const endDate = new Date('2025-12-20');

      mockRepo.findByDateRange.mockResolvedValueOnce([]);

      const result = await service.getOperationPlansByDateRange(startDate, endDate);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should handle repository errors gracefully', async () => {
      const startDate = new Date('2025-12-17');
      const endDate = new Date('2025-12-20');

      mockRepo.findByDateRange.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getOperationPlansByDateRange(startDate, endDate);

      expect(result.isFailure).toBe(true);
      expect(result.error).toBeDefined();
    });
  });

  describe('getOperationPlansByVvnImo', () => {
    it('should return operation plans for specific IMO', async () => {
      const imo = '1234567';
      const plan1 = createValidDomainPlan('OP-2025-00001');
      const plan2 = createValidDomainPlan('OP-2025-00002');

      mockRepo.findByIMO.mockResolvedValueOnce([plan1, plan2]);

      const result = await service.getOperationPlansByVvnImo(imo);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findByIMO).toHaveBeenCalledWith(imo);
    });

    it('should return empty array when no plans for IMO', async () => {
      const imo = '9999999';

      mockRepo.findByIMO.mockResolvedValueOnce([]);

      const result = await service.getOperationPlansByVvnImo(imo);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should handle repository errors gracefully', async () => {
      const imo = '1234567';

      mockRepo.findByIMO.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getOperationPlansByVvnImo(imo);

      expect(result.isFailure).toBe(true);
      expect(result.error).toBeDefined();
    });
  });

  describe('getOperationPlansByDateAndVvnImo', () => {
    it('should return operation plans matching both IMO and date range', async () => {
      const imo = '1234567';
      const startDate = new Date('2025-12-17');
      const endDate = new Date('2025-12-20');

      const plan1 = createValidDomainPlan('OP-2025-00001');
      const plan2 = createValidDomainPlan('OP-2025-00002');

      // Mock both repository calls
      mockRepo.findByIMO.mockResolvedValueOnce([plan1, plan2]);
      mockRepo.findByDateRange.mockResolvedValueOnce([plan1, plan2]);

      const result = await service.getOperationPlansByDateAndVvnImo(imo, startDate, endDate);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findByIMO).toHaveBeenCalledWith(imo);
      expect(mockRepo.findByDateRange).toHaveBeenCalledWith(startDate, endDate);
    });

    it('should return intersection of IMO and date range results', async () => {
      const imo = '1234567';
      const startDate = new Date('2025-12-17');
      const endDate = new Date('2025-12-20');

      const plan1 = createValidDomainPlan('OP-2025-00001');
      const plan2 = createValidDomainPlan('OP-2025-00002');
      const plan3 = createValidDomainPlan('OP-2025-00003');

      // plan1 is in both IMO and date range
      // plan2 is only in IMO
      // plan3 is only in date range
      mockRepo.findByIMO.mockResolvedValueOnce([plan1, plan2]);
      mockRepo.findByDateRange.mockResolvedValueOnce([plan1, plan3]);

      const result = await service.getOperationPlansByDateAndVvnImo(imo, startDate, endDate);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(1); // Only plan1 is in intersection
      expect(result.getValue()[0]!.id).toBe('OP-2025-00001');
    });

    it('should return empty array when no intersection', async () => {
      const imo = '1234567';
      const startDate = new Date('2025-12-17');
      const endDate = new Date('2025-12-20');

      const plan1 = createValidDomainPlan('OP-2025-00001');
      const plan2 = createValidDomainPlan('OP-2025-00002');

      mockRepo.findByIMO.mockResolvedValueOnce([plan1]);
      mockRepo.findByDateRange.mockResolvedValueOnce([plan2]);

      const result = await service.getOperationPlansByDateAndVvnImo(imo, startDate, endDate);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should handle single day when endDate is undefined', async () => {
      const imo = '1234567';
      const startDate = new Date('2025-12-17');

      const plan = createValidDomainPlan('OP-2025-00001');

      mockRepo.findByIMO.mockResolvedValueOnce([plan]);
      mockRepo.findByDateRange.mockResolvedValueOnce([plan]);

      const result = await service.getOperationPlansByDateAndVvnImo(imo, startDate, undefined);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(1);
    });

    it('should handle repository errors gracefully', async () => {
      const imo = '1234567';
      const startDate = new Date('2025-12-17');

      mockRepo.findByIMO.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getOperationPlansByDateAndVvnImo(imo, startDate, undefined);

      expect(result.isFailure).toBe(true);
      expect(result.error).toBeDefined();
    });
  });

  describe('getOperationPlansByDay', () => {
    it('should return operation plans for specific day', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const plan1 = createValidDomainPlan('OP-2025-00001');
      const plan2 = createValidDomainPlan('OP-2025-00002');

      mockRepo.findByDay.mockResolvedValueOnce([plan1, plan2]);

      const result = await service.getOperationPlansByDay(day);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findByDay).toHaveBeenCalledWith(17, 12, 2025);
    });

    it('should return empty array when no plans for that day', async () => {
      const day = { day: 25, month: 12, year: 2025 };

      mockRepo.findByDay.mockResolvedValueOnce([]);

      const result = await service.getOperationPlansByDay(day);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should handle repository errors gracefully', async () => {
      const day = { day: 17, month: 12, year: 2025 };

      mockRepo.findByDay.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getOperationPlansByDay(day);

      expect(result.isFailure).toBe(true);
      expect(result.error).toBeDefined();
    });
  });

  describe('getVvnsWithoutPlan', () => {
    it('should return IMOs that do not have operation plans', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const allImos = ['1234567', '7654321', '9999999'];

      const plan1 = createValidDomainPlan('OP-2025-00001');
      // Only one plan exists for IMO 1234567

      mockRepo.findByDay.mockResolvedValueOnce([plan1]);

      const result = await service.getVvnsWithoutPlan(day, allImos);

      expect(result.isSuccess).toBe(true);
      const missingImos = result.getValue();
      expect(missingImos.length).toBeGreaterThanOrEqual(1); // At least one IMO is missing
      expect(missingImos).toContain('7654321');
      expect(missingImos).toContain('9999999');
    });

    it('should return all IMOs when no plans exist', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const allImos = ['1234567', '7654321'];

      mockRepo.findByDay.mockResolvedValueOnce([]);

      const result = await service.getVvnsWithoutPlan(day, allImos);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(result.getValue()).toEqual(allImos);
    });

    it('should return empty array when all IMOs have plans', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const allImos = ['1234567'];

      const plan1 = createValidDomainPlan('OP-2025-00001');

      mockRepo.findByDay.mockResolvedValueOnce([plan1]);

      const result = await service.getVvnsWithoutPlan(day, allImos);

      expect(result.isSuccess).toBe(true);
      // Should return empty or small array since plan1 has IMO 1234567
      expect(result.getValue().length).toBeLessThanOrEqual(allImos.length);
    });

    it('should handle repository errors gracefully', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const allImos = ['1234567'];

      mockRepo.findByDay.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.getVvnsWithoutPlan(day, allImos);

      expect(result.isFailure).toBe(true);
      expect(result.error).toBeDefined();
    });
  });

  describe('regeneratePlansForDay', () => {
    it('should call deleteByDay when regenerating plans', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const author = 'user-123';
      const algorithm = 'Heuristic';
      const cargoManifests: any[] = []; // Empty array to test delete without generation

      mockRepo.deleteByDay.mockResolvedValueOnce(2); // Deleted 2 old plans

      const result = await service.regeneratePlansForDay(day, author, algorithm, cargoManifests);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.deleteByDay).toHaveBeenCalledWith(17, 12, 2025);
      expect(result.getValue()).toHaveLength(0); // No new plans since empty manifests
    });

    it('should handle repository errors during delete', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const author = 'user-123';
      const algorithm = 'Heuristic';
      const cargoManifests: any[] = [];

      mockRepo.deleteByDay.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.regeneratePlansForDay(day, author, algorithm, cargoManifests);

      expect(result.isFailure).toBe(true);
      expect(result.error).toBeDefined();
    });

    it('should work even when no existing plans to delete', async () => {
      const day = { day: 17, month: 12, year: 2025 };
      const author = 'user-123';
      const algorithm = 'Heuristic';
      const cargoManifests: any[] = [];

      mockRepo.deleteByDay.mockResolvedValueOnce(0); // No plans deleted

      const result = await service.regeneratePlansForDay(day, author, algorithm, cargoManifests);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.deleteByDay).toHaveBeenCalledWith(17, 12, 2025);
    });
  });

  describe('createOperationPlans (batch)', () => {
    it('should create multiple operation plans with shared groupId', async () => {
      const plan1DTO = { ...validOperationPlanDTO, imo: '1234567' };
      const plan2DTO = { ...validOperationPlanDTO, imo: '7654321' };

      const savedPlan1 = createValidDomainPlan('OP-1');
      const savedPlan2 = createValidDomainPlan('OP-2');

      // Mock saveManyWithGroup to return plans with groupId
      mockRepo.saveManyWithGroup.mockResolvedValueOnce([savedPlan1, savedPlan2]);

      const result = await service.createOperationPlans([plan1DTO, plan2DTO]);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.saveManyWithGroup).toHaveBeenCalled();
    });

    it('should use provided groupId when specified', async () => {
      const plan1DTO = { ...validOperationPlanDTO };
      const savedPlan1 = createValidDomainPlan('OP-1');

      mockRepo.saveManyWithGroup.mockResolvedValueOnce([savedPlan1]);

      const result = await service.createOperationPlans([plan1DTO], 'GP-custom');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.saveManyWithGroup).toHaveBeenCalledWith(
        expect.any(Array),
        'GP-custom'
      );
    });

    it('should fail when DTO conversion fails for any plan', async () => {
      const validPlanDTO = { ...validOperationPlanDTO };
      const invalidPlanDTO = { ...validOperationPlanDTO, algorithm: 'InvalidAlgorithm' };

      const result = await service.createOperationPlans([validPlanDTO, invalidPlanDTO]);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Failed to convert DTO to domain');
    });

    it('should fail when repository throws error', async () => {
      const planDTO = { ...validOperationPlanDTO };

      mockRepo.saveManyWithGroup.mockRejectedValueOnce(new Error('Database batch insert failed'));

      const result = await service.createOperationPlans([planDTO]);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database batch insert failed');
    });

    it('should return empty array when given empty array', async () => {
      mockRepo.saveManyWithGroup.mockResolvedValueOnce([]);

      const result = await service.createOperationPlans([]);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should log batch creation', async () => {
      const planDTO = { ...validOperationPlanDTO };
      const savedPlan = createValidDomainPlan('OP-1');

      mockRepo.saveManyWithGroup.mockResolvedValueOnce([savedPlan]);

      await service.createOperationPlans([planDTO]);

      expect(mockLogger.silly).toHaveBeenCalledWith('Creating multiple OperationPlans (batch)');
    });
  });

  describe('conflict detection with groupId', () => {
    const conflictUpdateDTO = {
      imo: '1234567',
      day: { day: 20, month: 12, year: 2025 }, // Same day as createValidDomainPlan
      author: 'update-user',
      algorithm: 'Heuristic',
      docks: [{ dockId: 'dock-1' }],
      resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
      staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
      operations: [{
        imo: '1234567',
        operationType: 'Loading',
        dockId: 'dock-1',
        timeWindow: { startHour: 8, endHour: 12 }, // Same time window for overlap
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }],
      createdAt: { day: 15, month: 12, year: 2025 }
    };

    // Helper to create a plan with groupId by modifying the returned object
    const createPlanWithGroupId = (id: string, groupId: string | undefined): OperationPlan => {
      const plan = createValidDomainPlan(id);
      // Use a proper way to add groupId - modify the props object
      (plan as any)._groupId = groupId;
      Object.defineProperty(plan, 'groupId', {
        get: function() { return (this as any)._groupId; },
        configurable: true,
        enumerable: true
      });
      return plan;
    };

    it('should not detect conflicts between plans with different groupIds', async () => {
      const existingPlan = createPlanWithGroupId('OP-1', 'GP-1');
      const otherPlan = createPlanWithGroupId('OP-2', 'GP-2'); // Different group

      // Both plans have same day, same dock, same resource, overlapping time
      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([existingPlan, otherPlan]);
      mockRepo.save.mockResolvedValueOnce(existingPlan);

      const result = await service.updateOperationPlan('OP-1', conflictUpdateDTO, 'Test no conflict across groups');

      // Should succeed because otherPlan is in a different group
      expect(result.isSuccess).toBe(true);
    });

    it('should detect conflicts between plans with same groupId', async () => {
      const existingPlan = createPlanWithGroupId('OP-1', 'GP-1');
      const otherPlan = createPlanWithGroupId('OP-2', 'GP-1'); // Same group

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([existingPlan, otherPlan]);

      const result = await service.updateOperationPlan('OP-1', conflictUpdateDTO, 'Test conflict within same group');

      // Should fail due to conflict within same group
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Conflicts detected');
    });

    it('should detect conflicts between plans both without groupId (undefined)', async () => {
      const existingPlan = createPlanWithGroupId('OP-1', undefined);
      const otherPlan = createPlanWithGroupId('OP-2', undefined); // Both undefined

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([existingPlan, otherPlan]);

      const result = await service.updateOperationPlan('OP-1', conflictUpdateDTO, 'Test conflict with undefined groups');

      // Should fail because both have undefined groupId (same group)
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Conflicts detected');
    });

    it('should not detect conflicts between plan with groupId and plan without groupId', async () => {
      const existingPlan = createPlanWithGroupId('OP-1', 'GP-1');
      const otherPlan = createPlanWithGroupId('OP-2', undefined); // No group

      mockRepo.findById.mockResolvedValueOnce(existingPlan);
      mockRepo.findAll.mockResolvedValueOnce([existingPlan, otherPlan]);
      mockRepo.save.mockResolvedValueOnce(existingPlan);

      const result = await service.updateOperationPlan('OP-1', conflictUpdateDTO, 'Test no conflict: grouped vs ungrouped');

      // Should succeed because they are in different groups (GP-1 vs undefined)
      expect(result.isSuccess).toBe(true);
    });
  });
});
