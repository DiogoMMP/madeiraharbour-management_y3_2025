import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  VesselVisitExecutionDTO,
  CreateVveDTO,
  VveListResponse,
  VvesByVvnResponse,
  VveResponse
} from '../models/vessel_visit_execution.model';
import {IncidentCheckDTO, SaveOperationsDTO, UpdateBerthInfoDTO} from '../dto/vessel_visit_execution.dto';
import {IOperationPlanDTO} from '../../operation_plans/dto/operation-plan.dto';

/**
 * Service for managing Vessel Visit Executions (VVE)
 */
@Injectable({
  providedIn: 'root'
})
export class VesselVisitExecutionService {
  // VVE is in Node.js backend, use oemApiBaseUrl like OperationPlans
  private readonly baseUrl = `${environment.oemApiBaseUrl}/vessel-visit-executions`;
  private readonly plansUrl = `${environment.oemApiBaseUrl}/operationplans`;
  private readonly incidentsUrl = `${environment.oemApiBaseUrl}/incidents`;

  constructor(private http: HttpClient) {}

  /**
   * Get all VVEs
   */
  getAllVves(): Observable<VveListResponse> {
    return this.http.get<VveListResponse>(this.baseUrl, { withCredentials: true });
  }

  /**
   * Get VVEs filtered by date range
   * @param startDate - Start date in ISO format (e.g., "2026-01-01T00:00:00Z")
   * @param endDate - End date in ISO format (e.g., "2026-01-31T23:59:59Z")
   */
  getVvesByDateRange(startDate: string, endDate: string): Observable<VveListResponse> {
    const params = {
      startDate,
      endDate
    };
    return this.http.get<VveListResponse>(`${this.baseUrl}/filter/date-range`, {
      params,
      withCredentials: true
    });
  }

  /**
   * Get VVE by ID
   * @param id
   */
  getVveById(id: string): Observable<VesselVisitExecutionDTO> {
    return this.http.get<VesselVisitExecutionDTO>(`${this.baseUrl}/${id}`, { withCredentials: true });
  }

  /**
   * Get VVEs by VVN ID
   * @param vvnId
   */
  getVvesByVvnId(vvnId: string): Observable<VvesByVvnResponse> {
    return this.http.get<VvesByVvnResponse>(`${this.baseUrl}/by-vvn/${vvnId}`, { withCredentials: true });
  }

  /**
   * Create a new VVE
   * @param vve
   */
  createVve(vve: CreateVveDTO): Observable<VveResponse> {
    return this.http.post<VveResponse>(this.baseUrl, vve, { withCredentials: true });
  }

  /**
   * Complete a VVE
   * @param id
   */
  completeVve(id: string): Observable<VveResponse> {
    return this.http.put<VveResponse>(`${this.baseUrl}/${id}/complete`, {}, { withCredentials: true });
  }

  updateStatusVVe(id: string): Observable<VveResponse> {
    return this.http.put<VveResponse>(`${this.baseUrl}/${id}/status/complete`, {}, { withCredentials: true });
  }
  /**
   * Update berth information for a VVE
   * Payload should contain: dockId, actualArrive, userId, notes
   * @param vveId The VVE ID
   * @param payload Berth info update payload
   */
  updateBerthInfo(vveId: string, payload: UpdateBerthInfoDTO): Observable<VveResponse> {
    return this.http.patch<VveResponse>(`${this.baseUrl}/${vveId}/berth-info`, payload, { withCredentials: true });
  }

  /**
   * Save executed operations
   */
  updateExecutedOperations(vveId: string, payload: SaveOperationsDTO): Observable<VveResponse> {
    return this.http.patch<VveResponse>(`${this.baseUrl}/${vveId}/operations`, payload, { withCredentials: true });
  }

  /**
   * Fetch a plan that matches this VVE (same vessel, close date) to autofill
   */
  getMatchingPlan(vesselImo: string, date?: string): Observable<IOperationPlanDTO[]> {
    if (!vesselImo) return of([]);
    // Backend exposes APIs to fetch plans by VVN IMO and optional date range
    // If a date is provided, call the /vvn/:imo/daterange endpoint with startDate and endDate as YYYY-MM-DD
    if (date) {
      const start = encodeURIComponent(date);
      const end = encodeURIComponent(date);
      return this.http.get<IOperationPlanDTO[]>(`${this.plansUrl}/vvn/${encodeURIComponent(vesselImo)}/daterange?startDate=${start}&endDate=${end}`, { withCredentials: true });
    }
    // Fallback: get by VVN IMO
    return this.http.get<IOperationPlanDTO[]>(`${this.plansUrl}/vvn/${encodeURIComponent(vesselImo)}`, { withCredentials: true });
  }

  /**
   * Fallback: get all operation plans from OEM backend (may be large; used only when date-based lookup fails)
   */
  getAllOperationPlans(): Observable<IOperationPlanDTO[]> {
    return this.http.get<IOperationPlanDTO[]>(`${this.plansUrl}`, { withCredentials: true });
  }

  /**
   * Get active incidents that might affect operations
   */
  getActiveIncidents(): Observable<IncidentCheckDTO[]> {
    // Fetching active incidents using the status filter endpoint
    return this.http.get<IncidentCheckDTO[]>(`${this.incidentsUrl}/status?status=Active`, { withCredentials: true });
  }

  /**
   * Get incidents within a date range (inclusive) - backend expects ISO datetimes start & end
   */
  getIncidentsByDateRange(startIso: string, endIso: string): Observable<IncidentCheckDTO[]> {
    if (!startIso) return this.http.get<IncidentCheckDTO[]>(`${this.incidentsUrl}`, { withCredentials: true });
    const s = encodeURIComponent(startIso);
    const e = encodeURIComponent(endIso || startIso);
    return this.http.get<IncidentCheckDTO[]>(`${this.incidentsUrl}/date-range?start=${s}&end=${e}`, { withCredentials: true });
  }
}
