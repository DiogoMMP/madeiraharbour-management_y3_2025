import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { VesselVisitExecutionService } from './vessel_visit_execution.service';
import { environment } from '../../../../environments/environment';
import { CreateVveDTO, VveStatus } from '../models/vessel_visit_execution.model';

describe('VesselVisitExecutionService', () => {
  let service: VesselVisitExecutionService;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.oemApiBaseUrl}/vessel-visit-executions`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [VesselVisitExecutionService]
    });
    service = TestBed.inject(VesselVisitExecutionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify(); // Verify that no unmatched requests remain
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getAllVves', () => {
    it('should call GET /oem-api/vessel-visit-executions', () => {
      const mockResponse = {
        count: 2,
        data: [
          {
            vveId: '2025-APRAM-VVE000001',
            vvnId: '2025-APRAM-000003',
            vesselIMO: '2345674',
            arrivalTime: '2025-12-20T08:00:00.000Z',
            userId: 'operator-1',
            status: 'InProgress' as VveStatus
          },
          {
            vveId: '2025-APRAM-VVE000002',
            vvnId: '2025-APRAM-000005',
            vesselIMO: '2345674',
            arrivalTime: '2025-12-21T09:30:00.000Z',
            userId: 'operator-2',
            status: 'Completed' as VveStatus
          }
        ]
      };

      service.getAllVves().subscribe(response => {
        expect(response.count).toBe(2);
        expect(response.data.length).toBe(2);
        expect(response.data[0].vveId).toBe('2025-APRAM-VVE000001');
        expect(response.data[1].vveId).toBe('2025-APRAM-VVE000002');
      });

      const req = httpMock.expectOne(baseUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle empty list', () => {
      const mockResponse = {
        count: 0,
        data: []
      };

      service.getAllVves().subscribe(response => {
        expect(response.count).toBe(0);
        expect(response.data.length).toBe(0);
      });

      const req = httpMock.expectOne(baseUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getVveById', () => {
    it('should call GET /oem-api/vessel-visit-executions/:id', () => {
      const vveId = '2025-APRAM-VVE000001';
      const mockResponse = {
        vveId: vveId,
        vvnId: '2025-APRAM-000003',
        vesselIMO: '2345674',
        arrivalTime: '2025-12-20T08:00:00.000Z',
        userId: 'operator-1',
        status: 'InProgress' as VveStatus
      };

      service.getVveById(vveId).subscribe(response => {
        expect(response.vveId).toBe(vveId);
        expect(response.vesselIMO).toBe('2345674');
        expect(response.status).toBe('InProgress');
      });

      const req = httpMock.expectOne(`${baseUrl}/${vveId}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle 404 error', () => {
      const vveId = 'NON-EXISTENT';
      const mockError = { error: 'VVE not found' };

      service.getVveById(vveId).subscribe(
        () => fail('should have failed with 404 error'),
        error => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/${vveId}`);
      req.flush(mockError, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('getVvesByVvnId', () => {
    it('should call GET /oem-api/vessel-visit-executions/by-vvn/:vvnId', () => {
      const vvnId = '2025-APRAM-000003';
      const mockResponse = {
        vvnId: vvnId,
        count: 2,
        data: [
          {
            vveId: '2025-APRAM-VVE000001',
            vvnId: vvnId,
            vesselIMO: '2345674',
            arrivalTime: '2025-12-20T08:00:00.000Z',
            userId: 'operator-1',
            status: 'InProgress' as VveStatus
          },
          {
            vveId: '2025-APRAM-VVE000003',
            vvnId: vvnId,
            vesselIMO: '2345674',
            arrivalTime: '2025-12-22T10:00:00.000Z',
            userId: 'operator-1',
            status: 'Completed' as VveStatus
          }
        ]
      };

      service.getVvesByVvnId(vvnId).subscribe(response => {
        expect(response.vvnId).toBe(vvnId);
        expect(response.count).toBe(2);
        expect(response.data.length).toBe(2);
        expect(response.data.every(vve => vve.vvnId === vvnId)).toBe(true);
      });

      const req = httpMock.expectOne(`${baseUrl}/by-vvn/${vvnId}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });
  });

  describe('createVve', () => {
    it('should call POST /oem-api/vessel-visit-executions', () => {
      const createDto: CreateVveDTO = {
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00:00.000Z'
      };

      const mockResponse = {
        message: 'VVE created successfully',
        data: {
          vveId: '2025-APRAM-VVE000001',
          vvnId: createDto.vvnId,
          vesselIMO: '2345674',
          arrivalTime: createDto.arrivalTime,
          userId: 'operator-1',
          status: 'InProgress' as VveStatus
        }
      };

      service.createVve(createDto).subscribe(response => {
        expect(response.message).toBe('VVE created successfully');
        expect(response.data.vvnId).toBe(createDto.vvnId);
        expect(response.data.arrivalTime).toBe(createDto.arrivalTime);
        expect(response.data.status).toBe('InProgress');
      });

      const req = httpMock.expectOne(baseUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(createDto);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle validation error', () => {
      const createDto: CreateVveDTO = {
        vvnId: '',
        arrivalTime: 'invalid-date'
      };

      const mockError = {
        error: 'Validation error',
        message: 'Invalid VVN ID or arrival time'
      };

      service.createVve(createDto).subscribe(
        () => fail('should have failed with 400 error'),
        error => {
          expect(error.status).toBe(400);
        }
      );

      const req = httpMock.expectOne(baseUrl);
      req.flush(mockError, { status: 400, statusText: 'Bad Request' });
    });

    it('should handle duplicate VVE error', () => {
      const createDto: CreateVveDTO = {
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00:00.000Z'
      };

      const mockError = {
        error: 'Conflict',
        message: 'VVE already exists for this VVN'
      };

      service.createVve(createDto).subscribe(
        () => fail('should have failed with 409 error'),
        error => {
          expect(error.status).toBe(409);
        }
      );

      const req = httpMock.expectOne(baseUrl);
      req.flush(mockError, { status: 409, statusText: 'Conflict' });
    });
  });

  describe('completeVve', () => {
    it('should call PUT /oem-api/vessel-visit-executions/:id/complete', () => {
      const vveId = '2025-APRAM-VVE000001';
      const mockResponse = {
        message: 'VVE completed successfully',
        data: {
          vveId: vveId,
          vvnId: '2025-APRAM-000003',
          vesselIMO: '2345674',
          arrivalTime: '2025-12-20T08:00:00.000Z',
          userId: 'operator-1',
          status: 'Completed' as VveStatus
        }
      };

      service.completeVve(vveId).subscribe(response => {
        expect(response.message).toBe('VVE completed successfully');
        expect(response.data.vveId).toBe(vveId);
        expect(response.data.status).toBe('Completed');
      });

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/complete`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({});
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle already completed VVE', () => {
      const vveId = '2025-APRAM-VVE000002';
      const mockError = {
        error: 'Bad Request',
        message: 'VVE is already completed'
      };

      service.completeVve(vveId).subscribe(
        () => fail('should have failed with 400 error'),
        error => {
          expect(error.status).toBe(400);
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/complete`);
      req.flush(mockError, { status: 400, statusText: 'Bad Request' });
    });

    it('should handle VVE not found', () => {
      const vveId = 'NON-EXISTENT';
      const mockError = { error: 'VVE not found' };

      service.completeVve(vveId).subscribe(
        () => fail('should have failed with 404 error'),
        error => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/complete`);
      req.flush(mockError, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('updateBerthInfo', () => {
    it('should call PATCH /oem-api/vessel-visit-executions/:id/berth-info', () => {
      const vveId = '2026-APRAM-VVE000001';
      const payload = {
        dockId: 'D00001',
        actualArrive: '2026-01-15T10:00:00.000Z',
        userId: 'operator-1',
        notes: 'Dock changed due to maintenance'
      };

      const mockResponse = {
        message: 'Berth info updated successfully',
        data: {
          vveId: vveId,
          dockId: 'D00001',
          arrivalTime: payload.actualArrive,
          status: 'InProgress' as VveStatus
        }
      };

      service.updateBerthInfo(vveId, payload).subscribe(response => {
        expect(response.message).toBe('Berth info updated successfully');
        expect(response.data.dockId).toBe('D00001');
      });

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/berth-info`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(payload);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle berth update without notes', () => {
      const vveId = '2026-APRAM-VVE000002';
      const payload = {
        dockId: 'D00002',
        actualArrive: '2026-01-20T14:30:00.000Z',
        userId: 'operator-2'
      };

      const mockResponse = {
        message: 'Berth info updated',
        data: { vveId: vveId, dockId: 'D00002' }
      };

      service.updateBerthInfo(vveId, payload).subscribe(response => {
        expect(response.data.dockId).toBe('D00002');
      });

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/berth-info`);
      expect(req.request.body.notes).toBeUndefined();
      req.flush(mockResponse);
    });

    it('should handle 404 when VVE not found', () => {
      const vveId = 'NON-EXISTENT';
      const payload = {
        dockId: 'D00001',
        actualArrive: '2026-01-15T10:00:00.000Z',
        userId: 'operator-1'
      };

      const mockError = { error: 'VVE not found' };

      service.updateBerthInfo(vveId, payload).subscribe(
        () => fail('should have failed with 404 error'),
        error => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/berth-info`);
      req.flush(mockError, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('updateExecutedOperations', () => {
    it('should call PATCH /oem-api/vessel-visit-executions/:id/operations', () => {
      const vveId = '2026-APRAM-VVE000001';
      const payload = {
        vveId: vveId,
        operatorId: 'operator-1',
        operations: [
          {
            operationType: 'Loading',
            startTime: '2026-01-15T10:00:00.000Z',
            endTime: '2026-01-15T14:00:00.000Z',
            resourceName: 'CR-001',
            resourceId: 'CR-001',
            staffId: '800000005',
            status: 'Completed',
            delayMinutes: 0
          }
        ],
        notes: 'Operations executed as planned'
      };

      const mockResponse = {
        message: 'Operations updated successfully',
        data: {
          vveId: vveId,
          operations: payload.operations,
          status: 'InProgress' as VveStatus
        }
      };

      service.updateExecutedOperations(vveId, payload).subscribe(response => {
        expect(response.message).toBe('Operations updated successfully');
        expect(response.data.operations?.length).toBe(1);
      });

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/operations`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(payload);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle multiple operations', () => {
      const vveId = '2026-APRAM-VVE000002';
      const payload = {
        vveId: vveId,
        operatorId: 'operator-1',
        operations: [
          {
            operationType: 'Loading',
            startTime: '2026-01-15T10:00:00.000Z',
            endTime: '2026-01-15T14:00:00.000Z',
            resourceName: 'CR-001',
            status: 'Completed',
            delayMinutes: 0
          },
          {
            operationType: 'Unloading',
            startTime: '2026-01-15T14:30:00.000Z',
            endTime: '2026-01-15T18:00:00.000Z',
            resourceName: 'CR-002',
            status: 'Started',
            delayMinutes: 10
          }
        ]
      };

      const mockResponse = {
        message: 'Operations updated',
        data: { vveId: vveId, operations: payload.operations }
      };

      service.updateExecutedOperations(vveId, payload).subscribe(response => {
        expect(response.data.operations?.length).toBe(2);
      });

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/operations`);
      expect(req.request.body.operations.length).toBe(2);
      req.flush(mockResponse);
    });

    it('should handle validation error for invalid operations', () => {
      const vveId = '2026-APRAM-VVE000003';
      const payload = {
        vveId: vveId,
        operatorId: 'operator-1',
        operations: [
          {
            operationType: '',
            startTime: 'invalid-date',
            endTime: '2026-01-15T14:00:00.000Z',
            resourceName: '',
            status: 'Started',
            delayMinutes: 0
          }
        ]
      };

      const mockError = {
        error: 'Validation error',
        message: 'Invalid operation type or times'
      };

      service.updateExecutedOperations(vveId, payload).subscribe(
        () => fail('should have failed with 400 error'),
        error => {
          expect(error.status).toBe(400);
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/operations`);
      req.flush(mockError, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('getMatchingPlan', () => {
    const plansUrl = `${environment.oemApiBaseUrl}/operationplans`;

    it('should call GET /oem-api/operationplans/vvn/:imo when no date provided', () => {
      const vesselImo = '1234567';
      const mockPlans = [
        {
          id: 'PLAN-001',
          imo: vesselImo,
          operations: []
        }
      ];

      service.getMatchingPlan(vesselImo).subscribe(response => {
        expect(response.length).toBe(1);
        expect(response[0].id).toBe('PLAN-001');
      });

      const req = httpMock.expectOne(`${plansUrl}/vvn/${vesselImo}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockPlans);
    });

    it('should call GET /oem-api/operationplans/vvn/:imo/daterange when date provided', () => {
      const vesselImo = '1234567';
      const date = '2026-01-15';
      const mockPlans = [
        {
          id: 'PLAN-002',
          imo: vesselImo,
          operations: []
        }
      ];

      service.getMatchingPlan(vesselImo, date).subscribe(response => {
        expect(response.length).toBe(1);
        expect(response[0].id).toBe('PLAN-002');
      });

      const expectedUrl = `${plansUrl}/vvn/${vesselImo}/daterange?startDate=${date}&endDate=${date}`;
      const req = httpMock.expectOne(expectedUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockPlans);
    });

    it('should return empty array when no vessel IMO provided', (done) => {
      service.getMatchingPlan('').subscribe(response => {
        expect(response).toEqual([]);
        done();
      });
    });

    it('should handle no matching plans found', () => {
      const vesselImo = '9999999';

      service.getMatchingPlan(vesselImo).subscribe(response => {
        expect(response.length).toBe(0);
      });

      const req = httpMock.expectOne(`${plansUrl}/vvn/${vesselImo}`);
      req.flush([]);
    });
  });

  describe('getActiveIncidents', () => {
    const incidentsUrl = `${environment.oemApiBaseUrl}/incidents`;

    it('should call GET /oem-api/incidents/active', () => {
      const mockIncidents = [
        {
          type: 'Minor',
          description: 'Communication failure',
          startTime: '2026-01-15T10:00:00.000Z',
          endTime: '2026-01-15T11:00:00.000Z'
        },
        {
          type: 'Major',
          description: 'Equipment malfunction',
          startTime: '2026-01-15T11:30:00.000Z',
          endTime: '2026-01-15T13:00:00.000Z'
        }
      ];

      service.getActiveIncidents().subscribe(response => {
        expect(response.length).toBe(2);
        expect(response[0].type).toBe('Minor');
        expect(response[1].type).toBe('Major');
        expect(response[0].description).toBe('Communication failure');
      });

      const req = httpMock.expectOne(`${incidentsUrl}/status?status=Active`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockIncidents);
    });

    it('should handle empty incidents list', () => {
      service.getActiveIncidents().subscribe(response => {
        expect(response.length).toBe(0);
      });

      const req = httpMock.expectOne(`${incidentsUrl}/status?status=Active`);
      req.flush([]);
    });

    it('should handle 404 when no active incidents', () => {
      const mockError = { error: 'No active incidents found' };

      service.getActiveIncidents().subscribe(
        () => fail('should have failed with 404 error'),
        error => {
          expect(error.status).toBe(404);
        }
      );

      const req = httpMock.expectOne(`${incidentsUrl}/status?status=Active`);
      req.flush(mockError, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('Error Handling', () => {
    it('should handle network error', () => {
      service.getAllVves().subscribe(
        () => fail('should have failed with network error'),
        error => {
          expect(error.status).toBe(0);
        }
      );

      const req = httpMock.expectOne(baseUrl);
      req.error(new ProgressEvent('error'));
    });

    it('should handle 500 internal server error', () => {
      const mockError = { error: 'Internal server error' };

      service.getAllVves().subscribe(
        () => fail('should have failed with 500 error'),
        error => {
          expect(error.status).toBe(500);
        }
      );

      const req = httpMock.expectOne(baseUrl);
      req.flush(mockError, { status: 500, statusText: 'Internal Server Error' });
    });

    it('should handle 401 unauthorized error', () => {
      const mockError = { error: 'Unauthorized' };

      service.getAllVves().subscribe(
        () => fail('should have failed with 401 error'),
        error => {
          expect(error.status).toBe(401);
        }
      );

      const req = httpMock.expectOne(baseUrl);
      req.flush(mockError, { status: 401, statusText: 'Unauthorized' });
    });

    it('should handle 403 forbidden error', () => {
      const vveId = '2026-APRAM-VVE000001';
      const mockError = { error: 'Forbidden' };

      service.completeVve(vveId).subscribe(
        () => fail('should have failed with 403 error'),
        error => {
          expect(error.status).toBe(403);
        }
      );

      const req = httpMock.expectOne(`${baseUrl}/${vveId}/complete`);
      req.flush(mockError, { status: 403, statusText: 'Forbidden' });
    });

    it('should handle timeout error', () => {
      service.getAllVves().subscribe(
        () => fail('should have failed with timeout'),
        error => {
          expect(error.name).toBe('HttpErrorResponse');
          expect(error.status).toBe(0);
        }
      );

      const req = httpMock.expectOne(baseUrl);
      req.error(new ProgressEvent('timeout'), { status: 0, statusText: 'Unknown Error' });
    });
  });
});
