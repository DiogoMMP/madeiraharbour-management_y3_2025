import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type IComplementaryTaskRecordService from '../../../services/IServices/IComplementaryTaskRecordService.js';
import ComplementaryTaskRecordService from '../../../services/ComplementaryTaskRecordService.js';
import { Result } from '../../../core/logic/Result.js';
import { ComplementaryTaskRecord } from '../../../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';
import { TaskStartTime } from '../../../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../../../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';
import { TaskExecutionMode } from '../../../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js';

// helper to produce future ISO strings
const futureISO = (minutesFromNow: number) => new Date(Date.now() + minutesFromNow * 60 * 1000).toISOString();

describe('ComplementaryTaskRecordService', () => {
  let service: IComplementaryTaskRecordService;
  let mockRepo: any;
  let mockLogger: any;

  const makeDomainTask = () => {
    const start = TaskStartTime.create(new Date(Date.now() + 60 * 60 * 1000)).getValue(); // +1h
    const end = TaskEndTime.create(new Date(Date.now() + 2 * 60 * 60 * 1000)).getValue(); // +2h
    const mode = TaskExecutionMode.create('Parallel').getValue();

    return ComplementaryTaskRecord.create({
      taskCategoryId: 'CTC001',
      vveId: 'VVE001',
      createdBy: 'user123',
      assignedStaff: ['staff1', 'staff2'],
      startTime: start,
      endTime: end,
      executionMode: mode,
      notes: 'Test task'
    }).getValue();
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn(),
      findById: jest.fn(),
      findAll: jest.fn(),
      findByStatus: jest.fn(),
      findByVVE: jest.fn(),
      findByCategory: jest.fn(),
      findActiveBlockingTasks: jest.fn(),
      findActiveBlockingTasksByVVE: jest.fn(),
      exists: jest.fn(),
      delete: jest.fn()
    };

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      silly: jest.fn()
    };

    service = new ComplementaryTaskRecordService(mockRepo, mockLogger);
  });

  describe('createTask', () => {
    const validDTO = {
      taskCategoryId: 'CTC001',
      vveId: 'VVE001',
      createdBy: 'user123',
      assignedStaff: ['staff1', 'staff2'],
      startTime: futureISO(60),
      endTime: futureISO(120),
      executionMode: 'Parallel' as const,
      notes: 'Test task'
    };

    it('should create a task successfully', async () => {
      const domain = makeDomainTask();
      mockRepo.save.mockResolvedValueOnce(domain);

      const result = await service.createTask(validDTO as any);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
      const dto = result.getValue();
      expect(dto).toHaveProperty('taskRecordId');
      expect(dto.taskCategoryId).toBe('CTC001');
      expect(dto.vveId).toBe('VVE001');
    });

    it('should fail with missing required fields', async () => {
      const invalidDTO = { ...validDTO } as any;
      delete invalidDTO.taskCategoryId;

      const result = await service.createTask(invalidDTO);

      expect(result.isFailure).toBe(true);
    });

    it('should fail if assignedStaff is empty', async () => {
      const invalidDTO = { ...validDTO, assignedStaff: [] };

      const result = await service.createTask(invalidDTO as any);

      expect(result.isFailure).toBe(true);
    });

    it('should fail if endTime is before startTime', async () => {
      const invalidDTO = {
        ...validDTO,
        startTime: futureISO(120),
        endTime: futureISO(60)
      };

      const result = await service.createTask(invalidDTO as any);

      expect(result.isFailure).toBe(true);
    });

    it('should fail when executionMode is invalid', async () => {
      const invalidDTO = { ...validDTO, executionMode: 'InvalidMode' as any };
      const result = await service.createTask(invalidDTO);
      expect(result.isFailure).toBe(true);
    });
  });

  describe('getTaskById', () => {
    it('should return a task by id', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValue(domain);

      const result = await service.getTaskById('TR-2026-00001');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.findById).toHaveBeenCalledWith('TR-2026-00001');
    });

    it('should fail if task not found', async () => {
      mockRepo.findById.mockResolvedValue(null);

      const result = await service.getTaskById('TR-2026-99999');

      expect(result.isFailure).toBe(true);
    });
  });

  describe('getAllTasks', () => {
    it('should return all tasks', async () => {
      const t1 = makeDomainTask();
      const t2 = makeDomainTask();
      mockRepo.findAll.mockResolvedValue([t1, t2]);

      const result = await service.getAllTasks();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
    });

    it('should return empty array if no tasks', async () => {
      mockRepo.findAll.mockResolvedValue([]);

      const result = await service.getAllTasks();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });
  });

  describe('updateTask', () => {
    it('should update task successfully (notes/staff)', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValue(domain);
      mockRepo.save.mockResolvedValue(domain);

      const updateDTO = {
        assignedStaff: ['newStaff'],
        notes: 'Updated'
      };

      const result = await service.updateTask('TR-2026-00001', updateDTO as any);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalledWith(domain);
    });

    it('should fail if task not found', async () => {
      mockRepo.findById.mockResolvedValue(null);

      const result = await service.updateTask('TR-2026-99999', {} as any);

      expect(result.isFailure).toBe(true);
    });
  });

  describe('cancelTask', () => {
    it('should cancel task successfully', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValue(domain);
      mockRepo.save.mockResolvedValue(domain);

      const result = await service.cancelTask('TR-2026-00001');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should fail if task not found', async () => {
      mockRepo.findById.mockResolvedValue(null);

      const result = await service.cancelTask('TR-2026-99999');

      expect(result.isFailure).toBe(true);
    });
  });

  describe('deleteTask', () => {
    it('should delete task successfully when exists', async () => {
      mockRepo.exists.mockResolvedValue(true);
      mockRepo.delete.mockResolvedValue(true);

      const result = await service.deleteTask('TR-2026-00001');

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.delete).toHaveBeenCalledWith('TR-2026-00001');
    });

    it('should fail if task does not exist', async () => {
      mockRepo.exists.mockResolvedValue(false);

      const result = await service.deleteTask('TR-2026-99999');

      expect(result.isFailure).toBe(true);
      expect(mockRepo.delete).not.toHaveBeenCalled();
    });

    it('should fail if delete returns false', async () => {
      mockRepo.exists.mockResolvedValue(true);
      mockRepo.delete.mockResolvedValue(false);

      const result = await service.deleteTask('TR-2026-00001');

      expect(result.isFailure).toBe(true);
    });
  });

  describe('getActiveBlockingTasks', () => {
    it('should return active blocking tasks', async () => {
      const t1 = makeDomainTask();
      const t2 = makeDomainTask();
      mockRepo.findActiveBlockingTasks.mockResolvedValue([t1, t2]);

      const result = await service.getActiveBlockingTasks();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
    });
  });
});
