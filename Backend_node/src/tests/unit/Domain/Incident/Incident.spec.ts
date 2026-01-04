import { describe, it, expect } from '@jest/globals';
import { Incident } from '../../../../domain/Incident/Entities/Incident.js';

describe('Incident domain entity', () => {
  it('should create incident and compute duration when endTime provided', () => {
    const start = new Date();
    start.setMinutes(start.getMinutes() + 10);
    const end = new Date(start.getTime());
    end.setMinutes(end.getMinutes() + 30);

    const res = Incident.create({ incidentTypeId: 'T-INC001', startTime: start, endTime: end, severity: 'Minor', creatorId: 'u1', description: 'desc' });
    expect(res.isSuccess).toBeTruthy();
    const incident = res.getValue();
    expect(incident.status).toBe('Resolved');
    expect(typeof incident.duration).toBe('number');
    expect(incident.duration).toBeGreaterThan(0);
  });

  it('should fail when startTime is before now', () => {
    const start = new Date();
    start.setDate(start.getDate() - 2);
    const res = Incident.create({ incidentTypeId: 'T-INC001', startTime: start, severity: 'Minor', creatorId: 'u1', description: 'd' });
    expect(res.isFailure).toBeTruthy();
  });

  it('should update affectedVves via updateVves', () => {
    const start = new Date(); start.setMinutes(start.getMinutes() + 10);
    const r = Incident.create({ incidentTypeId: 'T-INC001', startTime: start, severity: 'Minor', creatorId: 'u1', description: 'd', affectedVves: ['A'] });
    expect(r.isSuccess).toBeTruthy();
    const inc = r.getValue();
    const res = inc.updateVves(['B','C']);
    expect(res.isSuccess).toBeTruthy();
    expect(inc.affectedVves).toEqual(['B','C']);
  });

  it('resolve should compute duration and set status', () => {
    const start = new Date(); start.setMinutes(start.getMinutes() + 10);
    const r = Incident.create({ incidentTypeId: 'T-INC001', startTime: start, severity: 'Minor', creatorId: 'u1', description: 'd' });
    expect(r.isSuccess).toBeTruthy();
    const inc = r.getValue();
    const end = new Date(start.getTime()); end.setMinutes(end.getMinutes()+20);
    const res = inc.resolve(end);
    expect(res.isSuccess).toBeTruthy();
    expect(inc.status).toBe('Resolved');
    expect(typeof inc.duration).toBe('number');
  });

  it('applyUpdates should reject invalid updates', () => {
    const start = new Date(); start.setMinutes(start.getMinutes() + 10);
    const r = Incident.create({ incidentTypeId: 'T-INC001', startTime: start, severity: 'Minor', creatorId: 'u1', description: 'd' });
    expect(r.isSuccess).toBeTruthy();
    const inc = r.getValue();
    const res = inc.applyUpdates({ startTime: new Date('invalid date' as any) });
    expect(res.isFailure).toBeTruthy();
  });

});
