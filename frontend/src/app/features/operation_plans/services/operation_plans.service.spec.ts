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

  // Helper to build a minimal ISchedulingRequestDTO-like object
  function makeSchedule(imo: string, expectedArrival = 0, expectedDeparture = 0, seq = 1) {
    return {
      vesselImo: imo,
      unloadHours: 0,
      loadHours: 0,
      assignedDockId: null,
      assignedStaffIds: [] as string[],
      assignedCraneIds: [] as string[],
      expectedArrivalHour: expectedArrival,
      actualArrivalHour: expectedArrival,
      expectedDepartureHour: expectedDeparture,
      actualDepartureHour: expectedDeparture,
      delayHours: 0,
      sequenceOrder: seq
    };
  }

  describe('run (Greedy)', () => {
    it('should call POST /api/DockingSchedule/run with schedules only', () => {
      const mockSchedules = [ makeSchedule('123', 1, 5) ];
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
      const mockSchedules = [ makeSchedule('123', 1, 5) ];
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
      const mockSchedules = [ makeSchedule('456', 2, 6) ];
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
      const mockSchedules = [ makeSchedule('456') ];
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
        vessels: [ makeSchedule('789') ],
        craneCount: 2,
        cranes: [ { craneId: 'C1', availableFromHour: 0, availableUntilHour: 23, maxConcurrentJobs: 1 }, { craneId: 'C2', availableFromHour: 0, availableUntilHour: 23, maxConcurrentJobs: 1 } ],
        availableStaffCount: 2,
        maxHorizonHours: null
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
      const mockPayload = { vessels: [] as any[], craneCount: 0, cranes: [], availableStaffCount: 0, maxHorizonHours: null };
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
        vessels: [ makeSchedule('111') ],
        craneCount: 1,
        cranes: [ { craneId: 'C1', availableFromHour: 0, availableUntilHour: 23, maxConcurrentJobs: 1 } ],
        availableStaffCount: 0,
        maxHorizonHours: null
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
      const mockPayload = { vessels: [ makeSchedule('222') ], craneCount: 0, cranes: [], availableStaffCount: 0, maxHorizonHours: null };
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
      const mockPayload = { vessels: [] as any[], craneCount: 0, cranes: [], availableStaffCount: 0, maxHorizonHours: null };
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
      const mockPayload = { vessels: [] as any[], craneCount: 0, cranes: [], availableStaffCount: 0, maxHorizonHours: null };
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
      const mockPayload = { vessels: [ makeSchedule('333') ], craneCount: 1, cranes: [ { craneId: 'C1', availableFromHour: 0, availableUntilHour: 23, maxConcurrentJobs: 1 } ], availableStaffCount: 0, maxHorizonHours: null };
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
      const mockPayload = { vessels: [] as any[], craneCount: 0, cranes: [], availableStaffCount: 0, maxHorizonHours: null };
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
        imo: '1234567',
        day: { day: 19, month: 12, year: 2025 },
        author: 'user-123',
        algorithm: 'Heuristic',
        docks: [ { dockId: 'dock-1' } ],
        resources: [ { resourceId: 'crane-1', dockId: 'dock-1', assignedStaffId: 'staff-1' } ],
        staff: [ { staffId: 'staff-1', dockId: 'dock-1', assignedResourceId: 'crane-1' } ],
        operations: [],
        createdAt: { day: 19, month: 12, year: 2025 }
      } as any;
      const mockResponse = { success: true, id: 'OP-001' };

      // send as array (API expects an array of operation plans)
      service.createOperationPlan([mockOperationPlan]).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${oemBaseUrl}/create/group`);
      expect(req.request.method).toBe('POST');
      // body should be an array containing the mock operation plan
      expect(req.request.body).toEqual([mockOperationPlan]);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });
  });

  describe('generateFromCargoManifest (OEM API)', () => {
    it('should call POST to OEM API to generate operation plan from cargo manifest', () => {
      const mockCargoManifest = {
        imo: '444',
        day: { day: 19, month: 12, year: 2025 },
        author: 'user-123',
        algorithm: 'Heuristic',
        dockId: 'dock-1',
        resourceId: 'crane-1',
        staffId: 'staff-1',
        totalTimeHours: 5,
        unloadingTimeHours: 2,
        loadingTimeHours: 2,
        startHour: 8
      } as any;
      const mockResponse = {
        operationPlan: { imo: '444', operations: [] }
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
      const mockSchedules = [ makeSchedule('999') ];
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
      const mockSchedules = [ makeSchedule('888') ];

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
      const mockSchedules = [ makeSchedule('555') ];

      service.run(mockSchedules).subscribe();

      const req = httpMock.expectOne(`${baseUrl}/run`);
      expect(req.request.headers.get('Content-Type')).toBe('application/json-patch+json');
      req.flush({});
    });

    it('should include correct Content-Type for multicrane methods', () => {
      const mockPayload = { vessels: [] as any[], craneCount: 0, cranes: [], availableStaffCount: 0, maxHorizonHours: null };

      service.runMultiCraneGenetic(mockPayload).subscribe();

      const req = httpMock.expectOne(`${baseUrl}/run/multicrane/genetic`);
      expect(req.request.headers.get('Content-Type')).toBe('application/json-patch+json');
      req.flush({});
    });
  });
});

