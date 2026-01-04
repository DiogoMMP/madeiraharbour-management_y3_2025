import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DockOptimisationService } from './dock_optimisation.service';

describe('DockOptimisationService', () => {
  let service: DockOptimisationService;
  let httpMock: HttpTestingController;
  const base = '/api/DockingSchedule/run/multidock';
  const jsonHeader = 'application/json-patch+json';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [DockOptimisationService]
    });

    service = TestBed.inject(DockOptimisationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('runRebalance', () => {
    it('should POST to /rebalance with correct headers and credentials', () => {
      const payload = { vessels: [], docks: [], popSize: 10 };
      const mockResp = { success: true };

      service.runRebalance(payload).subscribe(resp => {
        expect(resp).toEqual(mockResp);
      });

      const req = httpMock.expectOne(`${base}/rebalance`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(payload);
      expect(req.request.withCredentials).toBeTrue();
      expect(req.request.headers.get('Content-Type')).toBe(jsonHeader);

      req.flush(mockResp);
    });

    it('should propagate HTTP errors', () => {
      const payload = { vessels: [] };

      service.runRebalance(payload).subscribe({
        next: () => fail('expected error'),
        error: (err) => {
          expect(err.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(`${base}/rebalance`);
      req.flush('Server error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('confirmRebalance', () => {
    it('should POST to /confirm with correct payload and headers', () => {
      const payload = {
        officerId: 'officer1',
        reassignments: [ { vesselVisitNotificationId: 'VVN-123', newDockId: 'D00001' } ]
      };
      const mockResp = { success: true };

      service.confirmRebalance(payload).subscribe(resp => {
        expect(resp).toEqual(mockResp);
      });

      const req = httpMock.expectOne(`${base}/confirm`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(payload);
      expect(req.request.withCredentials).toBeTrue();
      expect(req.request.headers.get('Content-Type')).toBe(jsonHeader);

      req.flush(mockResp);
    });

    it('should return error details when API returns validation errors', () => {
      const payload = { officerId: 'officer1', reassignments: [] };

      service.confirmRebalance(payload).subscribe({
        next: () => fail('expected error'),
        error: (err) => {
          expect(err.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(`${base}/confirm`);
      req.flush({ Errors: ['Invalid payload'] }, { status: 400, statusText: 'Bad Request' });
    });
  });
});

