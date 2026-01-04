import { describe, it, expect } from '@jest/globals';
import { IncidentMap } from '../../../mappers/IncidentMap.js';
import { Incident } from '../../../domain/Incident/Entities/Incident.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('IncidentMap', () => {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 2);

  it('should convert domain to DTO and persistence correctly', () => {
    const res = Incident.create({
      incidentTypeId: 'T-INC001',
      startTime: futureDate,
      severity: 'Minor',
      creatorId: 'user-1',
      description: 'desc',
      affectedVves: ['VVE-1']
    }, new UniqueEntityID('INC-2025-00001'));

    expect(res.isSuccess).toBeTruthy();
    const incident = res.getValue();

    const dto = IncidentMap.toDTO(incident);
    expect(dto.id).toBe('INC-2025-00001');
    expect(dto.incidentTypeId).toBe('T-INC001');
    expect(dto.creatorId).toBe('user-1');
    expect(dto.affectedVves).toEqual(['VVE-1']);

    const persistence = IncidentMap.toPersistence(incident);
    expect(persistence.domainId).toBe('INC-2025-00001');
    expect(persistence.userId).toBe('user-1');
    expect(persistence.affectedVves).toEqual(['VVE-1']);

    const roundTrip = IncidentMap.toDomain({
      domainId: persistence.domainId,
      incidentTypeId: persistence.incidentTypeId,
      startTime: persistence.startTime,
      endTime: persistence.endTime,
      severity: persistence.severity,
      description: persistence.description,
      userId: persistence.userId,
      affectedVves: persistence.affectedVves,
      duration: persistence.duration,
      status: persistence.status
    });

    expect(roundTrip).not.toBeNull();
    expect(roundTrip!.id.toString()).toBe('INC-2025-00001');
  });
});
