/**
 * Unit tests for IncidentTypeService
 *
 * Tests the service methods in isolation with mocked repository.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import IncidentTypeService from '../../../services/IncidentTypeService.js';
import type IIncidentTypeRepo from '../../../services/IRepos/IIncidentTypeRepo.js';
import { IncidentType } from '../../../domain/IncidentType/Entities/IncidentType.js';
import { IncidentTypeName } from '../../../domain/IncidentType/ValueObjects/IncidentTypeName.js';
import { IncidentTypeDescription } from '../../../domain/IncidentType/ValueObjects/IncidentTypeDescription.js';
import { SeverityLevel } from '../../../domain/IncidentType/ValueObjects/SeverityLevel.js';
import { ParentIncidentType } from '../../../domain/IncidentType/ValueObjects/ParentIncidentType.js';
import { IncidentTypeID } from '../../../domain/IncidentType/ValueObjects/IncidentTypeID.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('IncidentTypeService Unit Tests', () => {
  let service: IncidentTypeService;
  let mockRepo: jest.Mocked<IIncidentTypeRepo>;
  let mockLogger: any;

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
  });

  describe('createIncidentType', () => {
    it('should create and return incident type successfully without parent', async () => {
      const savedIncident = createValidDomainIncidentType('T-INC001', false);
      mockRepo.save.mockResolvedValueOnce(savedIncident);

      const result = await service.createIncidentType(validInputDTO);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('T-INC001');
      expect(result.getValue().name).toBe('Container damage');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should create incident type with parent and calculate level', async () => {
      // Parent exists with no parent (root, level=0)
      const parent = createValidDomainIncidentType('T-INC001', false);
      mockRepo.findById.mockResolvedValueOnce(parent);

      const savedIncident = createValidDomainIncidentType('T-INC002', true);
      mockRepo.save.mockResolvedValueOnce(savedIncident);

      const result = await service.createIncidentType(validInputDTOWithParent);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.findById).toHaveBeenCalledWith('T-INC001');
      expect(mockRepo.save).toHaveBeenCalled();
    });

    it('should fail when parent does not exist', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.createIncidentType(validInputDTOWithParent);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Parent IncidentType not found');
    });

    it('should fail when name is empty', async () => {
      const invalidDTO = { ...validInputDTO, name: '' };

      const result = await service.createIncidentType(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Name is required');
    });

    it('should fail when name exceeds max length', async () => {
      const invalidDTO = { ...validInputDTO, name: 'A'.repeat(101) };

      const result = await service.createIncidentType(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('100 characters');
    });

    it('should fail when description exceeds max length', async () => {
      const invalidDTO = { ...validInputDTO, description: 'A'.repeat(1001) };

      const result = await service.createIncidentType(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('1000 characters');
    });

    it('should fail when severity is missing', async () => {
      const invalidDTO = { ...validInputDTO, severityLevel: '' };

      const result = await service.createIncidentType(invalidDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Severity level is required');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.save.mockRejectedValueOnce(new Error('Database error'));

      const result = await service.createIncidentType(validInputDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Database error');
    });

    it('should log creation steps', async () => {
      const savedIncident = createValidDomainIncidentType('T-INC001');
      mockRepo.save.mockResolvedValueOnce(savedIncident);

      await service.createIncidentType(validInputDTO);

      expect(mockLogger.silly).toHaveBeenCalledWith('Creating IncidentType');
    });
  });

  describe('getIncidentTypeById', () => {
    it('should return incident type when found', async () => {
      const incident = createValidDomainIncidentType('T-INC001');
      mockRepo.findById.mockResolvedValueOnce(incident);

      const result = await service.getIncidentTypeById('T-INC001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('T-INC001');
      expect(mockRepo.findById).toHaveBeenCalledWith('T-INC001');
    });

    it('should fail when incident type not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const result = await service.getIncidentTypeById('T-INC999');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when repository throws error', async () => {
      mockRepo.findById.mockRejectedValueOnce(new Error('Connection timeout'));

      const result = await service.getIncidentTypeById('T-INC001');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Connection timeout');
    });
  });

  describe('getAllIncidentTypes', () => {
    it('should return all incident types', async () => {
      const incidents = [
        createValidDomainIncidentType('T-INC001'),
        createValidDomainIncidentType('T-INC002')
      ];
      mockRepo.findAll.mockResolvedValueOnce(incidents);

      const result = await service.getAllIncidentTypes();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findAll).toHaveBeenCalled();
    });

    it('should return empty array when no incident types exist', async () => {
      mockRepo.findAll.mockResolvedValueOnce([]);

      const result = await service.getAllIncidentTypes();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });
  });

  describe('getIncidentTypesByParent', () => {
    it('should return children of a parent', async () => {
      const children = [
        createValidDomainIncidentType('T-INC002', true),
        createValidDomainIncidentType('T-INC003', true)
      ];
      mockRepo.findByParent.mockResolvedValueOnce(children);

      const result = await service.getIncidentTypesByParent('T-INC001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(2);
      expect(mockRepo.findByParent).toHaveBeenCalledWith('T-INC001');
    });

    it('should return empty array when parent has no children', async () => {
      mockRepo.findByParent.mockResolvedValueOnce([]);

      const result = await service.getIncidentTypesByParent('T-INC001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });
  });

  describe('updateIncidentType', () => {
    it('should update incident type successfully', async () => {
      const existing = createValidDomainIncidentType('T-INC001');
      const updated = createValidDomainIncidentType('T-INC001');

      mockRepo.findById.mockResolvedValueOnce(existing);
      mockRepo.update.mockResolvedValueOnce(updated);

      const inputDTO = { ...validInputDTO, id: 'T-INC001' } as any;
      const result = await service.updateIncidentType(inputDTO);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.update).toHaveBeenCalled();
    });

    it('should fail when incident type not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      const inputDTO = { ...validInputDTO, id: 'T-INC999' } as any;
      const result = await service.updateIncidentType(inputDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });

    it('should fail when trying to set itself as parent', async () => {
      const existing = createValidDomainIncidentType('T-INC001');
      mockRepo.findById.mockResolvedValueOnce(existing);

      const inputDTO = {
        ...validInputDTO,
        id: 'T-INC001',
        parentIncidentType: { parentIncidentTypeId: 'T-INC001' }
      } as any;

      const result = await service.updateIncidentType(inputDTO);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('cannot be its own parent');
    });

    it('should recalculate level when parent changes', async () => {
      const existing = createValidDomainIncidentType('T-INC002');
      const newParent = createValidDomainIncidentType('T-INC001', true); // has level 1

      mockRepo.findById.mockResolvedValueOnce(existing);
      mockRepo.findById.mockResolvedValueOnce(newParent);
      mockRepo.update.mockResolvedValueOnce(createValidDomainIncidentType('T-INC002', true));

      const inputDTO = {
        ...validInputDTO,
        id: 'T-INC002',
        parentIncidentType: { parentIncidentTypeId: 'T-INC001' }
      } as any;

      const result = await service.updateIncidentType(inputDTO);

      expect(result.isSuccess).toBe(true);
      expect(mockRepo.findById).toHaveBeenCalledWith('T-INC001');
    });
  });

  describe('deleteIncidentTypeById', () => {
    it('should delete incident type without children (cascade=false)', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      mockRepo.findByParent.mockResolvedValueOnce([]);
      mockRepo.deleteById.mockResolvedValueOnce(true);

      const result = await service.deleteIncidentTypeById('T-INC001', false);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toBe(true);
      expect(mockRepo.deleteById).toHaveBeenCalledWith('T-INC001');
    });

    it('should fail when trying to delete node with children without cascade', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      const children = [createValidDomainIncidentType('T-INC002')];
      mockRepo.findByParent.mockResolvedValueOnce(children);

      const result = await service.deleteIncidentTypeById('T-INC001', false);

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('has 1 child');
      expect(result.error).toContain('cascade=true');
    });

    it('should cascade delete node and all descendants', async () => {
      mockRepo.exists.mockResolvedValueOnce(true);
      mockRepo.deleteCascade.mockResolvedValueOnce(4); // deleted 4 nodes

      const result = await service.deleteIncidentTypeById('T-INC001', true);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toBe(4);
      expect(mockRepo.deleteCascade).toHaveBeenCalledWith('T-INC001');
    });

    it('should fail when incident type not found', async () => {
      mockRepo.exists.mockResolvedValueOnce(false);

      const result = await service.deleteIncidentTypeById('T-INC999');

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('not found');
    });
  });

});

