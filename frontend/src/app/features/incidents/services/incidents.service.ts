import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { IncidentDto, IncidentInputDto } from '../dto/incident.dto';

/**
 * Service for managing Incidents
 */
@Injectable({ providedIn: 'root' })
export class IncidentsService {
  private apiUrl = `${environment.oemApiBaseUrl}/incidents`;

  constructor(private http: HttpClient) {}

  /**
   * Get all incidents
   */
  getAll(): Observable<{ count: number; data: IncidentDto[] }> {
    return this.http.get<{ count: number; data: IncidentDto[] }>(this.apiUrl, { withCredentials: true });
  }

  /**
   * Get incident by ID
   */
  getById(id: string): Observable<IncidentDto> {
    return this.http.get<IncidentDto>(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  /**
   * Create a new incident
   */
  create(dto: IncidentInputDto): Observable<{ message: string; data: IncidentDto }> {
    return this.http.post<{ message: string; data: IncidentDto }>(this.apiUrl, dto, { withCredentials: true });
  }

  /**
   * Update an existing incident
   */
  update(id: string, dto: IncidentInputDto): Observable<{ message: string; data: IncidentDto }> {
    return this.http.put<{ message: string; data: IncidentDto }>(`${this.apiUrl}/${id}`, dto, { withCredentials: true });
  }

  /**
   * Delete an incident
   */
  delete(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  /**
   * Get incidents by VVE ID
   */
  getByVve(vveId: string): Observable<IncidentDto[]> {
    const params = new HttpParams().set('vveId', vveId);
    return this.http.get<IncidentDto[]>(`${this.apiUrl}/vve`, { params, withCredentials: true });
  }

  /**
   * Get incidents by date range
   */
  getByDateRange(start: string, end: string): Observable<IncidentDto[]> {
    const params = new HttpParams().set('start', start).set('end', end);
    return this.http.get<IncidentDto[]>(`${this.apiUrl}/date-range`, { params, withCredentials: true });
  }

  /**
   * Get incidents by severity
   */
  getBySeverity(severity: string): Observable<IncidentDto[]> {
    const params = new HttpParams().set('severity', severity);
    return this.http.get<IncidentDto[]>(`${this.apiUrl}/severity`, { params, withCredentials: true });
  }

  /**
   * Get incidents by status
   */
  getByStatus(status: string): Observable<IncidentDto[]> {
    const params = new HttpParams().set('status', status);
    return this.http.get<IncidentDto[]>(`${this.apiUrl}/status`, { params, withCredentials: true });
  }

  /**
   * Get incidents by incident type
   */
  getByType(incidentTypeId: string): Observable<IncidentDto[]> {
    const params = new HttpParams().set('incidentTypeId', incidentTypeId);
    return this.http.get<IncidentDto[]>(`${this.apiUrl}/type`, { params, withCredentials: true });
  }

  /**
   * Get filtered incidents (generic endpoint)
   */
  getFiltered(filters: {
    status?: string;
    severity?: string;
    start?: string;
    end?: string;
    vesselId?: string;
    vveId?: string;
    vvnId?: string;
    incidentTypeId?: string;
  }): Observable<IncidentDto[]> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params = params.set(key, value);
    });
    return this.http.get<IncidentDto[]>(`${this.apiUrl}/filtered`, { params, withCredentials: true });
  }
}

