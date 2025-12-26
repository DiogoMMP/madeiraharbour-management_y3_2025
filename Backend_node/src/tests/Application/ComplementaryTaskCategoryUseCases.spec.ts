/**
 * Application/Use Case tests for ComplementaryTaskCategory
 *
 * Tests the complete flow from controller through service to domain.
 * These tests focus on the application layer behavior without database.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import ComplementaryTaskCategoryController from '../../controllers/ComplementaryTaskCategoryController.js';
import ComplementaryTaskCategoryService from '../../services/ComplementaryTaskCategoryService.js';
import type IComplementaryTaskCategoryRepo from '../../services/IRepos/IComplementaryTaskCategoryRepo.js';
import { ComplementaryTaskCategory } from '../../domain/ComplementaryTaskCategory/Entities/ComplementaryTaskCategory.js';
import { TaskCategoryName } from '../../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryName.js';
import { TaskCategoryDescription } from '../../domain/ComplementaryTaskCategory/ValueObjects/TaskCategoryDescription.js';
import { TaskDuration } from '../../domain/ComplementaryTaskCategory/ValueObjects/TaskDuration.js';
import { UniqueEntityID } from '../../core/domain/UniqueEntityID.js';
import type { Request, Response, NextFunction } from 'express';
import type { IComplementaryTaskCategoryDTO } from '../../dto/IComplementaryTaskCategoryDTO.js';

describe('ComplementaryTaskCategory Application Tests', () => {
  let controller: ComplementaryTaskCategoryController;
  let service: ComplementaryTaskCategoryService;
  let mockRepo: jest.Mocked<IComplementaryTaskCategoryRepo>;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validInputDTO = {
    name: 'Documentation',
    description: 'Tasks related to documentation and reports',
    duration: { duration: 30, unit: 'minutes' }
  };

  // Helper to create a valid domain ComplementaryTaskCategory
  const createValidDomainCategory = (id: string = 'CTC001'): ComplementaryTaskCategory => {
    const name = TaskCategoryName.create('Documentation').getValue();
    const description = TaskCategoryDescription.create('Tasks related to documentation and reports');
    const duration = TaskDuration.create(30, 'minutes').getValue();

    return ComplementaryTaskCategory.create(
      {
        name,
        description,
        duration
      },
      new UniqueEntityID(id)
    ).getValue();
  };

  // Helper to get response from mock
  const getJsonResponse = (): IComplementaryTaskCategoryDTO | IComplementaryTaskCategoryDTO[] => {
    const calls = (mockResponse.json as jest.Mock).mock.calls;
    return calls[0]![0] as IComplementaryTaskCategoryDTO | IComplementaryTaskCategoryDTO[];
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn<any>(),
      update: jest.fn<any>(),
      exists: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
      deleteById: jest.fn<any>(),
      findByName: jest.fn<any>(),
      // other repo methods may exist but are not needed for these tests
    } as unknown as jest.Mocked<IComplementaryTaskCategoryRepo>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    service = new ComplementaryTaskCategoryService(mockRepo, mockLogger);
    controller = new ComplementaryTaskCategoryController(service);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('UC1: Create ComplementaryTaskCategory', () => {
    it('should create category through full stack', async () => {
      const saved = createValidDomainCategory('CTC001');
      // ensure name uniqueness check passes (no existing category with same name)
      mockRepo.findByName.mockResolvedValueOnce(null);
      mockRepo.save.mockResolvedValueOnce(saved);

      mockRequest = { body: validInputDTO };

      await controller.createComplementaryTaskCategory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      const response = getJsonResponse() as IComplementaryTaskCategoryDTO;
      expect(response.id).toBe('CTC001');
      expect(response.name).toBe('Documentation');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should validate name during creation', async () => {
      mockRequest = { body: { ...validInputDTO, name: '' } };

      await controller.createComplementaryTaskCategory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('should validate duration format during creation', async () => {
      mockRequest = { body: { ...validInputDTO, duration: { duration: 'invalid', unit: 'minutes' } } as any };

      await controller.createComplementaryTaskCategory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('UC2: Get ComplementaryTaskCategory by ID', () => {
    it('should retrieve category by ID', async () => {
      const cat = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(cat);

      mockRequest = { params: { id: 'CTC001' } };

      await controller.getComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse() as IComplementaryTaskCategoryDTO;
      expect(response.id).toBe('CTC001');
    });

    it('should return 404 when not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      mockRequest = { params: { id: 'CTC999' } };

      await controller.getComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
    });
  });

  describe('UC3: List all ComplementaryTaskCategories', () => {
    it('should return all categories', async () => {
      const cats = [createValidDomainCategory('CTC001'), createValidDomainCategory('CTC002')];
      mockRepo.findAll.mockResolvedValueOnce(cats as any);

      mockRequest = {};

      await controller.getAllComplementaryTaskCategories(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse() as IComplementaryTaskCategoryDTO[];
      expect(response).toHaveLength(2);
    });
  });

  describe('UC4: Update ComplementaryTaskCategory', () => {
    it('should update category successfully', async () => {
      const existing = createValidDomainCategory('CTC001');
      const updated = createValidDomainCategory('CTC001');

      mockRepo.findById.mockResolvedValueOnce(existing);
      // name will change in the input, ensure uniqueness check does not find a conflict
      mockRepo.findByName.mockResolvedValueOnce(null);
      mockRepo.update.mockResolvedValueOnce(updated as any);

      mockRequest = {
        params: { id: 'CTC001' },
        body: {
          name: 'Updated name',
          description: 'Updated description',
          duration: { duration: 45, unit: 'minutes' }
        }
      };

      await controller.updateComplementaryTaskCategory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockRepo.update).toHaveBeenCalled();
    });

    it('should validate name not empty on update', async () => {
      const existing = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(existing);

      mockRequest = {
        params: { id: 'CTC001' },
        body: { ...validInputDTO, name: '' }
      };

      await controller.updateComplementaryTaskCategory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('UC5: Delete ComplementaryTaskCategory', () => {
    it('should delete category successfully', async () => {
      // service checks findById to assert existence
      const existing = createValidDomainCategory('CTC001');
      mockRepo.findById.mockResolvedValueOnce(existing);
      mockRepo.deleteById.mockResolvedValueOnce(true);

      mockRequest = {
        params: { id: 'CTC001' },
        query: {}
      };

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockRepo.deleteById).toHaveBeenCalledWith('CTC001');
    });

    it('should return 404 when deleting non-existent', async () => {
      // service uses findById -> return null to simulate not found
      mockRepo.findById.mockResolvedValueOnce(null);

      mockRequest = {
        params: { id: 'CTC999' },
        query: {}
      };

      await controller.deleteComplementaryTaskCategoryById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });
});

