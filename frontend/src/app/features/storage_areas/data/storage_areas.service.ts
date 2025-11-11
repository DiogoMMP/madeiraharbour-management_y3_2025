import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { StorageAreaDto, StorageAreaCreateDto, StorageAreaUpdateDto } from './storage_areas.model';

/**
 * Service for managing Storage Areas via API calls.
 */
@Injectable({ providedIn: 'root' })
export class StorageAreasService {
  // Backend controller is named "StorageArea" (see WebApi Api/routes/StorageAreaController.cs)
  private baseUrl = `${environment.apiBaseUrl}/StorageArea`;

  // Inject HttpClient for making API requests
  constructor(private http: HttpClient) {}

  /**
   * Gets all storage areas.
   */
  getAll(): Observable<StorageAreaDto[]> {
    return this.http.get<StorageAreaDto[]>(this.baseUrl);
  }

  /**
   * Gets a storage area by its storage ID.
   * @param storageId - The ID of the storage area to retrieve.
   */
  getByStorageId(storageId: string): Observable<StorageAreaDto> {
    return this.http.get<StorageAreaDto>(`${this.baseUrl}/${encodeURIComponent(storageId)}`);
  }

  /**
   * Gets a storage area by its location.
   * @param location - The location of the storage area to retrieve.
   */
  getByLocation(location: string): Observable<StorageAreaDto> {
    return this.http.get<StorageAreaDto>(`${this.baseUrl}/location/${encodeURIComponent(location)}`);
  }

  /**
   * Searches storage areas based on filter type and value.
   * @param filterType The type of filter to apply ('all', 'storageId', 'location').
   * @param value The value to filter by (if applicable).
   */
  search(filterType: string, value?: string): Observable<StorageAreaDto[]> {
    if (filterType === 'all') {
      return this.getAll();
    }

    if (filterType === 'storageId') {
      if (!value) return of([]);
      return this.getByStorageId(value).pipe(map(item => (item ? [item] : [])));
    }

    if (filterType === 'location') {
      if (!value) return of([]);
      return this.getByLocation(value).pipe(map(item => (item ? [item] : [])));
    }

    return of([]);
  }

  /**
   * Creates a new storage area.
   * @param dto - The data for the new storage area.
   */
  create(dto: StorageAreaCreateDto): Observable<StorageAreaDto> {
    return this.http.post<StorageAreaDto>(this.baseUrl, dto);
  }

  /**
   * Updates an existing storage area.
   * @param storageId - The ID of the storage area to update.
   * @param dto - The updated data for the storage area.
   */
  update(storageId: string, dto: StorageAreaUpdateDto): Observable<StorageAreaDto> {
    return this.http.put<StorageAreaDto>(`${this.baseUrl}/update/${encodeURIComponent(storageId)}`, dto);
  }

  /**
   * Sets the distance from a dock to a storage area.
   * @param storageId The ID of the storage area.
   * @param dockName The name of the dock.
   * @param meters The distance in meters.
   */
  setDistance(storageId: string, dockName: string, meters: number): Observable<StorageAreaDto> {
    const url = `${this.baseUrl}/distance/add/${encodeURIComponent(storageId)}/${encodeURIComponent(dockName)}`;
    const body = { meters };
    return this.httpPutWithFallback<StorageAreaDto>(url, body);
  }

  /**
   * Adds a container to a storage area.
   * @param storageId The ID of the storage area.
   * @param containerId The ID of the container to add.
   */
  addContainer(storageId: string, containerId: string): Observable<StorageAreaDto> {
    const url = `${this.baseUrl}/container/add/${encodeURIComponent(storageId)}/${encodeURIComponent(containerId)}`;
    return this.httpPutWithFallback<StorageAreaDto>(url, {});
  }

  /**
   * Removes a container from a storage area.
   * @param storageId The ID of the storage area.
   * @param containerId The ID of the container to remove.
   */
  removeContainer(storageId: string, containerId: string): Observable<StorageAreaDto> {
    const path = `container/remove/${encodeURIComponent(storageId)}/${encodeURIComponent(containerId)}`;
    return this.httpPutWithFallback<StorageAreaDto>(`${this.baseUrl}/${path}`, {});
  }

  /**
   * Removes the distance from a dock to a storage area.
   * @param storageId The ID of the storage area.
   * @param dockName The name of the dock.
   */
  removeDistance(storageId: string, dockName: string): Observable<StorageAreaDto> {
    const path = `distance/remove/${encodeURIComponent(storageId)}/${encodeURIComponent(dockName)}`;
    return this.httpPutWithFallback<StorageAreaDto>(`${this.baseUrl}/${path}`, {});
  }

  /**
   * Performs an HTTP PUT request with a fallback mechanism in case of failure.
   * @param url - The URL to send the PUT request to.
   * @param body - The body of the PUT request.
   * @private
   */
  private httpPutWithFallback<T>(url: string, body: unknown): Observable<T> {
    return this.http.put<T>(url, body).pipe(
      catchError(err => {
        try {
          const primary = new URL(url);
          const fallback = new URL(url);
          if (primary.protocol === 'https:') {
            fallback.protocol = 'http:';
            if (primary.port === '7166') fallback.port = '5137';
          } else if (primary.protocol === 'http:') {
            fallback.protocol = 'https:';
            if (primary.port === '5137') fallback.port = '7166';
          }
          const fallbackUrl = fallback.toString();
          console.warn('[StorageAreasService] primary PUT failed, trying fallback', { url, fallbackUrl, err });
          return this.http.put<T>(fallbackUrl, body).pipe(
            catchError(err2 => {
              console.error('[StorageAreasService] put fallback also failed', err2);
              return throwError(() => err2);
            })
          );
        } catch (err2) {
          console.error('[StorageAreasService] put fallback construction failed', err2);
          return throwError(() => err);
        }
      })
    );
  }
}
