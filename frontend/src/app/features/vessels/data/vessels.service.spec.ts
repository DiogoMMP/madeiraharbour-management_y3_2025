import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { VesselsService } from './vessels.service';
import { VesselDTO } from './vessels.model';

describe('VesselsService', () => {
  let service: VesselsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VesselsService]
    });

    service = TestBed.inject(VesselsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getAll() should GET /api/Vessel and return list', done => {
    const mock: VesselDTO[] = [{ imo: '1111111', vesselName: 'One' } as any];

    service.getAll().subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne('/api/Vessel');
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByImo() should GET /api/Vessel/{encodedImo}', done => {
    const imo = 'IMO 123/å';
    const encoded = encodeURIComponent(imo);
    const mock: VesselDTO = { imo, vesselName: 'VName' } as any;

    service.getByImo(imo).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/Vessel/${encoded}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByName() should call the encoded route and return array', done => {
    const name = 'My Vessel & Co';
    const encodedName = encodeURIComponent(name);
    const expectedUrl = `/api/Vessel/Get%20Vessel%20By%20Name/vesselName?vesselName=${encodedName}`;
    const mock: VesselDTO[] = [{ imo: '2222222', vesselName: name } as any];

    service.getByName(name).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(expectedUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByType() should call the encoded type route and return array', done => {
    const vt = 'Type/One';
    const encoded = encodeURIComponent(vt);
    const expectedUrl = `/api/Vessel/Get%20Vessel%20By%20Type/vesselTypeName?vesselTypeName=${encoded}`;
    const mock: VesselDTO[] = [{ imo: '3333333', vesselName: 'VT' } as any];

    service.getByType(vt).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(expectedUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('getByOperator() should call the encoded operator route and return array', done => {
    const op = 'OP/42';
    const encoded = encodeURIComponent(op);
    const expectedUrl = `/api/Vessel/Get%20Vessel%20By%20Operator/vesselOperatorName?vesselOperatorId=${encoded}`;
    const mock: VesselDTO[] = [{ imo: '4444444', vesselName: 'OPV' } as any];

    service.getByOperator(op).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(expectedUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('create() should POST to /api/Vessel/Create_Vessel and return created DTO', done => {
    const payload: VesselDTO = { imo: '5555555', vesselName: 'NewV' } as any;
    const returned: VesselDTO = { ...payload } as any;

    service.create(payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/Vessel/Create_Vessel');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(returned);
  });

  it('update() should PUT to /api/Vessel/Update_Vessel/{imo} with body and return DTO', done => {
    const imo = '6666666';
    const payload: VesselDTO = { imo, vesselName: 'Updated' } as any;
    const encoded = encodeURIComponent(imo);

    service.update(imo, payload).subscribe(res => {
      expect(res).toEqual(payload);
      done();
    });

    const req = httpMock.expectOne(`/api/Vessel/Update_Vessel/${encoded}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(payload);
  });

});

