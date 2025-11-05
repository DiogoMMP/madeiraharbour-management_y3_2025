import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DockDTO } from './docks.model';

/**
 * Service for managing docks.
 */
@Injectable({ providedIn: 'root' })
export class DocksService {
  // Backend controller is named "Dock" (see WebApi Api/routes/DockController.cs)
  private baseUrl = '/api/Dock';

  constructor(private http: HttpClient) {}

  /**
   * Gets all docks.
   */
  getAll(): Observable<DockDTO[]> {
    //Backend expects GET /api/Dock
    return this.http.get<DockDTO[]>(this.baseUrl);
  }

  /**
   * Gets a dock by its ID.
   * @param dockId - The ID of the dock to retrieve.
   */
  getById(dockId: string): Observable<DockDTO> {
    // Backend expects GET /api/Dock/{dockId}
    return this.http.get<DockDTO>(`${this.baseUrl}/${encodeURIComponent(dockId)}`);
  }

  /**
   * Gets a dock by its name.
   * @param dockName - The name of the dock to retrieve.
   */
  getByName(dockName: string): Observable<DockDTO> {
    // Backend expects GET /api/Dock/name/{dockName}
    return this.http.get<DockDTO>(`${this.baseUrl}/name/${encodeURIComponent(dockName)}`);
  }

  /**
   * Gets docks by vessel type.
   * @param vesselTypeName - The vessel type name to filter docks.
   */
  getByVesselType(vesselTypeName: string): Observable<DockDTO[]> {
    // Backend expects GET /api/Dock/vesselType/{vesselTypeName}
    return this.http.get<DockDTO[]>(`${this.baseUrl}/vesselType/${encodeURIComponent(vesselTypeName)}`);
  }

  /**
   * Gets docks by location.
   * @param location - The location to filter docks.
   */
  getByLocation(location: string): Observable<DockDTO[]> {
    // Backend expects GET /api/Dock/location/{location}
    return this.http.get<DockDTO[]>(`${this.baseUrl}/location/${encodeURIComponent(location)}`);
  }

  /**
   * Creates a new dock.
   * @param dock - The dock data to create.
   */
  create(dock: DockDTO): Observable<DockDTO> {
    // Backend expects POST /api/Dock
    return this.http.post<DockDTO>(this.baseUrl, dock);
  }

  /**
   * Updates an existing dock.
   * @param dockId - The ID of the dock to update.
   * @param dock - The updated dock data.
   */
  update(dockId: string, dock: DockDTO): Observable<DockDTO> {
    // Backend expects PUT /api/Dock/update/{dockId}
    return this.http.put<DockDTO>(`${this.baseUrl}/update/${encodeURIComponent(dockId)}`, dock);
  }
}

