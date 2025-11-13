import { Component, ChangeDetectionStrategy, signal, Inject, OnInit, PLATFORM_ID, OnDestroy } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule, Routes, Router } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';
import { NotificationService } from '../../services/notification/notification.service';
import { environment } from '../../../environments/environment';
import { TranslationService } from '../../services/translation/translation.service';

@Component({
  selector: 'app-auth',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: './auth.component.html',
  styleUrls: ['./auth.component.css'],
  host: { class: 'page-auth' }
})
export class AuthComponent implements OnInit, OnDestroy {
  private msg = signal('');
  message = this.msg;

  private error = signal<string | null>(null);
  errorMessage = this.error;

  // public signal exposing SDK readiness to the template
  sdkReady = signal(false);

  // NOTE: creation of users must be performed by administrators. We no longer show
  // an in-SPA create-user modal. When the backend reports the user doesn't exist
  // we'll show an inline error instructing the user to contact an administrator.

  private isBrowser = false;
  private intervalId: any | null = null;

  // expose translation service for template use
  constructor(@Inject(PLATFORM_ID) private platformId: Object, private auth: AuthService, private router: Router, private notification: NotificationService, public t: TranslationService) {
    this.isBrowser = isPlatformBrowser(this.platformId as Object);
    // initialize the displayed title using the translation service (fallbacks to key if not loaded)
    try {
      this.msg.set(this.t.translate('AUTH.TITLE'));
    } catch (e) {
      // safe fallback
      this.msg.set('AUTH.TITLE');
    }
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;

    // Keep init minimal: do not touch global DOM or remove elements. Overlay is local via CSS.

    // attach escape key handler
    const keyHandler = (e: KeyboardEvent) => { if (e.key === 'Escape') this.close(); };
    window.addEventListener('keydown', keyHandler);
    (this as any).__authKeyHandler = keyHandler;

    const initSdk = () => {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      const win = (window as any);
      if (!win.google || !win.google.accounts || !win.google.accounts.id) return false;

      try {
        // Initialize the SDK (only once)
        if (!win.__gsi_initialized_by_app) {
          const initOptions: any = { client_id: environment.googleClientId };
          initOptions['callback'] = (res: any) => this.onCredential(res);
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore
          win.google.accounts.id.initialize(initOptions);
          win.__gsi_initialized_by_app = true;
        }

        // Render the official Google button in our placeholder (if present)
        const container = document.getElementById('googleButtonDiv');
        if (container) {
          try {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            win.google.accounts.id.renderButton(container, { theme: 'outline', size: 'large' });
          } catch (err) {
            console.warn('Google renderButton failed, will still mark SDK ready', err);
          }
        }

        // Mark SDK as ready so the template can reflect state
        this.sdkReady.set(true);
        return true;
      } catch (err) {
        console.error('Failed to initialize Google SDK', err);
        // set translated error message
        this.error.set(this.t.translate('AUTH.BUTTON_LOAD_ERROR'));
        return true; // stop polling on error
      }
    };

    // Try once immediately, otherwise poll until the SDK loads or hits the max attempts
    if (!initSdk()) {
      let attempts = 0;
      this.intervalId = setInterval(() => {
        attempts++;
        if (initSdk() || attempts >= 20) {
          if (this.intervalId) { clearInterval(this.intervalId); this.intervalId = null; }
        }
      }, 200);
    }
  }

