import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class VvnsService {
  // OEM Node backend base (same pattern as OperationPlansService)
  private oemBase = `${environment.oemApiBaseUrl}`;

  constructor(private http: HttpClient) {
    console.log('[VvnsService] OEM API Base URL:', this.oemBase);
  }

  /**
   * GET /api/vvns
   * Returns all VVNs from the OEM Node backend.
   */
  getAllVVNs(): Observable<any> {
    const url = `${this.oemBase}/vvns`;
    console.log('[VvnsService] getAllVVNs - calling:', url);
    return this.http.get<any>(url, { withCredentials: true });
  }

  /**
   * GET /api/vvns/day?day=DD&month=MM&year=YYYY
   * Returns all VVNs for a specific day.
   */
  getVVNsByDay(day: number, month: number, year: number): Observable<any> {
    const params = new HttpParams()
      .set('day', String(day))
      .set('month', String(month))
      .set('year', String(year));
    const url = `${this.oemBase}/vvns/day`;
    console.log('[VvnsService] getVVNsByDay - calling:', url, { day, month, year });
    return this.http.get<any>(url, { params, withCredentials: true });
  }

  /**
   * GET /api/vvns/without-plan
   * Returns vvnIds that do not have operation plans.
   */
  getVVNsWithoutOperationPlan(): Observable<any> {
    const url = `${this.oemBase}/vvns/without-plan`;
    console.log('[VvnsService] getVVNsWithoutOperationPlan - calling:', url);
    return this.http.get<any>(url, { withCredentials: true });
  }

  /**
   * GET /api/vvns/without-plan/day?day=DD&month=MM&year=YYYY
   * Returns vvnIds without plans for the specified day.
   */
  getVVNsWithoutOperationPlanByDay(day: number, month: number, year: number): Observable<any> {
    const params = new HttpParams()
      .set('day', String(day))
      .set('month', String(month))
      .set('year', String(year));

    return this.http.get<any>(`${this.oemBase}/vvns/without-plan/day`, { params, withCredentials: true });
  }

  /**
   * POST /api/vvns/regenerate-plans
   * Body: { day, month, year, author, algorithm, dockId?, craneCount?, availableStaffCount? }
   * Triggers regeneration of operation plans for the given day.
   */
  regeneratePlansForDay(payload: any): Observable<any> {
    return this.http.post<any>(`${this.oemBase}/vvns/regenerate-plans`, payload, { withCredentials: true });
  }

  /**
   * POST /api/vvns/cleanup-plans
   * Body: { day, month, year, dockId }
   * Checks if there are incomplete operation plans for a day/dock and deletes them if needed.
   * Returns: { deleted: number, message: string }
   */
  checkAndCleanupOperationPlans(day: number, month: number, year: number, dockId: string): Observable<any> {
    const payload = { day, month, year, dockId };
    const url = `${this.oemBase}/vvns/cleanup-plans`;
    console.log('[VvnsService] checkAndCleanupOperationPlans - calling:', url, payload);
    return this.http.post<any>(url, payload, { withCredentials: true });
  }
}
