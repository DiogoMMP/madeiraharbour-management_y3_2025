import { describe, it, expect } from '@jest/globals';
import { TaskDuration } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskDuration.js';

describe('TaskDuration Value Object', () => {
  it('creates successfully for minutes', () => {
    const res = TaskDuration.create(30, 'minutes');
    expect(res.isSuccess).toBe(true);
    const vo = res.getValue();
    expect(vo.value).toBe(30);
    expect(vo.unit).toBe('minutes');
  });

  it('fails when value is not integer or <=0', () => {
    const res = TaskDuration.create(0, 'minutes');
    expect(res.isFailure).toBe(true);
  });

  it('fails when unit is invalid', () => {
    const res = TaskDuration.create(30 as any, 'weeks' as any);
    expect(res.isFailure).toBe(true);
  });
});

