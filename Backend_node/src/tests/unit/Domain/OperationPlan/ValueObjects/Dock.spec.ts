import { Dock } from '../../../../../domain/OperationPlan/ValueObjects/Dock.js';

describe('Dock', () => {
  it('should create valid dock', () => {
    const result = Dock.create({ dockId: 'dock-1' });

    expect(result.isSuccess).toBe(true);
    const dock = result.getValue();
    expect(dock.dockId).toBe('dock-1');
  });

  it('should trim dockId', () => {
    const result = Dock.create({ dockId: '  dock-1  ' });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().dockId).toBe('dock-1');
  });

  it('should reject empty dockId', () => {
    const result = Dock.create({ dockId: '' });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('should reject whitespace-only dockId', () => {
    const result = Dock.create({ dockId: '   ' });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('should reject null dockId', () => {
    const result = Dock.create({ dockId: null as any });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('dockId');
  });

  it('should reject undefined dockId', () => {
    const result = Dock.create({ dockId: undefined as any });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('dockId');
  });
});

