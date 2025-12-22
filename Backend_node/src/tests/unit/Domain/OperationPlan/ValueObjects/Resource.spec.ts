import { Resource } from '../../../../../domain/OperationPlan/ValueObjects/Resource.js';

describe('Resource', () => {
  it('should create valid resource with dock and assigned staff', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: 'staff-1'
    });

    expect(result.isSuccess).toBe(true);
    const resource = result.getValue();
    expect(resource.resourceId).toBe('crane-1');
    expect(resource.dockId).toBe('dock-1');
    expect(resource.assignedStaffId).toBe('staff-1');
  });

  it('should create valid resource without assigned staff', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: null
    });

    expect(result.isSuccess).toBe(true);
    const resource = result.getValue();
    expect(resource.resourceId).toBe('crane-1');
    expect(resource.dockId).toBe('dock-1');
    expect(resource.assignedStaffId).toBeNull();
  });

  it('should create valid resource with undefined staff (defaults to null)', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1'
    });

    expect(result.isSuccess).toBe(true);
    const resource = result.getValue();
    expect(resource.assignedStaffId).toBeNull();
  });

  it('should trim resourceId', () => {
    const result = Resource.create({
      resourceId: '  crane-1  ',
      dockId: 'dock-1',
      assignedStaffId: null
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().resourceId).toBe('crane-1');
  });

  it('should trim dockId', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: '  dock-1  ',
      assignedStaffId: null
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().dockId).toBe('dock-1');
  });

  it('should trim assignedStaffId', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: '  staff-1  '
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().assignedStaffId).toBe('staff-1');
  });

  it('should reject empty resourceId', () => {
    const result = Resource.create({
      resourceId: '',
      dockId: 'dock-1',
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Resource ID');
  });

  it('should reject whitespace-only resourceId', () => {
    const result = Resource.create({
      resourceId: '   ',
      dockId: 'dock-1',
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Resource ID');
  });

  it('should reject empty dockId', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: '',
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('should reject whitespace-only dockId', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: '   ',
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('should reject null resourceId', () => {
    const result = Resource.create({
      resourceId: null as any,
      dockId: 'dock-1',
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('resourceId');
  });

  it('should reject null dockId', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: null as any,
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('dockId');
  });

  it('should reject undefined resourceId', () => {
    const result = Resource.create({
      resourceId: undefined as any,
      dockId: 'dock-1',
      assignedStaffId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('resourceId');
  });

  it('should convert empty assignedStaffId to null', () => {
    const result = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: ''
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().assignedStaffId).toBeNull();
  });
});

