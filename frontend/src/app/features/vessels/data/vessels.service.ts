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
   * @param vesselName - The name of the vessel to retrieve.
   */
  getByName(vesselName: string): Observable<VesselDTO> {
    // Aligning with Dock service: GET /api/Vessel/name/{vesselName}
    return this.http.get<VesselDTO>(`${this.baseUrl}/name/${encodeURIComponent(vesselName)}`);
  }

  /**
   * Gets vessels by type.
   * @param vesselTypeName - The vessel type name to filter vessels.
   */
  getByType(vesselTypeName: string): Observable<VesselDTO[]> {
    // Aligning with Dock service: GET /api/Vessel/vesselType/{vesselTypeName}
    return this.http.get<VesselDTO[]>(`${this.baseUrl}/vesselType/${encodeURIComponent(vesselTypeName)}`);
  }

  /**
   * Gets a vessel by its operator.
   * @param vesselOperatorId - The operator id/name of the vessel.
   */
  getByOperator(vesselOperatorId: string): Observable<VesselDTO> {
    // Aligning with Dock service style: GET /api/Vessel/operator/{operatorId}
    return this.http.get<VesselDTO>(`${this.baseUrl}/operator/${encodeURIComponent(vesselOperatorId)}`);
  }

  /**
   * Creates a new vessel.
   * @param vessel - The vessel data to create.
   */
  create(vessel: VesselDTO): Observable<VesselDTO> {
    // Aligning with Dock service: POST /api/Vessel
    return this.http.post<VesselDTO>(this.baseUrl, vessel);
  }

  /**
   * Updates an existing vessel.
   * @param vesselImo - The IMO of the vessel to update.
   * @param vessel - The updated vessel data.
   */
  update(vesselImo: string, vessel: VesselDTO): Observable<VesselDTO> {
    // Aligning with Dock service: PUT /api/Vessel/update/{vesselImo}
    return this.http.put<VesselDTO>(`${this.baseUrl}/update/${encodeURIComponent(vesselImo)}`, vessel);
  }
}
