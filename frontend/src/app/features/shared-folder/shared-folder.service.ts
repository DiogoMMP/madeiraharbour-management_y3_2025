import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SharedFileDto {
  name: string;
  size: number;
  createdAt: string;
  modifiedAt: string;
}

@Injectable({ providedIn: 'root' })
export class SharedFolderService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiBaseUrl}/public-folder`;

  listFiles(): Observable<SharedFileDto[]> {
    return this.http.get<SharedFileDto[]>(`${this.baseUrl}/files`, { withCredentials: true });
  }

  downloadFile(name: string): Observable<Blob> {
    const encoded = encodeURIComponent(name);
    return this.http.get(`${this.baseUrl}/file/${encoded}`, {
      responseType: 'blob',
      withCredentials: true
    });
  }

  uploadFile(file: File): Observable<{ saved: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ saved: string }>(`${this.baseUrl}/upload`, formData, { withCredentials: true });
  }

  deleteFile(name: string): Observable<{ deleted: string }> {
    const encoded = encodeURIComponent(name);
    return this.http.delete<{ deleted: string }>(`${this.baseUrl}/${encoded}`, { withCredentials: true });
  }
}

