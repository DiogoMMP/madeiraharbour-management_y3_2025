import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DockOptimisationService {
  private base = '/api/DockingSchedule/run/multidock';
  constructor(private http: HttpClient) {}

  // Rebalance - receives the same payload as operation plans run
  runRebalance(payload: any): Observable<any> {
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/rebalance`, payload, {
      withCredentials: true,
      headers,
    });
  }

  // Confirm Rebalance - receives officerId and reassignments
  confirmRebalance(payload: {
    officerId: string;
    reassignments: Array<{ vesselVisitNotificationId: string; newDockId: string }>
  }): Observable<any> {
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/confirm`, payload, {
      withCredentials: true,
      headers,
    });
  }
}
