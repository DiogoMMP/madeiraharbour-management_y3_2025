import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { StorageAreaDto, StorageAreaCreateDto, StorageAreaUpdateDto } from './storage_areas.model';

@Injectable({ providedIn: 'root' })
export class StorageAreasService {
  private baseUrl = `${environment.apiBaseUrl}/StorageArea`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<StorageAreaDto[]> {
    return this.http.get<StorageAreaDto[]>(this.baseUrl);
  }

  getByStorageId(storageId: string): Observable<StorageAreaDto> {
    return this.http.get<StorageAreaDto>(`${this.baseUrl}/${encodeURIComponent(storageId)}`);
  }

  // New: get by location (backend route: GET /api/StorageArea/location/{location})
  getByLocation(location: string): Observable<StorageAreaDto> {
    return this.http.get<StorageAreaDto>(`${this.baseUrl}/location/${encodeURIComponent(location)}`);
  }

  // New: generic search API used by UI. filterType = 'all' | 'storageId' | 'location'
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

  create(dto: StorageAreaCreateDto): Observable<StorageAreaDto> {
    return this.http.post<StorageAreaDto>(this.baseUrl, dto);
  }

  update(storageId: string, dto: StorageAreaUpdateDto): Observable<StorageAreaDto> {
    return this.http.put<StorageAreaDto>(`${this.baseUrl}/update/${encodeURIComponent(storageId)}`, dto);
  }

  setDistance(storageId: string, dockName: string, meters: number): Observable<StorageAreaDto> {
    const url = `${this.baseUrl}/distance/add/${encodeURIComponent(storageId)}/${encodeURIComponent(dockName)}`;
    const body = { meters };
    return this.httpPutWithFallback<StorageAreaDto>(url, body);
  }

  addContainer(storageId: string, containerId: string): Observable<StorageAreaDto> {
    const url = `${this.baseUrl}/container/add/${encodeURIComponent(storageId)}/${encodeURIComponent(containerId)}`;
    return this.httpPutWithFallback<StorageAreaDto>(url, {});
  }

  // Remove a container from a storage area
  removeContainer(storageId: string, containerId: string): Observable<StorageAreaDto> {
    const path = `container/remove/${encodeURIComponent(storageId)}/${encodeURIComponent(containerId)}`;
    return this.httpPutWithFallback<StorageAreaDto>(`${this.baseUrl}/${path}`, {});
  }

  // Remove a dock distance from a storage area
  removeDistance(storageId: string, dockName: string): Observable<StorageAreaDto> {
    const path = `distance/remove/${encodeURIComponent(storageId)}/${encodeURIComponent(dockName)}`;
    return this.httpPutWithFallback<StorageAreaDto>(`${this.baseUrl}/${path}`, {});
  }

  // Helper: perform PUT, and if it fails try a fallback URL (swap https->http and common dev ports)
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
