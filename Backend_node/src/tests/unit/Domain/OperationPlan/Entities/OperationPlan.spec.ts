import { OperationPlan } from '../../../../../domain/OperationPlan/Entities/OperationPlan.js';
import { DateVO } from '../../../../../domain/Shared/Date.js';
import { AuthorID } from '../../../../../domain/Shared/AuthorID.js';
import { Algorithm } from '../../../../../domain/OperationPlan/ValueObjects/Algorithm.js';
import { Operation } from '../../../../../domain/OperationPlan/ValueObjects/Operation.js';
import { OperationType } from '../../../../../domain/OperationPlan/ValueObjects/OperationType.js';
import { TimeWindow } from '../../../../../domain/OperationPlan/ValueObjects/TimeWindow.js';
import { Resource } from '../../../../../domain/OperationPlan/ValueObjects/Resource.js';
import { Staff } from '../../../../../domain/OperationPlan/ValueObjects/Staff.js';
import { Dock } from '../../../../../domain/OperationPlan/ValueObjects/Dock.js';

describe('OperationPlan Entity', () => {
  let validDay: DateVO;
  let validCreatedAt: DateVO;
  let validAuthor: AuthorID;
  let validAlgorithm: Algorithm;
  let validDock: Dock;
  let validResource: Resource;
  let validStaff: Staff;
  let validOperation: Operation;

  beforeEach(() => {
    // Setup valid test data
    // Use dynamic dates so tests are stable regardless of current system date
    const today = new Date();
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

    const dayResult = DateVO.createFromParts(tomorrow.getDate(), tomorrow.getMonth() + 1, tomorrow.getFullYear());
    validDay = dayResult.getValue();

    const createdAtResult = DateVO.createFromParts(yesterday.getDate(), yesterday.getMonth() + 1, yesterday.getFullYear(), true);
    validCreatedAt = createdAtResult.getValue();

    const authorResult = AuthorID.create('user-123');
    validAuthor = authorResult.getValue();

    const algorithmResult = Algorithm.create('Heuristic');
    validAlgorithm = algorithmResult.getValue();

    // Create dock
    validDock = Dock.create({ dockId: 'dock-1' }).getValue();

    // Create resource at dock-1
    validResource = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: 'staff-1'
    }).getValue();

    // Create staff at dock-1
    validStaff = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: 'crane-1'
    }).getValue();

    // Create operation at dock-1
    const timeWindow = TimeWindow.create(8, 12).getValue();
    const operationType = OperationType.create('Loading').getValue();
    validOperation = Operation.create({
      imo: '1234567',
      operationType: operationType,
      dockId: 'dock-1',
      timeWindow: timeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).getValue();
  });

  describe('create - Valid Operation Plans', () => {
    it('should create valid operation plan with dock, resource and staff', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      expect(result.isSuccess).toBe(true);
      const plan = result.getValue();
      expect(plan.day).toBe(validDay);
      expect(plan.author).toBe(validAuthor);
      expect(plan.algorithm).toBe(validAlgorithm);
      expect(plan.docks).toHaveLength(1);
      expect(plan.resources).toHaveLength(1);
      expect(plan.staff).toHaveLength(1);
      expect(plan.operations).toHaveLength(1);
      expect(plan.createdAt).toBe(validCreatedAt);
    });

    it('should create plan with multiple docks, resources and staff', () => {
      const dock2 = Dock.create({ dockId: 'dock-2' }).getValue();

      const resource2 = Resource.create({
        resourceId: 'crane-2',
        dockId: 'dock-2',
        assignedStaffId: 'staff-2'
      }).getValue();

      const staff2 = Staff.create({
        staffId: 'staff-2',
        dockId: 'dock-2',
        assignedResourceId: 'crane-2'
      }).getValue();

      const timeWindow = TimeWindow.create(13, 17).getValue();
      const operation2 = Operation.create({
        imo: '7654321',
        operationType: OperationType.create('Unloading').getValue(),
        dockId: 'dock-2',
        timeWindow,
        assignedResourceId: 'crane-2',
        assignedStaffId: 'staff-2'
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock, dock2],
        resources: [validResource, resource2],
        staff: [validStaff, staff2],
        operations: [validOperation, operation2],
        createdAt: validCreatedAt
      });

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().docks).toHaveLength(2);
      expect(result.getValue().resources).toHaveLength(2);
      expect(result.getValue().staff).toHaveLength(2);
      expect(result.getValue().operations).toHaveLength(2);
    });
  });

  describe('create - Business Rules', () => {
    it('should fail when no docks are present', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [], // No docks
        resources: [validResource],
        staff: [validStaff],
        operations: [],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('dock');
    });

    it('should fail when no resources are present', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [], // No resources
        staff: [validStaff],
        operations: [],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('resource');
    });

    it('should fail when no staff is present', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [], // No staff
        operations: [],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('staff');
    });

    it('should fail when operation references unknown dock', () => {
      const operationWithUnknownDock = Operation.create({
        imo: '1234567',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'unknown-dock',
        timeWindow: TimeWindow.create(8, 12).getValue(),
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [operationWithUnknownDock],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('unknown dock');
    });

    it('should fail when operation references unknown resource', () => {
      const operationWithUnknownResource = Operation.create({
        imo: '1234567',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-1',
        timeWindow: TimeWindow.create(8, 12).getValue(),
        assignedResourceId: 'unknown-resource',
        assignedStaffId: 'staff-1'
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [operationWithUnknownResource],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('unknown resource');
    });

    it('should fail when operation references unknown staff', () => {
      const operationWithUnknownStaff = Operation.create({
        imo: '1234567',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-1',
        timeWindow: TimeWindow.create(8, 12).getValue(),
        assignedResourceId: 'crane-1',
        assignedStaffId: 'unknown-staff'
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [operationWithUnknownStaff],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('unknown staff');
    });

    it('should fail when resource is at different dock than operation', () => {
      // Resource is at dock-1, but operation is at dock-2
      const dock2 = Dock.create({ dockId: 'dock-2' }).getValue();

      // Need staff at dock-2 for the operation
      const staff2 = Staff.create({
        staffId: 'staff-2',
        dockId: 'dock-2',
        assignedResourceId: null
      }).getValue();

      const operationAtDock2 = Operation.create({
        imo: '1234567',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-2',
        timeWindow: TimeWindow.create(8, 12).getValue(),
        assignedResourceId: 'crane-1', // crane-1 is at dock-1
        assignedStaffId: 'staff-2'
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock, dock2],
        resources: [validResource],
        staff: [validStaff, staff2],
        operations: [operationAtDock2],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('dock');
    });

    it('should fail when staff is at different dock than operation', () => {
      // Staff is at dock-1, but operation is at dock-2
      const dock2 = Dock.create({ dockId: 'dock-2' }).getValue();

      const resource2 = Resource.create({
        resourceId: 'crane-2',
        dockId: 'dock-2',
        assignedStaffId: null
      }).getValue();

      const operationAtDock2WithStaffFromDock1 = Operation.create({
        imo: '1234567',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-2',
        timeWindow: TimeWindow.create(8, 12).getValue(),
        assignedResourceId: 'crane-2',
        assignedStaffId: 'staff-1' // staff-1 is at dock-1
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock, dock2],
        resources: [validResource, resource2],
        staff: [validStaff],
        operations: [operationAtDock2WithStaffFromDock1],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('dock');
    });

    it('should fail when resource references unknown dock', () => {
      const resourceWithUnknownDock = Resource.create({
        resourceId: 'crane-2',
        dockId: 'unknown-dock',
        assignedStaffId: null
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [resourceWithUnknownDock],
        staff: [validStaff],
        operations: [],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('unknown dock');
    });

    it('should fail when staff references unknown dock', () => {
      const staffWithUnknownDock = Staff.create({
        staffId: 'staff-2',
        dockId: 'unknown-dock',
        assignedResourceId: null
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [staffWithUnknownDock],
        operations: [],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('unknown dock');
    });
  });

  describe('create - Validation failures', () => {
    it('should fail when day is null', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: null as any,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('day');
    });

    it('should fail when author is null', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: null as any,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('author');
    });

    it('should fail when algorithm is null', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: null as any,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('algorithm');
    });

    it('should fail when docks is not an array', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: {} as any,
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('array');
    });

    it('should fail when resources is not an array', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: {} as any,
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('array');
    });
  });

  describe('operationsForImo', () => {
    it('should return operations for specific IMO', () => {
      const dock2 = Dock.create({ dockId: 'dock-2' }).getValue();
      const timeWindow = TimeWindow.create(13, 17).getValue();
      const resource2 = Resource.create({
        resourceId: 'crane-2',
        dockId: 'dock-2',
        assignedStaffId: 'staff-2'
      }).getValue();

      const staff2 = Staff.create({
        staffId: 'staff-2',
        dockId: 'dock-2',
        assignedResourceId: 'crane-2'
      }).getValue();

      const operation2 = Operation.create({
        imo: '7654321',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-2',
        timeWindow,
        assignedResourceId: 'crane-2',
        assignedStaffId: 'staff-2'
      }).getValue();

      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock, dock2],
        resources: [validResource, resource2],
        staff: [validStaff, staff2],
        operations: [validOperation, operation2],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const ops = plan.operationsForImo('1234567');
      expect(ops).toHaveLength(1);
      expect(ops[0]!.imo).toBe('1234567');
    });

    it('should return empty array for non-existent IMO', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const ops = plan.operationsForImo('9999999');
      expect(ops).toHaveLength(0);
    });
  });

  describe('getDockById', () => {
    it('should return dock by ID', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const dock = plan.getDockById('dock-1');
      expect(dock).toBeDefined();
      expect(dock?.dockId).toBe('dock-1');
    });

    it('should return undefined for non-existent dock', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const dock = plan.getDockById('unknown');
      expect(dock).toBeUndefined();
    });
  });

  describe('getResourceById', () => {
    it('should return resource by ID', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const resource = plan.getResourceById('crane-1');
      expect(resource).toBeDefined();
      expect(resource?.resourceId).toBe('crane-1');
    });

    it('should return undefined for non-existent resource', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const resource = plan.getResourceById('unknown');
      expect(resource).toBeUndefined();
    });
  });

  describe('getStaffById', () => {
    it('should return staff by ID', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const staff = plan.getStaffById('staff-1');
      expect(staff).toBeDefined();
      expect(staff?.staffId).toBe('staff-1');
    });

    it('should return undefined for non-existent staff', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [validOperation],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const staff = plan.getStaffById('unknown');
      expect(staff).toBeUndefined();
    });
  });

  describe('addOperation', () => {
    it('should add valid operation', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const newOp = Operation.create({
        imo: '7654321',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-1',
        timeWindow: TimeWindow.create(13, 17).getValue(),
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }).getValue();

      const addResult = plan.addOperation(newOp);
      expect(addResult.isSuccess).toBe(true);
      expect(plan.operations).toHaveLength(1);
    });

    it('should fail to add operation with unknown dock', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const badOp = Operation.create({
        imo: '7654321',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'unknown-dock',
        timeWindow: TimeWindow.create(13, 17).getValue(),
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }).getValue();

      const addResult = plan.addOperation(badOp);
      expect(addResult.isFailure).toBe(true);
    });

    it('should fail to add operation with unknown resource', () => {
      const result = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock],
        resources: [validResource],
        staff: [validStaff],
        operations: [],
        createdAt: validCreatedAt
      });

      const plan = result.getValue();
      const badOp = Operation.create({
        imo: '7654321',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-1',
        timeWindow: TimeWindow.create(13, 17).getValue(),
        assignedResourceId: 'unknown-resource',
        assignedStaffId: 'staff-1'
      }).getValue();

      const addResult = plan.addOperation(badOp);
      expect(addResult.isFailure).toBe(true);
    });

    it('should fail to add operation when resource is at different dock', () => {
      const dock2 = Dock.create({ dockId: 'dock-2' }).getValue();
      const staff2 = Staff.create({
        staffId: 'staff-2',
        dockId: 'dock-2',
        assignedResourceId: null
      }).getValue();

      // Add dock-2 but crane-1 is at dock-1
      const resultPlan = OperationPlan.create({
        imo: '1234567',
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        docks: [validDock, dock2],
        resources: [validResource],
        staff: [validStaff, staff2],
        operations: [],
        createdAt: validCreatedAt
      });

      const plan = resultPlan.getValue();
      const badOp = Operation.create({
        imo: '7654321',
        operationType: OperationType.create('Loading').getValue(),
        dockId: 'dock-2', // operation at dock-2
        timeWindow: TimeWindow.create(13, 17).getValue(),
        assignedResourceId: 'crane-1', // but crane-1 is at dock-1
        assignedStaffId: 'staff-2'
      }).getValue();

      const addResult = plan.addOperation(badOp);
      expect(addResult.isFailure).toBe(true);
      expect(addResult.error).toContain('dock');
    });
  });
});

