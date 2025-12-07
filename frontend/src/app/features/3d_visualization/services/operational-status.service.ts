import {Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {catchError, map, tap} from 'rxjs/operators';
import {OperationalStatus, OperationalStatusMeta} from '../components/operational-status/operational-status.interfaces';
import {Observable, of} from 'rxjs';

/**
 * Service for fetching operational status data from the backend API.
 */
@Injectable({ providedIn: 'root' })
export class OperationalStatusService {
  private readonly baseUrl = '/api/OperationalStatus';
  constructor(private http: HttpClient) {}

  /**
   * Lists available operational status files with their display names.
   */
  listOperationalStatus(layoutName: string): Observable<OperationalStatusMeta[]> {
    // The backend controller exposes GET /api/OperationalStatus/{layoutName}
    // which returns an array of objects { file: string, name: string }.
    const url = `${this.baseUrl}/${encodeURIComponent(layoutName)}`;
    return this.http.get<Array<{ file?: string; name?: string }>>(url).pipe(
      map(list => (list || []).map(item => ({ fileName: item.file || '', displayName: item.name || item.file || '' } as OperationalStatusMeta))),
      catchError(err => {
        console.error('[3D][HTTP] listOperationalStatus error', err);
        return of([] as OperationalStatusMeta[]);
      })
    );
  }

  /**
   * Get operational status general data by name and id.
   * @param name file name
   * @param id identifier
   * @constructor
   */
  GetOperationalStatusOnlyGeneralData(name: string, id: string): Observable<OperationalStatus> {
    return this.http.get<OperationalStatus>(`${this.baseUrl}/${name}/${id}`).pipe(
      tap(() => console.log('[3D][HTTP] GetOperationalStatusOnlyGeneralData success', name, id)),
      catchError(err => {
        console.error('[3D][HTTP] GetOperationalStatusOnlyGeneralData error', name, id, err);
        return of({name: ''} as any)
      })
    );
  }

  /**
   * Get operational status full data by name and id.
   * Only PortAuthority, LogisticsOperator and Administrator roles have access.
   * @param name file name
   * @param id identifier
   * @constructor
   */
  GetOperationalStatusFull(name: string, id: string): Observable<OperationalStatus> {
    return this.http.get<OperationalStatus>(`${this.baseUrl}/${name}/${id}/full`).pipe(
      tap(() => console.log('[3D][HTTP] GetOperationalStatusFull success', name, id)),
      catchError(err => {
        console.error('[3D][HTTP] GetOperationalStatusFull error', name, id, err);
        return of({name: ''} as any)
      })
    );
  }

  /**
   * Get operational status ids grouped by section (docks, vessels, cranes, trucks, yards, warehouses).
   * Calls GET /api/OperationalStatus/{name}/ids
   */
  GetOperationalStatusIds(name: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/${name}/ids`).pipe(
      tap(() => console.log('[3D][HTTP] GetOperationalStatusIds success', name)),
      catchError(err => {
        console.error('[3D][HTTP] GetOperationalStatusIds error', name, err);
        return of({});
      })
    );
  }

  /**
   * Get vessel operational status via controller endpoint
   * GET /api/OperationalStatus/{name}/vessel/{vesselId}
   */
  GetVesselStatus(name: string, vesselId: string): Observable<{ operationalStatus?: string }>{
    if (!name || !vesselId) return of({ operationalStatus: undefined });
    return this.http.get<{ operationalStatus?: string }>(`${this.baseUrl}/${encodeURIComponent(name)}/vessel/${encodeURIComponent(vesselId)}`).pipe(
      tap(() => console.log('[3D][HTTP] GetVesselStatus success', name, vesselId)),
      catchError(err => {
        console.error('[3D][HTTP] GetVesselStatus error', name, vesselId, err);
        return of({ operationalStatus: undefined });
      })
    );
  }
}
