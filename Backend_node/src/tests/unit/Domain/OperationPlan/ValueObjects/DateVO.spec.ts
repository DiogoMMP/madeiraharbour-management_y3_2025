import { DateVO } from '../../../../../domain/Shared/Date.js';

describe('DateVO - OperationPlan Date Validation', () => {
  describe('createFromParts - Future dates (for operation day)', () => {
    it('should create DateVO for today', () => {
      const today = new Date();
      const result = DateVO.createFromParts(
        today.getDate(),
        today.getMonth() + 1,
        today.getFullYear()
      );

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().day).toBe(today.getDate());
      expect(result.getValue().month).toBe(today.getMonth() + 1);
      expect(result.getValue().year).toBe(today.getFullYear());
    });

    it('should create DateVO for future date', () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const result = DateVO.createFromParts(
        tomorrow.getDate(),
        tomorrow.getMonth() + 1,
        tomorrow.getFullYear()
      );

      expect(result.isSuccess).toBe(true);
    });

    it('should reject past dates when allowPastDates is false', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const result = DateVO.createFromParts(
        yesterday.getDate(),
        yesterday.getMonth() + 1,
        yesterday.getFullYear(),
        false // allowPastDates = false
      );

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid date or date is before today');
    });

    it('should reject invalid dates', () => {
      const result = DateVO.createFromParts(31, 2, 2025); // Feb 31st doesn't exist

      expect(result.isFailure).toBe(true);
    });

    it('should reject invalid month', () => {
      const result = DateVO.createFromParts(15, 13, 2025); // Month 13 doesn't exist

      expect(result.isFailure).toBe(true);
    });
  });

  describe('createFromParts - Past dates (for createdAt)', () => {
    it('should accept past dates when allowPastDates is true', () => {
      const result = DateVO.createFromParts(1, 1, 2020, true);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().year).toBe(2020);
    });

    it('should accept today when allowPastDates is true', () => {
      const today = new Date();
      const result = DateVO.createFromParts(
        today.getDate(),
        today.getMonth() + 1,
        today.getFullYear(),
        true
      );

      expect(result.isSuccess).toBe(true);
    });

    it('should accept future dates when allowPastDates is true', () => {
      const result = DateVO.createFromParts(31, 12, 2030, true);

      expect(result.isSuccess).toBe(true);
    });

    it('should still reject invalid dates even with allowPastDates', () => {
      const result = DateVO.createFromParts(32, 1, 2020, true); // Day 32 doesn't exist

      expect(result.isFailure).toBe(true);
      expect(result.error).toBe('Invalid date');
    });
  });

  describe('isBefore', () => {
    it('should correctly compare dates', () => {
      const dateResult1 = DateVO.createFromParts(15, 12, 2025, true);
      const dateResult2 = DateVO.createFromParts(16, 12, 2025, true);

      const date1 = dateResult1.getValue();
      const date2 = dateResult2.getValue();

      expect(date1.isBefore(date2)).toBe(true);
      expect(date2.isBefore(date1)).toBe(false);
    });

    it('should return false for same dates', () => {
      const dateResultA = DateVO.createFromParts(15, 12, 2025, true);
      const dateResultB = DateVO.createFromParts(15, 12, 2025, true);

      const dateA = dateResultA.getValue();
      const dateB = dateResultB.getValue();

      expect(dateA.isBefore(dateB)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should format date as DD-MM-YYYY', () => {
      const dateResult = DateVO.createFromParts(5, 3, 2025, true);
      const dateVO = dateResult.getValue();

      expect(dateVO.toString()).toBe('05-03-2025');
    });
  });
});

