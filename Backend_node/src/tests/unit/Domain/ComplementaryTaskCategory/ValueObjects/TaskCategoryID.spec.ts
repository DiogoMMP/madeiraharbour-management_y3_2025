import { describe, it, expect } from '@jest/globals';
import { TaskCategoryID } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryID.js';

describe('TaskCategoryID Value Object', () => {
  it('creates successfully with valid ID', () => {
    const res = TaskCategoryID.create('CTC001');
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.id.toValue()).toBe('CTC001');
  });

  it('fails with invalid format', () => {
    const res = TaskCategoryID.create('INVALID');
    expect(res.isFailure).toBe(true);
  });

  it('fails when null/undefined', () => {
    const res = TaskCategoryID.create(undefined as any);
    expect(res.isFailure).toBe(true);
  });
});

