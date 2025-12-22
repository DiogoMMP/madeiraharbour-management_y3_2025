import { Operation } from '../../../../../domain/OperationPlan/ValueObjects/Operation.js';
import { TimeWindow } from '../../../../../domain/OperationPlan/ValueObjects/TimeWindow.js';
import { OperationType } from '../../../../../domain/OperationPlan/ValueObjects/OperationType.js';

describe('Operation', () => {
  let validTimeWindow: TimeWindow;
  let validOperationType: OperationType;

  beforeEach(() => {
    validTimeWindow = TimeWindow.create(8, 12).getValue();
    validOperationType = OperationType.create('Loading').getValue();
  });

  it('should create valid operation with dock, resource and staff', () => {
    const result = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    });

    expect(result.isSuccess).toBe(true);
    const op = result.getValue();
    expect(op.imo).toBe('1234567');
    expect(op.operationType.value).toBe('Loading');
    expect(op.dockId).toBe('dock-1');
    expect(op.timeWindow).toBe(validTimeWindow);
    expect(op.assignedResourceId).toBe('crane-1');
    expect(op.assignedStaffId).toBe('staff-1');
  });

  it('invalid IMO rejected (non-numeric)', () => {
    const result = Operation.create({
      imo: 'ABC1234',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('IMO');
  });

  it('invalid IMO rejected (wrong length)', () => {
    const result = Operation.create({
      imo: '12345',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('IMO');
  });

  it('empty IMO rejected', () => {
    const result = Operation.create({
      imo: '',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    });

    expect(result.isFailure).toBe(true);
  });

  it('empty dockId rejected', () => {
    const result = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: '',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('Dock ID');
  });

  it('empty assignedStaffId rejected', () => {
    const result = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: ''
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('staff');
  });

  it('null/undefined props rejected', () => {
    expect(Operation.create({
      imo: null as any,
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).isFailure).toBe(true);

    expect(Operation.create({
      imo: '1234567',
      operationType: null as any,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).isFailure).toBe(true);

    expect(Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: null as any,
      timeWindow: validTimeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).isFailure).toBe(true);

    expect(Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: null as any,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).isFailure).toBe(true);

    expect(Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: null as any,
      assignedStaffId: 'staff-1'
    }).isFailure).toBe(true);
  });

  it('empty assignedResourceId rejected', () => {
    const result = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: validTimeWindow,
      assignedResourceId: '',
      assignedStaffId: 'staff-1'
    });

    expect(result.isFailure).toBe(true);
    expect(result.error).toContain('resource');
  });

  it('overlap uses time window', () => {
    const op1 = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: TimeWindow.create(8, 12).getValue(),
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).getValue();

    const op2 = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: TimeWindow.create(10, 14).getValue(),
      assignedResourceId: 'crane-2',
      assignedStaffId: 'staff-2'
    }).getValue();

    expect(op1.overlaps(op2)).toBe(true);
  });

  it('operations with different time windows do not overlap', () => {
    const op1 = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: TimeWindow.create(8, 12).getValue(),
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).getValue();

    const op2 = Operation.create({
      imo: '1234567',
      operationType: validOperationType,
      dockId: 'dock-1',
      timeWindow: TimeWindow.create(13, 17).getValue(),
      assignedResourceId: 'crane-2',
      assignedStaffId: 'staff-2'
    }).getValue();

    expect(op1.overlaps(op2)).toBe(false);
  });
});

