import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { VvnsService } from './missing-plans.service';
import { environment } from '../../../../environments/environment';

describe('VvnsService (missing-plans.service)', () => {
  let service: VvnsService;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.oemApiBaseUrl}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VvnsService]
    });

    service = TestBed.inject(VvnsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('getAllVVNs should call GET /vvns with credentials', () => {
    const mock = [{ vvnId: 'VVN-1' }];

    service.getAllVVNs().subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(`${baseUrl}/vvns`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(mock);
  });

  it('getVVNsByDay should call GET /vvns/day with query params', () => {
    const mock = [{ vvnId: 'VVN-1' }];

    service.getVVNsByDay(3, 1, 2026).subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(r =>
      r.url === `${baseUrl}/vvns/day` &&
      r.params.get('day') === '3' &&
      r.params.get('month') === '1' &&
      r.params.get('year') === '2026'
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(mock);
  });

  it('getVVNsWithoutOperationPlan should call GET /vvns/without-plan', () => {
    const mock = { vvnIds: ['VVN-1'] };

    service.getVVNsWithoutOperationPlan().subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(`${baseUrl}/vvns/without-plan`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(mock);
  });

  it('getVVNsWithoutOperationPlanByDay should call GET /vvns/without-plan/day with params', () => {
    const mock = { vvnIds: ['VVN-1'] };

    service.getVVNsWithoutOperationPlanByDay(3, 1, 2026).subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(r =>
      r.url === `${baseUrl}/vvns/without-plan/day` &&
      r.params.get('day') === '3' &&
      r.params.get('month') === '1' &&
      r.params.get('year') === '2026'
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(mock);
  });

  it('regeneratePlansForDay should call POST /vvns/regenerate-plans', () => {
    const payload = { day: 3, month: 1, year: 2026, author: 'u', algorithm: 'Heuristic' };
    const mock = { ok: true };

    service.regeneratePlansForDay(payload).subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(`${baseUrl}/vvns/regenerate-plans`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual(payload);
    req.flush(mock);
  });

  it('checkAndCleanupOperationPlans should call POST /vvns/cleanup-plans', () => {
    const mock = { deleted: 1, message: 'done' };

    service.checkAndCleanupOperationPlans(3, 1, 2026, 'D1').subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(`${baseUrl}/vvns/cleanup-plans`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.body).toEqual({ day: 3, month: 1, year: 2026, dockId: 'D1' });
    req.flush(mock);
  });
});

