import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { VesselVisitNotificationDTO, CreateVesselVisitNotificationDTO } from './vessel_visit_notifications.model';

/**
 * Service for interacting with Vessel Visit Notification API endpoints.
 */
@Injectable({ providedIn: 'root' })
export class VesselVisitNotificationsService {
  private baseUrl = '/api/VesselVisitNotification';

  constructor(private http: HttpClient) {}

  getAll(): Observable<VesselVisitNotificationDTO[]> {
    return this.http.get<VesselVisitNotificationDTO[]>(this.baseUrl);
  }

  getByRepresentative(representativeId: string): Observable<VesselVisitNotificationDTO[]> {
    return this.http.get<VesselVisitNotificationDTO[]>(`${this.baseUrl}/representative/${encodeURIComponent(representativeId)}`);
  }

  getByVessel(vesselImo: string): Observable<VesselVisitNotificationDTO[]> {
    return this.http.get<VesselVisitNotificationDTO[]>(`${this.baseUrl}/vessel/${encodeURIComponent(vesselImo)}`);
  }

  getByStatus(status: string): Observable<VesselVisitNotificationDTO[]> {
    return this.http.get<VesselVisitNotificationDTO[]>(`${this.baseUrl}/status/${encodeURIComponent(status)}`);
  }

  getBySubmissionDateRange(startIso: string, endIso: string): Observable<VesselVisitNotificationDTO[]> {
    return this.http.get<VesselVisitNotificationDTO[]>(`${this.baseUrl}/submissionDateRange?start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}`);
  }

  // create using the creation-only DTO expected by Register on the server
  create(createDto: CreateVesselVisitNotificationDTO): Observable<VesselVisitNotificationDTO> {
    return this.http.post<VesselVisitNotificationDTO>(this.baseUrl, createDto);
  }

  // Retrieve a VVN by id
  getById(vvnId: string): Observable<VesselVisitNotificationDTO> {
    return this.http.get<VesselVisitNotificationDTO>(`${this.baseUrl}/${encodeURIComponent(vvnId)}`);
  }

  // Update an existing VVN by id using a PUT payload (payload shape depends on backend)
  update(vvnId: string, payload: any): Observable<VesselVisitNotificationDTO> {
    // backend route used by server: PUT api/VesselVisitNotification/update/{vesselVisitNotificationId}
    return this.http.put<VesselVisitNotificationDTO>(`${this.baseUrl}/update/${encodeURIComponent(vvnId)}`, payload);
  }

  // Approve a VVN. Reason is optional; if empty, omit the segment to match backend route {reason?}
  approve(vvnId: string, dockId: string, officerId: string, reason?: string): Observable<VesselVisitNotificationDTO> {
    const base = `${this.baseUrl}/approve/${encodeURIComponent(vvnId)}/${encodeURIComponent(dockId)}/${encodeURIComponent(officerId)}`;
    const url = (reason && reason.trim().length > 0) ? `${base}/${encodeURIComponent(reason)}` : base;
    return this.http.put<VesselVisitNotificationDTO>(url, {});
  }

  // Reject a VVN using body payload (safer for arbitrary reason strings)
  reject(vvnId: string, officerId: string, reason: string): Observable<VesselVisitNotificationDTO> {
    const url = `${this.baseUrl}/reject/${encodeURIComponent(vvnId)}/${encodeURIComponent(officerId)}/${encodeURIComponent(reason)}`;
    return this.http.put<VesselVisitNotificationDTO>(url, {});
  }
}
