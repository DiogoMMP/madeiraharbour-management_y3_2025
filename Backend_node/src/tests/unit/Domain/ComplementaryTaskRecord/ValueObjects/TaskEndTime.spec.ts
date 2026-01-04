import { describe, it, expect } from '@jest/globals';
import { TaskEndTime } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskEndTime.js';
import { TaskStartTime } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskStartTime.js';

describe('TaskEndTime', () => {
  // base future timestamp (24h from now)
  const baseTimeMs = Date.now() + 24 * 60 * 60 * 1000;

  describe('create', () => {
    it('should create a valid TaskEndTime from Date object', () => {
      const date = new Date(baseTimeMs + 2 * 60 * 60 * 1000);
      const result = TaskEndTime.create(date);
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toEqual(date);
    });

    it('should create a valid TaskEndTime from ISO string', () => {
      const dateString = new Date(baseTimeMs + 2 * 60 * 60 * 1000).toISOString();
      const result = TaskEndTime.create(dateString);
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toEqual(new Date(dateString));
    });

    it('should reject null value', () => {
      const result = TaskEndTime.create(null as any);
      expect(result.isFailure).toBe(true);
    });

    it('should reject undefined value', () => {
      const result = TaskEndTime.create(undefined as any);
      expect(result.isFailure).toBe(true);
    });

    it('should reject invalid date string', () => {
      const result = TaskEndTime.create('invalid-date');
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid date');
    });

    it('should reject invalid Date object', () => {
      const invalidDate = new Date('invalid');
      const result = TaskEndTime.create(invalidDate);
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid date');
    });

    it('should handle various valid date formats', () => {
      const validDates = [
        new Date(baseTimeMs + 2 * 60 * 60 * 1000).toISOString(),
        new Date(baseTimeMs + 2 * 60 * 60 * 1000).toISOString().replace('.000Z', '.000Z'),
        new Date(baseTimeMs + 2 * 60 * 60 * 1000)
      ];

      validDates.forEach(date => {
        const result = TaskEndTime.create(date as any);
        expect(result.isSuccess).toBe(true);
      });
    });
  });

  describe('toISOString', () => {
    it('should return ISO string representation', () => {
      const dateString = new Date(baseTimeMs + 2 * 60 * 60 * 1000).toISOString();
      const endTime = TaskEndTime.create(dateString).getValue();
      
      expect(endTime.toISOString()).toBe(dateString);
    });
  });

  describe('isBefore', () => {
    it('should return true when end time is before another end time', () => {
      const earlierTime = TaskEndTime.create(new Date(baseTimeMs + 2 * 60 * 60 * 1000)).getValue();
      const laterTime = TaskEndTime.create(new Date(baseTimeMs + 4 * 60 * 60 * 1000)).getValue();
      
      expect(earlierTime.isBefore(laterTime)).toBe(true);
    });

    it('should return false when end times are equal', () => {
      const time1 = TaskEndTime.create(new Date(baseTimeMs + 5 * 60 * 60 * 1000)).getValue();
      const time2 = TaskEndTime.create(new Date(baseTimeMs + 5 * 60 * 60 * 1000)).getValue();
      
      expect(time1.isBefore(time2)).toBe(false);
    });
  });

  describe('isAfter', () => {
    it('should return true when end time is after another end time', () => {
      const earlierTime = TaskEndTime.create(new Date(baseTimeMs + 2 * 60 * 60 * 1000)).getValue();
      const laterTime = TaskEndTime.create(new Date(baseTimeMs + 4 * 60 * 60 * 1000)).getValue();
      
      expect(laterTime.isAfter(earlierTime)).toBe(true);
    });

    it('should return false when end times are equal', () => {
      const time1 = TaskEndTime.create(new Date(baseTimeMs + 6 * 60 * 60 * 1000)).getValue();
      const time2 = TaskEndTime.create(new Date(baseTimeMs + 6 * 60 * 60 * 1000)).getValue();
      
      expect(time1.isAfter(time2)).toBe(false);
    });

    it('should return true when end time is after start time', () => {
      const startTime = TaskStartTime.create(new Date(baseTimeMs + 1 * 60 * 60 * 1000)).getValue();
      const endTime = TaskEndTime.create(new Date(baseTimeMs + 2 * 60 * 60 * 1000)).getValue();
      
      expect(endTime.isAfter(startTime)).toBe(true);
    });

    it('should return false when end time is before start time', () => {
      const startTime = TaskStartTime.create(new Date(baseTimeMs + 3 * 60 * 60 * 1000)).getValue();
      const endTime = TaskEndTime.create(new Date(baseTimeMs + 2 * 60 * 60 * 1000)).getValue();
      
      expect(endTime.isAfter(startTime)).toBe(false);
    });

    it('should compare times across different days', () => {
      const time1 = TaskEndTime.create(new Date(baseTimeMs + 23 * 60 * 60 * 1000)).getValue();
      const time2 = TaskEndTime.create(new Date(baseTimeMs + 25 * 60 * 60 * 1000)).getValue();
      
      expect(time2.isAfter(time1)).toBe(true);
    });
  });

  describe('value getter', () => {
    it('should return the underlying Date object', () => {
      const date = new Date(baseTimeMs + 2 * 60 * 60 * 1000);
      const endTime = TaskEndTime.create(date).getValue();
      
      expect(endTime.value).toEqual(date);
      expect(endTime.value instanceof Date).toBe(true);
    });
  });
  
});
