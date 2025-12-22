import { Staff } from '../../../../../domain/OperationPlan/ValueObjects/Staff.js';

describe('Staff', () => {
  it('should create valid staff with dock and assigned resource', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: 'crane-1'
    });

    expect(result.isSuccess).toBe(true);
    const staff = result.getValue();
    expect(staff.staffId).toBe('staff-1');
    expect(staff.dockId).toBe('dock-1');
    expect(staff.assignedResourceId).toBe('crane-1');
  });

  it('should create valid staff without assigned resource', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: null
    });

    expect(result.isSuccess).toBe(true);
    const staff = result.getValue();
    expect(staff.staffId).toBe('staff-1');
    expect(staff.dockId).toBe('dock-1');
    expect(staff.assignedResourceId).toBeNull();
  });

  it('should create valid staff with undefined resource (defaults to null)', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1'
    });

    expect(result.isSuccess).toBe(true);
    const staff = result.getValue();
    expect(staff.assignedResourceId).toBeNull();
  });

  it('should trim staffId', () => {
    const result = Staff.create({
      staffId: '  staff-1  ',
      dockId: 'dock-1',
      assignedResourceId: null
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().staffId).toBe('staff-1');
  });

  it('should trim dockId', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: '  dock-1  ',
      assignedResourceId: null
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().dockId).toBe('dock-1');
  });

  it('should trim assignedResourceId', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: '  crane-1  '
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().assignedResourceId).toBe('crane-1');
  });

  it('should reject empty staffId', () => {
    const result = Staff.create({
      staffId: '',
      dockId: 'dock-1',
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Staff ID');
  });

  it('should reject whitespace-only staffId', () => {
    const result = Staff.create({
      staffId: '   ',
      dockId: 'dock-1',
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Staff ID');
  });

  it('should reject empty dockId', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: '',
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('should reject whitespace-only dockId', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: '   ',
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('should reject null staffId', () => {
    const result = Staff.create({
      staffId: null as any,
      dockId: 'dock-1',
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('staffId');
  });

  it('should reject null dockId', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: null as any,
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('dockId');
  });

  it('should reject undefined staffId', () => {
    const result = Staff.create({
      staffId: undefined as any,
      dockId: 'dock-1',
      assignedResourceId: null
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('staffId');
  });

  it('should convert empty assignedResourceId to null', () => {
    const result = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: ''
    });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().assignedResourceId).toBeNull();
  });
});

