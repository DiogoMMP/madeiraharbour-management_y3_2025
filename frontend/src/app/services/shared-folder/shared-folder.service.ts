import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SharedFile {
  name: string;
  size: number;
  createdAt: string;
  modifiedAt: string;
}

@Injectable({ providedIn: 'root' })
export class SharedFolderService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiBaseUrl}/public-folder`;

  listFiles(): Observable<SharedFile[]> {
    return this.http.get<SharedFile[]>(`${this.baseUrl}/files`, { withCredentials: true });
  }

  downloadFile(name: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/file/${encodeURIComponent(name)}`, {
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
    return this.http.delete<{ deleted: string }>(`${this.baseUrl}/${encodeURIComponent(name)}`, { withCredentials: true });
  }
}

