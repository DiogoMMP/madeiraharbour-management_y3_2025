import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { PhysicalResourcesService } from './physical_resources.service';

describe('PhysicalResourcesService', () => {
  let service: PhysicalResourcesService;
  let httpMock: HttpTestingController;
  const base = '/api/PhysicalResource';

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

  it('list() should GET /api/PhysicalResource and map response', async () => {
    const mock = [{ physicalResourceId: 'PR-1', description: 'Desc' }];
    const promise = service.list();

    const req = httpMock.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush(mock);

    const res = await promise;
    expect(res.length).toBe(1);
    expect(res[0].PhysicalResourceId).toBe('PR-1');
  });

  it('get() should GET /api/PhysicalResource/{id} and map response', async () => {
    const id = 'PR/é 1';
    const enc = encodeURIComponent(id);
    const mock = { physicalResourceId: 'PR-2', description: 'D2' };
    const promise = service.get(id);

    const req = httpMock.expectOne(`${base}/${enc}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);

    const res = await promise;
    expect(res.PhysicalResourceId).toBe('PR-2');
  });

  it('create() should POST to /api/PhysicalResource and return mapped DTO', async () => {
    const payload = { description: 'new' } as any;
    const returned = { physicalResourceId: 'PR-NEW', description: 'new' };
    const promise = service.create(payload as any);

    const req = httpMock.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);

    const res = await promise;
    expect(res.PhysicalResourceId).toBe('PR-NEW');
  });

  it('update() should PUT to /api/PhysicalResource/update/{id}', async () => {
    const id = 'UP1';
    const enc = encodeURIComponent(id);
    const payload = { description: 'upd' } as any;
    const returned = { physicalResourceId: 'UP1', description: 'upd' };
    const promise = service.update(id, payload as any);

    const req = httpMock.expectOne(`${base}/update/${enc}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);

    const res = await promise;
    expect(res.PhysicalResourceId).toBe('UP1');
  });

  it('deactivate() should PUT to /api/PhysicalResource/deactivate/{id}', async () => {
    const id = 'D1';
    const enc = encodeURIComponent(id);
    const returned = { physicalResourceId: 'D1', description: 'd' };
    const promise = service.deactivate(id);

    const req = httpMock.expectOne(`${base}/deactivate/${enc}`);
    expect(req.request.method).toBe('PUT');
    req.flush(returned);

    const res = await promise;
    expect(res.PhysicalResourceId).toBe('D1');
  });

  it('getTypes() should GET /api/PhysicalResource/types and return strings', async () => {
    const mock = [{ name: 'FixedCrane' }, { name: 'Truck' }];
    const promise = service.getTypes();

    const req = httpMock.expectOne(`${base}/types`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);

    const res = await promise;
    expect(res).toContain('FixedCrane');
  });
});
