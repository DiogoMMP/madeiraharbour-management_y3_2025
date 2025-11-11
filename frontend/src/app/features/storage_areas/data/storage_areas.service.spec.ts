import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { StorageAreasService } from './storage_areas.service';
import { StorageAreaDto, StorageAreaCreateDto, StorageAreaUpdateDto } from './storage_areas.model';

/**
 * Unit tests for StorageAreasService.
 */
describe('StorageAreasService', () => {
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
    const mock: StorageAreaDto[] = [{ storageId: 'S1', name: 'Area 1', location: 'Loc1' } as any];

    service.getAll().subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/StorageArea');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByStorageId() should GET /api/StorageArea/{encodedId}', done => {
    const id = 'ST 123/å';
    const encoded = encodeURIComponent(id);
    const mock: StorageAreaDto = { storageId: id, name: 'Name', location: 'Loc' } as any;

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
    const mock: StorageAreaDto = { storageId: 'L1', name: 'Loc Area', location: loc } as any;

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
    const mock: StorageAreaDto = { storageId: id, name: 'Found', location: 'L' } as any;

    service.search('storageId', id).subscribe(res => {
      expect(res).toEqual([mock]);
      done();
    });

    const req = httpMock.expectOne(`/api/StorageArea/${encodeURIComponent(id)}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('create() should POST to /api/StorageArea with body and return created DTO', done => {
    const payload: StorageAreaCreateDto = { storageId: 'NEW', name: 'New Area', location: 'Here' } as any;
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
    const payload: StorageAreaUpdateDto = { storageId: id, name: 'Updated', location: 'There' } as any;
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
    const returned: StorageAreaDto = { storageId, name: 'Area', location: 'L' } as any;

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

    const returned: StorageAreaDto = { storageId, name: 'Area', location: 'L' } as any;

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

    const returned: StorageAreaDto = { storageId, name: 'Area', location: 'L' } as any;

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

    const returned: StorageAreaDto = { storageId, name: 'Area', location: 'L' } as any;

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

