import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { IncidentsService } from './incidents.service';
import { IncidentDto, IncidentInputDto } from '../dto/incident.dto';
import { environment } from '../../../../environments/environment';

describe('IncidentsService', () => {
  let service: IncidentsService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.oemApiBaseUrl}/incidents`;

  const mockIncident: IncidentDto = {
    id: 'INC-001',
    incidentTypeId: 'TYPE-001',
    startTime: '2026-01-04T10:00:00Z',
    endTime: '2026-01-04T12:00:00Z',
    severity: 'Major',
    description: 'Test incident',
    creatorId: 'USER-001',
    affectedVves: ['VVE-001', 'VVE-002'],
    duration: 120,
    status: 'Resolved'
  };

  const mockIncidentInput: IncidentInputDto = {
    incidentTypeId: 'TYPE-001',
    startTime: '2026-01-04T10:00:00Z',
    endTime: '2026-01-04T12:00:00Z',
    severity: 'Major',
    description: 'Test incident',
    affectedVves: ['VVE-001'],
    status: 'Active'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [IncidentsService]
    });
    service = TestBed.inject(IncidentsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getAll', () => {
    it('should retrieve all incidents', () => {
      const mockResponse = { count: 2, data: [mockIncident, { ...mockIncident, id: 'INC-002' }] };

      service.getAll().subscribe(response => {
        expect(response.count).toBe(2);
        expect(response.data.length).toBe(2);
        expect(response.data[0]).toEqual(mockIncident);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle error when retrieving all incidents', () => {
      service.getAll().subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush('Error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getById', () => {
    it('should retrieve incident by ID', () => {
      const id = 'INC-001';

      service.getById(id).subscribe(incident => {
        expect(incident).toEqual(mockIncident);
        expect(incident.id).toBe(id);
      });

      const req = httpMock.expectOne(`${apiUrl}/${id}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockIncident);
    });

    it('should handle 404 when incident not found', () => {
      const id = 'NONEXISTENT';

      service.getById(id).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/${id}`);
      req.flush('Not Found', { status: 404, statusText: 'Not Found' });
    });
  });

  describe('create', () => {
    it('should create a new incident', () => {
      const mockResponse = { message: 'Incident created', data: mockIncident };

      service.create(mockIncidentInput).subscribe(response => {
        expect(response.message).toBe('Incident created');
        expect(response.data).toEqual(mockIncident);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(mockIncidentInput);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle validation error on create', () => {
      service.create(mockIncidentInput).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush({ error: 'Validation failed' }, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('update', () => {
    it('should update an existing incident', () => {
      const id = 'INC-001';
      const mockResponse = { message: 'Incident updated', data: mockIncident };

      service.update(id, mockIncidentInput).subscribe(response => {
        expect(response.message).toBe('Incident updated');
        expect(response.data).toEqual(mockIncident);
      });

      const req = httpMock.expectOne(`${apiUrl}/${id}`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(mockIncidentInput);
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle error when updating nonexistent incident', () => {
      const id = 'NONEXISTENT';

      service.update(id, mockIncidentInput).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/${id}`);
      req.flush('Not Found', { status: 404, statusText: 'Not Found' });
    });
  });

  describe('delete', () => {
    it('should delete an incident', () => {
      const id = 'INC-001';
      const mockResponse = { message: 'Incident deleted' };

      service.delete(id).subscribe(response => {
        expect(response.message).toBe('Incident deleted');
      });

      const req = httpMock.expectOne(`${apiUrl}/${id}`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockResponse);
    });

    it('should handle error when deleting nonexistent incident', () => {
      const id = 'NONEXISTENT';

      service.delete(id).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/${id}`);
      req.flush('Not Found', { status: 404, statusText: 'Not Found' });
    });
  });

  describe('getByVve', () => {
    it('should retrieve incidents by VVE ID', () => {
      const vveId = 'VVE-001';
      const mockIncidents = [mockIncident];

      service.getByVve(vveId).subscribe(incidents => {
        expect(incidents.length).toBe(1);
        expect(incidents[0]).toEqual(mockIncident);
      });

      const req = httpMock.expectOne(`${apiUrl}/vve?vveId=${vveId}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockIncidents);
    });
  });

  describe('getByDateRange', () => {
    it('should retrieve incidents by date range', () => {
      const start = '2026-01-04';
      const end = '2026-01-05';
      const mockIncidents = [mockIncident];

      service.getByDateRange(start, end).subscribe(incidents => {
        expect(incidents.length).toBe(1);
        expect(incidents[0]).toEqual(mockIncident);
      });

      const req = httpMock.expectOne(`${apiUrl}/date-range?start=${start}&end=${end}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBe(true);
      req.flush(mockIncidents);
    });
  });

  describe('getBySeverity', () => {
    it('should retrieve incidents by severity', () => {
      const severity = 'Major';
      const mockIncidents = [mockIncident];

      service.getBySeverity(severity).subscribe(incidents => {
        expect(incidents.length).toBe(1);
        expect(incidents[0].severity).toBe(severity);
      });

      const req = httpMock.expectOne(`${apiUrl}/severity?severity=${severity}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockIncidents);
    });
  });

  describe('getByStatus', () => {
    it('should retrieve incidents by status', () => {
      const status = 'Active';
      const mockIncidents = [{ ...mockIncident, status }];

      service.getByStatus(status).subscribe(incidents => {
        expect(incidents.length).toBe(1);
        expect(incidents[0].status).toBe(status);
      });

      const req = httpMock.expectOne(`${apiUrl}/status?status=${status}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockIncidents);
    });
  });

  describe('getByType', () => {
    it('should retrieve incidents by type', () => {
      const typeId = 'TYPE-001';
      const mockIncidents = [mockIncident];

      service.getByType(typeId).subscribe(incidents => {
        expect(incidents.length).toBe(1);
        expect(incidents[0].incidentTypeId).toBe(typeId);
      });

      const req = httpMock.expectOne(`${apiUrl}/type?incidentTypeId=${typeId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockIncidents);
    });
  });

  describe('getFiltered', () => {
    it('should retrieve filtered incidents with multiple criteria', () => {
      const filters = {
        status: 'Active',
        severity: 'Major',
        start: '2026-01-04',
        end: '2026-01-05'
      };
      const mockIncidents = [mockIncident];

      service.getFiltered(filters).subscribe(incidents => {
        expect(incidents.length).toBe(1);
      });

      const req = httpMock.expectOne(r => r.url.includes(`${apiUrl}/filtered`));
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('status')).toBe('Active');
      expect(req.request.params.get('severity')).toBe('Major');
      req.flush(mockIncidents);
    });

    it('should handle empty filters', () => {
      const filters = {};
      const mockIncidents = [mockIncident];

      service.getFiltered(filters).subscribe(incidents => {
        expect(incidents.length).toBe(1);
      });

      const req = httpMock.expectOne(`${apiUrl}/filtered`);
      expect(req.request.method).toBe('GET');
      req.flush(mockIncidents);
    });
  });
});

