/**
 * Unit tests for VveMap (Vessel Visit Execution Mapper)
 *
 * Tests the mapping between domain entities, DTOs, and persistence objects.
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { VveMap } from '../../../mappers/VveMap.js';
import { VesselVisitExecution } from '../../../domain/VesselVisitExecution/Entities/VesselVisitExecution.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';
import type { IVveDTO } from '../../../dto/IVveDTO.js';
import type { IVvePersistence } from '../../../dataschema/IVvePersistence.js';
import { DockID } from '../../../domain/VesselVisitExecution/ValueObjects/DockID.js';
import { VesselVisitExecutionLog } from '../../../domain/VesselVisitExecution/ValueObjects/VesselVisitExecutionLog.js';

describe('VveMap Unit Tests', () => {
  let validVve: VesselVisitExecution;
  let validDTO: IVveDTO;
  let validPersistence: IVvePersistence;

  beforeEach(() => {
    // Create dock VO and log VO to include in domain entity
    const dockVo = DockID.create('D00001').getValue();
    const logDate = new Date('2025-12-27T15:00:00Z');
    const logVo = VesselVisitExecutionLog.createFromISO(logDate.toISOString(), 'Arrived', 'user123').getValue();

    // Create valid domain entity
    validVve = VesselVisitExecution.create({
      vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
      arrivalTime: new Date('2025-12-27T14:30:00Z'),
      userId: 'user123',
      status: 'InProgress',
      dockId: dockVo,
      log: logVo
    }, new UniqueEntityID('2025-APRAM-VVE000001')).getValue();

    // Valid DTO
    validDTO = {
      vveId: '2025-APRAM-VVE000001',
      vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
      arrivalTime: new Date('2025-12-27T14:30:00Z'),
      userId: 'user123',
      status: 'InProgress',
      dockId: 'D00001',
      log: { timestamp: new Date('2025-12-27T15:00:00Z'), userId: 'user123', notes: 'Arrived' }
    };

    // Valid persistence object
    validPersistence = {
      _id: 'someMongoId',
      domainId: '2025-APRAM-VVE000001',
      vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
      arrivalTime: new Date('2025-12-27T14:30:00Z'),
      userId: 'user123',
      status: 'InProgress',
      dockId: 'D00001',
      log: { timestamp: new Date('2025-12-27T15:00:00Z'), userId: 'user123', notes: 'Arrived' }
    };
  });

  describe('toDTO', () => {
    it('should convert domain entity to DTO', () => {
      const dto = VveMap.toDTO(validVve);

      expect(dto).toBeDefined();
      expect(dto.vveId).toBe('2025-APRAM-VVE000001');
      expect(dto.vvnId).toBe('2025-APRAM-000005');
      expect(dto.arrivalTime).toEqual(new Date('2025-12-27T14:30:00Z'));
      expect(dto.userId).toBe('user123');
      expect(dto.status).toBe('InProgress');
      expect(dto.dockId).toBe('D00001');
      expect(dto.log).toBeDefined();
      expect(dto.log!.userId).toBe('user123');
      expect(dto.log!.notes).toBe('Arrived');
      expect(dto.log!.timestamp).toBeInstanceOf(Date);
    });

    it('should handle different status values', () => {
      const statuses = ['InProgress', 'Completed', 'Cancelled'];

      statuses.forEach(status => {
        const vve = VesselVisitExecution.create({
          vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
          arrivalTime: new Date('2025-12-27T14:30:00Z'),
          userId: 'user123',
          status: status
        }, new UniqueEntityID('2025-APRAM-VVE000001')).getValue();

        const dto = VveMap.toDTO(vve);
        expect(dto.status).toBe(status);
      });
    });
  });

  describe('toDomain', () => {
    it('should convert persistence object to domain entity', () => {
      const domain = VveMap.toDomain(validPersistence);

      expect(domain).toBeDefined();
      expect(domain).not.toBeNull();
      expect(domain!.id.toString()).toBe('2025-APRAM-VVE000001');
      expect(domain!.vvnId).toBe('2025-APRAM-000005');
      expect(domain!.arrivalTime).toEqual(new Date('2025-12-27T14:30:00Z'));
      expect(domain!.userId).toBe('user123');
      expect(domain!.status).toBe('InProgress');
    });

    it('should return null when persistence object is null', () => {
      const domain = VveMap.toDomain(null);
      expect(domain).toBeNull();
    });

    it('should return null when persistence object is undefined', () => {
      const domain = VveMap.toDomain(undefined);
      expect(domain).toBeNull();
    });

    it('should handle date as string and convert to Date', () => {
      const persistence = {
        ...validPersistence,
        arrivalTime: '2025-12-27T14:30:00Z' as any
      };

      const domain = VveMap.toDomain(persistence);

      expect(domain).not.toBeNull();
      expect(domain!.arrivalTime).toBeInstanceOf(Date);
    });

    it('should return null when domain creation fails', () => {
      const invalidPersistence = {
        ...validPersistence,
        vvnId: null as any // Invalid
      };

      const domain = VveMap.toDomain(invalidPersistence);
      expect(domain).toBeNull();
    });
  });

  describe('toPersistence', () => {
    it('should convert domain entity to persistence object', () => {
      const persistence = VveMap.toPersistence(validVve);

      expect(persistence).toBeDefined();
      expect(persistence.domainId).toBe('2025-APRAM-VVE000001');
      expect(persistence.vvnId).toBe('2025-APRAM-000005');
      expect(persistence.arrivalTime).toEqual(new Date('2025-12-27T14:30:00Z'));
      expect(persistence.userId).toBe('user123');
      expect(persistence.status).toBe('InProgress');
    });

    it('should not include _id field from domain', () => {
      const persistence = VveMap.toPersistence(validVve);

      // _id should be added by MongoDB, not by the mapper
      expect(persistence).not.toHaveProperty('_id');
    });
  });

  describe('toDomainFromDTO', () => {
    it('should convert DTO to domain entity', () => {
      const domain = VveMap.toDomainFromDTO(validDTO);

      expect(domain).toBeDefined();
      expect(domain).not.toBeNull();
      expect(domain!.id.toString()).toBe('2025-APRAM-VVE000001');
      expect(domain!.vvnId).toBe('2025-APRAM-000005');
      expect(domain!.arrivalTime).toEqual(new Date('2025-12-27T14:30:00Z'));
      expect(domain!.userId).toBe('user123');
      expect(domain!.status).toBe('InProgress');
    });

    it('should create domain entity without ID when vveId is not provided', () => {
      const dtoWithoutId = {
        vvnId: '2025-APRAM-000005',
      vesselIMO: '9074729',
        arrivalTime: new Date('2025-12-27T14:30:00Z'),
        userId: 'user123',
        status: 'InProgress'
      };

      const domain = VveMap.toDomainFromDTO(dtoWithoutId);

      expect(domain).not.toBeNull();
      expect(domain!.vvnId).toBe('2025-APRAM-000005');
    });

    it('should handle date as string and convert to Date', () => {
      const dtoWithStringDate = {
        ...validDTO,
        arrivalTime: '2025-12-27T14:30:00Z' as any
      };

      const domain = VveMap.toDomainFromDTO(dtoWithStringDate);

      expect(domain).not.toBeNull();
      expect(domain!.arrivalTime).toBeInstanceOf(Date);
    });

    it('should return null when DTO conversion fails', () => {
      const invalidDTO = {
        ...validDTO,
        userId: null as any // Invalid
      };

      const domain = VveMap.toDomainFromDTO(invalidDTO);
      expect(domain).toBeNull();
    });
  });

  describe('Round-trip conversions', () => {
    it('should maintain data integrity through domain -> DTO -> domain', () => {
      const dto = VveMap.toDTO(validVve);
      const reconstructedDomain = VveMap.toDomainFromDTO(dto);

      expect(reconstructedDomain).not.toBeNull();
      expect(reconstructedDomain!.vvnId).toBe(validVve.vvnId);
      expect(reconstructedDomain!.arrivalTime).toEqual(validVve.arrivalTime);
      expect(reconstructedDomain!.userId).toBe(validVve.userId);
      expect(reconstructedDomain!.status).toBe(validVve.status);
    });

    it('should maintain data integrity through domain -> persistence -> domain', () => {
      const persistence = VveMap.toPersistence(validVve);
      const reconstructedDomain = VveMap.toDomain(persistence);

      expect(reconstructedDomain).not.toBeNull();
      expect(reconstructedDomain!.vvnId).toBe(validVve.vvnId);
      expect(reconstructedDomain!.arrivalTime).toEqual(validVve.arrivalTime);
      expect(reconstructedDomain!.userId).toBe(validVve.userId);
      expect(reconstructedDomain!.status).toBe(validVve.status);
    });
  });
});

