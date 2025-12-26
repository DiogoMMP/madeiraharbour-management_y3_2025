import { describe, it, expect } from '@jest/globals';
import { ComplementaryTaskCategory } from '../../../../../../src/domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js';
import { TaskCategoryName } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryName.js';
import { TaskCategoryDescription } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryDescription.js';
import { TaskDuration } from '../../../../../../src/domain/ComplementaryTaskCategory/ValueObjects/TaskDuration.js';

describe('ComplementaryTaskCategory Entity', () => {
  it('creates successfully with name, description and duration', () => {
    const nameVo = TaskCategoryName.create('Documentation').getValue();
    const descVo = TaskCategoryDescription.create('Tasks');
    const durVo = TaskDuration.create(30, 'minutes').getValue();

    const res = ComplementaryTaskCategory.create({ name: nameVo, description: descVo, duration: durVo });
    expect(res.isSuccess).toBe(true);
    const entity = res.getValue();
    expect(entity.name.value).toBe('Documentation');
    expect(entity.description.value).toBe('Tasks');
    expect(entity.duration!.value).toBe(30);
  });

  it('creates successfully without duration', () => {
    const res = ComplementaryTaskCategory.create({ name: 'Documentation', description: 'Tasks' });
    expect(res.isSuccess).toBe(true);
    const entity = res.getValue();
    expect(entity.duration).toBeUndefined();
  });

  it('fails when name invalid', () => {
    const res = ComplementaryTaskCategory.create({ name: '', description: 'Tasks' } as any);
    expect(res.isFailure).toBe(true);
  });

  it('fails when description empty after trim', () => {
    const res = ComplementaryTaskCategory.create({ name: 'Documentation', description: '   ' });
    expect(res.isFailure).toBe(true);
  });

  it('fails when duration invalid', () => {
    const res = ComplementaryTaskCategory.create({ name: 'Documentation', description: 'Tasks', duration: { duration: 'x', unit: 'minutes' } as any });
    expect(res.isFailure).toBe(true);
  });
});

