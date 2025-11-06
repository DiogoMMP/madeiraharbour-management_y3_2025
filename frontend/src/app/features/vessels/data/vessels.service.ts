// filepath: c:\Users\FariaG\Desktop\3-SEM1\LEI-SEM5-PI-2025-26-3DI-01\frontend\src\app\features\vessels\data\vessels.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { VesselDTO } from './vessels.model';

/**
 * Service for managing vessels.
 */
@Injectable({ providedIn: 'root' })
export class VesselsService {
  // Backend controller is named "Vessel" (see WebApi Api/routes/VesselController.cs)
  private baseUrl = '/api/Vessel';

  constructor(private http: HttpClient) {}

  /**
   * Gets all vessels.
   */
  getAll(): Observable<VesselDTO[]> {
    // Backend expects GET /api/Vessel
    return this.http.get<VesselDTO[]>(this.baseUrl);
  }

  /**
   * Gets a vessel by its IMO.
   * @param vesselImo - The IMO of the vessel to retrieve.
   */
  getByImo(vesselImo: string): Observable<VesselDTO> {
    // Backend expects GET /api/Vessel/{vesselImo}
    return this.http.get<VesselDTO>(`${this.baseUrl}/${encodeURIComponent(vesselImo)}`);
  }

  /**
   * Gets a vessel by its name.
   * Frontend must call the controller route: GET /api/Vessel/Get%20Vessel%20By%20Name/vesselName?vesselName=...
   */
  getByName(vesselName: string): Observable<VesselDTO[]> {
    const url = `${this.baseUrl}/Get%20Vessel%20By%20Name/vesselName?vesselName=${encodeURIComponent(vesselName)}`;
    return this.http.get<VesselDTO[]>(url);
  }

  /**
   * Gets vessels by type.
   * Controller route: GET /api/Vessel/Get%20Vessel%20By%20Type/vesselTypeName?vesselTypeName=...
   */
  getByType(vesselTypeName: string): Observable<VesselDTO[]> {
    const url = `${this.baseUrl}/Get%20Vessel%20By%20Type/vesselTypeName?vesselTypeName=${encodeURIComponent(vesselTypeName)}`;
    return this.http.get<VesselDTO[]>(url);
  }

  /**
   * Gets vessels by operator.
   * Controller route: GET /api/Vessel/Get%20Vessel%20By%20Operator/vesselOperatorName?vesselOperatorId=...
   */
  getByOperator(vesselOperatorId: string): Observable<VesselDTO[]> {
    const url = `${this.baseUrl}/Get%20Vessel%20By%20Operator/vesselOperatorName?vesselOperatorId=${encodeURIComponent(vesselOperatorId)}`;
    return this.http.get<VesselDTO[]>(url);
  }

  getByDockId(vesselDockId: string): Observable<VesselDTO[]> {
    // Not implemented as a controller route in backend; keep for future if added
    return this.http.get<VesselDTO[]>(`${this.baseUrl}/dock/${encodeURIComponent(vesselDockId)}`);
  }

  /**
   * Creates a new vessel.
   * Controller expects POST /api/Vessel/Create_Vessel
   */
  create(vessel: VesselDTO): Observable<VesselDTO> {
    return this.http.post<VesselDTO>(`${this.baseUrl}/Create_Vessel`, vessel);
  }

  /**
   * Updates an existing vessel.
   * Controller expects PUT /api/Vessel/Update_Vessel/{vesselImo}
   */
  update(vesselImo: string, vessel: VesselDTO): Observable<VesselDTO> {
    return this.http.put<VesselDTO>(`${this.baseUrl}/Update_Vessel/${encodeURIComponent(vesselImo)}`, vessel);
  }
}
