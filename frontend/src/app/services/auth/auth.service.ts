import { Injectable, signal, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpRequest,
  HttpEvent,
  HttpHandlerFn
} from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { firstValueFrom, Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { PrivacyPolicyService } from '../privacy-policy/privacy-policy.service';
import { NotificationService } from '../notification/notification.service';
import { TranslationService } from '../translation/translation.service';

export type Role = 'Admin'  | 'Guest' | 'LogisticsOperator' | 'PortAuthority' | 'ShippingAgentRepresentative'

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
  private router = inject(Router);
  private privacyPolicyService = inject(PrivacyPolicyService);
  private notification = inject(NotificationService);
  private t = inject(TranslationService);
  user = signal<User | null>(null);

  // flag to indicate initializeAuth has completed
  initialized = signal(false);

  async loadCurrentUser(): Promise<void> {
    try {
      const u = await firstValueFrom(this.http.get<User>(`${environment.apiBaseUrl}/me`, { withCredentials: true }));
      this.user.set(u);
    } catch (err) {
      this.user.set(null);
    }
  }

  clearUser(): void {
    this.user.set(null);
  }

  // safe getter for role
  get role(): Role {
    return this.user()?.role ?? 'Guest';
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
      if (user) {
        this.user.set(user);
        // after sign-in notify if there's a new privacy policy
        void this.notifyPrivacyPolicyIfNeeded(user);
      }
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
          // navigate out of current error handling stream to avoid navigation conflicts
          setTimeout(() => this.router.navigate(['/login']), 0);
          throw err; // let caller show message
        }
      }
      // other errors
      this.user.set(null);
      throw err;
    }
  }

  // Initialize auth by loading current user from session
  async initializeAuth(): Promise<void> {
    try {
      await this.loadCurrentUser();
    } catch {
      this.clearUser();
    }

    // During APP_INITIALIZER this.router.url may not reflect the requested browser path
    // so use window.location.pathname when available to detect deep links.
    const browserPath = (typeof window !== 'undefined' && window.location && window.location.pathname)
      ? window.location.pathname
      : (this.router.url || '/');

    const url = browserPath || '/';
    const isLogin = url.startsWith('/login');
    const u = this.user();

    // If user is already authenticated and on login page, redirect to home
    if (u && isLogin) {
      setTimeout(() => this.router.navigate(['/']), 0);
    }

    // mark initialization complete
    this.initialized.set(true);

    // If we have a logged user, check privacy policy notification now
    if (this.user()) {
      void this.notifyPrivacyPolicyIfNeeded(this.user()!);
    }
  }

  /**
   * Check whether the current privacy policy version is newer than what the user has seen.
   * If newer, show a persistent notification (timeout = 0) and persist that the user has seen it.
   */
  private async notifyPrivacyPolicyIfNeeded(user: User): Promise<void> {
    try {
      const current = await this.privacyPolicyService.getCurrentPolicy();
      if (!current) return;
      const lastSeen = this.privacyPolicyService.getLastSeenVersion(user.id);
      if (lastSeen !== current.version) {
        // Compose a message (use translation if available) and replace {version}
        const title = this.t.translate('PRIVACY_POLICY.TITLE') || 'Privacy Policy';
        let template = this.t.translate('PRIVACY_POLICY.NEW_VERSION_NOTIFICATION');
        if (!template || template === 'PRIVACY_POLICY.NEW_VERSION_NOTIFICATION') {
          template = `A new ${title} (v{version}) is available.`;
        }
        const msg = template.replace('{version}', String(current.version));
        const message = `${msg} ${window.location.origin}/privacy-policy`;
        // show persistent notification
        this.notification.info(message, 0);
        // persist that the user has been notified (so it won't repeat)
        try {
          this.privacyPolicyService.markPolicyAsSeen(user.id, current.version);
        } catch { /* ignore storage errors */ }
      }
    } catch (err) {
      console.error('[AuthService] notifyPrivacyPolicyIfNeeded failed', err);
    }
  }

  // HTTP interceptor logic - adds credentials and handles 401/403 errors
  handleHttpInterceptor(request: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
    // Ensure cookies are sent with every request (for session-based auth)
    const cloned = request.clone({ withCredentials: true });

    return next(cloned).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.clearUser();
          // Only redirect to login after initialization completed. If initializeAuth
          // is still running (initialized() === false), don't perform navigation here;
          // the app will allow route guards or later logic to handle navigation.
          if (this.initialized()) {
            setTimeout(() => this.router.navigate(['/login']), 0);
          }
        } else if (error.status === 403) {
          // Do not clear user on 403; just navigate to not authorized page
          setTimeout(() => {
            // Avoid repeated navigations
            if (this.router.url !== '/not-authorized') this.router.navigate(['/not-authorized']);
          }, 0);
        }
        return throwError(() => error);
      })
    );
  }
}
