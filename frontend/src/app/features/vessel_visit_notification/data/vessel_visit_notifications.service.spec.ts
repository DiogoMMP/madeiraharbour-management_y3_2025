import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { VesselVisitNotificationsService } from './vessel_visit_notifications.service';

/**
 * Unit tests for VesselVisitNotificationsService covering all endpoints.
 */
describe('VesselVisitNotificationsService (full)', () => {
  let service: VesselVisitNotificationsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VesselVisitNotificationsService]
    });

    service = TestBed.inject(VesselVisitNotificationsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getAll() should GET /api/VesselVisitNotification with credentials', done => {
    const returned: any[] = [{ vesselVisitNotificationId: 'A' }];
    service.getAll().subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });
    const req = httpMock.expectOne('/api/VesselVisitNotification');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('getByRepresentative() should GET /representative/{encoded} with credentials', done => {
    const rep = 'REP/01';
    const enc = encodeURIComponent(rep);
    const returned: any[] = [{ vesselVisitNotificationId: 'B' }];
    service.getByRepresentative(rep).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });
    const req = httpMock.expectOne(`/api/VesselVisitNotification/representative/${enc}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('getByVessel() should GET /vessel/{encoded} with credentials', done => {
    const imo = '1234567';
    const enc = encodeURIComponent(imo);
    const returned: any[] = [{ vesselVisitNotificationId: 'C' }];
    service.getByVessel(imo).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });
    const req = httpMock.expectOne(`/api/VesselVisitNotification/vessel/${enc}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('getByStatus() should GET /status/{encoded} with credentials', done => {
    const status = 'Submitted';
    const enc = encodeURIComponent(status);
    const returned: any[] = [{ vesselVisitNotificationId: 'D' }];
    service.getByStatus(status).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });
    const req = httpMock.expectOne(`/api/VesselVisitNotification/status/${enc}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('getBySubmissionDateRange() should GET submissionDateRange?start=&end= with credentials', done => {
    const start = '21/11/2025';
    const end = '21/11/2025';
    const encStart = encodeURIComponent(start);
    const encEnd = encodeURIComponent(end);
    const returned: any[] = [{ vesselVisitNotificationId: 'E' }];
    service.getBySubmissionDateRange(start, end).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });
    const req = httpMock.expectOne(`/api/VesselVisitNotification/submissionDateRange?start=${encStart}&end=${encEnd}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('getApprovedBySubmissionDateRangeGroupedByDock() should GET approvedBy... with credentials', done => {
    const start = '21/11/2025';
    const end = '21/11/2025';
    const encStart = encodeURIComponent(start);
    const encEnd = encodeURIComponent(end);
    const returned: any[] = [{ dockId: 'D0001', dockName: 'Dock 1', vvnCount: 2, vvns: [] }];
    service.getApprovedBySubmissionDateRangeGroupedByDock(start, end).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });
    const req = httpMock.expectOne(`/api/VesselVisitNotification/approvedBySubmissionDateRangeGroupedByDock?start=${encStart}&end=${encEnd}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('create() should POST create payload and return created DTO (success) and use vesselVisitNotificationId', done => {
    const payload = {
      crewManifest: { crewMembers: [{ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' }] },
      dateArrival: { day: 12, month: 12, year: 2026 },
      dateDeparture: { day: 13, month: 12, year: 2026 },
      cargoManifest: { loading: true, unloading: false, containers: [] },
      vesselIMO: '1234567',
      shippingAgentRepresentativeId: 'REP001'
    } as any;

    const returned = { vesselVisitNotificationId: 'VVN-1', ...payload } as any;

    service.create(payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/VesselVisitNotification');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('create() should propagate HTTP 400 validation error', done => {
    const payload = { vesselIMO: '123' } as any;

    service.create(payload).subscribe({
      next: () => done.fail('expected error'),
      error: err => {
        expect(err.status).toBe(400);
        expect(err.error).toBeTruthy();
        done();
      }
    });

    const req = httpMock.expectOne('/api/VesselVisitNotification');
    expect(req.request.method).toBe('POST');
    req.flush({ errors: { vesselIMO: ['required'] } }, { status: 400, statusText: 'Bad Request' });
  });

  it('getById() should GET /api/VesselVisitNotification/{encoded}', done => {
    const id = 'VVN 123/å';
    const encoded = encodeURIComponent(id);
    const mock: any = { vesselVisitNotificationId: id, vvnStatus: 'Submitted' };

    service.getById(id).subscribe(res => {
      expect(res).toEqual(mock);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/${encoded}`);
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBeTrue();
    req.flush(mock);
  });

  it('update() should PUT /api/VesselVisitNotification/update/{encoded} with body and credentials', done => {
    const id = 'VVN-UPD';
    const payload = { reason: 'update' };
    const returned: any = { vesselVisitNotificationId: id, vvnStatus: 'Updated' };

    service.update(id, payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/update/${encodeURIComponent(id)}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('approve() with reason should PUT to approve/{vvnId}/{dockId}/{reason} with empty body and credentials', done => {
    const vvnId = 'V V N/1';
    const dockId = 'Dock A/1';
    const reason = 'All good';

    const returned: any = { vesselVisitNotificationId: vvnId, vvnStatus: 'Approved', assignedDock: dockId };

    service.approve(vvnId, dockId, reason).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/approve/${encodeURIComponent(vvnId)}/${encodeURIComponent(dockId)}/${encodeURIComponent(reason)}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('approve() without reason should PUT to approve/{vvnId}/{dockId} (no reason segment) and credentials', done => {
    const vvnId = 'VVN-2';
    const dockId = 'D1';

    const returned: any = { vesselVisitNotificationId: vvnId, vvnStatus: 'Approved', assignedDock: dockId };

    service.approve(vvnId, dockId, '  ').subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/approve/${encodeURIComponent(vvnId)}/${encodeURIComponent(dockId)}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

  it('reject() should PUT to reject/{vvnId}/{reason} with empty body and credentials', done => {
    const vvnId = 'VVN-3';
    const reason = 'Incomplete documents';

    const returned: any = { vesselVisitNotificationId: vvnId, vvnStatus: 'Rejected', reason };

    service.reject(vvnId, reason).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/reject/${encodeURIComponent(vvnId)}/${encodeURIComponent(reason)}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    expect(req.request.withCredentials).toBeTrue();
    req.flush(returned);
  });

});
