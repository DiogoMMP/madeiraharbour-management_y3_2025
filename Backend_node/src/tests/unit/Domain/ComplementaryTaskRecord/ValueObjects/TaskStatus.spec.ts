import { describe, it, expect } from '@jest/globals';
import { TaskStatus } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskStatus.js';

describe('TaskStatus', () => {
  describe('create', () => {
    it('should create InProgress status', () => {
      const result = TaskStatus.create('InProgress');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('InProgress');
    });

    it('should create Completed status', () => {
      const result = TaskStatus.create('Completed');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('Completed');
    });

    it('should create Cancelled status', () => {
      const result = TaskStatus.create('Cancelled');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('Cancelled');
    });

    it('should reject invalid status', () => {
      const result = TaskStatus.create('InvalidStatus');
      expect(result.isFailure).toBe(true);
    });

    it('should reject null or undefined', () => {
      const resultNull = TaskStatus.create(null as any);
      const resultUndefined = TaskStatus.create(undefined as any);
      expect(resultNull.isFailure).toBe(true);
      expect(resultUndefined.isFailure).toBe(true);
    });
  });

  describe('isInProgress', () => {
    it('should return true for InProgress status', () => {
      const status = TaskStatus.create('InProgress').getValue();
      expect(status.isInProgress()).toBe(true);
      expect(status.isCompleted()).toBe(false);
      expect(status.isCancelled()).toBe(false);
    });
  });

  describe('isCompleted', () => {
    it('should return true for Completed status', () => {
      const status = TaskStatus.create('Completed').getValue();
      expect(status.isCompleted()).toBe(true);
      expect(status.isInProgress()).toBe(false);
      expect(status.isCancelled()).toBe(false);
    });
  });

  describe('isCancelled', () => {
    it('should return true for Cancelled status', () => {
      const status = TaskStatus.create('Cancelled').getValue();
      expect(status.isCancelled()).toBe(true);
      expect(status.isInProgress()).toBe(false);
      expect(status.isCompleted()).toBe(false);
    });
  });

  describe('canTransitionTo', () => {
    it('should allow InProgress -> Completed transition', () => {
      const statusFrom = TaskStatus.create('InProgress').getValue();
      const statusTo = TaskStatus.create('Completed').getValue();
      expect(statusFrom.canTransitionTo(statusTo)).toBe(true);
    });

    it('should allow InProgress -> Cancelled transition', () => {
      const statusFrom = TaskStatus.create('InProgress').getValue();
      const statusTo = TaskStatus.create('Cancelled').getValue();
      expect(statusFrom.canTransitionTo(statusTo)).toBe(true);
    });

    it('should allow Completed -> Cancelled transition', () => {
      const statusFrom = TaskStatus.create('Completed').getValue();
      const statusTo = TaskStatus.create('Cancelled').getValue();
      expect(statusFrom.canTransitionTo(statusTo)).toBe(true);
    });

    it('should reject Completed -> InProgress transition', () => {
      const statusFrom = TaskStatus.create('Completed').getValue();
      const statusTo = TaskStatus.create('InProgress').getValue();
      expect(statusFrom.canTransitionTo(statusTo)).toBe(false);
    });

    it('should reject Cancelled -> any transition', () => {
      const statusFrom = TaskStatus.create('Cancelled').getValue();
      const statusToInProgress = TaskStatus.create('InProgress').getValue();
      const statusToCompleted = TaskStatus.create('Completed').getValue();
      expect(statusFrom.canTransitionTo(statusToInProgress)).toBe(false);
      expect(statusFrom.canTransitionTo(statusToCompleted)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return the status string', () => {
      const status = TaskStatus.create('InProgress').getValue();
      expect(status.toString()).toBe('InProgress');
    });
  });
});

