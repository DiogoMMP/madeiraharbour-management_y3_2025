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
    const raw = await firstValueFrom(this.http.get<any[]>(this.base));
    return (raw ?? []).map(r => this.mapServerToClient(r));
  }

  async get(id: string): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.get<any>(`${this.base}/${encodeURIComponent(id)}`));
    return this.mapServerToClient(raw);
  }

  async create(payload: PhysicalResourceCreateDTO): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.post<any>(this.base, payload));
    return this.mapServerToClient(raw);
  }

  async update(id: string, payload: PhysicalResourceUpdateDTO): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.put<any>(`${this.base}/update/${encodeURIComponent(id)}`, payload));
    return this.mapServerToClient(raw);
  }

  async deactivate(id: string): Promise<PhysicalResourceDTO> {
    // backend exposes PUT /deactivate/{id}
    const raw = await firstValueFrom(this.http.put<any>(`${this.base}/deactivate/${encodeURIComponent(id)}`, {}));
    return this.mapServerToClient(raw);
  }

  async activate(id: string): Promise<PhysicalResourceDTO> {
    const raw = await firstValueFrom(this.http.put<any>(`${this.base}/activate/${encodeURIComponent(id)}`, {}));
    return this.mapServerToClient(raw);
  }
}
