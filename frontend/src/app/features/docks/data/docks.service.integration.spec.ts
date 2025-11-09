import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DocksService } from './docks.service';
import { DockDTO } from './docks.model';

/**
 * Helper to create DockDTO objects
 * @param id id
 * @param name name
 * @param location location
 * @param vesselTypes vessel types
 */
function dto(id: string, name: string, location: string, vesselTypes: string[] = []) {
  return { dockId: id, dockName: name, location, vesselTypes } as any;
}

/**
 * Integration tests for DocksService using HttpTestingController
 */
describe('DocksService (integration via HttpTestingController)', () => {
  let service: DocksService;
  let httpMock: HttpTestingController;

  /**
   * Setup TestBed and inject service and HttpTestingController
   */
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [DocksService]
    });

    service = TestBed.inject(DocksService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  /**
   * Verify no outstanding HTTP requests after each test
   */
  afterEach(() => {
    httpMock.verify();
  });

  /**
   * getAll() should GET /api/Dock and return list
   */
  it('getAll() should GET /api/Dock and return list', done => {
    const mock: DockDTO[] = [dto('A', 'One', 'X')];

    service.getAll().subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/Dock');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * getById() should GET /api/Dock/{encodedId}
   */
  it('getById() should GET /api/Dock/{encodedId}', done => {
    const id = 'ID 123/å';
    const encoded = encodeURIComponent(id);
    const mock: DockDTO = dto(id, 'Name', 'Loc');

    service.getById(id).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/Dock/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * getByName() should GET /api/Dock/name/{encodedName}
   */
  it('getByName() should GET /api/Dock/name/{encodedName}', done => {
    const name = 'Dock & Co';
    const encoded = encodeURIComponent(name);
    const mock: DockDTO = dto('X', name, 'L');

    service.getByName(name).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/Dock/name/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * getByVesselType() should GET /api/Dock/vesselType/{encoded} and return array
   */
  it('getByVesselType() should GET /api/Dock/vesselType/{encoded} and return array', done => {
    const vt = 'Type/One';
    const encoded = encodeURIComponent(vt);
    const mock: DockDTO[] = [dto('V1', 'VT Dock 1', 'Loc')];

    service.getByVesselType(vt).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/Dock/vesselType/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * getByLocation() should GET /api/Dock/location/{encoded} and return array
   */
  it('getByLocation() should GET /api/Dock/location/{encoded} and return array', done => {
    const loc = 'New/Port';
    const encoded = encodeURIComponent(loc);
    const mock: DockDTO[] = [dto('L1', 'Loc Dock', loc)];

    service.getByLocation(loc).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/Dock/location/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  /**
   * create() should POST to /api/Dock with body and return created DTO
   */
  it('create() should POST to /api/Dock with body and return created DTO', done => {
    const payload: DockDTO = dto('NEW', 'New Dock', 'Here');
    const returned: DockDTO = { ...payload } as any;

    service.create(payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/Dock');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);
  });

  /**
   * update() should PUT to /api/Dock/update/{id} with body and return DTO
   */
  it('update() should PUT to /api/Dock/update/{id} with body and return DTO', done => {
    const id = 'U123';
    const payload: DockDTO = dto(id, 'Updated', 'There');
    const encoded = encodeURIComponent(id);

    service.update(id, payload).subscribe(res => {
      expect(res).toEqual(payload);
      done();
    });

    const req = httpMock.expectOne(`/api/Dock/update/${encoded}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(payload);
  });

});
