import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { IncidentTypeDto, IncidentTypeInputDTO } from '../dto/incident-type.dto';

@Injectable({ providedIn: 'root' })
export class IncidentTypesService {
  private apiUrl = `${environment.oemApiBaseUrl}/incident_types`; // Assuming standard API structure

  constructor(private http: HttpClient) {}

  getAll(): Observable<IncidentTypeDto[]> {
    return this.http.get<IncidentTypeDto[]>(this.apiUrl, { withCredentials: true });
  }

  getById(id: string): Observable<IncidentTypeDto> {
    return this.http.get<IncidentTypeDto>(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  create(dto: IncidentTypeInputDTO): Observable<IncidentTypeDto> {
    return this.http.post<IncidentTypeDto>(this.apiUrl, dto, { withCredentials: true });
  }

  update(id: string, dto: IncidentTypeInputDTO): Observable<IncidentTypeDto> {
    return this.http.put<IncidentTypeDto>(`${this.apiUrl}/${id}`, dto, { withCredentials: true });
  }

  delete(id: string, cascade: boolean = false): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`, {
      params: { cascade: cascade.toString() },
      withCredentials: true
    });
  }
}
