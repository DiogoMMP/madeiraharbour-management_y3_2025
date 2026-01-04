import { of } from 'rxjs';
import { fetchAllowedIdsCache, shouldIncludeEntity, fetchInfoEntries } from './operational-status';

class MockOpService {
  GetOperationalStatusIds = jasmine.createSpy('GetOperationalStatusIds');
  GetOperationalStatusOnlyGeneralData = jasmine.createSpy('GetOperationalStatusOnlyGeneralData');
  GetOperationalStatusFull = jasmine.createSpy('GetOperationalStatusFull');
}
class MockTService {
  translate = jasmine.createSpy('translate').and.callFake((k: string) => `tr:${k}`);
}

describe('operational-status helpers', () => {
  it('fetchAllowedIdsCache returns null for falsy file', async () => {
    const svc: any = new MockOpService();
    const result = await fetchAllowedIdsCache(svc, null);
    expect(result).toBeNull();
  });

  it('fetchAllowedIdsCache returns normalized lowercase sets', async () => {
    const svc: any = new MockOpService();
    svc.GetOperationalStatusIds.and.returnValue(of({ Docks: ['D00001', 'D00002'], cranes: ['CR-1'] }));
    const cache = await fetchAllowedIdsCache(svc, 'file1');
    expect(cache).toBeTruthy();
    expect(cache!['docks'].has('d00001')).toBeTrue();
    expect(cache!['docks'].has('d00002')).toBeTrue();
    expect(cache!['cranes'].has('cr-1')).toBeTrue();
  });

  it('shouldIncludeEntity rules: id falsy and solar/car parks always visible', () => {
    const cache: any = { docks: new Set(['d1']) };
    expect(shouldIncludeEntity(cache, 'docks', null)).toBeFalse();
    expect(shouldIncludeEntity(null, 'docks', 'D1')).toBeTrue(); // no cache -> show
    expect(shouldIncludeEntity(cache, 'docks', 'D1')).toBeTrue();
    expect(shouldIncludeEntity(cache, 'docks', 'X')).toBeFalse();
    expect(shouldIncludeEntity(cache, 'solarparks', 'S1')).toBeTrue();
    expect(shouldIncludeEntity(cache, 'carparks', 'C1')).toBeTrue();
  });

  it('fetchInfoEntries returns fallback when file falsy', async () => {
    const svc: any = new MockOpService();
    const t: any = new MockTService();
    const res = await fetchInfoEntries(svc, t, null, 'ID1', false);
    expect(res).toBeTruthy();
    expect(res.title).toBe('ID1');
    expect(res.entries.length).toBe(0);
  });

  it('fetchInfoEntries merges OPERATIONAL_STATUS wrapper and translates keys/values', async () => {
    const svc: any = new MockOpService();
    const t: any = new MockTService();

    svc.GetOperationalStatusOnlyGeneralData.and.returnValue(of({
      OPERATIONAL_STATUS: {
        GENERAL_DATA: { ETA: '2026-12-12', vesselTypes: ['Feeder', 'Panamax'] },
        RESTRICTED_DATA: { notes: 'secret' }
      }
    }));

    const out = await fetchInfoEntries(svc, t, 'file1', 'V1', false);
    expect(out.title).toBe('V1');
    // keys must be translated by prefix tr:
    const keys = out.entries.map(e => e.keyLabel);
    expect(keys).toContain('tr:ETA');
    expect(keys).toContain('tr:vesselTypes');
    expect(keys).toContain('tr:notes');

    // vesselTypes value should be comma-joined and translated for primitives
    const vt = out.entries.find(e => e.keyLabel === 'tr:vesselTypes')!;
    expect(vt.valueLabel).toContain('Feeder');
    expect(vt.valueLabel).toContain('Panamax');
  });

  it('fetchInfoEntries formats distancesToDocks special-case', async () => {
    const svc: any = new MockOpService();
    const t: any = new MockTService();

    svc.GetOperationalStatusOnlyGeneralData.and.returnValue(of({ distancesToDocks: { D00001: 123, D00002: 'N/A' } }));

    const out = await fetchInfoEntries(svc, t, 'file1', 'V2', false);
    const entry = out.entries.find(e => e.keyLabel === 'tr:distancesToDocks');
    expect(entry).toBeTruthy();
    expect(entry!.valueLabel).toContain('D00001: 123 m');
    expect(entry!.valueLabel).toContain('D00002: tr:N/A');
  });

  it('fetchInfoEntries formats array of objects (crew members) with translated keys in bold', async () => {
    const svc: any = new MockOpService();
    const t: any = new MockTService();

    svc.GetOperationalStatusOnlyGeneralData.and.returnValue(of({ crewMembers: [
      { CREW_MEMBER_NAME: 'David Clark', CREW_MEMBER_CITIZEN_ID: 10000001, CREW_MEMBER_NATIONALITY: 'PT' },
      { CREW_MEMBER_NAME: 'Elisa Costa', CREW_MEMBER_CITIZEN_ID: 10000002, CREW_MEMBER_NATIONALITY: 'PT' }
    ] }));

    const out = await fetchInfoEntries(svc, t, 'file1', 'V3', false);
    const entry = out.entries.find(e => e.keyLabel === 'tr:crewMembers');
    expect(entry).toBeTruthy();
    // valueLabel should contain formatted objects, with translated keys wrapped in <strong>
    expect(entry!.valueLabel).toContain('<strong>tr:CREW_MEMBER_NAME</strong>');
    expect(entry!.valueLabel).toContain('David Clark');
    expect(entry!.valueLabel).toContain('Elisa Costa');
    // two blocks separated by the visual separator
    expect(entry!.valueLabel).toContain('---');
  });

});
