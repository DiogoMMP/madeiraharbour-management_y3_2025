/**
 * Application/Use Case tests for IncidentType
 *
 * Tests the complete flow from controller through service to domain.
 * These tests focus on the application layer behavior without database.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import IncidentTypeController from '../../controllers/IncidentTypeController.js';
import IncidentTypeService from '../../services/IncidentTypeService.js';
import type IIncidentTypeRepo from '../../services/IRepos/IIncidentTypeRepo.js';
import { IncidentType } from '../../domain/IncidentType/Entities/IncidentType.js';
import { IncidentTypeName } from '../../domain/IncidentType/ValueObjects/IncidentTypeName.js';
import { IncidentTypeDescription } from '../../domain/IncidentType/ValueObjects/IncidentTypeDescription.js';
import { SeverityLevel } from '../../domain/IncidentType/ValueObjects/SeverityLevel.js';
import { ParentIncidentType } from '../../domain/IncidentType/ValueObjects/ParentIncidentType.js';
import { IncidentTypeID } from '../../domain/IncidentType/ValueObjects/IncidentTypeID.js';
import { UniqueEntityID } from '../../core/domain/UniqueEntityID.js';
import type { Request, Response, NextFunction } from 'express';
import type { IIncidentTypeDTO } from '../../dto/IIncidentTypeDTO.js';

describe('IncidentType Application Tests', () => {
  let controller: IncidentTypeController;
  let service: IncidentTypeService;
  let mockRepo: jest.Mocked<IIncidentTypeRepo>;
  let mockLogger: any;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  const validInputDTO = {
    name: 'Container damage',
    description: 'Minor damage to container side',
    severityLevel: 'Minor'
  };

  const validInputDTOWithParent = {
    name: 'Structural damage',
    description: 'Critical structural failure',
    parentIncidentType: {
      parentIncidentTypeId: 'T-INC001'
    },
    severityLevel: 'Critical'
  };

  // Helper to create a valid domain IncidentType
  const createValidDomainIncidentType = (id: string = 'T-INC001', withParent = false): IncidentType => {
    const name = IncidentTypeName.create('Container damage').getValue();
    const description = IncidentTypeDescription.create('Minor damage to container side');
    const severity = SeverityLevel.create('Minor').getValue();

    let parent: ParentIncidentType | undefined = undefined;
    if (withParent) {
      const parentId = IncidentTypeID.create('T-INC001').getValue();
      parent = ParentIncidentType.create(parentId, 1);
    }

    return IncidentType.create({
      name,
      description,
      parentIncidentType: parent,
      severityLevel: severity
    }, new UniqueEntityID(id)).getValue();
  };

  // Helper to get response from mock
  const getJsonResponse = (): IIncidentTypeDTO | IIncidentTypeDTO[] => {
    const calls = (mockResponse.json as jest.Mock).mock.calls;
    return calls[0]![0] as IIncidentTypeDTO | IIncidentTypeDTO[];
  };

  beforeEach(() => {
    mockRepo = {
      save: jest.fn<any>(),
      update: jest.fn<any>(),
      exists: jest.fn<any>(),
      findById: jest.fn<any>(),
      findAll: jest.fn<any>(),
      findByParent: jest.fn<any>(),
      deleteById: jest.fn<any>(),
      deleteCascade: jest.fn<any>(),
      deleteByParent: jest.fn<any>(),
    } as unknown as jest.Mocked<IIncidentTypeRepo>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      error: jest.fn(),
      silly: jest.fn(),
    };

    service = new IncidentTypeService(mockRepo, mockLogger);
    controller = new IncidentTypeController(service);

    mockResponse = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn().mockReturnThis() as any,
    };

    mockNext = jest.fn();
  });

  describe('UC1: Create IncidentType without parent (root)', () => {
    it('should create root incident type through full stack', async () => {
      const savedIncident = createValidDomainIncidentType('T-INC001', false);
      mockRepo.save.mockResolvedValueOnce(savedIncident);

      mockRequest = { body: validInputDTO };

      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      const response = getJsonResponse() as IIncidentTypeDTO;
      expect(response.id).toBe('T-INC001');
      expect(response.name).toBe('Container damage');
      expect(response.parentIncidentType).toBeNull();
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should validate name during creation', async () => {
      mockRequest = { body: { ...validInputDTO, name: '' } };

      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('should validate severity level during creation', async () => {
      mockRequest = { body: { ...validInputDTO, severityLevel: 'Invalid' } };

      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('UC2: Create IncidentType with parent (hierarchical)', () => {
    it('should create child incident type with calculated level', async () => {
      // Parent exists
      const parent = createValidDomainIncidentType('T-INC001', false);
      mockRepo.findById.mockResolvedValueOnce(parent);

      const savedChild = createValidDomainIncidentType('T-INC002', true);
      mockRepo.save.mockResolvedValueOnce(savedChild);

      mockRequest = { body: validInputDTOWithParent };

      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockRepo.findById).toHaveBeenCalledWith('T-INC001'); // Fetched parent
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should fail when parent does not exist', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      mockRequest = { body: validInputDTOWithParent };

      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('UC3: Get IncidentType by ID', () => {
    it('should retrieve incident type by ID', async () => {
      const incident = createValidDomainIncidentType('T-INC001');
      mockRepo.findById.mockResolvedValueOnce(incident);

      mockRequest = { params: { id: 'T-INC001' } };

      await controller.getIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse() as IIncidentTypeDTO;
      expect(response.id).toBe('T-INC001');
    });

    it('should return 404 when incident type not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      mockRequest = { params: { id: 'T-INC999' } };

      await controller.getIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
    });
  });

  describe('UC4: List all IncidentTypes', () => {
    it('should return all incident types', async () => {
      const incidents = [
        createValidDomainIncidentType('T-INC001', false),
        createValidDomainIncidentType('T-INC002', true)
      ];
      mockRepo.findAll.mockResolvedValueOnce(incidents);

      mockRequest = {};

      await controller.getAllIncidentTypes(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse() as IIncidentTypeDTO[];
      expect(response).toHaveLength(2);
    });
  });

  describe('UC5: Get IncidentTypes by parent', () => {
    it('should return children of a parent', async () => {
      const children = [
        createValidDomainIncidentType('T-INC002', true),
        createValidDomainIncidentType('T-INC003', true)
      ];
      mockRepo.findByParent.mockResolvedValueOnce(children);

      mockRequest = { params: { parentId: 'T-INC001' } };

      await controller.getIncidentTypesByParent(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse() as IIncidentTypeDTO[];
      expect(response).toHaveLength(2);
      expect(mockRepo.findByParent).toHaveBeenCalledWith('T-INC001');
    });
  });

  describe('UC6: Update IncidentType', () => {
    it('should update incident type successfully', async () => {
      const existing = createValidDomainIncidentType('T-INC001');
      const updated = createValidDomainIncidentType('T-INC001');

      mockRepo.findById.mockResolvedValueOnce(existing);
      mockRepo.update.mockResolvedValueOnce(updated);

      mockRequest = {
        params: { id: 'T-INC001' },
        body: {
          name: 'Updated name',
          description: 'Updated description',
          severityLevel: 'Major'
        }
      };

      await controller.updateIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockRepo.update).toHaveBeenCalled();
    });

    it('should prevent setting itself as parent', async () => {
      const existing = createValidDomainIncidentType('T-INC001');
      mockRepo.findById.mockResolvedValueOnce(existing);

      mockRequest = {
        params: { id: 'T-INC001' },
        body: {
          ...validInputDTO,
          parentIncidentType: { parentIncidentTypeId: 'T-INC001' }
        }
      };

      await controller.updateIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });

    it('should recalculate level when parent changes', async () => {
      const existing = createValidDomainIncidentType('T-INC002', false);
      const newParent = createValidDomainIncidentType('T-INC001', true); // has level 1

      mockRepo.findById.mockResolvedValueOnce(existing);
      mockRepo.findById.mockResolvedValueOnce(newParent);
      mockRepo.update.mockResolvedValueOnce(createValidDomainIncidentType('T-INC002', true));

      mockRequest = {
        params: { id: 'T-INC002' },
        body: {
          ...validInputDTO,
          parentIncidentType: { parentIncidentTypeId: 'T-INC001' }
        }
      };

      await controller.updateIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      // Should have fetched parent to calculate new level
      expect(mockRepo.findById).toHaveBeenCalledWith('T-INC001');
    });
  });

  describe('UC7: Delete IncidentType without cascade', () => {
    it('should delete leaf node successfully', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      mockRepo.findByParent.mockResolvedValueOnce([]); // No children
      mockRepo.deleteById.mockResolvedValueOnce(true);

      mockRequest = {
        params: { id: 'T-INC003' },
        query: {}
      };

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockRepo.deleteById).toHaveBeenCalledWith('T-INC003');
    });

    it('should fail when trying to delete node with children', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      const children = [createValidDomainIncidentType('T-INC002')];
      mockRepo.findByParent.mockResolvedValueOnce(children);

      mockRequest = {
        params: { id: 'T-INC001' },
        query: {}
      };

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
    });
  });

  describe('UC8: Delete IncidentType with cascade', () => {
    it('should cascade delete node and all descendants', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      mockRepo.deleteCascade.mockResolvedValueOnce(4); // Deleted 4 nodes

      mockRequest = {
        params: { id: 'T-INC001' },
        query: { cascade: 'true' }
      };

      await controller.deleteIncidentTypeById(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      const response = getJsonResponse() as any;
      expect(response.deletedCount).toBe(4);
      expect(mockRepo.deleteCascade).toHaveBeenCalledWith('T-INC001');
    });
  });

  describe('UC9: Complex hierarchical scenario', () => {
    it('should handle multi-level hierarchy correctly', async () => {
      // Create root
      const root = createValidDomainIncidentType('T-INC001', false);
      mockRepo.save.mockResolvedValueOnce(root);

      mockRequest = { body: validInputDTO };
      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      jest.clearAllMocks();

      // Create child (level 1)
      mockRepo.findById.mockResolvedValueOnce(root); // Parent check
      const child1 = createValidDomainIncidentType('T-INC002', true);
      mockRepo.save.mockResolvedValueOnce(child1);

      mockRequest = { body: validInputDTOWithParent };
      await controller.createIncidentType(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockRepo.findById).toHaveBeenCalledWith('T-INC001');
      expect(mockRepo.save).toHaveBeenCalled();
    });
  });
});

