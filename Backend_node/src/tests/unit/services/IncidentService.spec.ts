import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import IncidentService from '../../../services/IncidentService.js';
import { Incident } from '../../../domain/Incident/Entities/Incident.js';

describe('IncidentService', () => {
  let mockRepo: any;
  let mockVveRepo: any;
  let service: IncidentService;

  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 3);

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

    // Provide a logger with the methods used by the service to avoid runtime errors
    const logger = { silly: jest.fn(), debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() };
    service = new IncidentService(mockRepo as any, mockVveRepo as any, logger as any);
  });

  it('createIncident fails when DTO invalid (missing creatorId)', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: futureDate.toISOString(), creatorId: '' };
    const res = await service.createIncident(dto);
    expect(res.isFailure).toBeTruthy();
  });

  it('createIncident succeeds and calls repo.save', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: futureDate.toISOString(), creatorId: 'user-1', description: 'd', severity: 'Minor' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: dto.description });
    expect(incidentOr.isSuccess).toBeTruthy();
    const incident = incidentOr.getValue();
    mockRepo.save.mockResolvedValueOnce(incident);

    const res = await service.createIncident(dto);
    expect(res.isSuccess).toBeTruthy();
    expect(mockRepo.save).toHaveBeenCalled();
  });

  it('updateIncident returns failure when incident not found', async () => {
    mockRepo.findByDomainId.mockResolvedValueOnce(null);
    const res = await service.updateIncident('NON-EXIST', { incidentTypeId: 'T-INC001' } as any);
    expect(res.isFailure).toBeTruthy();
  });

  it('updateIncident prevents changing creatorId', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: futureDate.toISOString(), creatorId: 'user-1' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);

    const res = await service.updateIncident('INC-2025-00001', { creatorId: 'other' } as any);
    expect(res.isFailure).toBeTruthy();
  });

  it('updateIncident requires endTime to resolve', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: futureDate.toISOString(), creatorId: 'user-1' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);

    const res = await service.updateIncident('INC-2025-00001', { status: 'Resolved' } as any);
    expect(res.isFailure).toBeTruthy();
  });

  it('updateIncident resolves when endTime provided', async () => {
    const dto: any = { incidentTypeId: 'T-INC001', startTime: futureDate.toISOString(), creatorId: 'user-1' };
    const incidentOr = Incident.create({ incidentTypeId: dto.incidentTypeId, startTime: new Date(dto.startTime), severity: 'Minor', creatorId: dto.creatorId, description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);
    mockRepo.save.mockResolvedValueOnce(incident);

    // endTime must be after incident.startTime
    const end = new Date(incident.startTime.getTime() + 30 * 60000);
    const res = await service.updateIncident('INC-2025-00001', { status: 'Resolved', endTime: end } as any);
    expect(res.isSuccess).toBeTruthy();
  });

  it('getAllIncidents returns dtos', async () => {
    const incidentOr = Incident.create({ incidentTypeId: 'T-INC001', startTime: futureDate, severity: 'Minor', creatorId: 'u1', description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findAll.mockResolvedValueOnce([incident]);
    const res = await service.getAllIncidents();
    expect(res.isSuccess).toBeTruthy();
    expect(res.getValue().length).toBe(1);
  });

  it('getFilteredIncidents delegates to repo.findByFilters', async () => {
    mockRepo.findByFilters.mockResolvedValueOnce([]);
    const res = await service.getFilteredIncidents({ severity: 'Minor' });
    expect(res.isSuccess).toBeTruthy();
    expect(mockRepo.findByFilters).toHaveBeenCalledWith({ severity: 'Minor' });
  });

  it('getIncidentsBySeverity returns failure on missing severity', async () => {
    const r = await service.getIncidentsBySeverity('');
    expect(r.isFailure).toBeTruthy();
  });

  it('getIncidentsByType validates input', async () => {
    const r = await service.getIncidentsByType('');
    expect(r.isFailure).toBeTruthy();
  });

  it('getIncidentsByVveId validates input', async () => {
    const r = await service.getIncidentsByVveId('');
    expect(r.isFailure).toBeTruthy();
  });

  it('deleteIncident flow - missing id', async () => {
    const r = await service.deleteIncident('');
    expect(r.isFailure).toBeTruthy();
  });

  it('deleteIncident flow - not found', async () => {
    mockRepo.findByDomainId.mockResolvedValueOnce(null);
    const r = await service.deleteIncident('INC-404');
    expect(r.isFailure).toBeTruthy();
  });

  it('deleteIncident flow - success', async () => {
    const incidentOr = Incident.create({ incidentTypeId: 'T-INC001', startTime: futureDate, severity: 'Minor', creatorId: 'u1', description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findByDomainId.mockResolvedValueOnce(incident);
    mockRepo.deleteById.mockResolvedValueOnce(true);
    const r = await service.deleteIncident('INC-2025-00001');
    expect(r.isSuccess).toBeTruthy();
  });

  it('getIncidentsByDateRange returns list when repo provides records', async () => {
    const s = new Date(); s.setDate(s.getDate() + 1);
    const e = new Date(); e.setDate(e.getDate() + 2);
    const incidentOr = Incident.create({ incidentTypeId: 'T-INC001', startTime: s, severity: 'Minor', creatorId: 'u1', description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findByDateRange.mockResolvedValueOnce([incident]);
    const res = await service.getIncidentsByDateRange(s, e);
    expect(res.isSuccess).toBeTruthy();
    expect(res.getValue().length).toBe(1);
  });

  it('getIncidentsByType returns list', async () => {
    const incidentOr = Incident.create({ incidentTypeId: 'T-INC001', startTime: futureDate, severity: 'Minor', creatorId: 'u1', description: 'd' });
    const incident = incidentOr.getValue();
    mockRepo.findByIncidentTypeId.mockResolvedValueOnce([incident]);
    const res = await service.getIncidentsByType('T-INC001');
    expect(res.isSuccess).toBeTruthy();
    expect(res.getValue().length).toBe(1);
  });

  it('getIncidentsByStatus returns list', async () => {
    const endTime = new Date(futureDate.getTime() + 60000);
    const incidentOr = Incident.create({ incidentTypeId: 'T-INC001', startTime: futureDate, severity: 'Minor', creatorId: 'u1', description: 'd', endTime: endTime });
    const incident = incidentOr.getValue();
    mockRepo.findByStatus.mockResolvedValueOnce([incident]);
    const res = await service.getIncidentsByStatus('Resolved');
    expect(res.isSuccess).toBeTruthy();
    expect(res.getValue().length).toBe(1);
  });

  it('getIncidentsByVveId returns list when repo provides records', async () => {
    const incidentOr = Incident.create({ incidentTypeId: 'T-INC001', startTime: futureDate, severity: 'Minor', creatorId: 'u1', description: 'd', affectedVves: ['VVE-1'] });
    const incident = incidentOr.getValue();
    mockRepo.findByVveId.mockResolvedValueOnce([incident]);
    const res = await service.getIncidentsByVveId('VVE-1');
    expect(res.isSuccess).toBeTruthy();
    expect(res.getValue().length).toBe(1);
  });

});
