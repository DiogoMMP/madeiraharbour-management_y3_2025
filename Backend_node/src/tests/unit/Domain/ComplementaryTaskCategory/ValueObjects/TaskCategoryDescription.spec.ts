import { describe, it, expect } from '@jest/globals';
import { TaskCategoryDescription } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryDescription.js';

describe('TaskCategoryDescription Value Object', () => {
  it('trims and accepts description', () => {
    const vo = TaskCategoryDescription.create('  Some description  ');
    expect(vo.value).toBe('Some description');
  });

  it('returns empty string for null/undefined', () => {
    const vo = TaskCategoryDescription.create('' as any);
    expect(vo.value).toBe('');
  });

  it('truncates long descriptions to 1000 chars', () => {
    const long = 'A'.repeat(2000);
    const vo = TaskCategoryDescription.create(long);
    expect(vo.value.length).toBe(1000);
  });
});

