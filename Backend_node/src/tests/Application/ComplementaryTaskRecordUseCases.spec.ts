import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import ComplementaryTaskRecordService from '../../services/ComplementaryTaskRecordService.js';
import type IComplementaryTaskRecordRepo from '../../services/IRepos/IComplementaryTaskRecordRepo.js';
import { ComplementaryTaskRecord } from '../../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';
import { TaskStartTime } from '../../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';
import { TaskExecutionMode } from '../../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js';
import { Result } from '../../core/logic/Result.js';

// helper to produce future dates for tests
const futureDate = (days = 1, hours = 0, minutes = 0) => {
  const now = Date.now();
  const ms = ((days * 24 + hours) * 60 + minutes) * 60000;
  return new Date(now + ms);
};

describe('ComplementaryTaskRecord Application Use Cases (mocked)', () => {
  let mockRepo: jest.Mocked<IComplementaryTaskRecordRepo>;
  let service: ComplementaryTaskRecordService;
  let logger: any;

  const makeDomainTask = (overrides?: Partial<any>) => {
    const start = TaskStartTime.create(futureDate(1, 1)).getValue();
    const end = TaskEndTime.create(futureDate(1, 3)).getValue();
    const mode = TaskExecutionMode.create('Parallel').getValue();

    return ComplementaryTaskRecord.create({
      taskCategoryId: 'CTC001',
      vveId: 'VVE001',
      createdBy: 'user-123',
      assignedStaff: ['staff-001'],
      startTime: start,
      endTime: end,
      executionMode: mode,
      notes: 'notes',
      ...(overrides || {})
    }).getValue();
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn<any>(),
      exists: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
      findByVVE: jest.fn<any>(),
      findByCategory: jest.fn<any>(),
      findByStatus: jest.fn<any>(),
      findActiveBlockingTasks: jest.fn<any>(),
      findActiveBlockingTasksByVVE: jest.fn<any>(),
      delete: jest.fn<any>(),
    } as unknown as jest.Mocked<IComplementaryTaskRecordRepo>;

    logger = { silly: jest.fn(), debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };

    service = new ComplementaryTaskRecordService(mockRepo, logger);
  });

  describe('UC1: Create Task', () => {
    it('creates a task and returns DTO', async () => {
      const start = futureDate(1, 1).toISOString();
      const end = futureDate(1, 3).toISOString();

      const dto: any = {
        taskCategoryId: 'CTC001',
        vveId: 'VVE001',
        createdBy: 'user-123',
        assignedStaff: ['staff-001', 'staff-002'],
        startTime: start,
        endTime: end,
        executionMode: 'Parallel',
        notes: 'Routine inspection'
      };

      const domain = makeDomainTask();
      (domain as any).props = (domain as any).props; // keep TS quiet if needed

      mockRepo.save.mockResolvedValueOnce(domain);

      const res = await service.createTask(dto);
      expect(res.isSuccess).toBe(true);

      const out = res.getValue();
      expect(out).toHaveProperty('taskRecordId');
      expect(out.taskCategoryId).toBe(dto.taskCategoryId);
      expect(out.vveId).toBe(dto.vveId);
    });

    it('fails when required field is missing', async () => {
      const dto: any = {
        taskCategoryId: '',
        vveId: 'VVE001',
        createdBy: 'user-123',
        assignedStaff: ['staff-001'],
        startTime: futureDate(1, 1).toISOString(),
        endTime: futureDate(1, 2).toISOString(),
        executionMode: 'Parallel'
      };

      const res = await service.createTask(dto);
      expect(res.isFailure).toBe(true);
      expect(res.error).toContain('Task Category ID is required');
    });

    it('fails when executionMode is invalid', async () => {
      const dto: any = {
        taskCategoryId: 'CTC001',
        vveId: 'VVE001',
        createdBy: 'user-123',
        assignedStaff: ['staff-001'],
        startTime: futureDate(1, 1).toISOString(),
        endTime: futureDate(1, 2).toISOString(),
        executionMode: 'InvalidMode'
      };

      const res = await service.createTask(dto);
      expect(res.isFailure).toBe(true);
      expect(res.error).toContain('Execution mode');
    });
  });

  describe('UC2: Get Task by ID', () => {
    it('returns failure when id is missing', async () => {
      const res = await service.getTaskById('');
      expect(res.isFailure).toBe(true);
    });

    it('returns failure when not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);
      const res = await service.getTaskById('TR-404');
      expect(res.isFailure).toBe(true);
      expect(res.error).toContain('Task not found');
    });

    it('returns DTO when found', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValueOnce(domain);
      const res = await service.getTaskById('TR-2026-00001');
      expect(res.isSuccess).toBe(true);
      expect(res.getValue()).toHaveProperty('taskRecordId');
    });
  });

  describe('UC3: List/Filter Tasks', () => {
    it('lists all tasks', async () => {
      const domain = makeDomainTask();
      mockRepo.findAll.mockResolvedValueOnce([domain]);
      const res = await service.getAllTasks();
      expect(res.isSuccess).toBe(true);
      expect(res.getValue()).toHaveLength(1);
    });

    it('filters by VVE', async () => {
      const domain = makeDomainTask();
      mockRepo.findByVVE.mockResolvedValueOnce([domain]);
      const res = await service.getTasksByVVE('VVE001');
      expect(res.isSuccess).toBe(true);
      expect(res.getValue().length).toBeGreaterThanOrEqual(1);
    });

    it('filters by Category', async () => {
      const domain = makeDomainTask();
      mockRepo.findByCategory.mockResolvedValueOnce([domain]);
      const res = await service.getTasksByCategory('CTC001');
      expect(res.isSuccess).toBe(true);
    });

    it('filters by Status (valid)', async () => {
      const domain = makeDomainTask();
      mockRepo.findByStatus.mockResolvedValueOnce([domain]);
      const res = await service.getTasksByStatus('Scheduled');
      expect(res.isSuccess).toBe(true);
    });

    it('filters by Status (invalid) should fail', async () => {
      const res = await service.getTasksByStatus('BadStatus');
      expect(res.isFailure).toBe(true);
    });
  });

  describe('UC4: Update Task', () => {
    it('fails when task does not exist', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);
      const res = await service.updateTask('TR-404', { notes: 'x' } as any);
      expect(res.isFailure).toBe(true);
    });

    it('updates staff/notes and persists via repo.save', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValueOnce(domain);
      mockRepo.save.mockResolvedValueOnce(domain);

      const res = await service.updateTask('TR-2026-00001', {
        assignedStaff: ['staff-009'],
        notes: 'updated'
      } as any);

      expect(res.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });

  describe('UC5: Update Task Status / Cancel', () => {
    it('fails to complete when endTime missing', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValueOnce(domain);

      const res = await service.updateTaskStatus('TR-2026-00001', { status: 'Completed' } as any);
      expect(res.isFailure).toBe(true);
      expect(res.error).toContain('End time is required');
    });

    it('completes when endTime provided and saves', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValueOnce(domain);
      mockRepo.save.mockResolvedValueOnce(domain);

      const res = await service.updateTaskStatus('TR-2026-00001', {
        status: 'Completed',
        endTime: futureDate(1, 4).toISOString()
      } as any);

      expect(res.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('cancel uses updateTaskStatus and saves', async () => {
      const domain = makeDomainTask();
      mockRepo.findById.mockResolvedValueOnce(domain);
      mockRepo.save.mockResolvedValueOnce(domain);

      const res = await service.cancelTask('TR-2026-00001');
      expect(res.isSuccess).toBe(true);
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });

  describe('UC6: Active Blocking Tasks', () => {
    it('gets active blocking tasks', async () => {
      const domain = makeDomainTask({ executionMode: TaskExecutionMode.create('Blocking').getValue() });
      mockRepo.findActiveBlockingTasks.mockResolvedValueOnce([domain]);
      const res = await service.getActiveBlockingTasks();
      expect(res.isSuccess).toBe(true);
      expect(res.getValue().length).toBeGreaterThanOrEqual(1);
    });

    it('gets active blocking tasks by VVE', async () => {
      const domain = makeDomainTask({ executionMode: TaskExecutionMode.create('Blocking').getValue() });
      mockRepo.findActiveBlockingTasksByVVE.mockResolvedValueOnce([domain]);
      const res = await service.getActiveBlockingTasksByVVE('VVE001');
      expect(res.isSuccess).toBe(true);
    });
  });

  describe('UC7: Delete Task', () => {
    it('fails when not found', async () => {
      mockRepo.exists.mockResolvedValueOnce(false);
      const res = await service.deleteTask('TR-404');
      expect(res.isFailure).toBe(true);
    });

    it('deletes when exists and repo.delete succeeds', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      mockRepo.delete.mockResolvedValueOnce(true);

      const res = await service.deleteTask('TR-2026-00001');
      expect(res.isSuccess).toBe(true);
    });

    it('fails when repo.delete returns false', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      mockRepo.delete.mockResolvedValueOnce(false);

      const res = await service.deleteTask('TR-2026-00001');
      expect(res.isFailure).toBe(true);
    });
  });
});
