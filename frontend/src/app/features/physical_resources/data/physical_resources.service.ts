import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { firstValueFrom } from 'rxjs';
import { PhysicalResourceDTO, PhysicalResourceCreateDTO, PhysicalResourceUpdateDTO } from './physical_resources.model';

@Injectable({
  providedIn: 'root'
})
export class PhysicalResourcesService {
  private http = inject(HttpClient);
  // backend controller is routed as /api/PhysicalResource (environment.apiBaseUrl already contains /api)
  private base = `${environment.apiBaseUrl}/PhysicalResource`;

  // Helper to map server-side camelCase response to frontend PascalCase model
  private mapServerToClient(s: any): PhysicalResourceDTO {
    if (!s) return s as PhysicalResourceDTO;
    return {
      PhysicalResourceId: s.physicalResourceId ?? s.PhysicalResourceId ?? '',
      Id: s.id ?? s.Id ?? null,
      Description: s.description ?? s.Description ?? null,
      PhysicalResourceType: s.physicalResourceType ?? s.PhysicalResourceType ?? null,
      PhysicalResourceStatus: s.physicalResourceStatus ?? s.PhysicalResourceStatus ?? null,
      SetupMinutes: s.setupMinutes ?? s.SetupMinutes ?? null,
      OperationalCapacity: s.operationalCapacity ?? s.OperationalCapacity ?? null,
      OperationalWindow: s.operationalWindow ?? s.OperationalWindow ?? null,
      AssignedDockName: s.assignedDockName ?? s.AssignedDockName ?? null,
      AssignedStorageAreaId: s.assignedStorageAreaId ?? s.AssignedStorageAreaId ?? null,
      Qualifications: s.qualifications ?? s.Qualifications ?? null,
      CreatedAt: s.createdAt ?? s.CreatedAt ?? null,
      UpdatedAt: s.updatedAt ?? s.UpdatedAt ?? null,
    } as PhysicalResourceDTO;
  }

  async list(): Promise<PhysicalResourceDTO[]> {
    const raw = await firstValueFrom(this.http.get<any[]>(this.base, { withCredentials: true }));
    return (raw ?? []).map(r => this.mapServerToClient(r));
  }

  // Search endpoint: GET /api/PhysicalResource/search?code=..&description=..&type=..&status=..
  async search(filters: { code?: string | null; description?: string | null; type?: string | null; status?: string | null }): Promise<PhysicalResourceDTO[]> {
    const params: any = {};
    if (filters.code) params.code = filters.code;
    if (filters.description) params.description = filters.description;
    if (filters.type) params.type = filters.type;
    if (filters.status) params.status = filters.status;
    const raw = await firstValueFrom(this.http.get<any[]>(`${this.base}/search`, { params, withCredentials: true }));
    return (raw ?? []).map(r => this.mapServerToClient(r));
  }

  // Get supported resource types from backend: GET /api/PhysicalResource/types
  async getTypes(): Promise<string[]> {
    try {
      const raw = await firstValueFrom(this.http.get<any[]>(`${this.base}/types`, { withCredentials: true }));
      return (raw ?? []).map(r => (r.name ?? r.type ?? r) as string).filter((s: string) => !!s);
    } catch (e) {
      // fallback list
      return ['FixedCrane', 'MobileCrane', 'Truck', 'Other'];
    }
  }

  async get(id: string): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.get<any>(`${this.base}/${encodeURIComponent(id)}`, { withCredentials: true }));
    return this.mapServerToClient(raw);
  }

  // Get cranes assigned to a specific dock id (calls backend route GetCranesByAssignedDockAsync)
  async getCranesByAssignedDock(dockId: string): Promise<PhysicalResourceDTO[]> {
    if (!dockId) return [];
    try {
      const raw = await firstValueFrom(this.http.get<any[]>(`${this.base}/assigned/dock/${encodeURIComponent(dockId)}/cranes`, { withCredentials: true }));
      return (raw ?? []).map(r => this.mapServerToClient(r));
    } catch (e) {
      // bubble up - callers will handle errors
      throw e;
    }
  }

  async create(payload: PhysicalResourceCreateDTO): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.post<any>(this.base, payload, { withCredentials: true }));
    return this.mapServerToClient(raw);
  }

  async update(id: string, payload: PhysicalResourceUpdateDTO): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.put<any>(`${this.base}/update/${encodeURIComponent(id)}`, payload, { withCredentials: true }));
    return this.mapServerToClient(raw);
  }

  async deactivate(id: string): Promise<PhysicalResourceDTO> {
    // backend exposes PUT /deactivate/{id}
    const raw = await firstValueFrom(this.http.put<any>(`${this.base}/deactivate/${encodeURIComponent(id)}`, {}, { withCredentials: true }));
    return this.mapServerToClient(raw);
  }

  async activate(id: string): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.put<any>(`${this.base}/activate/${encodeURIComponent(id)}`, {}, { withCredentials: true }));
    return this.mapServerToClient(raw);
  }
}
