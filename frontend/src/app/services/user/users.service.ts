import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateUserRequest, CreatedUserResponse, UserDTO } from '../../features/admin/data/users.model';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private http = inject(HttpClient);
  private baseUrl = '/api/User';

  getAll(): Observable<UserDTO[]> {
    return this.http.get<UserDTO[]>(this.baseUrl);
  }

  createUser(payload: CreateUserRequest): Observable<CreatedUserResponse> {
    return this.http.post<CreatedUserResponse>(`${this.baseUrl}/create-user`, payload);
  }

  getUserById(userId: string): Observable<UserDTO> {
    return this.http.get<UserDTO>(`${this.baseUrl}/${encodeURIComponent(userId)}`);
  }

  addRole(userId: string, role: string): Observable<UserDTO> {
    return this.http.put<UserDTO>(`${this.baseUrl}/${encodeURIComponent(userId)}/add-role`, JSON.stringify(role), {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  updateName(userId: string, newName: string): Observable<UserDTO> {
    return this.http.put<UserDTO>(`${this.baseUrl}/${encodeURIComponent(userId)}`, JSON.stringify(newName), {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  deleteUser(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(userId)}`);
  }

  deleteUserProfilePicture(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(userId)}/picture`);
  }

  deleteUserName(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(userId)}/name`);
  }
}
