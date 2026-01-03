import { describe, it, expect } from '@jest/globals';
import { TaskExecutionMode } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskExecutionMode.js';

describe('TaskExecutionMode', () => {
  describe('create', () => {
    it('should create Parallel execution mode', () => {
      const result = TaskExecutionMode.create('Parallel');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('Parallel');
    });

    it('should create Blocking execution mode', () => {
      const result = TaskExecutionMode.create('Blocking');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('Blocking');
    });

    it('should reject invalid execution mode', () => {
      const result = TaskExecutionMode.create('InvalidMode');
      expect(result.isFailure).toBe(true);
    });

    it('should reject null or undefined', () => {
      const resultNull = TaskExecutionMode.create(null as any);
      const resultUndefined = TaskExecutionMode.create(undefined as any);
      expect(resultNull.isFailure).toBe(true);
      expect(resultUndefined.isFailure).toBe(true);
    });

    it('should reject empty string', () => {
      const result = TaskExecutionMode.create('');
      expect(result.isFailure).toBe(true);
    });
  });

  describe('isParallel', () => {
    it('should return true for Parallel mode', () => {
      const mode = TaskExecutionMode.create('Parallel').getValue();
      expect(mode.isParallel()).toBe(true);
      expect(mode.isBlocking()).toBe(false);
    });
  });

  describe('isBlocking', () => {
    it('should return true for Blocking mode', () => {
      const mode = TaskExecutionMode.create('Blocking').getValue();
      expect(mode.isBlocking()).toBe(true);
      expect(mode.isParallel()).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return the mode string', () => {
      const modeParallel = TaskExecutionMode.create('Parallel').getValue();
      const modeBlocking = TaskExecutionMode.create('Blocking').getValue();
      expect(modeParallel.toString()).toBe('Parallel');
      expect(modeBlocking.toString()).toBe('Blocking');
    });
  });

});

