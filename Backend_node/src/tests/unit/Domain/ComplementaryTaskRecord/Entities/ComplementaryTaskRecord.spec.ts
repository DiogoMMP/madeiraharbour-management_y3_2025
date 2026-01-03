import { describe, it, expect, beforeEach } from '@jest/globals';
import { ComplementaryTaskRecord } from '../../../../../domain/ComplementaryTaskRecord/Entities/ComplementaryTaskRecord.js';
import { TaskStatus } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskStatus.js';
import { TaskExecutionMode } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js';
import { TaskStartTime } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';

// Tests organized by entity method
describe('ComplementaryTaskRecord - methods', () => {
  const baseMs = Date.now() + 24 * 60 * 60 * 1000; // 24h in future
  let validProps: any;

  beforeEach(() => {
    validProps = {
      taskCategoryId: 'CTC001',
      vveId: 'VVE001',
      createdBy: 'user1',
      assignedStaff: ['staff1'],
      startTime: TaskStartTime.create(new Date(baseMs)).getValue(),
      endTime: TaskEndTime.create(new Date(baseMs + 2 * 60 * 60 * 1000)).getValue(), // +2h
      executionMode: TaskExecutionMode.create('Parallel').getValue(),
      createdAt: new Date(),
      updatedAt: new Date()
    };
  });

  describe('create', () => {
    it('succeeds with valid props', () => {
      const res = ComplementaryTaskRecord.create(validProps);
      expect(res.isSuccess).toBe(true);
    });

    it('fails when required prop missing', () => {
      delete validProps.taskCategoryId;
      const res = ComplementaryTaskRecord.create(validProps);
      expect(res.isFailure).toBe(true);
    });
  });

  describe('start', () => {
    it('fails when task is already InProgress (default state)', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      expect(task.status.isInProgress()).toBe(true);

      const r = task.start();
      expect(r.isFailure).toBe(true);
      expect(task.status.isInProgress()).toBe(true);
    });
  });

  describe('complete', () => {
    it('completes when endTime is after startTime', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const newEnd = TaskEndTime.create(new Date(baseMs + 3 * 60 * 60 * 1000)).getValue(); // +3h
      const r = task.complete(newEnd);
      expect(r.isSuccess).toBe(true);
      expect(task.status.isCompleted()).toBe(true);
    });

    it('fails when endTime is not after startTime', () => {
      // Need a future endTime that is still before startTime (TaskEndTime requires future)
      const startMs = baseMs + 2 * 60 * 60 * 1000; // +2h
      validProps.startTime = TaskStartTime.create(new Date(startMs)).getValue();
      validProps.endTime = TaskEndTime.create(new Date(startMs + 60 * 60 * 1000)).getValue(); // +1h after start (valid for create)
      const task = ComplementaryTaskRecord.create(validProps).getValue();

      const badEnd = TaskEndTime.create(new Date(startMs - 60 * 60 * 1000)).getValue(); // +1h before start, still future
      const r = task.complete(badEnd);
      expect(r.isFailure).toBe(true);
    });
  });

  describe('cancel', () => {
    it('sets status to Cancelled', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const r = task.cancel();
      expect(r.isSuccess).toBe(true);
      expect(task.status.isCancelled()).toBe(true);
    });
  });

  describe('updateAssignedStaff', () => {
    it('succeeds with non-empty array', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const r = task.updateAssignedStaff(['a', 'b']);
      expect(r.isSuccess).toBe(true);
      expect(task.assignedStaff).toEqual(['a', 'b']);
    });

    it('fails with empty array', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const r = task.updateAssignedStaff([]);
      expect(r.isFailure).toBe(true);
    });
  });

  describe('updateNotes', () => {
    it('updates notes', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const r = task.updateNotes('notes');
      expect(r.isSuccess).toBe(true);
      expect(task.notes).toBe('notes');
    });
  });

  describe('updateStartTime', () => {
    it('succeeds when new start is before current end', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const newStart = TaskStartTime.create(new Date(baseMs + 30 * 60 * 1000)).getValue(); // +30m
      const r = task.updateStartTime(newStart);
      expect(r.isSuccess).toBe(true);
      expect(task.startTime).toEqual(newStart);
    });

    it('fails when new start is after or equal to end', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const badStart = TaskStartTime.create(new Date(baseMs + 3 * 60 * 60 * 1000)).getValue(); // +3h > end
      const r = task.updateStartTime(badStart);
      expect(r.isFailure).toBe(true);
    });
  });

  describe('updateEndTime', () => {
    it('succeeds when new end is after current start', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      const newEnd = TaskEndTime.create(new Date(baseMs + 4 * 60 * 60 * 1000)).getValue(); // +4h
      const r = task.updateEndTime(newEnd);
      expect(r.isSuccess).toBe(true);
      expect(task.endTime).toEqual(newEnd);
    });

    it('fails when new end is before or equal to start', () => {
      // Create task with a startTime further in the future so we can create a future end before it
      const startMs = baseMs + 2 * 60 * 60 * 1000; // +2h
      validProps.startTime = TaskStartTime.create(new Date(startMs)).getValue();
      validProps.endTime = TaskEndTime.create(new Date(startMs + 60 * 60 * 1000)).getValue(); // +1h after start (valid)
      const task = ComplementaryTaskRecord.create(validProps).getValue();

      const badEnd = TaskEndTime.create(new Date(startMs - 60 * 60 * 1000)).getValue(); // before start, still future
      const r = task.updateEndTime(badEnd);
      expect(r.isFailure).toBe(true);
    });
  });

  describe('getDurationMinutes', () => {
    it('returns minutes between start and end', () => {
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      expect(task.getDurationMinutes()).toBe(120);
    });
  });

  describe('blocksCargoOperations', () => {
    it('returns true for Blocking + InProgress', () => {
      validProps.executionMode = TaskExecutionMode.create('Blocking').getValue();
      validProps.status = TaskStatus.create('InProgress').getValue();
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      expect(task.blocksCargoOperations()).toBe(true);
    });

    it('returns false for Parallel', () => {
      validProps.executionMode = TaskExecutionMode.create('Parallel').getValue();
      validProps.status = TaskStatus.create('InProgress').getValue();
      const task = ComplementaryTaskRecord.create(validProps).getValue();
      expect(task.blocksCargoOperations()).toBe(false);
    });
  });

});
