/**
 * Unit tests for ComplementaryTaskCategoryService
 *
 * Tests the service methods in isolation with mocked repository.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import ComplementaryTaskCategoryService from '../../../services/ComplementaryTaskCategoryService.js';
import type IComplementaryTaskCategoryRepo from '../../../services/IRepos/IComplementaryTaskCategoryRepo.js';
import { ComplementaryTaskCategory } from '../../../domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js';
import { TaskCategoryName } from '../../../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryName.js';
import { TaskCategoryDescription } from '../../../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryDescription.js';
import { TaskDuration } from '../../../domain/ComplementaryTaskCategory/ValueObjects/TaskDuration.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('ComplementaryTaskCategoryService Unit Tests', () => {
  let service: ComplementaryTaskCategoryService;
  let mockRepo: jest.Mocked<IComplementaryTaskCategoryRepo>;
  let mockLogger: any;

  const validInputDTO = {
    name: 'Documentation',
    description: 'Tasks related to documentation',
    duration: { duration: 30, unit: 'minutes' }
  };

  const validInputDTOWithoutDuration = {
    name: 'Documentation',
    description: 'Tasks related to documentation',
    duration: null
  };

  // Helper to create a valid domain ComplementaryTaskCategory
  const createValidDomainCategory = (id: string = 'CTC001', withDuration = true): ComplementaryTaskCategory => {
    const name = TaskCategoryName.create('Documentation').getValue();
    const description = TaskCategoryDescription.create('Tasks related to documentation');
    const duration = withDuration ? TaskDuration.create(30, 'minutes').getValue() : undefined;

    return ComplementaryTaskCategory.create({
      name,
      description,
      duration
    }, new UniqueEntityID(id)).getValue();
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn<any>(),
      update: jest.fn<any>(),
      exists: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
      findByName: jest.fn<any>(),
      deleteById: jest.fn<any>(),
    } as unknown as jest.Mocked<IComplementaryTaskCategoryRepo>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    service = new ComplementaryTaskCategoryService(mockRepo, mockLogger);
  });

  describe('createComplementaryTaskCategory', () => {
    it('should create and return category successfully with duration', async () => {
      const saved = createValidDomainCategory('CTC001', true);
      mockRepo.findByName.mockResolvedValueOnce(null);
      mockRepo.save.mockResolvedValueOnce(saved);

      const result = await service.createComplementaryTaskCategory(validInputDTO as any);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('CTC001');
      expect(result.getValue().name).toBe('Documentation');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should create category without duration', async () => {
      const saved = createValidDomainCategory('CTC002', false);
      mockRepo.findByName.mockResolvedValueOnce(null);
      mockRepo.save.mockResolvedValueOnce(saved);

      const result = await service.createComplementaryTaskCategory(validInputDTOWithoutDuration as any);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('CTC002');
    });

    it('should fail when duplicate name exists', async () => {
      const existing = createValidDomainCategory('CTC001');
      mockRepo.findByName.mockResolvedValueOnce(existing);

      const result = await service.createComplementaryTaskCategory(validInputDTO as any);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('same name');
    });

    it('should fail when name is empty', async () => {
      const invalidDTO = { ...validInputDTO, name: '' } as any;

      const result = await service.createComplementaryTaskCategory(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Name is required');
    });

    it('should fail when name exceeds max length', async () => {
      const invalidDTO = { ...validInputDTO, name: 'A'.repeat(101) } as any;

      const result = await service.createComplementaryTaskCategory(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('100 characters');
    });

    it('should fail when description exceeds max length', async () => {
      const invalidDTO = { ...validInputDTO, description: 'A'.repeat(1001) } as any;

      const result = await service.createComplementaryTaskCategory(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('1000 characters');
    });

    it('should fail when duration format invalid', async () => {
      const invalidDTO = { ...validInputDTO, duration: { duration: 'x', unit: 'minutes' } } as any;

      const result = await service.createComplementaryTaskCategory(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Invalid duration format');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findByName.mockResolvedValueOnce(null);
      mockRepo.save.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.createComplementaryTaskCategory(validInputDTO as any);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');
    });

    it('should log creation steps', async () => {
      const saved = createValidDomainCategory('CTC001');
      mockRepo.findByName.mockResolvedValueOnce(null);
      mockRepo.save.mockResolvedValueOnce(saved);

      await service.createComplementaryTaskCategory(validInputDTO as any);

      expect(mockLogger.silly).toHaveBeenCalledWith('Creating ComplementaryTaskCategory');
    });
  });

  describe('getComplementaryTaskCategoryById', () => {
    it('should return category when found', async () => {
      const cat = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(cat);

      const result = await service.getComplementaryTaskCategoryById('CTC001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('CTC001');
      expect(mockRepo.findById).toHaveBeenCalledWith('CTC001');
    });

    it('should fail when category not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.getComplementaryTaskCategoryById('CTC999');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findById.mockRejectedValueOnce(new Error('Connection timeout'));

      const result = await service.getComplementaryTaskCategoryById('CTC001');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Connection timeout');
    });
  });

  describe('getAllComplementaryTaskCategories', () => {
    it('should return all categories', async () => {
      const cats = [
        createValidDomainCategory('CTC001'),
        createValidDomainCategory('CTC002')
      ];
      mockRepo.findAll.mockResolvedValueOnce(cats as any);

      const result = await service.getAllComplementaryTaskCategories();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findAll).toHaveBeenCalled();
    });

    it('should return empty array when no categories exist', async () => {
      mockRepo.findAll.mockResolvedValueOnce([] as any);

      const result = await service.getAllComplementaryTaskCategories();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });
  });

  describe('getComplementaryTaskCategoryByName', () => {
    it('should return category when found by name', async () => {
      const cat = createValidDomainCategory('CTC001');
      mockRepo.findByName.mockResolvedValueOnce(cat as any);

      const result = await service.getComplementaryTaskCategoryByName('Documentation');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).not.toBeNull();
      expect((result.getValue() as any).id).toBe('CTC001');
    });

    it('should return null when name not found', async () => {
      mockRepo.findByName.mockResolvedValueOnce(null as any);

      const result = await service.getComplementaryTaskCategoryByName('NonExistent');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toBeNull();
    });
  });

  describe('updateComplementaryTaskCategory', () => {
    it('should update category successfully', async () => {
      const existing = createValidDomainCategory('CTC001');
      const updated = createValidDomainCategory('CTC001');

      mockRepo.findById.mockResolvedValueOnce(existing as any);
      mockRepo.findByName.mockResolvedValueOnce(null as any);
      mockRepo.update.mockResolvedValueOnce(updated as any);

      const inputDTO = { ...validInputDTO, id: 'CTC001' } as any;
      const result = await service.updateComplementaryTaskCategory(inputDTO);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.update).toHaveBeenCalled();
    });

    it('should fail when category not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null as any);

      const inputDTO = { ...validInputDTO, id: 'CTC999' } as any;
      const result = await service.updateComplementaryTaskCategory(inputDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when new name conflicts with existing', async () => {
      const existing = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(existing as any);
      // conflict for new name
      mockRepo.findByName.mockResolvedValueOnce({ domainId: 'CTC999' } as any);

      // Use a different name to trigger the uniqueness check
      const inputDTO = { ...validInputDTO, id: 'CTC001', name: 'Conflicting Name' } as any;
      const result = await service.updateComplementaryTaskCategory(inputDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('same name');
    });

    it('should return 400 when validation fails', async () => {
      const existing = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(existing as any);

      const inputDTO = { ...validInputDTO, id: 'CTC001', name: '' } as any;
      mockRepo.findByName.mockResolvedValueOnce(null as any);
      mockRepo.update.mockResolvedValueOnce(existing as any);

      const result = await service.updateComplementaryTaskCategory(inputDTO);

      expect(result.isFailure).toBe(true);
    });
  });

  describe('deleteComplementaryTaskCategoryById', () => {
    it('should delete category when exists', async () => {
      const existing = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(existing as any);
      mockRepo.deleteById.mockResolvedValueOnce(true);

      const result = await service.deleteComplementaryTaskCategoryById('CTC001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toBe(true);
      expect(mockRepo.deleteById).toHaveBeenCalledWith('CTC001');
    });

    it('should fail when category not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null as any);

      const result = await service.deleteComplementaryTaskCategoryById('CTC999');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when repository throws', async () => {
      mockRepo.findById.mockResolvedValueOnce(createValidDomainCategory('CTC001') as any);
      mockRepo.deleteById.mockRejectedValueOnce(new Error('DB error'));

      const result = await service.deleteComplementaryTaskCategoryById('CTC001');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('DB error');
    });
  });

});

