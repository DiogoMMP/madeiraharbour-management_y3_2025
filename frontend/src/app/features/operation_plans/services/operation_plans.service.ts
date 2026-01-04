import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ISchedulingRequestDTO, IMultiCraneSchedulingPayloadDTO } from '../dto/operation-plan-scheduling.dto';
import { IOperationPlanDTO, ICargoManifestDTO } from '../dto/operation-plan.dto';

@Injectable({ providedIn: 'root' })
export class OperationPlansService {
  private base = '/api/DockingSchedule';
  private oemBase = `${environment.oemApiBaseUrl}/operationplans`;
  constructor(private http: HttpClient) {}

  // Greedy run
  run(schedules: ISchedulingRequestDTO[], dockId?: string | null, staffIds?: string[], craneIds?: string[]): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (Array.isArray(staffIds) && staffIds.length > 0) params.staffIds = staffIds;
    if (Array.isArray(craneIds) && craneIds.length > 0) params.craneIds = craneIds;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run`, schedules, { params, withCredentials: true, headers });
  }

  // Brute-force run
  runBruteforce(schedules: ISchedulingRequestDTO[], dockId?: string | null, staffIds?: string[], craneIds?: string[]): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    if (Array.isArray(staffIds) && staffIds.length > 0) params.staffIds = staffIds;
    if (Array.isArray(craneIds) && craneIds.length > 0) params.craneIds = craneIds;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/bruteforce`, schedules, { params, withCredentials: true, headers });
  }

  // Multi-crane brute-force run
  runMultiCraneBruteforce(payload: IMultiCraneSchedulingPayloadDTO, dockId?: string | null): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane/bruteforce`, payload, { params, withCredentials: true, headers });
  }

  // Multi-crane greedy run
  runMultiCraneGreedy(payload: IMultiCraneSchedulingPayloadDTO, dockId?: string | null): Observable<any> {
    const params: any = {};
    if (dockId) params.dockId = dockId;
    const headers = { 'Content-Type': 'application/json-patch+json' };
    return this.http.post<any>(`${this.base}/run/multicrane/greedy`, payload, { params, withCredentials: true, headers });
  }

  // Multi-crane genetic run
  runMultiCraneGenetic(
    payload: IMultiCraneSchedulingPayloadDTO,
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
    payload: IMultiCraneSchedulingPayloadDTO,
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
   * Forwards the provided array of OperationPlan DTOs to the Node backend to be stored.
   */
  createOperationPlan(operationPlans: IOperationPlanDTO[]): Observable<any> {
    return this.http.post<any>(`${this.oemBase}/create/group`, operationPlans, { withCredentials: true });
  }

  /**
   * POST /oem-api/operationplans/generate
   * Sends a cargo manifest DTO to the Node backend to generate an OperationPlan DTO (not persisted).
   */
  generateFromCargoManifest(cargoManifestDTO: ICargoManifestDTO): Observable<any> {
    return this.http.post<any>(`${this.oemBase}/generate`, cargoManifestDTO, { withCredentials: true });
  }

  // --- US 4.1.3: List and Search Operation Plans ---

  /**
   * GET /oem-api/operationplans
   * Returns all stored operation plans
   */
  getAllOperationPlans(): Observable<IOperationPlanDTO[]> {
    return this.http.get<IOperationPlanDTO[]>(`${this.oemBase}`, { withCredentials: true });
  }

  /**
   * GET /oem-api/operationplans/date-range
   * Returns operation plans within a date range
   * @param startDate - Start date in YYYY-MM-DD format
   * @param endDate - Optional end date in YYYY-MM-DD format
   */
  getOperationPlansByDateRange(startDate: string, endDate?: string): Observable<IOperationPlanDTO[]> {
    let params: any = { startDate };
    if (endDate) {
      params.endDate = endDate;
    }
    return this.http.get<IOperationPlanDTO[]>(`${this.oemBase}/date-range`, {
      params,
      withCredentials: true
    });
  }

  /**
   * GET /oem-api/operationplans/vvn/:imo
   * Returns operation plans for a specific vessel IMO
   * @param imo - Vessel IMO number (7 digits)
   */
  getOperationPlansByVesselImo(imo: string): Observable<IOperationPlanDTO[]> {
    return this.http.get<IOperationPlanDTO[]>(`${this.oemBase}/vvn/${imo}`, { withCredentials: true });
  }

  /**
   * GET /oem-api/operationplans/vvn/:imo/date-range
   * Returns operation plans for a specific vessel IMO within a date range
   * @param imo - Vessel IMO number (7 digits)
   * @param startDate - Start date in YYYY-MM-DD format
   * @param endDate - Optional end date in YYYY-MM-DD format
   */
  getOperationPlansByVesselImoAndDateRange(imo: string, startDate: string, endDate?: string): Observable<IOperationPlanDTO[]> {
    let params: any = { startDate };
    if (endDate) {
      params.endDate = endDate;
    }
    return this.http.get<IOperationPlanDTO[]>(`${this.oemBase}/vvn/${imo}/date-range`, {
      params,
      withCredentials: true
    });
  }

  /**
   * GET /oem-api/operationplans/:id
   * Returns a specific operation plan by ID
   * @param id - Operation Plan ID (e.g., OP-2025-00001)
   */
  getOperationPlanById(id: string): Observable<IOperationPlanDTO> {
    const url = `${this.oemBase}/${id}`;
    return this.http.get<IOperationPlanDTO>(url, { withCredentials: true });
  }

  /**
   * PUT /oem-api/operationplans/update/:id
   * Updates an existing operation plan (US 4.1.4)
   * @param id - Operation Plan ID (e.g., OP-2025-00001)
   * @param updateDTO - Partial DTO with fields to update
   * @param changeReason - Reason for the change (required for audit trail)
   */
  updateOperationPlan(id: string, updateDTO: Partial<IOperationPlanDTO>, changeReason: string): Observable<IOperationPlanDTO> {
    const payload = { ...updateDTO, changeReason };
    const url = `${this.oemBase}/update/${id}`;
    return this.http.put<IOperationPlanDTO>(url, payload, { withCredentials: true });
  }
}
