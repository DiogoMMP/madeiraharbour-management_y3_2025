/**
 * Unit tests for ComplementaryTaskCategoryMap
 *
 * Tests the mapper methods for converting between domain objects, DTOs, and persistence.
 */

import { describe, it, expect } from '@jest/globals';
import { ComplementaryTaskCategoryMap } from '../../../mappers/ComplementaryTaskCategoryMap.js';
import { ComplementaryTaskCategory } from '../../../domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js';
import { TaskCategoryName } from '../../../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryName.js';
import { TaskCategoryDescription } from '../../../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryDescription.js';
import { TaskDuration } from '../../../domain/ComplementaryTaskCategory/ValueObjects/TaskDuration.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('ComplementaryTaskCategoryMap', () => {
  // Helper to create a valid domain ComplementaryTaskCategory
  const createValidDomainCategory = (id: string = 'CTC001', withDuration = true): ComplementaryTaskCategory => {
    const name = TaskCategoryName.create('Documentation').getValue();
    const description = TaskCategoryDescription.create('Tasks related to documentation and reports');
    const duration = withDuration ? TaskDuration.create(30, 'minutes').getValue() : undefined;

    return ComplementaryTaskCategory.create({
      name,
      description,
      duration
    }, new UniqueEntityID(id)).getValue();
  };

  const validDTOWithoutDuration = {
    name: 'Documentation',
    description: 'Tasks related to documentation and reports',
    duration: null
  };

  const validDTOWithDuration = {
    name: 'Documentation',
    description: 'Tasks related to documentation and reports',
    duration: { duration: 30, unit: 'minutes' }
  };

  describe('toDTO', () => {
    it('should convert domain ComplementaryTaskCategory to DTO without duration', () => {
      const domainCat = createValidDomainCategory('CTC001', false);

      const dto = ComplementaryTaskCategoryMap.toDTO(domainCat);

      expect(dto.id).toBe('CTC001');
      expect(dto.name).toBe('Documentation');
      expect(dto.description).toBe('Tasks related to documentation and reports');
      expect(dto.duration).toBeNull();
    });

    it('should convert domain ComplementaryTaskCategory to DTO with duration', () => {
      const domainCat = createValidDomainCategory('CTC002', true);

      const dto = ComplementaryTaskCategoryMap.toDTO(domainCat);

      expect(dto.id).toBe('CTC002');
      expect(dto.duration).not.toBeNull();
      expect((dto.duration as any).duration).toBe(30);
      expect((dto.duration as any).unit).toBe('minutes');
    });
  });

  describe('toDomainFromDTO', () => {
    it('should convert valid DTO to domain without duration', () => {
      const domainCat = ComplementaryTaskCategoryMap.toDomainFromDTO(validDTOWithoutDuration);

      expect(domainCat).not.toBeNull();
      expect(domainCat!.name.value).toBe('Documentation');
      expect(domainCat!.description.value).toBe('Tasks related to documentation and reports');
      expect(domainCat!.duration).toBeUndefined();
    });

    it('should convert valid DTO to domain with duration', () => {
      const domainCat = ComplementaryTaskCategoryMap.toDomainFromDTO(validDTOWithDuration);

      expect(domainCat).not.toBeNull();
      expect(domainCat!.duration!.value).toBe(30);
      expect(domainCat!.duration!.unit).toBe('minutes');
    });

    it('should return null for invalid name (too long)', () => {
      const invalidDTO = { ...validDTOWithDuration, name: 'A'.repeat(101) };

      const domainCat = ComplementaryTaskCategoryMap.toDomainFromDTO(invalidDTO);

      expect(domainCat).toBeNull();
    });

    it('should return null for invalid duration', () => {
      const invalidDTO = { ...validDTOWithDuration, duration: { duration: 'x', unit: 'minutes' } as any };

      const domainCat = ComplementaryTaskCategoryMap.toDomainFromDTO(invalidDTO);

      expect(domainCat).toBeNull();
    });

    it('should handle custom ID when provided', () => {
      const domainCat = ComplementaryTaskCategoryMap.toDomainFromDTO(validDTOWithoutDuration, 'CTC999');

      expect(domainCat).not.toBeNull();
      expect(domainCat!.id.toString()).toBe('CTC999');
    });
  });

  describe('toPersistence', () => {
    it('should convert domain ComplementaryTaskCategory to persistence format without duration', () => {
      const domainCat = createValidDomainCategory('CTC001', false);

      const persistence = ComplementaryTaskCategoryMap.toPersistence(domainCat);

      expect(persistence.domainId).toBe('CTC001');
      expect(persistence.name).toBe('Documentation');
      expect(persistence.description).toBe('Tasks related to documentation and reports');
      expect(persistence.duration === undefined || persistence.duration === null).toBeTruthy();
    });

    it('should convert domain ComplementaryTaskCategory to persistence format with duration', () => {
      const domainCat = createValidDomainCategory('CTC002', true);

      const persistence = ComplementaryTaskCategoryMap.toPersistence(domainCat);

      expect(persistence.domainId).toBe('CTC002');
      expect(persistence.duration).toBeDefined();
      expect(persistence.duration?.duration).toBe(30);
      expect(persistence.duration?.unit).toBe('minutes');
    });
  });

  describe('toDomain', () => {
    it('should convert persistence object to domain without duration', async () => {
      const persistenceData = {
        domainId: 'CTC001',
        name: 'Documentation',
        description: 'Tasks related to documentation and reports',
      } as any;

      const domainCat = await ComplementaryTaskCategoryMap.toDomain(persistenceData);

      expect(domainCat).not.toBeNull();
      expect(domainCat!.id.toString()).toBe('CTC001');
      expect(domainCat!.name.value).toBe('Documentation');
    });

    it('should convert persistence object to domain with duration', async () => {
      const persistenceData = {
        domainId: 'CTC002',
        name: 'Documentation',
        description: 'Tasks related to documentation and reports',
        duration: { duration: 30, unit: 'minutes' }
      } as any;

      const domainCat = await ComplementaryTaskCategoryMap.toDomain(persistenceData);

      expect(domainCat).not.toBeNull();
      expect(domainCat!.duration).toBeDefined();
      expect(domainCat!.duration!.value).toBe(30);
      expect(domainCat!.duration!.unit).toBe('minutes');
    });

    it('should return null for invalid persistence data', async () => {
      const invalidData = {
        domainId: 'CTC001',
        name: '',
        description: 'Test'
      } as any;

      const domainCat = await ComplementaryTaskCategoryMap.toDomain(invalidData);

      expect(domainCat).toBeNull();
    });

    it('should return null when persistence data is null', async () => {
      const domainCat = await ComplementaryTaskCategoryMap.toDomain(null);

      expect(domainCat).toBeNull();
    });
  });
});

