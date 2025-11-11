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
  private msg = signal('Inicia sessão');
  message = this.msg;

  private error = signal<string | null>(null);
  errorMessage = this.error;

  // public signal exposing SDK readiness to the template
  sdkReady = signal(false);

  private isBrowser = false;
  private intervalId: any | null = null;

  // expose translation service for template use
  constructor(@Inject(PLATFORM_ID) private platformId: Object, private auth: AuthService, private router: Router, private notification: NotificationService, public t: TranslationService) {
    this.isBrowser = isPlatformBrowser(this.platformId as Object);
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
        this.error.set('Erro ao carregar o botão de login.');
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
      const errMsg = 'Não foi possível obter as credenciais do Google.';
      this.error.set(errMsg);
      this.notification.error(errMsg);
      return;
    }

    try {
      await this.auth.signInWithGoogle(credential);
      this.error.set(null);
      // Show success notification: prefer backend user id, fallback to Google credential
      const user = this.auth.user?.() ?? null;
      const idToShow = user?.id ?? credential;
      this.notification.success(`Login bem sucedido. ID: ${idToShow}`);

      // login successful — redirect to home
      this.router.navigateByUrl('/home');
    } catch (err: any) {
      console.error('Google sign-in failed', err);
      const msg = err?.message || 'Erro ao autenticar.';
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
