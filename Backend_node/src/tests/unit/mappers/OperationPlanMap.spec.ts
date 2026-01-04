/**
 * Unit tests for OperationPlanMap
 *
 * Tests the mapper methods for converting between domain objects, DTOs, and persistence.
 */

import { describe, it, expect } from '@jest/globals';
import { OperationPlanMap } from '../../../mappers/OperationPlanMap.js';
import { OperationPlan } from '../../../domain/OperationPlan/Entities/OperationPlan.js';
import { DateVO } from '../../../domain/Shared/Date.js';
import { AuthorID } from '../../../domain/Shared/AuthorID.js';
import { Algorithm } from '../../../domain/OperationPlan/ValueObjects/Algorithm.js';
import { Dock } from '../../../domain/OperationPlan/ValueObjects/Dock.js';
import { Resource } from '../../../domain/OperationPlan/ValueObjects/Resource.js';
import { Staff } from '../../../domain/OperationPlan/ValueObjects/Staff.js';
import { Operation } from '../../../domain/OperationPlan/ValueObjects/Operation.js';
import { OperationType } from '../../../domain/OperationPlan/ValueObjects/OperationType.js';
import { TimeWindow } from '../../../domain/OperationPlan/ValueObjects/TimeWindow.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('OperationPlanMap', () => {
  // Use dynamic dates to avoid test failures
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 3);
  const today = new Date();

  // Helper to create a valid domain OperationPlan
  const createValidDomainPlan = (id: string = 'OP-2025-00001'): OperationPlan => {
    const day = DateVO.createFromParts(futureDate.getDate(), futureDate.getMonth() + 1, futureDate.getFullYear()).getValue();
    const createdAt = DateVO.createFromParts(today.getDate(), today.getMonth() + 1, today.getFullYear(), true).getValue();
    const author = AuthorID.create('user-123').getValue();
    const algorithm = Algorithm.create('Heuristic').getValue();
    const dock = Dock.create({ dockId: 'dock-1' }).getValue();
    const resource = Resource.create({
      resourceId: 'crane-1',
      dockId: 'dock-1',
      assignedStaffId: 'staff-1'
    }).getValue();
    const staff = Staff.create({
      staffId: 'staff-1',
      dockId: 'dock-1',
      assignedResourceId: 'crane-1'
    }).getValue();
    const timeWindow = TimeWindow.create(8, 12).getValue();
    const operationType = OperationType.create('Loading').getValue();
    const operation = Operation.create({
      imo: '1234567',
      operationType,
      dockId: 'dock-1',
      timeWindow,
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }).getValue();

    return OperationPlan.create({
      imo: '1234567',
      day,
      author,
      algorithm,
      docks: [dock],
      resources: [resource],
      staff: [staff],
      operations: [operation],
      createdAt
    }, new UniqueEntityID(id)).getValue();
  };

  const validDTO = {
    imo: '1234567',
    day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() },
    author: 'user-123',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'dock-1' }],
    resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
    staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
    operations: [{
      imo: '1234567',
      operationType: 'Loading',
      dockId: 'dock-1',
      timeWindow: { startHour: 8, endHour: 12 },
      assignedResourceId: 'crane-1',
      assignedStaffId: 'staff-1'
    }],
    createdAt: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() }
  };

  describe('toDTO', () => {
    it('should convert domain OperationPlan to DTO', () => {
      const domainPlan = createValidDomainPlan('OP-2025-00001');

      const dto = OperationPlanMap.toDTO(domainPlan);

      expect(dto.id).toBe('OP-2025-00001');
      expect(dto.imo).toBe('1234567');
      expect(dto.day).toEqual({ day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() });
      expect(dto.author).toBe('user-123');
      expect(dto.algorithm).toBe('Heuristic');
      expect(dto.docks).toHaveLength(1);
      expect(dto.docks[0]!.dockId).toBe('dock-1');
      expect(dto.resources).toHaveLength(1);
      expect(dto.staff).toHaveLength(1);
      expect(dto.operations).toHaveLength(1);
      expect(dto.operations[0]!.operationType).toBe('Loading');
    });

    it('should preserve all operation details in DTO', () => {
      const domainPlan = createValidDomainPlan();

      const dto = OperationPlanMap.toDTO(domainPlan);
      const operation = dto.operations[0]!;

      expect(operation.imo).toBe('1234567');
      expect(operation.dockId).toBe('dock-1');
      expect(operation.timeWindow.startHour).toBe(8);
      expect(operation.timeWindow.endHour).toBe(12);
      expect(operation.assignedResourceId).toBe('crane-1');
      expect(operation.assignedStaffId).toBe('staff-1');
    });
  });

  describe('toDomainFromDTO', () => {
    it('should convert valid DTO to domain OperationPlan', () => {
      const domainPlan = OperationPlanMap.toDomainFromDTO(validDTO);

      expect(domainPlan).not.toBeNull();
      expect(domainPlan!.imo).toBe('1234567');
      expect(domainPlan!.day.day).toBe(futureDate.getDate());
      expect(domainPlan!.author.value).toBe('user-123');
      expect(domainPlan!.algorithm.value).toBe('Heuristic');
    });

    it('should return null for invalid algorithm', () => {
      const invalidDTO = { ...validDTO, algorithm: 'InvalidAlgorithm' };

      const domainPlan = OperationPlanMap.toDomainFromDTO(invalidDTO);

      expect(domainPlan).toBeNull();
    });

    it('should return null for invalid day date', () => {
      const invalidDTO = { ...validDTO, day: { day: 32, month: 12, year: 2025 } };

      const domainPlan = OperationPlanMap.toDomainFromDTO(invalidDTO);

      expect(domainPlan).toBeNull();
    });

    it('should return null for empty docks', () => {
      const invalidDTO = { ...validDTO, docks: [] };

      const domainPlan = OperationPlanMap.toDomainFromDTO(invalidDTO);

      expect(domainPlan).toBeNull();
    });

    it('should return null for empty resources', () => {
      const invalidDTO = { ...validDTO, resources: [] };

      const domainPlan = OperationPlanMap.toDomainFromDTO(invalidDTO);

      expect(domainPlan).toBeNull();
    });

    it('should return null for empty staff', () => {
      const invalidDTO = { ...validDTO, staff: [] };

      const domainPlan = OperationPlanMap.toDomainFromDTO(invalidDTO);

      expect(domainPlan).toBeNull();
    });

    it('should return null for operation with invalid operationType', () => {
      const invalidDTO = {
        ...validDTO,
        operations: [{
          imo: '1234567',
          operationType: 'InvalidType',
          dockId: 'dock-1',
          timeWindow: { startHour: 8, endHour: 12 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-1'
        }]
      };

      const domainPlan = OperationPlanMap.toDomainFromDTO(invalidDTO);

      expect(domainPlan).toBeNull();
    });

    it('should use provided id when converting DTO to domain', () => {
      const domainPlan = OperationPlanMap.toDomainFromDTO(validDTO, 'OP-2025-00123');

      expect(domainPlan).not.toBeNull();
      expect(domainPlan!.id.toString()).toBe('OP-2025-00123');
    });
  });

  describe('toPersistence', () => {
    it('should convert domain OperationPlan to persistence format', () => {
      const domainPlan = createValidDomainPlan('OP-2025-00001');

      const persistence = OperationPlanMap.toPersistence(domainPlan);

      expect(persistence.domainId).toBe('OP-2025-00001');
      expect(persistence.imo).toBe('1234567');
      expect(persistence.day.day).toBe(futureDate.getDate());
      expect(persistence.author).toBe('user-123');
      expect(persistence.algorithm).toBe('Heuristic');
      expect(persistence.docks).toHaveLength(1);
      expect(persistence.resources).toHaveLength(1);
      expect(persistence.staff).toHaveLength(1);
      expect(persistence.operations).toHaveLength(1);
    });

    it('should correctly format operation in persistence', () => {
      const domainPlan = createValidDomainPlan();

      const persistence = OperationPlanMap.toPersistence(domainPlan);
      const operation = persistence.operations[0]!;

      expect(operation.imo).toBe('1234567');
      expect(operation.operationType).toBe('Loading');
      expect(operation.dockId).toBe('dock-1');
      expect(operation.timeWindow.startHour).toBe(8);
      expect(operation.timeWindow.endHour).toBe(12);
      expect(operation.assignedResourceId).toBe('crane-1');
      expect(operation.assignedStaffId).toBe('staff-1');
    });
  });

  describe('toDomain (from persistence)', () => {
    it('should convert persistence document to domain OperationPlan', async () => {
      const persistence = {
        domainId: 'OP-2025-00001',
        imo: '1234567',
        day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() },
        author: 'user-123',
        algorithm: 'Heuristic',
        docks: [{ dockId: 'dock-1' }],
        resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
        staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
        operations: [{
          imo: '1234567',
          operationType: 'Loading',
          dockId: 'dock-1',
          timeWindow: { startHour: 8, endHour: 12 },
          assignedResourceId: 'crane-1',
          assignedStaffId: 'staff-1'
        }],
        createdAt: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() }
      };

      const domainPlan = await OperationPlanMap.toDomain(persistence);

      expect(domainPlan).not.toBeNull();
      expect(domainPlan!.id.toString()).toBe('OP-2025-00001');
      expect(domainPlan!.imo).toBe('1234567');
      expect(domainPlan!.operations).toHaveLength(1);
    });

    it('should return null for invalid persistence data', async () => {
      const invalidPersistence = {
        domainId: 'OP-2025-00001',
        imo: '1234567',
        day: { day: futureDate.getDate(), month: futureDate.getMonth() + 1, year: futureDate.getFullYear() },
        author: 'user-123',
        algorithm: 'InvalidAlgorithm', // Invalid
        docks: [{ dockId: 'dock-1' }],
        resources: [{ resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' }],
        staff: [{ staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' }],
        operations: [],
        createdAt: { day: today.getDate(), month: today.getMonth() + 1, year: today.getFullYear() }
      };

      const domainPlan = await OperationPlanMap.toDomain(invalidPersistence);

      expect(domainPlan).toBeNull();
    });
  });

  describe('round-trip conversion', () => {
    it('should preserve data through domain -> DTO -> domain conversion', () => {
      const originalPlan = createValidDomainPlan('OP-2025-00001');

      const dto = OperationPlanMap.toDTO(originalPlan);
      const reconstructedPlan = OperationPlanMap.toDomainFromDTO(dto);

      expect(reconstructedPlan).not.toBeNull();
      expect(reconstructedPlan!.imo).toBe(originalPlan.imo);
      expect(reconstructedPlan!.day.day).toBe(originalPlan.day.day);
      expect(reconstructedPlan!.author.value).toBe(originalPlan.author.value);
      expect(reconstructedPlan!.algorithm.value).toBe(originalPlan.algorithm.value);
      expect(reconstructedPlan!.operations.length).toBe(originalPlan.operations.length);
    });

    it('should preserve data through domain -> persistence -> domain conversion', async () => {
      const originalPlan = createValidDomainPlan('OP-2025-00001');

      const persistence = OperationPlanMap.toPersistence(originalPlan);
      const reconstructedPlan = await OperationPlanMap.toDomain(persistence);

      expect(reconstructedPlan).not.toBeNull();
      expect(reconstructedPlan!.id.toString()).toBe(originalPlan.id.toString());
      expect(reconstructedPlan!.imo).toBe(originalPlan.imo);
      expect(reconstructedPlan!.operations.length).toBe(originalPlan.operations.length);
    });
  });
});

