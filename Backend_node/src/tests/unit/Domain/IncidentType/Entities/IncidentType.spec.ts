import { IncidentType } from '../../../../../domain/IncidentType/Entities/IncidentType.js';
import { IncidentTypeName } from '../../../../../domain/IncidentType/ValueObjects/IncidentTypeName.js';
import { IncidentTypeDescription } from '../../../../../domain/IncidentType/ValueObjects/IncidentTypeDescription.js';
import { SeverityLevel } from '../../../../../domain/IncidentType/ValueObjects/SeverityLevel.js';
import { ParentIncidentType } from '../../../../../domain/IncidentType/ValueObjects/ParentIncidentType.js';
import { IncidentTypeID } from '../../../../../domain/IncidentType/ValueObjects/IncidentTypeID.js';
import { UniqueEntityID } from '../../../../../core/domain/UniqueEntityID.js';

describe('IncidentType Entity', () => {
  let validName: IncidentTypeName;
  let validDescription: IncidentTypeDescription;
  let validSeverity: SeverityLevel;

  beforeEach(() => {
    // Setup valid test data
    const nameResult = IncidentTypeName.create('Container damage');
    validName = nameResult.getValue();

    validDescription = IncidentTypeDescription.create('Minor damage to container side');

    const severityResult = SeverityLevel.create('Minor');
    validSeverity = severityResult.getValue();
  });

  describe('create - Valid Incident Types', () => {
    it('should create valid incident type without parent (root)', () => {
      const result = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      });

      expect(result.isSuccess).toBe(true);
      const incidentType = result.getValue();
      expect(incidentType.name).toBe(validName);
      expect(incidentType.description).toBe(validDescription);
      expect(incidentType.severityLevel).toBe(validSeverity);
      expect(incidentType.parentIncidentType).toBeUndefined();
    });

    it('should create incident type with parent', () => {
      const parentIdResult = IncidentTypeID.create('T-INC001');
      const parentId = parentIdResult.getValue();
      const parent = ParentIncidentType.create(parentId, 1);

      const result = IncidentType.create({
        name: validName,
        description: validDescription,
        parentIncidentType: parent,
        severityLevel: validSeverity
      });

      expect(result.isSuccess).toBe(true);
      const incidentType = result.getValue();
      expect(incidentType.parentIncidentType).toBe(parent);
      expect(incidentType.parentIncidentType?.level).toBe(1);
    });

    it('should create incident type with custom ID', () => {
      const customId = new UniqueEntityID('T-INC999');
      const result = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      }, customId);

      expect(result.isSuccess).toBe(true);
      const incidentType = result.getValue();
      expect(incidentType.id.toString()).toBe('T-INC999');
    });
  });

  describe('create - Invalid Incident Types', () => {
    it('should fail when name is missing', () => {
      const result = IncidentType.create({
        name: null as any,
        description: validDescription,
        severityLevel: validSeverity
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('name is null or undefined');
    });

    it('should fail when severity is missing', () => {
      const result = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: null as any
      });

      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('severityLevel is null or undefined');
    });
  });

  describe('Equality', () => {
    it('should be equal when IDs are the same', () => {
      const id = new UniqueEntityID('T-INC001');

      const incident1 = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      }, id).getValue();

      const incident2 = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      }, id).getValue();

      expect(incident1.equals(incident2)).toBe(true);
    });

    it('should not be equal when IDs are different', () => {
      const incident1 = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      }, new UniqueEntityID('T-INC001')).getValue();

      const incident2 = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      }, new UniqueEntityID('T-INC002')).getValue();

      expect(incident1.equals(incident2)).toBe(false);
    });
  });

  describe('Getters', () => {
    it('should return correct property values', () => {
      const result = IncidentType.create({
        name: validName,
        description: validDescription,
        severityLevel: validSeverity
      });

      const incidentType = result.getValue();

      expect(incidentType.name.value).toBe('Container damage');
      expect(incidentType.description.value).toBe('Minor damage to container side');
      expect(incidentType.severityLevel.value).toBe('Minor');
    });

    it('should return parent information when present', () => {
      const parentIdResult = IncidentTypeID.create('T-INC001');
      const parent = ParentIncidentType.create(parentIdResult.getValue(), 2);

      const result = IncidentType.create({
        name: validName,
        description: validDescription,
        parentIncidentType: parent,
        severityLevel: validSeverity
      });

      const incidentType = result.getValue();

      expect(incidentType.parentIncidentType).toBeDefined();
      expect(incidentType.parentIncidentType?.parentIncidentTypeId.id.toString()).toBe('T-INC001');
      expect(incidentType.parentIncidentType?.level).toBe(2);
    });
  });
});

