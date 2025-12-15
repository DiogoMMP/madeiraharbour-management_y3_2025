import { OperationPlan } from '../../../domain/OperationPlan/Entities/OperationPlan.js';
import { DateVO } from '../../../domain/Shared/Date.js';
import { AuthorID } from '../../../domain/Shared/AuthorID.js';
import { Algorithm } from '../../../domain/OperationPlan/ValueObjects/Algorithm.js';
import { Operation } from '../../../domain/OperationPlan/ValueObjects/Operation.js';
import { TimeWindow } from '../../../domain/OperationPlan/ValueObjects/TimeWindow.js';
import { AssignedResource, ResourceType } from '../../../domain/OperationPlan/ValueObjects/AssignedResource.js';

describe('OperationPlan Entity', () => {
  let validDay: DateVO;
  let validCreatedAt: DateVO;
  let validAuthor: AuthorID;
  let validAlgorithm: Algorithm;
  let validCraneOperation: Operation;
  let validStaffOperation: Operation;

  beforeEach(() => {
    // Setup valid test data
    const dayResult = DateVO.createFromParts(16, 12, 2025);
    validDay = dayResult.getValue();

    const createdAtResult = DateVO.createFromParts(15, 12, 2025, true);
    validCreatedAt = createdAtResult.getValue();

    const authorResult = AuthorID.create('user-123');
    validAuthor = authorResult.getValue();

    const algorithmResult = Algorithm.create('Heuristic');
    validAlgorithm = algorithmResult.getValue();

    // Create crane operation
    const timeWindow1 = TimeWindow.create(8, 12).getValue();
    const craneResource = AssignedResource.create({
      resourceId: 'crane-1',
      type: 'PhysicalResource' as ResourceType,
      quantity: 2
    }).getValue();
    validCraneOperation = Operation.create({
      imo: '1234567',
      timeWindow: timeWindow1,
      assignedResource: craneResource
    }).getValue();

    // Create staff operation
    const timeWindow2 = TimeWindow.create(8, 12).getValue();
    const staffResource = AssignedResource.create({
      resourceId: 'staff-1',
      type: 'Staff' as ResourceType,
      quantity: 5
    }).getValue();
    validStaffOperation = Operation.create({
      imo: '1234567',
      timeWindow: timeWindow2,
      assignedResource: staffResource
    }).getValue();
  });

  describe('create - Valid Operation Plans', () => {
    it('should create valid operation plan with crane and staff', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation],
        createdAt: validCreatedAt
      });

      expect(result.isSuccess).toBe(true);
      const plan = result.getValue();
      expect(plan.day).toBe(validDay);
      expect(plan.author).toBe(validAuthor);
      expect(plan.algorithm).toBe(validAlgorithm);
      expect(plan.operations).toHaveLength(2);
      expect(plan.createdAt).toBe(validCreatedAt);
    });

    it('should create plan with multiple operations of each type', () => {
      const timeWindow = TimeWindow.create(13, 17).getValue();
      const crane2 = AssignedResource.create({
        resourceId: 'crane-2',
        type: 'PhysicalResource' as ResourceType,
        quantity: 1
      }).getValue();
      const additionalCrane = Operation.create({
        imo: '7654321',
        timeWindow,
        assignedResource: crane2
      }).getValue();

      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation, additionalCrane],
        createdAt: validCreatedAt
      });

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().operations).toHaveLength(3);
    });
  });

  describe('create - Business Rule: At least one crane and one staff', () => {
    it('should fail when no PhysicalResource (crane) is present', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validStaffOperation], // Only staff, no crane
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('PhysicalResource');
      expect(result.error).toContain('crane');
    });

    it('should fail when no Staff is present', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation], // Only crane, no staff
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Staff');
    });

    it('should fail when operations array is empty', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [], // Empty operations
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('PhysicalResource');
    });
  });

  describe('create - Validation failures', () => {
    it('should fail when day is null', () => {
      const result = OperationPlan.create({
        day: null as any,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('day');
    });

    it('should fail when author is null', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: null as any,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('author');
    });

    it('should fail when algorithm is null', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: null as any,
        operations: [validCraneOperation, validStaffOperation],
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('algorithm');
    });

    it('should fail when operations is not an array', () => {
      const result = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: {} as any, // Not an array
        createdAt: validCreatedAt
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('array');
    });
  });

  describe('operationsForImo', () => {
    it('should return operations for specific IMO', () => {
      const timeWindow = TimeWindow.create(13, 17).getValue();
      const crane2 = AssignedResource.create({
        resourceId: 'crane-2',
        type: 'PhysicalResource' as ResourceType,
        quantity: 1
      }).getValue();
      const operation2 = Operation.create({
        imo: '7654321',
        timeWindow,
        assignedResource: crane2
      }).getValue();

      const planResult = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation, operation2],
        createdAt: validCreatedAt
      });

      const plan = planResult.getValue();
      const opsForImo1 = plan.operationsForImo('1234567');
      const opsForImo2 = plan.operationsForImo('7654321');

      expect(opsForImo1).toHaveLength(2);
      expect(opsForImo2).toHaveLength(1);
    });

    it('should return empty array for non-existent IMO', () => {
      const planResult = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation],
        createdAt: validCreatedAt
      });

      const plan = planResult.getValue();
      const ops = plan.operationsForImo('9999999');

      expect(ops).toHaveLength(0);
    });
  });

  describe('addOperation', () => {
    it('should add operation to plan', () => {
      const planResult = OperationPlan.create({
        day: validDay,
        author: validAuthor,
        algorithm: validAlgorithm,
        operations: [validCraneOperation, validStaffOperation],
        createdAt: validCreatedAt
      });

      const plan = planResult.getValue();
      expect(plan.operations).toHaveLength(2);

      const timeWindow = TimeWindow.create(13, 17).getValue();
      const crane2 = AssignedResource.create({
        resourceId: 'crane-2',
        type: 'PhysicalResource' as ResourceType,
        quantity: 1
      }).getValue();
      const newOperation = Operation.create({
        imo: '7654321',
        timeWindow,
        assignedResource: crane2
      }).getValue();

      plan.addOperation(newOperation);

      expect(plan.operations).toHaveLength(3);
    });
  });
});

