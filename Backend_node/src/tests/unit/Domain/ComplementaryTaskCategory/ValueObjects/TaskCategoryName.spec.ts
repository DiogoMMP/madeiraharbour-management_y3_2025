import { describe, it, expect } from '@jest/globals';
import { TaskCategoryName } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryName.js';
import { Result } from '../../../../../../src/core/logic/Result.js';

describe('TaskCategoryName Value Object', () => {
  it('creates successfully with valid name', () => {
    const res = TaskCategoryName.create(' Documentation ');
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.value).toBe('Documentation');
  });

  it('fails when name is null or empty', () => {
    const res = TaskCategoryName.create('');
    expect(res.isFailure).toBe(true);
    expect(res.error).toBeDefined();
  });

  it('fails when name exceeds max length', () => {
    const long = 'A'.repeat(101);
    const res = TaskCategoryName.create(long);
    expect(res.isFailure).toBe(true);
    expect(res.error).toContain('must not exceed');
  });
});

