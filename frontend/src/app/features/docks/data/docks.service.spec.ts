import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DocksService } from './docks.service';
import { DockDTO } from './docks.model';

/**
 * Integration tests for DocksService using HttpTestingController
 */
describe('DocksService', () => {
  let service: DocksService;
  let httpMock: HttpTestingController;

  /**
   * Setup TestBed and inject service and HttpTestingController before each test.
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
   * Verify no outstanding HTTP requests after each test.
   */
  afterEach(() => {
    httpMock.verify();
  });

  /**
   * getAll() should GET /api/Dock and return list
   */
  it('getAll() should GET /api/Dock and return list', done => {
    const mock: DockDTO[] = [{ dockId: 'A', dockName: 'One', location: 'X' } as any];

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
    const mock: DockDTO = { dockId: id, dockName: 'Name', location: 'Loc' } as any;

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
    const mock: DockDTO = { dockId: 'X', dockName: name, location: 'L' } as any;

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
    const mock: DockDTO[] = [{ dockId: 'V1', dockName: 'Vessel Dock', location: 'L' } as any];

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
    const mock: DockDTO[] = [{ dockId: 'L1', dockName: 'Loc Dock', location: loc } as any];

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
    const payload: DockDTO = { dockId: 'NEW', dockName: 'New Dock', location: 'Here' } as any;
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
    const payload: DockDTO = { dockId: id, dockName: 'Updated', location: 'There' } as any;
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

