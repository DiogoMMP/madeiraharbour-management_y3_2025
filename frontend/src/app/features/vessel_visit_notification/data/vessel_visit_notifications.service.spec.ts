import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { VesselVisitNotificationsService } from './vessel_visit_notifications.service';

/**
 * Unit tests for VesselVisitNotificationsService create() method.
 */
describe('VesselVisitNotificationsService (create)', () => {
  let service: VesselVisitNotificationsService;
  let httpMock: HttpTestingController;

  /**
   * Setup TestBed and inject service and HttpTestingController before each test.
   */
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VesselVisitNotificationsService]
    });

    service = TestBed.inject(VesselVisitNotificationsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  /**
   * Verify no outstanding HTTP requests after each test.
   */
  afterEach(() => {
    httpMock.verify();
  });

  /**
   * should POST create payload to /api/VesselVisitNotification and return created DTO (success)
   */
  it('should POST create payload to /api/VesselVisitNotification and return created DTO (success)', done => {
    const payload = {
      crewManifest: { crewMembers: [{ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' }] },
      dateArrival: { day: 12, month: 12, year: 2026 },
      dateDeparture: { day: 13, month: 12, year: 2026 },
      cargoManifest: { loading: true, unloading: false, containers: [] },
      vesselIMO: '1234567',
      shippingAgentRepresentativeId: 'REP001'
    } as any;

    const returned = { id: 'VVN-1', ...payload } as any;

    service.create(payload).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne('/api/VesselVisitNotification');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);

    req.flush(returned);
  });

  /**
   * should propagate HTTP 400 error when server returns validation error
   */
  it('should propagate HTTP 400 error when server returns validation error', done => {
    const payload = { vesselIMO: '123' } as any;
    service.create(payload).subscribe({
      next: () => fail('expected error'),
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

  /**
   * create() should propagate HTTP 400 validation error
   */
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

  /**
   * getById() should GET /api/VesselVisitNotification/{encoded}
   */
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
    req.flush(mock);
  });

  /**
   * approve() with reason should PUT to /api/VesselVisitNotification/approve/{vvnId}/{dockId}/{reason} with empty body
   */
  it('approve() with reason should PUT to approve/{vvnId}/{dockId}/{reason}', done => {
    const vvnId = 'V V N/1';
    const dockId = 'Dock A/1';
    const reason = 'All good';

    const eVvn = encodeURIComponent(vvnId);
    const eDock = encodeURIComponent(dockId);
    const eReason = encodeURIComponent(reason);

    const returned: any = { vesselVisitNotificationId: vvnId, vvnStatus: 'Approved', assignedDock: dockId };

    service.approve(vvnId, dockId, reason).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/approve/${eVvn}/${eDock}/${eReason}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    req.flush(returned);
  });

  /**
   * approve() without reason should omit the trailing reason segment
   */
  it('approve() without reason should PUT to approve/{vvnId}/{dockId} (no reason segment)', done => {
    const vvnId = 'VVN-2';
    const dockId = 'D1';

    const eVvn = encodeURIComponent(vvnId);
    const eDock = encodeURIComponent(dockId);

    const returned: any = { vesselVisitNotificationId: vvnId, vvnStatus: 'Approved', assignedDock: dockId };

    service.approve(vvnId, dockId, '  ').subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/approve/${eVvn}/${eDock}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    req.flush(returned);
  });

  /**
   * reject() should PUT to /api/VesselVisitNotification/reject/{vvnId}/{reason}
   */
  it('reject() should PUT to reject/{vvnId}/{reason}', done => {
    const vvnId = 'VVN-3';
    const reason = 'Incomplete documents';

    const eVvn = encodeURIComponent(vvnId);
    const eReason = encodeURIComponent(reason);

    const returned: any = { vesselVisitNotificationId: vvnId, vvnStatus: 'Rejected', reason };

    service.reject(vvnId, reason).subscribe(res => {
      expect(res).toEqual(returned);
      done();
    });

    const req = httpMock.expectOne(`/api/VesselVisitNotification/reject/${eVvn}/${eReason}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({});
    req.flush(returned);
  });

});
