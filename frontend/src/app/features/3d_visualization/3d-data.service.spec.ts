import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ThreeDataService, PortLayout, PortLayoutMeta } from './3d-data.service';

/**
 * Integration tests for ThreeDataService using HttpTestingController
 */
describe('ThreeDataService', () => {
  let service: ThreeDataService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ThreeDataService]
    });

    service = TestBed.inject(ThreeDataService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('listLayouts() should GET /api/PortLayout then GET each layout to build display names', done => {
    const fileNames = ['port_layout_1', 'port_layout_2'];
    const layout1: PortLayout = { name: 'Layout One', dimensions: { width: 1, length: 1, height: 1 }, docks: [], yards: [], warehouses: [] };
    const layout2: PortLayout = { name: 'Layout Two', dimensions: { width: 2, length: 2, height: 2 }, docks: [], yards: [], warehouses: [] };

    service.listLayouts().subscribe((res: PortLayoutMeta[]) => {
      expect(res.length).toBe(2);
      expect(res).toEqual([
        { fileName: 'port_layout_1', displayName: 'Layout One' },
        { fileName: 'port_layout_2', displayName: 'Layout Two' }
      ]);
      done();
    });

    // First call: list file names
    const listReq = httpMock.expectOne('/api/PortLayout');
    expect(listReq.request.method).toBe('GET');
    listReq.flush(fileNames);

    // Subsequent calls: one per file name
    const req1 = httpMock.expectOne('/api/PortLayout/port_layout_1');
    expect(req1.request.method).toBe('GET');
    req1.flush(layout1);

    const req2 = httpMock.expectOne('/api/PortLayout/port_layout_2');
    expect(req2.request.method).toBe('GET');
    req2.flush(layout2);
  });

  it('listLayouts() should return [] when GET /api/PortLayout fails', done => {
    spyOn(console, 'error');

    service.listLayouts().subscribe(res => {
      expect(res).toEqual([]);
      expect(console.error).toHaveBeenCalled();
      done();
    });

    const listReq = httpMock.expectOne('/api/PortLayout');
    expect(listReq.request.method).toBe('GET');
    listReq.flush('boom', { status: 500, statusText: 'Server Error' });
  });

  it('listLayouts() should return [] and not call per-file requests when filenames array is empty', done => {
    service.listLayouts().subscribe(res => {
      expect(res).toEqual([]);
      done();
    });

    const listReq = httpMock.expectOne('/api/PortLayout');
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);
  });

  it('getLayout(name) should GET /api/PortLayout/{name} and return layout', done => {
    const name = 'port_layout_1';
    const layout: PortLayout = { name: 'Display Name', dimensions: { width: 100, length: 200, height: 10 }, docks: [], yards: [], warehouses: [] };

    service.getLayout(name).subscribe(res => {
      expect(res).toEqual(layout);
      done();
    });

    const req = httpMock.expectOne(`/api/PortLayout/${name}`);
    expect(req.request.method).toBe('GET');
    req.flush(layout);
  });

  it('getLayout(name) should return fallback empty layout on error', done => {
    const name = 'missing';

    service.getLayout(name).subscribe(res => {
      expect(res).toEqual({ name, dimensions: { width: 0, length: 0, height: 0 }, docks: [], yards: [], warehouses: [] });
      done();
    });

    const req = httpMock.expectOne(`/api/PortLayout/${name}`);
    expect(req.request.method).toBe('GET');
    req.flush('not found', { status: 404, statusText: 'Not Found' });
  });
});

