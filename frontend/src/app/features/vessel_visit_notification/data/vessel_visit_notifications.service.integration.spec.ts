import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { VesselVisitNotificationsService } from './vessel_visit_notifications.service';

/**
 * Integration-style tests for VesselVisitNotificationsService.create using HttpTestingController
 */
describe('VesselVisitNotificationsService (create integration)', () => {
  let service: VesselVisitNotificationsService;
  let httpMock: HttpTestingController;

  /**
   * Setup TestBed and inject service and HttpTestingController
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
   * Verify no outstanding HTTP requests after each test
   */
  afterEach(() => {
    httpMock.verify();
  });

  /**
   * create() should POST to /api/VesselVisitNotification and return created DTO (success)
   */
  it('create() should POST to /api/VesselVisitNotification and return created DTO (success)', done => {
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

});

