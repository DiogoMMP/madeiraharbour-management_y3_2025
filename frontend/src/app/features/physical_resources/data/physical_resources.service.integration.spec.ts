import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { PhysicalResourcesService } from './physical_resources.service';
import { PhysicalResourceDTO } from './physical_resources.model';

function dto(id: string, desc = 'desc') {
  // match the shape returned by mapServerToClient in the service
  return {
    PhysicalResourceId: id,
    Id: null,
    Description: desc,
    PhysicalResourceType: 'Truck',
    PhysicalResourceStatus: 'Active',
    SetupMinutes: null,
    OperationalCapacity: null,
    OperationalWindow: null,
    AssignedDockName: null,
    AssignedStorageAreaId: null,
    Qualifications: null,
    CreatedAt: null,
    UpdatedAt: null
  } as any as PhysicalResourceDTO;
}

describe('PhysicalResourcesService (integration via HttpTestingController)', () => {
  let service: PhysicalResourcesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [PhysicalResourcesService]
    });

    service = TestBed.inject(PhysicalResourcesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list() should GET /api/PhysicalResource and return list', done => {
    const mock: PhysicalResourceDTO[] = [dto('PR1'), dto('PR2')];

    service.list().then(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/PhysicalResource');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('get() should GET /api/PhysicalResource/{encodedId}', done => {
    const id = 'PR/å 1';
    const encoded = encodeURIComponent(id);
    const mock = dto(id);

    service.get(id).then(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/PhysicalResource/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('create() should POST to /api/PhysicalResource and return created DTO', done => {
    const payload: any = { PhysicalResourceId: 'NEW', Description: 'New' };
    const returned = dto('NEW', 'New');

    service.create(payload).then(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/PhysicalResource');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);
  });

  it('update() should PUT to /api/PhysicalResource/update/{id} with body and return DTO', done => {
    const id = 'UP1';
    const payload: any = { Description: 'updated' };
    const encoded = encodeURIComponent(id);
    const returned = dto(id, 'updated');

    service.update(id, payload).then(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/PhysicalResource/update/${encoded}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);
  });

  it('deactivate() should PUT to /api/PhysicalResource/deactivate/{id} and return DTO', done => {
    const id = 'D1';
    const encoded = encodeURIComponent(id);
    const returned = dto(id);

    service.deactivate(id).then(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/PhysicalResource/deactivate/${encoded}`);
    expect(req.request.method).toBe('PUT');
    req.flush(returned);
  });

  it('activate() should PUT to /api/PhysicalResource/activate/{id} and return DTO', done => {
    const id = 'A1';
    const encoded = encodeURIComponent(id);
    const returned = dto(id);

    service.activate(id).then(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/PhysicalResource/activate/${encoded}`);
    expect(req.request.method).toBe('PUT');
    req.flush(returned);
  });

  it('getTypes() should GET /api/PhysicalResource/types and return array of strings', done => {
    const mock = ['FixedCrane', 'Truck'];

    service.getTypes().then(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/PhysicalResource/types');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });
});
