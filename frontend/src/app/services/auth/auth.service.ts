import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { firstValueFrom } from 'rxjs';

// include logistics-operator role
export type Role = 'admin' | 'user' | 'guest' | 'logistics-operator';

export interface User {
  id: string;
  name: string;
  role: Role;
  locale?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  user = signal<User | null>(null);

  async loadCurrentUser(): Promise<void> {
    try {
      const u = await firstValueFrom(this.http.get<User>(`${environment.apiBaseUrl}/me`));
      this.user.set(u);
    } catch {
      this.user.set(null);
    }
  }

  // safe getter for role
  get role(): Role {
    return this.user()?.role ?? 'guest';
  }

  logout(): void {
    this.user.set(null);
  }

  // Sign in with a Google ID token (credential). Sends credential to backend for verification and
  // backend should return a User object on success. Endpoint assumed: POST /auth/google
  async signInWithGoogle(credential: string): Promise<void> {
    try {
      const u = await firstValueFrom(this.http.post<User>(`${environment.apiBaseUrl}/auth/google`, { credential }));
      this.user.set(u);
    } catch (err) {
      // propagate the error so callers can show user-friendly messages
      throw err;
    }
  }
}