  private async onCredential(res: any) {
    const credential = res?.credential;
    if (!credential) {
      const errMsg = this.t.translate('AUTH.GOOGLE_CREDENTIALS_MISSING');
      this.error.set(errMsg);
      this.notification.error(errMsg);
      return;
    }

    // Helper to parse JWT (base64url) safely in browser
    const parseJwt = (token: string): Record<string, any> | null => {
      try {
        const parts = token.split('.');
        if (parts.length < 2) return null;
        let payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        // add padding
        const pad = payload.length % 4;
        if (pad) payload += '='.repeat(4 - pad);
        const json = atob(payload);
        return JSON.parse(json);
      } catch (e) {
        console.warn('Failed to parse JWT', e);
        return null;
      }
    };

    // parse token early so we can prefill modal fields if needed
    const parsedToken = parseJwt(credential);
    const tokenEmail = parsedToken?.['email'] ?? null;

    // DEBUG: show the raw Google ID token immediately so it's visible even if backend fails
    // Remove this in production.
    try {
      const parsed = parseJwt(credential);
      const googleSub = parsed ? parsed['sub'] ?? null : null;
      if (googleSub) {
        // translated debug message with placeholder
        const tpl = this.t.translate('AUTH.DEBUG_GOOGLE_SUB');
        const text = tpl.replace('{sub}', googleSub);
        this.notification.success(text);
      } else {
        this.notification.info(this.t.translate('AUTH.GOOGLE_SUB_NOT_EXTRACTED'));
      }
      // Still keep the full token in the console for deeper debugging (not shown in UI)
      console.debug('Google ID token (DEBUG):', credential);
    } catch (e) {
      // swallow notification errors to avoid breaking auth flow
      console.warn('Failed to show debug notification for Google credential', e);
    }

    try {
      const result = await this.auth.signInWithGoogle(credential);
      if (result.status === 200 && result.user) {
        this.error.set(null);
        // localized success message with id placeholder
        const successTpl = this.t.translate('AUTH.LOGIN_SUCCESS');
        this.notification.success(successTpl.replace('{id}', `${result.user.id}`));
        // login successful — redirect to home
        void this.router.navigateByUrl('/home');
      } else if (result.status === 404 && result.notFoundPayload) {
        // The backend reports this Google identity does not map to a registered user.
        // Creation of accounts is restricted to administrators. Inform the end user
        // to contact an administrator instead of opening a create-user modal.
        const payload = result.notFoundPayload;
        const suggestedEmail = payload?.Email ?? tokenEmail ?? null;
        const extra = suggestedEmail ? ` (${suggestedEmail})` : '';
        // base translated message, append suggested email if available
        const base = this.t.translate('AUTH.USER_NOT_REGISTERED');
        this.error.set(base + extra);
        // Also show a non-intrusive notification (short)
        this.notification.error(this.t.translate('AUTH.USER_NOT_REGISTERED_SHORT'));
      }
    } catch (err: any) {
      console.error('Google sign-in failed', err);
      // Prefer to show localized messages; fall back to a generic translated text.
      let msg = this.t.translate('AUTH.AUTHENTICATION_ERROR');

      // Inspect the backend response body (if any) to pick a localized mapping.
      const body = err?.error;
      const raw = (body && typeof body === 'string') ? body : (body?.Message ?? (Array.isArray(body?.Errors) ? (body.Errors as any[]).join(' | ') : (Array.isArray(body?.errors) ? (body.errors as any[]).join(' | ') : null)));

      if (raw && /inactive/i.test(String(raw))) {
        msg = this.t.translate('AUTH.USER_INACTIVE');
      } else if (raw && /invalid\s*google/i.test(String(raw))) {
        msg = this.t.translate('AUTH.INVALID_GOOGLE_CREDENTIAL');
      } else if (body && (body?.errors || body?.Errors)) {
        // Prefer a translated generic error plus optional short info
        msg = this.t.translate('AUTH.AUTHENTICATION_ERROR');
      } else if (err?.message) {
        // some network-level errors
        msg = this.t.translate('AUTH.AUTHENTICATION_ERROR');
      }

      // Keep full server body in console for debugging but avoid showing raw server text to users
      console.debug('Auth backend raw error body:', body);

      this.error.set(msg);
      this.notification.error(msg);
    }
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    // remove keyboard handler
    try { if ((this as any).__authKeyHandler) window.removeEventListener('keydown',(this as any).__authKeyHandler); } catch (e) {}

    // no global cleanup required
  }

  // close the modal (navigate back to home or previous route)
  close(): void {
    try {
      // try to navigate back if possible
      void this.router.navigateByUrl('/home');
    } catch (err) {
      window.history.back();
    }
  }
}

export const routes: Routes = [
  { path: '', component: AuthComponent }
];
