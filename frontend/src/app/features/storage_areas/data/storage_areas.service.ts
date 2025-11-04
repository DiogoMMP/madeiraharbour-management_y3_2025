import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { StorageAreaDto, StorageAreaCreateDto, StorageAreaUpdateDto } from './storage_areas.model';

@Injectable({ providedIn: 'root' })
export class StorageAreasService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiBaseUrl}/StorageArea`;

  items = signal<StorageAreaDto[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  current = signal<StorageAreaDto | null>(null);

  readonly count = computed(() => this.items().length);

  async getAll(): Promise<StorageAreaDto[]> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await firstValueFrom(this.http.get<StorageAreaDto[]>(this.baseUrl));
      this.items.set(res ?? []);
      return this.items();
    } catch (err: any) {
      console.error('[StorageAreasService] getAll failed', err);
      this.error.set(err?.message ?? 'Failed to load storage areas');
      this.items.set([]);
      return [];
    } finally {
      this.loading.set(false);
    }
  }

  async getByStorageId(storageId: string): Promise<StorageAreaDto | null> {
    if (!storageId) return null;
    this.loading.set(true);
    try {
      const url = `${this.baseUrl}/${encodeURIComponent(storageId)}`;
      const res = await firstValueFrom(this.http.get<StorageAreaDto>(url));
      this.current.set(res ?? null);
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] getByStorageId failed', err);
      this.error.set(err?.message ?? 'Failed to fetch storage area');
      this.current.set(null);
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  // New: get by location (backend route: GET /api/StorageArea/location/{location})
  async getByLocation(location: string): Promise<StorageAreaDto | null> {
    if (!location) return null;
    this.loading.set(true);
    try {
      const url = `${this.baseUrl}/location/${encodeURIComponent(location)}`;
      const res = await firstValueFrom(this.http.get<StorageAreaDto>(url));
      this.current.set(res ?? null);
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] getByLocation failed', err);
      this.error.set(err?.message ?? 'Failed to fetch storage area by location');
      this.current.set(null);
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  // New: generic search API used by UI. filterType = 'all' | 'storageId' | 'location'
  async search(filterType: string, value?: string): Promise<StorageAreaDto[]> {
    this.loading.set(true);
    this.error.set(null);
    try {
      if (filterType === 'all') {
        return await this.getAll();
      }

      if (filterType === 'storageId') {
        const item = await this.getByStorageId(value ?? '');
        const arr = item ? [item] : [];
        this.items.set(arr);
        return arr;
      }

      if (filterType === 'location') {
        const item = await this.getByLocation(value ?? '');
        const arr = item ? [item] : [];
        this.items.set(arr);
        return arr;
      }

      // Unknown filter type -> return empty
      this.items.set([]);
      return [];
    } catch (err: any) {
      console.error('[StorageAreasService] search failed', err);
      this.error.set(err?.message ?? 'Search failed');
      this.items.set([]);
      return [];
    } finally {
      this.loading.set(false);
    }
  }

  async create(dto: StorageAreaCreateDto): Promise<StorageAreaDto | null> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(this.http.post<StorageAreaDto>(this.baseUrl, dto));
      // refresh list
      await this.getAll();
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] create failed', err);
      this.error.set(err?.message ?? 'Failed to create storage area');
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  async update(storageId: string, dto: StorageAreaUpdateDto): Promise<boolean> {
    if (!storageId) return false;
    this.loading.set(true);
    try {
      const url = `${this.baseUrl}/update/${encodeURIComponent(storageId)}`;
      await firstValueFrom(this.http.put<StorageAreaDto>(url, dto));
      await this.getAll();
      return true;
    } catch (err: any) {
      console.error('[StorageAreasService] update failed', err);
      this.error.set(err?.message ?? 'Failed to update storage area');
      return false;
    } finally {
      this.loading.set(false);
    }
  }

  async setDistance(storageId: string, dockName: string, meters: number): Promise<StorageAreaDto | null> {
    if (!storageId || !dockName) return null;
    this.loading.set(true);
    try {
      // Controller expects PUT /api/StorageArea/distance/add/{storageId}/{dockName}
      const url = `${this.baseUrl}/distance/add/${encodeURIComponent(storageId)}/${encodeURIComponent(dockName)}`;
      const body = { meters };
      const res = await this.httpPutWithFallback<StorageAreaDto>(url, body);
      await this.getAll();
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] setDistance failed', err);
      this.error.set(err?.message ?? 'Failed to set distance');
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  async addContainer(storageId: string, containerId: string): Promise<StorageAreaDto | null> {
    if (!storageId || !containerId) return null;
    this.loading.set(true);
    try {
      // Controller expects PUT /api/StorageArea/container/add/{storageId}/{containerId}
      const url = `${this.baseUrl}/container/add/${encodeURIComponent(storageId)}/${encodeURIComponent(containerId)}`;
      const res = await this.httpPutWithFallback<StorageAreaDto>(url, {});
      await this.getAll();
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] addContainer failed', err);
      this.error.set(err?.message ?? 'Failed to add container');
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  // Remove a container from a storage area
  async removeContainer(storageId: string, containerId: string): Promise<StorageAreaDto | null> {
    if (!storageId || !containerId) return null;
    this.loading.set(true);
    try {
      // Controller expects PUT /api/StorageArea/container/remove/{storageId}/{containerId}
      const path = `container/remove/${encodeURIComponent(storageId)}/${encodeURIComponent(containerId)}`;
      const res = await this.httpPutWithFallback<StorageAreaDto>(`${this.baseUrl}/${path}`, {});
      await this.getAll();
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] removeContainer failed', err);
      this.error.set(err?.message ?? 'Failed to remove container');
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  // Remove a dock distance from a storage area
  async removeDistance(storageId: string, dockName: string): Promise<StorageAreaDto | null> {
    if (!storageId || !dockName) return null;
    this.loading.set(true);
    try {
      // Controller expects PUT /api/StorageArea/distance/remove/{storageId}/{dockName}
      const path = `distance/remove/${encodeURIComponent(storageId)}/${encodeURIComponent(dockName)}`;
      const res = await this.httpPutWithFallback<StorageAreaDto>(`${this.baseUrl}/${path}`, {});
      await this.getAll();
      return res ?? null;
    } catch (err: any) {
      console.error('[StorageAreasService] removeDistance failed', err);
      this.error.set(err?.message ?? 'Failed to remove distance');
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  // Helper: perform PUT, and if it fails try a fallback URL (swap https->http and common dev ports)
  private async httpPutWithFallback<T>(url: string, body: unknown): Promise<T | null> {
    try {
      return await firstValueFrom(this.http.put<T>(url, body));
    } catch (err: any) {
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
        return await firstValueFrom(this.http.put<T>(fallbackUrl, body));
      } catch (err2: any) {
        console.error('[StorageAreasService] put fallback also failed', err2);
        throw err2;
      }
    }
  }
}
