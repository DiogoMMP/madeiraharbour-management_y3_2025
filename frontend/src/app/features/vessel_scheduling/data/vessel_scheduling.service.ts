import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class VesselSchedulingService {
  private base = '/api/DockingSchedule';
  constructor(private http: HttpClient) {}

  compute(payload: any): Observable<any> {
    // legacy endpoint removed on backend; keep for backward compatibility but call may fail.
    return this.http.post<any>(`${this.base}/compute`, payload, { withCredentials: true });
  }

  // New: run schedules via POST with query params for dockId, staffIds and craneIds
  run(schedules: any[], dockId?: string | null, staffIds?: string[], craneIds?: string[]): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (Array.isArray(staffIds) && staffIds.length > 0) params.staffIds = staffIds;
    if (Array.isArray(craneIds) && craneIds.length > 0) params.craneIds = craneIds;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run`, schedules, { params, withCredentials: true, headers });
  }

  // New brute-force run
  runBruteforce(schedules: any[], dockId?: string | null, staffIds?: string[], craneIds?: string[]): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (Array.isArray(staffIds) && staffIds.length > 0) params.staffIds = staffIds;
    if (Array.isArray(craneIds) && craneIds.length > 0) params.craneIds = craneIds;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/bruteforce`, schedules, { params, withCredentials: true, headers });
  }

  // New multi-crane run
  runMultiCrane(payload: any, dockId?: string | null): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane`, payload, { params, withCredentials: true, headers });
  }

  // sample schedule (controller path has 'shedulling/get')
  getSampleSchedule(): Observable<any> {
    return this.http.get<any>(`${this.base}/shedulling/get`, { withCredentials: true });
  }
}
