import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class VesselSchedulingService {
  private base = '/api/DockingSchedule';
  constructor(private http: HttpClient) {}

  compute(payload: any): Observable<any> {
    return this.http.post<any>(`${this.base}/compute`, payload, { withCredentials: true });
  }

  run(): Observable<any> {
    return this.http.get<any>(`${this.base}/run`, { withCredentials: true });
  }

  runBruteforce(): Observable<any> {
    return this.http.get<any>(`${this.base}/run/bruteforce`, { withCredentials: true });
  }
}

