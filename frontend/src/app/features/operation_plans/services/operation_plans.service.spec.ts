import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OperationPlansService } from './operation_plans.service';
import { environment } from '../../../../environments/environment';

describe('OperationPlansService', () => {
  let service: OperationPlansService;
  let httpMock: HttpTestingController;
  const baseUrl = '/api/DockingSchedule';
  const oemBaseUrl = `${environment.oemApiBaseUrl}/operationplans`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [OperationPlansService]
    });
    service = TestBed.inject(OperationPlansService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify(); // Verify that no unmatched requests remain
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('run (Greedy)', () => {
    it('should call POST /api/DockingSchedule/run with schedules only', () => {
      const mockSchedules = [
        { vesselIMO: '123', requestedArrivalHour: 1, latestDepartureHour: 5 }
      ];
      const mockResponse = { success: true };

      service.run(mockSchedules).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${baseUrl}/run`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockSchedules);
      expect(req.request.params.keys().length).toBe(0);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should call POST /api/DockingSchedule/run with all parameters', () => {
      const mockSchedules = [
        { vesselIMO: '123', requestedArrivalHour: 1, latestDepartureHour: 5 }
      ];
      const dockId = 'D00001';
      const staffIds = ['S1', 'S2'];
      const craneIds = ['C1', 'C2'];
      const mockResponse = { success: true };

      service.run(mockSchedules, dockId, staffIds, craneIds).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request =>
        request.url === `${baseUrl}/run` &&
        request.params.get('dockId') === dockId &&
        (request.params.getAll('staffIds') || []).length === 2 &&
        (request.params.getAll('craneIds') || []).length === 2
      );
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockSchedules);
      req.flush(mockResponse);
    });
  });

  describe('runBruteforce', () => {
    it('should call POST /api/DockingSchedule/run/bruteforce', () => {
      const mockSchedules = [
        { vesselIMO: '456', requestedArrivalHour: 2, latestDepartureHour: 6 }
      ];
      const mockResponse = { success: true, results: [] };

      service.runBruteforce(mockSchedules).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${baseUrl}/run/bruteforce`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockSchedules);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should call POST /api/DockingSchedule/run/bruteforce with dockId', () => {
      const mockSchedules = [{ vesselIMO: '456' }];
      const dockId = 'D00002';
      const mockResponse = { success: true };

      service.runBruteforce(mockSchedules, dockId).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request =>
        request.url === `${baseUrl}/run/bruteforce` &&
        request.params.get('dockId') === dockId
      );
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('runMultiCraneBruteforce', () => {
    it('should call POST /api/DockingSchedule/run/multicrane/bruteforce', () => {
      const mockPayload = {
        schedules: [{ vesselIMO: '789' }],
        craneIds: ['C1', 'C2'],
        staffByCrane: { 'C1': ['S1'], 'C2': ['S2'] }
      };
      const mockResponse = { success: true };

      service.runMultiCraneBruteforce(mockPayload).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${baseUrl}/run/multicrane/bruteforce`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockPayload);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should call POST with dockId parameter', () => {
      const mockPayload = { schedules: [] };
      const dockId = 'D00003';
      const mockResponse = { success: true };

      service.runMultiCraneBruteforce(mockPayload, dockId).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request =>
        request.url === `${baseUrl}/run/multicrane/bruteforce` &&
        request.params.get('dockId') === dockId
      );
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('runMultiCraneGreedy', () => {
    it('should call POST /api/DockingSchedule/run/multicrane/greedy', () => {
      const mockPayload = {
        schedules: [{ vesselIMO: '111' }],
        craneIds: ['C1']
      };
      const mockResponse = { success: true };

      service.runMultiCraneGreedy(mockPayload).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${baseUrl}/run/multicrane/greedy`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockPayload);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });
  });

  describe('runMultiCraneGenetic', () => {
    it('should call POST /api/DockingSchedule/run/multicrane/genetic with default params', () => {
      const mockPayload = {
        schedules: [{ vesselIMO: '222' }]
      };
      const mockResponse = { success: true };

      service.runMultiCraneGenetic(mockPayload).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${baseUrl}/run/multicrane/genetic`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockPayload);
      expect(req.request.params.keys().length).toBe(0);
      req.flush(mockResponse);
    });

    it('should call POST with all genetic algorithm parameters', () => {
      const mockPayload = { schedules: [] };
      const dockId = 'D00004';
      const popSize = 50;
      const maxGen = 100;
      const timeLimit = 30;
      const mockResponse = { success: true };

      service.runMultiCraneGenetic(mockPayload, dockId, popSize, maxGen, timeLimit).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request =>
        request.url === `${baseUrl}/run/multicrane/genetic` &&
        request.params.get('dockId') === dockId &&
        request.params.get('popSize') === popSize.toString() &&
        request.params.get('maxGen') === maxGen.toString() &&
        request.params.get('timeLimit') === timeLimit.toString()
      );
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should not include undefined genetic parameters', () => {
      const mockPayload = { schedules: [] };
      const mockResponse = { success: true };

      service.runMultiCraneGenetic(mockPayload, null, undefined, undefined, undefined).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request => {
        expect(request.params.has('popSize')).toBe(false);
        expect(request.params.has('maxGen')).toBe(false);
        expect(request.params.has('timeLimit')).toBe(false);
        return request.url === `${baseUrl}/run/multicrane/genetic`;
      });
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('runMultiCraneAuto', () => {
    it('should call POST /api/DockingSchedule/run/multicrane/auto', () => {
      const mockPayload = {
        schedules: [{ vesselIMO: '333' }]
      };
      const mockResponse = { success: true, method: 'genetic' };

      service.runMultiCraneAuto(mockPayload).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${baseUrl}/run/multicrane/auto`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockPayload);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should call POST with all parameters', () => {
      const mockPayload = { schedules: [] };
      const dockId = 'D00005';
      const popSize = 100;
      const maxGen = 200;
      const timeLimit = 60;
      const mockResponse = { success: true };

      service.runMultiCraneAuto(mockPayload, dockId, popSize, maxGen, timeLimit).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request =>
        request.url === `${baseUrl}/run/multicrane/auto` &&
        request.params.get('dockId') === dockId &&
        request.params.get('popSize') === popSize.toString() &&
        request.params.get('maxGen') === maxGen.toString() &&
        request.params.get('timeLimit') === timeLimit.toString()
      );
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });
  });

  describe('createOperationPlan (OEM API)', () => {
    it('should call POST to OEM API to create operation plan', () => {
      const mockOperationPlan = {
        id: 'OP-001',
        date: '2025-12-19',
        schedules: []
      };
      const mockResponse = { success: true, id: 'OP-001' };

      service.createOperationPlan(mockOperationPlan).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${oemBaseUrl}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockOperationPlan);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });
  });

  describe('generateFromCargoManifest (OEM API)', () => {
    it('should call POST to OEM API to generate operation plan from cargo manifest', () => {
      const mockCargoManifest = {
        vesselIMO: '444',
        containers: [{ id: 'C001', type: 'LOAD' }]
      };
      const mockResponse = {
        operationPlan: { id: 'OP-002', schedules: [] }
      };

      service.generateFromCargoManifest(mockCargoManifest).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${oemBaseUrl}/generate`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockCargoManifest);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });
  });

  describe('Error handling', () => {
    it('should handle HTTP error on run method', () => {
      const mockSchedules = [{ vesselIMO: '999' }];
      const errorMessage = 'Server error';

      service.run(mockSchedules).subscribe(
        () => fail('should have failed with 500 error'),
        (error) => {
          expect(error.status).toBe(500);
          expect(error.statusText).toBe('Server Error');
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/run`);
      req.flush(errorMessage, { status: 500, statusText: 'Server Error' });
    });

    it('should handle network error', () => {
      const mockSchedules = [{ vesselIMO: '888' }];

      service.run(mockSchedules).subscribe(
        () => fail('should have failed with network error'),
        (error) => {
          expect(error.error.type).toBe('error');
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/run`);
      req.error(new ProgressEvent('error'));
    });
  });

  describe('Headers validation', () => {
    it('should include correct Content-Type header', () => {
      const mockSchedules = [{ vesselIMO: '555' }];

      service.run(mockSchedules).subscribe();

      const req = httpMock.expectOne(`${baseUrl}/run`);
      expect(req.request.headers.get('Content-Type')).toBe('application/json-patch+json');
      req.flush({});
    });

    it('should include correct Content-Type for multicrane methods', () => {
      const mockPayload = { schedules: [] };

      service.runMultiCraneGenetic(mockPayload).subscribe();

      const req = httpMock.expectOne(`${baseUrl}/run/multicrane/genetic`);
      expect(req.request.headers.get('Content-Type')).toBe('application/json-patch+json');
      req.flush({});
    });
  });
});

