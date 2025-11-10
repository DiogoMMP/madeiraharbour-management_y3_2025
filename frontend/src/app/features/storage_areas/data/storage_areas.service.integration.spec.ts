import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { StorageAreasService } from './storage_areas.service';
import { StorageAreaDto } from './storage_areas.model';

function dto(id: string, name: string, location: string, containers: string[] = [], distances: Record<string, number> = {}) {
  return { storageId: id, name, location, containers, distances } as any;
}

/**
 * Integration tests for StorageAreasService using HttpTestingController
 */
describe('StorageAreasService (integration via HttpTestingController)', () => {
  let service: StorageAreasService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [StorageAreasService]
    });

    service = TestBed.inject(StorageAreasService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getAll() should GET /api/StorageArea and return list', done => {
    const mock: StorageAreaDto[] = [dto('A', 'One', 'X')];

    service.getAll().subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/StorageArea');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByStorageId() should GET /api/StorageArea/{encodedId}', done => {
    const id = 'ID 123/å';
    const encoded = encodeURIComponent(id);
    const mock: StorageAreaDto = dto(id, 'Name', 'Loc');

    service.getByStorageId(id).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByLocation() should GET /api/StorageArea/location/{encoded}', done => {
    const loc = 'New/Port';
    const encoded = encodeURIComponent(loc);
    const mock: StorageAreaDto = dto('L1', 'Loc Area', loc);

    service.getByLocation(loc).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/location/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('search(storageId) should return array when found', done => {
    const id = 'S-99';
    const mock: StorageAreaDto = dto(id, 'Found', 'L');

    service.search('storageId', id).subscribe(res => {
      expect(res).toEqual([mock]);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/${encodeURIComponent(id)}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('create() should POST to /api/StorageArea with body and return created DTO', done => {
    const payload: any = dto('NEW', 'New Area', 'Here');
    const returned: StorageAreaDto = { ...payload } as any;

    service.create(payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/StorageArea');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);
  });

  it('update() should PUT to /api/StorageArea/update/{id} with body and return DTO', done => {
    const id = 'U123';
    const payload: any = dto(id, 'Updated', 'There');
    const encoded = encodeURIComponent(id);

    service.update(id, payload).subscribe(res => {
      expect(res).toEqual(payload);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/update/${encoded}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(payload);
  });

  it('setDistance() should PUT to /api/StorageArea/distance/add/{storageId}/{dockName} with body { meters }', done => {
    const storageId = 'ST1';
    const dock = 'Dock A';
    const meters = 123;
    const encodedId = encodeURIComponent(storageId);
    const encodedDock = encodeURIComponent(dock);
    const returned: StorageAreaDto = dto(storageId, 'Area', 'L');

    service.setDistance(storageId, dock, meters).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/distance/add/${encodedId}/${encodedDock}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ meters });
    req.flush(returned);
  });

  it('addContainer() should PUT to /api/StorageArea/container/add/{storageId}/{containerId}', done => {
    const storageId = 'S1';
    const containerId = 'C123';
    const encodedId = encodeURIComponent(storageId);
    const encodedC = encodeURIComponent(containerId);

    const returned: StorageAreaDto = dto(storageId, 'Area', 'L');

    service.addContainer(storageId, containerId).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/container/add/${encodedId}/${encodedC}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    req.flush(returned);
  });

  it('removeContainer() should PUT to /api/StorageArea/container/remove/{storageId}/{containerId}', done => {
    const storageId = 'S2';
    const containerId = 'C-DEL';
    const encodedId = encodeURIComponent(storageId);
    const encodedC = encodeURIComponent(containerId);

    const returned: StorageAreaDto = dto(storageId, 'Area', 'L');

    service.removeContainer(storageId, containerId).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/container/remove/${encodedId}/${encodedC}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    req.flush(returned);
  });

  it('removeDistance() should PUT to /api/StorageArea/distance/remove/{storageId}/{dockName}', done => {
    const storageId = 'SD1';
    const dock = 'Dock B';
    const encodedId = encodeURIComponent(storageId);
    const encodedDock = encodeURIComponent(dock);

    const returned: StorageAreaDto = dto(storageId, 'Area', 'L');

    service.removeDistance(storageId, dock).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/distance/remove/${encodedId}/${encodedDock}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    req.flush(returned);
  });

});

