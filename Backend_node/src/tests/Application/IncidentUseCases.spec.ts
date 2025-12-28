import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import IncidentService from '../../services/IncidentService.js';
import { Incident } from '../../domain/Incident/Entities/Incident.js';

describe('Incident Application Use Cases', () => {
  let mockRepo: any;
  let mockVveRepo: any;
  let service: IncidentService;
  const futureDate = new Date(); futureDate.setDate(futureDate.getDate() + 2);

  beforeEach(() => {
    mockRepo = {
      save: jest.fn(),
      findByDomainId: jest.fn(),
      findAll: jest.fn(),
      findByFilters: jest.fn(),
      findByDateRange: jest.fn(),
      findBySeverity: jest.fn(),
      findByStatus: jest.fn(),
      findByIncidentTypeId: jest.fn(),
      deleteById: jest.fn(),
      findByVveId: jest.fn(),
    };
    mockVveRepo = {};
    const logger = { silly: jest.fn(), debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    service = new IncidentService(mockRepo as any, mockVveRepo as any, logger as any);
  });

  it('create incident full flow returns DTO from service', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: futureDate.toISOString(), creatorId: 'user-123', description: 'desc', severity: 'Minor' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: dto.description });
    expect(incidentOr.isSuccess).toBeTruthy();
    const incident = incidentOr.getValue();

    mockRepo.save.mockResolvedValueOnce(incident);
    const result = await service.createIncident(dto);
    expect(result.isSuccess).toBeTruthy();
    const out = result.getValue();
    expect(out).toHaveProperty('id');
    expect(out.incidentTypeId).toBe(dto.incidentTypeId);
  });

  it('update incident fails when not found', async () => {
    mockRepo.findByDomainId.mockResolvedValueOnce(null);
    const res = await service.updateIncident('INC-404', { incidentTypeId: 'T-INC001' } as any);
    expect(res.isFailure).toBeTruthy();
  });

  it('update incident succeeds and persists changes', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'user-123', description: 'desc' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: dto.description });
    const incident = incidentOr.getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);
    mockRepo.save.mockResolvedValueOnce(incident);

    const res = await service.updateIncident('INC-2025-00001', { incidentTypeId: 'T-INC001', description: 'updated' } as any);
    expect(res.isSuccess).toBeTruthy();
    const out = res.getValue();
    expect(out).toHaveProperty('id');
  });

  it('get incident returns 404 when missing and 200 when exists', async () => {
    mockRepo.findByDomainId.mockResolvedValueOnce(null);
    const r1 = await service.getIncident('INC-404');
    expect(r1.isFailure).toBeTruthy();

    const dto: any = { incidentTypeId: 'T-INC001', startTime: new Date().toISOString(), creatorId: 'user-123' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: '' });
    const incident = incidentOr.getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);
    const r2 = await service.getIncident('INC-2025-00002');
    expect(r2.isSuccess).toBeTruthy();
    expect(r2.getValue()).toHaveProperty('id');
  });

  it('getAll / filters / date-range / severity / status / type / vve flows', async () => {
    const inc = Incident.create({ incidentTypeId: 'T-INC001', startTime: new Date(), severity: 'Minor', creatorId: 'u1', description: '' }).getValue();
    mockRepo.findAll.mockResolvedValueOnce([inc]);
    const all = await service.getAllIncidents();
    expect(all.isSuccess).toBeTruthy();
    expect(all.getValue().length).toBeGreaterThanOrEqual(1);

    mockRepo.findByFilters.mockResolvedValueOnce([inc]);
    const filtered = await service.getFilteredIncidents({ severity: 'Minor' });
    expect(filtered.isSuccess).toBeTruthy();

    const s = new Date(); s.setDate(s.getDate()+1);
    const e = new Date(); e.setDate(e.getDate()+2);
    mockRepo.findByDateRange.mockResolvedValueOnce([inc]);
    const byRange = await service.getIncidentsByDateRange(s, e);
    expect(byRange.isSuccess).toBeTruthy();

    mockRepo.findBySeverity.mockResolvedValueOnce([inc]);
    const bySeverity = await service.getIncidentsBySeverity('Minor');
    expect(bySeverity.isSuccess).toBeTruthy();

    mockRepo.findByStatus.mockResolvedValueOnce([inc]);
    const byStatus = await service.getIncidentsByStatus('Active');
    expect(byStatus.isSuccess).toBeTruthy();

    mockRepo.findByIncidentTypeId.mockResolvedValueOnce([inc]);
    const byType = await service.getIncidentsByType('T-INC001');
    expect(byType.isSuccess).toBeTruthy();

    mockRepo.findByVveId.mockResolvedValueOnce([inc]);
    const byVve = await service.getIncidentsByVveId('VVE-1');
    expect(byVve.isSuccess).toBeTruthy();
  });

  it('delete incident not found and success', async () => {
    mockRepo.findByDomainId.mockResolvedValueOnce(null);
    const r1 = await service.deleteIncident('INC-404');
    expect(r1.isFailure).toBeTruthy();

    const incident = Incident.create({ incidentTypeId: 'T-INC001', startTime: new Date(), severity: 'Minor', creatorId: 'u1', description: '' }).getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);
    mockRepo.deleteById.mockResolvedValueOnce(true);
    const r2 = await service.deleteIncident('INC-2025-00001');
    expect(r2.isSuccess).toBeTruthy();
  });

});
