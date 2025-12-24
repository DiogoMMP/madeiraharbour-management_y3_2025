/**
 * Unit tests for IncidentTypeMap
 *
 * Tests the mapper methods for converting between domain objects, DTOs, and persistence.
 */

import { describe, it, expect } from '@jest/globals';
import { IncidentTypeMap } from '../../../mappers/IncidentTypeMap.js';
import { IncidentType } from '../../../domain/IncidentType/Entities/IncidentType.js';
import { IncidentTypeName } from '../../../domain/IncidentType/ValueObjects/IncidentTypeName.js';
import { IncidentTypeDescription } from '../../../domain/IncidentType/ValueObjects/IncidentTypeDescription.js';
import { SeverityLevel } from '../../../domain/IncidentType/ValueObjects/SeverityLevel.js';
import { ParentIncidentType } from '../../../domain/IncidentType/ValueObjects/ParentIncidentType.js';
import { IncidentTypeID } from '../../../domain/IncidentType/ValueObjects/IncidentTypeID.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('IncidentTypeMap', () => {
  // Helper to create a valid domain IncidentType
  const createValidDomainIncidentType = (id: string = 'T-INC001', withParent = false): IncidentType => {
    const name = IncidentTypeName.create('Container damage').getValue();
    const description = IncidentTypeDescription.create('Minor damage to container side');
    const severity = SeverityLevel.create('Minor').getValue();

    let parent: ParentIncidentType | undefined = undefined;
    if (withParent) {
      const parentId = IncidentTypeID.create('T-INC999').getValue();
      parent = ParentIncidentType.create(parentId, 1);
    }

    return IncidentType.create({
      name,
      description,
      parentIncidentType: parent,
      severityLevel: severity
    }, new UniqueEntityID(id)).getValue();
  };

  const validDTOWithoutParent = {
    name: 'Container damage',
    description: 'Minor damage to container side',
    severityLevel: 'Minor'
  };

  const validDTOWithParent = {
    name: 'Structural damage',
    description: 'Critical structural failure',
    parentIncidentType: {
      parentIncidentTypeId: 'T-INC001',
      level: 1
    },
    severityLevel: 'Critical'
  };

  describe('toDTO', () => {
    it('should convert domain IncidentType to DTO without parent', () => {
      const domainIncident = createValidDomainIncidentType('T-INC001', false);

      const dto = IncidentTypeMap.toDTO(domainIncident);

      expect(dto.id).toBe('T-INC001');
      expect(dto.name).toBe('Container damage');
      expect(dto.description).toBe('Minor damage to container side');
      expect(dto.severityLevel).toBe('Minor');
      expect(dto.parentIncidentType).toBeNull();
    });

    it('should convert domain IncidentType to DTO with parent', () => {
      const domainIncident = createValidDomainIncidentType('T-INC002', true);

      const dto = IncidentTypeMap.toDTO(domainIncident);

      expect(dto.id).toBe('T-INC002');
      expect(dto.parentIncidentType).not.toBeNull();
      expect(dto.parentIncidentType?.parentIncidentTypeId).toBe('T-INC999');
      expect(dto.parentIncidentType?.level).toBe(1);
    });

    it('should preserve severity level in DTO', () => {
      const domainIncident = createValidDomainIncidentType();

      const dto = IncidentTypeMap.toDTO(domainIncident);

      expect(dto.severityLevel).toBe('Minor');
    });
  });

  describe('toDomainFromDTO', () => {
    it('should convert valid DTO to domain IncidentType without parent', () => {
      const domainIncident = IncidentTypeMap.toDomainFromDTO(validDTOWithoutParent);

      expect(domainIncident).not.toBeNull();
      expect(domainIncident!.name.value).toBe('Container damage');
      expect(domainIncident!.description.value).toBe('Minor damage to container side');
      expect(domainIncident!.severityLevel.value).toBe('Minor');
      expect(domainIncident!.parentIncidentType).toBeUndefined();
    });

    it('should convert valid DTO to domain IncidentType with parent', () => {
      const domainIncident = IncidentTypeMap.toDomainFromDTO(validDTOWithParent);

      expect(domainIncident).not.toBeNull();
      expect(domainIncident!.name.value).toBe('Structural damage');
      expect(domainIncident!.parentIncidentType).toBeDefined();
      expect(domainIncident!.parentIncidentType!.parentIncidentTypeId.id.toString()).toBe('T-INC001');
      expect(domainIncident!.parentIncidentType!.level).toBe(1);
    });

    it('should return null for invalid name (too long)', () => {
      const invalidDTO = { ...validDTOWithoutParent, name: 'A'.repeat(101) };

      const domainIncident = IncidentTypeMap.toDomainFromDTO(invalidDTO);

      expect(domainIncident).toBeNull();
    });

    it('should return null for invalid severity level', () => {
      const invalidDTO = { ...validDTOWithoutParent, severityLevel: 'InvalidLevel' };

      const domainIncident = IncidentTypeMap.toDomainFromDTO(invalidDTO);

      expect(domainIncident).toBeNull();
    });

    it('should return null for invalid parent ID format', () => {
      const invalidDTO = {
        ...validDTOWithParent,
        parentIncidentType: {
          parentIncidentTypeId: 'INVALID',
          level: 1
        }
      };

      const domainIncident = IncidentTypeMap.toDomainFromDTO(invalidDTO);

      expect(domainIncident).toBeNull();
    });

    it('should handle custom ID when provided', () => {
      const domainIncident = IncidentTypeMap.toDomainFromDTO(validDTOWithoutParent, 'T-INC999');

      expect(domainIncident).not.toBeNull();
      expect(domainIncident!.id.toString()).toBe('T-INC999');
    });
  });

  describe('toPersistence', () => {
    it('should convert domain IncidentType to persistence format without parent', () => {
      const domainIncident = createValidDomainIncidentType('T-INC001', false);

      const persistence = IncidentTypeMap.toPersistence(domainIncident);

      expect(persistence.domainId).toBe('T-INC001');
      expect(persistence.name).toBe('Container damage');
      expect(persistence.description).toBe('Minor damage to container side');
      expect(persistence.severityLevel).toBe('Minor');
      // Mapper persists explicit null when parent is absent
      expect(persistence.parentIncidentType === undefined || persistence.parentIncidentType === null).toBeTruthy();
    });

    it('should convert domain IncidentType to persistence format with parent', () => {
      const domainIncident = createValidDomainIncidentType('T-INC002', true);

      const persistence = IncidentTypeMap.toPersistence(domainIncident);

      expect(persistence.domainId).toBe('T-INC002');
      expect(persistence.parentIncidentType).toBeDefined();
      expect(persistence.parentIncidentType?.parentIncidentTypeId).toBe('T-INC999');
      expect(persistence.parentIncidentType?.level).toBe(1);
    });
  });

  describe('toDomain', () => {
    it('should convert persistence object to domain without parent', async () => {
      const persistenceData = {
        domainId: 'T-INC001',
        name: 'Container damage',
        description: 'Minor damage to container side',
        severityLevel: 'Minor'
      };

      const domainIncident = await IncidentTypeMap.toDomain(persistenceData);

      expect(domainIncident).not.toBeNull();
      expect(domainIncident!.id.toString()).toBe('T-INC001');
      expect(domainIncident!.name.value).toBe('Container damage');
      expect(domainIncident!.severityLevel.value).toBe('Minor');
    });

    it('should convert persistence object to domain with parent', async () => {
      const persistenceData = {
        domainId: 'T-INC002',
        name: 'Structural damage',
        description: 'Critical failure',
        parentIncidentType: {
          parentIncidentTypeId: 'T-INC001',
          level: 1
        },
        severityLevel: 'Critical'
      };

      const domainIncident = await IncidentTypeMap.toDomain(persistenceData);

      expect(domainIncident).not.toBeNull();
      expect(domainIncident!.parentIncidentType).toBeDefined();
      expect(domainIncident!.parentIncidentType!.parentIncidentTypeId.id.toString()).toBe('T-INC001');
      expect(domainIncident!.parentIncidentType!.level).toBe(1);
    });

    it('should return null for invalid persistence data', async () => {
      const invalidData = {
        domainId: 'T-INC001',
        name: '',
        description: 'Test',
        severityLevel: 'Minor'
      };

      const domainIncident = await IncidentTypeMap.toDomain(invalidData);

      expect(domainIncident).toBeNull();
    });

    it('should return null when persistence data is null', async () => {
      const domainIncident = await IncidentTypeMap.toDomain(null);

      expect(domainIncident).toBeNull();
    });
  });
});

