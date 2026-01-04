import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { catchError, map, tap, switchMap } from 'rxjs/operators';

/**
 * Data structures and service for loading 3D port layout data from the backend API.
 */
export interface LayoutDimensions {
  width: number;
  length: number;
  height: number;
}

/**
 * Entity representing a dock, yard, or warehouse in the port layout.
 */
export interface LayoutEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  length: number;
  height: number;
  rotationY?: number; // degrees, optional
}

/**
 * Port layout containing dimensions and lists of docks, yards, and warehouses.
 */
export interface PortLayout {
  name: string;
  dimensions: LayoutDimensions;
  docks: LayoutEntity[];
  yards: LayoutEntity[];
  warehouses: LayoutEntity[];
  cranes?: LayoutEntity[]; // optional cranes array so scene can instantiate cranes from layout JSON
  trucks?: LayoutEntity[]; // optional trucks array for vehicle resources
  vessels?: LayoutEntity[]; // optional vessels array for ship resources
  solarParks?: LayoutEntity[];
  carParks?: LayoutEntity[];
}

/**
 * Metadata for a port layout file, including filename and display name.
 */
export interface PortLayoutMeta {
  fileName: string;
  displayName: string;
}

/**
 * Service for fetching port layout data from the backend API.
 */
@Injectable({ providedIn: 'root' })
export class ThreeDataService {
  private readonly baseUrl = '/api/PortLayout';
  constructor(private http: HttpClient) {}

  /**
   * List available port layouts by fetching filenames and their display names.
   * Returns an array of PortLayoutMeta objects.
   */
  listLayouts(): Observable<PortLayoutMeta[]> {
    return this.http.get<string[]>(this.baseUrl).pipe(
      map(fileNames => fileNames || []),
      switchMap(fileNames => {
        if (!fileNames.length) return of([]);
        const requests = fileNames.map(fn =>
          this.http.get<PortLayout>(`${this.baseUrl}/${fn}`).pipe(
            map(layout => ({ fileName: fn, displayName: layout.name || fn })),
            // if fetching a particular layout fails, return a fallback meta so UI still shows available filenames
            catchError(err => {
              console.warn('[3D][HTTP] getLayout failed for', fn, err);
              return of({ fileName: fn, displayName: fn });
            })
          )
        );
        return forkJoin(requests);
      }),
      catchError(err => {
        console.error('[3D][HTTP] listLayouts error', err);
        return of([]);
      })
    );
  }

  /**
   * Get a specific port layout by name.
   * @param name - Name of the layout to fetch.
   * Returns an Observable of PortLayout.
   */
  getLayout(name: string): Observable<PortLayout> {
    return this.http.get<PortLayout>(`${this.baseUrl}/${name}`).pipe(
      tap(() => console.log('[3D][HTTP] getLayout success', name)),
      catchError(err => {
        console.error('[3D][HTTP] getLayout error', name, err);
        return of({ name, dimensions: { width: 0, length: 0, height: 0 }, docks: [], yards: [], warehouses: [] });
      })
    );
  }

  /**
   * Get dynamic resources (cranes, trucks, etc.) from the layout file.
   * This calls the backend endpoint that returns only resources so the scene can load them separately.
   */
  getLayoutResources(name: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/${name}/resources`).pipe(
      tap(() => console.log('[3D][HTTP] getLayoutResources success', name)),
      catchError(err => {
        console.error('[3D][HTTP] getLayoutResources error', name, err);
        return of({});
      })
    );
  }
}
