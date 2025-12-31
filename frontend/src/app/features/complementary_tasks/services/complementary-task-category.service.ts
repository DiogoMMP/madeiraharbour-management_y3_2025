import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ComplementaryTaskCategoryService {
  private apiBase = `${environment.oemApiBaseUrl}/complementary_task_categories`;
  private http = inject(HttpClient);

  /**
   * Gets all complementary task categories
   */
  getAllCategories(): Observable<any> {
    return this.http.get<any>(this.apiBase, { withCredentials: true });
  }

  /**
   * Gets a category by ID
   */
  getCategoryById(id: string): Observable<any> {
    return this.http.get<any>(`${this.apiBase}/${id}`, { withCredentials: true });
  }
}

