import { Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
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

export interface SignInResult {
  status: number;
  user?: User;
  notFoundPayload?: any;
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
    // Clear client state immediately so UI updates without waiting for network
    this.user.set(null);

    // Notify backend to clear session cookie; ignore errors
    firstValueFrom(this.http.post(`${environment.apiBaseUrl}/auth/logout`, {})).catch(() => {
      // ignore
    });
  }

  // Sign in with a Google ID token (credential). Sends credential to backend for verification and
  // backend should return a User object on success. Endpoint assumed: POST /auth/google
  async signInWithGoogle(credential: string): Promise<SignInResult> {
    try {
      const resp = await firstValueFrom(this.http.post<User>(`${environment.apiBaseUrl}/auth/google`, { Credential: credential }, { observe: 'response' } as any));
      // success 200 - resp is HttpResponse<User>
      const user = (resp as any).body as User;
      if (user) this.user.set(user);
      return { status: 200, user };
    } catch (err: any) {
      if (err instanceof HttpErrorResponse) {
        if (err.status === 404) {
          // backend informs that user does not exist yet; return payload for UI to prompt creation
          return { status: 404, notFoundPayload: err.error };
        }
        if (err.status === 401) {
          // unauthorized - could be inactive user or invalid token
          this.user.set(null);
          throw err; // let caller show message
        }
      }
      // other errors
      this.user.set(null);
      throw err;
    }
  }

  /**
   * Create a new user. If userId is omitted, the backend should generate it.
   * ExternalAuthId is optional (e.g., the Google `sub`).
   */
  async createUser(name: string, email: string, externalAuthId?: string): Promise<any> {
    try {
      const payload: any = { Name: name, Email: email };
      if (externalAuthId) payload.ExternalAuthId = externalAuthId;
      return await firstValueFrom(this.http.post(`${environment.apiBaseUrl}/auth/create-user`, payload));
    } catch (err) {
      throw err;
    }
  }
}
