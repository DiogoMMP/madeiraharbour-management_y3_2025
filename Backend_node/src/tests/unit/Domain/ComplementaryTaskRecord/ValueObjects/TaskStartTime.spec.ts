import { describe, it, expect } from '@jest/globals';
import { TaskStartTime } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';
import { TaskEndTime } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';

describe('TaskStartTime', () => {
  // base future timestamp (24h from now)
  const baseTimeMs = Date.now() + 24 * 60 * 60 * 1000;

  describe('create', () => {
    it('should create a valid TaskStartTime from Date object', () => {
      const date = new Date(baseTimeMs);
      const result = TaskStartTime.create(date);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toEqual(date);
    });

    it('should create a valid TaskStartTime from ISO string', () => {
      const dateString = new Date(baseTimeMs).toISOString();
      const result = TaskStartTime.create(dateString);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toEqual(new Date(dateString));
    });

    it('should reject null value', () => {
      const result = TaskStartTime.create(null as any);
      expect(result.isFailure).toBe(true);
    });

    it('should reject undefined value', () => {
      const result = TaskStartTime.create(undefined as any);
      expect(result.isFailure).toBe(true);
    });

    it('should reject invalid date string', () => {
      const result = TaskStartTime.create('invalid-date');
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid date');
    });

    it('should reject invalid Date object', () => {
      const invalidDate = new Date('invalid');
      const result = TaskStartTime.create(invalidDate);
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid date');
    });

    it('should handle various valid date formats', () => {
      const validDates = [
        new Date(baseTimeMs).toISOString(),
        new Date(baseTimeMs).toISOString().replace('.000Z', '.123Z'),
        new Date(baseTimeMs)
      ];

      validDates.forEach(date => {
        const result = TaskStartTime.create(date as any);
        expect(result.isSuccess).toBe(true);
      });
    });
  });

  describe('toISOString', () => {
    it('should return ISO string representation', () => {
      const dateString = new Date(baseTimeMs).toISOString();
      const startTime = TaskStartTime.create(dateString).getValue();

      expect(startTime.toISOString()).toBe(dateString);
    });

    it('should handle dates with milliseconds', () => {
      const date = new Date(baseTimeMs + 123);
      const startTime = TaskStartTime.create(date).getValue();

      expect(startTime.toISOString()).toBe(date.toISOString());
    });
  });

  describe('isBefore', () => {
    it('should return true when start time is before another start time', () => {
      const earlierTime = TaskStartTime.create(new Date(baseTimeMs + 1 * 60 * 60 * 1000)).getValue();
      const laterTime = TaskStartTime.create(new Date(baseTimeMs + 2 * 60 * 60 * 1000)).getValue();

      expect(earlierTime.isBefore(laterTime)).toBe(true);
    });

    it('should return false when start times are equal', () => {
      const time1 = TaskStartTime.create(new Date(baseTimeMs + 3 * 60 * 60 * 1000)).getValue();
      const time2 = TaskStartTime.create(new Date(baseTimeMs + 3 * 60 * 60 * 1000)).getValue();

      expect(time1.isBefore(time2)).toBe(false);
    });

    it('should return true when start time is before end time', () => {
      const startTime = TaskStartTime.create(new Date(baseTimeMs + 4 * 60 * 60 * 1000)).getValue();
      const endTime = TaskEndTime.create(new Date(baseTimeMs + 5 * 60 * 60 * 1000)).getValue();

      expect(startTime.isBefore(endTime)).toBe(true);
    });

    it('should compare times with millisecond precision', () => {
      const time1 = TaskStartTime.create(new Date(baseTimeMs + 6 * 60 * 60 * 1000)).getValue();
      const time2 = TaskStartTime.create(new Date(baseTimeMs + 6 * 60 * 60 * 1000 + 1)).getValue();

      expect(time1.isBefore(time2)).toBe(true);
    });
  });

  describe('isAfter', () => {
    it('should return true when start time is after another start time', () => {
      const earlierTime = TaskStartTime.create(new Date(baseTimeMs + 7 * 60 * 60 * 1000)).getValue();
      const laterTime = TaskStartTime.create(new Date(baseTimeMs + 8 * 60 * 60 * 1000)).getValue();

      expect(laterTime.isAfter(earlierTime)).toBe(true);
    });

    it('should return false when start times are equal', () => {
      const time1 = TaskStartTime.create(new Date(baseTimeMs + 9 * 60 * 60 * 1000)).getValue();
      const time2 = TaskStartTime.create(new Date(baseTimeMs + 9 * 60 * 60 * 1000)).getValue();

      expect(time1.isAfter(time2)).toBe(false);
    });

    it('should return true when start time is after end time', () => {
      const startTime = TaskStartTime.create(new Date(baseTimeMs + 10 * 60 * 60 * 1000)).getValue();
      const endTime = TaskEndTime.create(new Date(baseTimeMs + 9 * 60 * 60 * 1000)).getValue();

      expect(startTime.isAfter(endTime)).toBe(true);
    });

    it('should compare times across different days', () => {
      const time1 = TaskStartTime.create(new Date(baseTimeMs + 23 * 60 * 60 * 1000)).getValue();
      const time2 = TaskStartTime.create(new Date(baseTimeMs + 25 * 60 * 60 * 1000)).getValue();

      expect(time2.isAfter(time1)).toBe(true);
    });
  });

  describe('value getter', () => {
    it('should return the underlying Date object', () => {
      const date = new Date(baseTimeMs);
      const startTime = TaskStartTime.create(date).getValue();

      expect(startTime.value).toEqual(date);
      expect(startTime.value instanceof Date).toBe(true);
    });
  });

});
