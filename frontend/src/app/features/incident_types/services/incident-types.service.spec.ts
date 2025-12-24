import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { IncidentTypesService } from './incident-types.service';
import { environment } from '../../../../environments/environment';
import { IncidentTypeDto, IncidentTypeInputDTO } from '../dto/incident-type.dto';

describe('IncidentTypesService', () => {
  let service: IncidentTypesService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.oemApiBaseUrl}/incident_types`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [IncidentTypesService]
    });

    service = TestBed.inject(IncidentTypesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call GET on getAll', () => {
    const mock: IncidentTypeDto[] = [{ id: '1', name: 'A', description: 'd', severityLevel: 'Minor', parentIncidentType: null } as any];
    service.getAll().subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('should call GET on getById', () => {
    const mock: IncidentTypeDto = { id: '1', name: 'A', description: 'd', severityLevel: 'Minor', parentIncidentType: null } as any;
    service.getById('1').subscribe(res => expect(res).toEqual(mock));

    const req = httpMock.expectOne(`${apiUrl}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(mock);
  });

  it('should call POST on create', () => {
    const input: IncidentTypeInputDTO = { name: 'New', description: 'd', severityLevel: 'Minor', parentIncidentTypeId: null } as any;
    const resp: IncidentTypeDto = { id: '2', name: 'New', description: 'd', severityLevel: 'Minor', parentIncidentType: null } as any;

    service.create(input).subscribe(r => expect(r).toEqual(resp));

    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    req.flush(resp);
  });

  it('should call PUT on update', () => {
    const input: IncidentTypeInputDTO = { name: 'Up', description: 'd', severityLevel: 'Major', parentIncidentTypeId: null } as any;
    const resp: IncidentTypeDto = { id: '3', name: 'Up', description: 'd', severityLevel: 'Major', parentIncidentType: null } as any;

    service.update('3', input).subscribe(r => expect(r).toEqual(resp));

    const req = httpMock.expectOne(`${apiUrl}/3`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(input);
    req.flush(resp);
  });

  it('should call DELETE on delete with cascade param', () => {
    service.delete('5', true).subscribe(r => expect(r).toBeTruthy());

    const req = httpMock.expectOne(req => req.url === `${apiUrl}/5` && req.method === 'DELETE');
    expect(req.request.params.get('cascade')).toBe('true');
    req.flush({ ok: true });
  });
});
