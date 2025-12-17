import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class OperationPlansService {
  private base = '/api/DockingSchedule';
  private oemBase = `${environment.oemApiBaseUrl}/operationplans`;
  constructor(private http: HttpClient) {}

  // Greedy run
  run(schedules: any[], dockId?: string | null, staffIds?: string[], craneIds?: string[]): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (Array.isArray(staffIds) && staffIds.length > 0) params.staffIds = staffIds;
    if (Array.isArray(craneIds) && craneIds.length > 0) params.craneIds = craneIds;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run`, schedules, { params, withCredentials: true, headers });
  }

  // Brute-force run
  runBruteforce(schedules: any[], dockId?: string | null, staffIds?: string[], craneIds?: string[]): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (Array.isArray(staffIds) && staffIds.length > 0) params.staffIds = staffIds;
    if (Array.isArray(craneIds) && craneIds.length > 0) params.craneIds = craneIds;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/bruteforce`, schedules, { params, withCredentials: true, headers });
  }

  // Multi-crane brute-force run
  runMultiCraneBruteforce(payload: any, dockId?: string | null): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane/bruteforce`, payload, { params, withCredentials: true, headers });
  }

  // Multi-crane greedy run
  runMultiCraneGreedy(payload: any, dockId?: string | null): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane/greedy`, payload, { params, withCredentials: true, headers });
  }

  // Multi-crane genetic run
  runMultiCraneGenetic(
    payload: any,
    dockId?: string | null,
    popSize?: number,
    maxGen?: number,
    timeLimit?: number
  ): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (typeof popSize === 'number') params.popSize = popSize;
    if (typeof maxGen === 'number') params.maxGen = maxGen;
    if (typeof timeLimit === 'number') params.timeLimit = timeLimit;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane/genetic`, payload, {
      params,
      withCredentials: true,
      headers,
    });
  }

  // Multi-crane automatic run
  runMultiCraneAuto(
    payload: any,
    dockId?: string | null,
    popSize?: number,
    maxGen?: number,
    timeLimit?: number
  ): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (typeof popSize === 'number') params.popSize = popSize;
    if (typeof maxGen === 'number') params.maxGen = maxGen;
    if (typeof timeLimit === 'number') params.timeLimit = timeLimit;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane/auto`, payload, {
      params,
      withCredentials: true,
      headers,
    });
  }

  // --- Methods that call the OEM Node API ---
  /**
   * POST /oem-api/operationplans
   * Forwards the provided OperationPlan DTO to the Node backend to be stored.
   */
  createOperationPlan(operationPlan: any): Observable<any> {
    return this.http.post<any>(`${this.oemBase}`, operationPlan, { withCredentials: true });
  }

  /**
   * POST /oem-api/operationplans/generate
   * Sends a cargo manifest DTO to the Node backend to generate an OperationPlan DTO (not persisted).
   */
  generateFromCargoManifest(cargoManifestDTO: any): Observable<any> {
    return this.http.post<any>(`${this.oemBase}/generate`, cargoManifestDTO, { withCredentials: true });
  }
}
