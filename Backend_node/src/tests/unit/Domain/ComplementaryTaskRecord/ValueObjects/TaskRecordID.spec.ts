import { describe, it, expect } from '@jest/globals';
import { TaskRecordID } from '../../../../../domain/ComplementaryTaskRecord/ValueObjects/TaskRecordID.js';

describe('TaskRecordID', () => {
  describe('create', () => {
    it('should create a valid TaskRecordID with year-counter format', () => {
      const result = TaskRecordID.create('TR-2026-00001');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('TR-2026-00001');
    });

    it('should reject null or undefined', () => {
      const resultNull = TaskRecordID.create(null as any);
      const resultUndefined = TaskRecordID.create(undefined as any);
      expect(resultNull.isFailure).toBe(true);
      expect(resultUndefined.isFailure).toBe(true);
    });

    it('should reject empty string', () => {
      const result = TaskRecordID.create('');
      expect(result.isFailure).toBe(true);
    });

    it('should reject invalid format', () => {
      const result = TaskRecordID.create('INVALID-ID');
      expect(result.isFailure).toBe(true);
    });

    it('should accept valid formats', () => {
      const validIds = [
        'TR-2026-00001',
        'TR-2026-99999',
        'TR-2025-00123'
      ];

      validIds.forEach(id => {
        const result = TaskRecordID.create(id);
        expect(result.isSuccess).toBe(true);
      });
    });
  });

  describe('toString', () => {
    it('should return the ID string', () => {
      const id = TaskRecordID.create('TR-2026-00001').getValue();
      expect(id.toString()).toBe('TR-2026-00001');
    });
  });
  
});

