import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StaffService {
  private base = '/api/Staff';
  constructor(private http: HttpClient) {}

  // GET /api/Staff/assigned/{physicalResourceId}
  getStaffAssignedToPhysicalResource(physicalResourceId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/assigned/${encodeURIComponent(physicalResourceId)}`);
  }
}
