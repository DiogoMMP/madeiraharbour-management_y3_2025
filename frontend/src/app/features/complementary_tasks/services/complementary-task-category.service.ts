import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ComplementaryTaskCategory, ComplementaryTaskCategoryInputDTO } from '../models/complementary-task-category.model';

@Injectable({ providedIn: 'root' })
export class ComplementaryTaskCategoryService {
  private apiBase = `${environment.oemApiBaseUrl}/complementary_task_categories`;
  private http = inject(HttpClient);

  /**
   * Gets all complementary task categories
   */
  getAllCategories(): Observable<{ data: ComplementaryTaskCategory[] }> {
    return this.http.get<{ data: ComplementaryTaskCategory[] }>(this.apiBase, { withCredentials: true });
  }

  /**
   * Gets a category by ID
   */
  getCategoryById(id: string): Observable<ComplementaryTaskCategory> {
    return this.http.get<ComplementaryTaskCategory>(`${this.apiBase}/${id}`, { withCredentials: true });
  }

  /**
   * Gets a category by name
   */
  getCategoryByName(name: string): Observable<ComplementaryTaskCategory | null> {
    return this.http.get<ComplementaryTaskCategory | null>(`${this.apiBase}/name/${encodeURIComponent(name)}`, { withCredentials: true });
  }

  /**
   * Creates a new category
   */
  createCategory(dto: ComplementaryTaskCategoryInputDTO): Observable<ComplementaryTaskCategory> {
    return this.http.post<ComplementaryTaskCategory>(this.apiBase, dto, { withCredentials: true });
  }

  /**
   * Updates an existing category
   */
  updateCategory(id: string, dto: ComplementaryTaskCategoryInputDTO): Observable<ComplementaryTaskCategory> {
    return this.http.put<ComplementaryTaskCategory>(`${this.apiBase}/${id}`, dto, { withCredentials: true });
  }

  /**
   * Deletes a category
   */
  deleteCategory(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.apiBase}/${id}`, { withCredentials: true });
  }
}

