import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StaffService {
  private base = '/api/Staff';
  constructor(private http: HttpClient) {}

  // GET /api/Staff/assigned/{physicalResourceId}
  getStaffAssignedToPhysicalResource(physicalResourceId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/assigned/${encodeURIComponent(physicalResourceId)}`, { withCredentials: true });
  }

  // GET /api/Staff/{id}
  getById(id: string): Observable<any> {
    return this.http.get<any>(`${this.base}/${encodeURIComponent(id)}`, { withCredentials: true });
  }
}
