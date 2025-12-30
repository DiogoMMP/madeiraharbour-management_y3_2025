import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  VesselVisitExecutionDTO,
  CreateVveDTO,
  VveListResponse,
  VvesByVvnResponse,
  VveResponse
} from '../models/vessel_visit_execution.model';
import { UpdateBerthInfoDTO } from '../dto/vessel_visit_execution.dto';

/**
 * Service for managing Vessel Visit Executions (VVE)
 */
@Injectable({
  providedIn: 'root'
})
export class VesselVisitExecutionService {
  // VVE is in Node.js backend, use oemApiBaseUrl like OperationPlans
  private readonly baseUrl = `${environment.oemApiBaseUrl}/vessel-visit-executions`;

  constructor(private http: HttpClient) {}

  /**
   * Get all VVEs
   */
  getAllVves(): Observable<VveListResponse> {
    return this.http.get<VveListResponse>(this.baseUrl, { withCredentials: true });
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

  /**
   * Update berth information for a VVE
   * Payload should contain: dockId, actualArrive, userId, notes
   * @param vveId The VVE ID
   * @param payload Berth info update payload
   */
  updateBerthInfo(vveId: string, payload: UpdateBerthInfoDTO): Observable<VveResponse> {
    return this.http.patch<VveResponse>(`${this.baseUrl}/${vveId}/berth-info`, payload, { withCredentials: true });
  }
}

