import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OperationalStatusService } from './operational-status.service';

describe('OperationalStatusService', () => {
  let service: OperationalStatusService;
  let httpMock: HttpTestingController;
  const base = '/api/OperationalStatus';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [OperationalStatusService]
    });
    service = TestBed.inject(OperationalStatusService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('listOperationalStatus should map server response', (done) => {
    const layout = 'layout1';
    const mock = [{ file: 'file1', name: 'Name1' }];
    service.listOperationalStatus(layout).subscribe(res => {
      expect(Array.isArray(res)).toBeTrue();
      expect(res.length).toBe(1);
      expect(res[0].fileName).toBe('file1');
      expect(res[0].displayName).toBe('Name1');
      done();
    });

    const req = httpMock.expectOne(`${base}/${encodeURIComponent(layout)}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('listOperationalStatus returns empty array on error', (done) => {
    const layout = 'layout1';
    service.listOperationalStatus(layout).subscribe(res => {
      expect(res).toEqual([]);
      done();
    });
    const req = httpMock.expectOne(`${base}/${encodeURIComponent(layout)}`);
    req.error(new ErrorEvent('Network error'));
  });

  it('GetOperationalStatusOnlyGeneralData returns data on success', (done) => {
    const name = 'fileA';
    const id = 'ID1';
    const mock = { name: 'fileA', foo: 'bar' };
    service.GetOperationalStatusOnlyGeneralData(name, id).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });
    const req = httpMock.expectOne(`${base}/${name}/${id}`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('GetOperationalStatusOnlyGeneralData returns fallback on error', (done) => {
    const name = 'fileA';
    const id = 'ID1';
    service.GetOperationalStatusOnlyGeneralData(name, id).subscribe(res => {
      expect(res).toEqual({ name: '' });
      done();
    });
    const req = httpMock.expectOne(`${base}/${name}/${id}`);
    req.error(new ErrorEvent('Network error'));
  });

  it('GetOperationalStatusFull returns data on success', (done) => {
    const name = 'fileB';
    const id = 'ID2';
    const mock = { name: 'fileB', data: { a: 1 } };
    service.GetOperationalStatusFull(name, id).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });
    const req = httpMock.expectOne(`${base}/${name}/${id}/full`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('GetOperationalStatusFull returns fallback on error', (done) => {
    const name = 'fileB';
    const id = 'ID2';
    service.GetOperationalStatusFull(name, id).subscribe(res => {
      expect(res).toEqual({ name: '' });
      done();
    });
    const req = httpMock.expectOne(`${base}/${name}/${id}/full`);
    req.error(new ErrorEvent('Network error'));
  });

  it('GetOperationalStatusIds returns object on success', (done) => {
    const name = 'fileC';
    const mock = { docks: ['D1', 'D2'], cranes: ['C1'] };
    service.GetOperationalStatusIds(name).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });
    const req = httpMock.expectOne(`${base}/${name}/ids`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('GetOperationalStatusIds returns empty object on error', (done) => {
    const name = 'fileC';
    service.GetOperationalStatusIds(name).subscribe(res => {
      expect(res).toEqual({});
      done();
    });
    const req = httpMock.expectOne(`${base}/${name}/ids`);
    req.error(new ErrorEvent('Network error'));
  });

});

