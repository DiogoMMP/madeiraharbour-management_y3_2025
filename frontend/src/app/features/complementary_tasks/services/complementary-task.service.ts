import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  ComplementaryTaskRecord,
  CreateComplementaryTaskDTO,
  UpdateComplementaryTaskDTO,
  UpdateTaskStatusDTO
} from '../models/complementary-task.model';

@Injectable({ providedIn: 'root' })
export class ComplementaryTaskService {
  private apiBase = `${environment.oemApiBaseUrl}/complementary-tasks`;

  constructor(private http: HttpClient) {
    console.log('[ComplementaryTaskService] API Base URL:', this.apiBase);
  }

  /**
   * Creates a new complementary task
   */
  createTask(dto: CreateComplementaryTaskDTO): Observable<any> {
    console.log('[ComplementaryTaskService] Creating task:', dto);
    return this.http.post<any>(this.apiBase, dto, { withCredentials: true });
  }

  /**
   * Gets all tasks with optional filters
   */
  getAllTasks(filters?: {
    status?: string;
    vveId?: string;
    categoryId?: string;
  }): Observable<any> {
    let params = new HttpParams();
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.vveId) params = params.set('vveId', filters.vveId);
    if (filters?.categoryId) params = params.set('categoryId', filters.categoryId);

    console.log('[ComplementaryTaskService] Getting all tasks with filters:', filters);
    return this.http.get<any>(this.apiBase, { params, withCredentials: true });
  }

  /**
   * Gets a task by ID
   */
  getTaskById(id: string): Observable<any> {
    console.log('[ComplementaryTaskService] Getting task by ID:', id);
    return this.http.get<any>(`${this.apiBase}/${id}`, { withCredentials: true });
  }

  /**
   * Gets tasks by VVE ID
   */
  getTasksByVVE(vveId: string): Observable<any> {
    console.log('[ComplementaryTaskService] Getting tasks for VVE:', vveId);
    return this.http.get<any>(`${this.apiBase}/vve/${vveId}`, { withCredentials: true });
  }

  /**
   * Gets tasks by category
   */
  getTasksByCategory(categoryId: string): Observable<any> {
    console.log('[ComplementaryTaskService] Getting tasks for category:', categoryId);
    return this.http.get<any>(`${this.apiBase}/category/${categoryId}`, { withCredentials: true });
  }

  /**
   * Gets active blocking tasks
   */
  getActiveBlockingTasks(vveId?: string): Observable<any> {
    let params = new HttpParams();
    if (vveId) params = params.set('vveId', vveId);

    console.log('[ComplementaryTaskService] Getting active blocking tasks');
    return this.http.get<any>(`${this.apiBase}/blocking/active`, { params, withCredentials: true });
  }

  /**
   * Updates a task
   */
  updateTask(id: string, dto: UpdateComplementaryTaskDTO): Observable<any> {
    console.log('[ComplementaryTaskService] Updating task:', id, dto);
    return this.http.put<any>(`${this.apiBase}/${id}`, dto, { withCredentials: true });
  }

  /**
   * Updates task status
   */
  updateTaskStatus(id: string, dto: UpdateTaskStatusDTO): Observable<any> {
    console.log('[ComplementaryTaskService] Updating task status:', id, dto);
    return this.http.patch<any>(`${this.apiBase}/${id}/status`, dto, { withCredentials: true });
  }

  /**
   * Cancel a task (sets status to Cancelled)
   */
  cancelTask(id: string): Observable<any> {
    console.log('[ComplementaryTaskService] Cancelling task:', id);
    return this.http.post<any>(`${this.apiBase}/${id}/cancel`, {}, { withCredentials: true });
  }

  /**
   * Deletes a task
   */
  deleteTask(id: string): Observable<any> {
    console.log('[ComplementaryTaskService] Deleting task:', id);
    return this.http.delete<any>(`${this.apiBase}/${id}`, { withCredentials: true });
  }
}

