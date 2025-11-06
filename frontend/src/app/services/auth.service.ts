import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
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
}
