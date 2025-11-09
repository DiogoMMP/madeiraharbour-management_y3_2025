import { Component, ChangeDetectionStrategy, signal, Inject, OnInit, PLATFORM_ID, OnDestroy } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule, Routes, Router } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-auth',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  template: `
    <section class="auth">
      <h1 *ngIf="message()">{{ message() }}</h1>
      <p class="lead">Bem-vindo ao login.</p>

      <!-- Google button placeholder; will be rendered by Google Identity SDK on the browser -->
      <div id="googleButtonDiv" style="margin-top:1rem;"></div>

      <div *ngIf="errorMessage()" class="error">{{ errorMessage() }}</div>
    </section>
  `,
  styles: [`
    .auth { padding: 1rem }
    .lead { color: #555 }
    .error { color: #c00; margin-top: 0.5rem }
  `],
  host: { class: 'page-auth' }
})
export class AuthComponent implements OnInit, OnDestroy {
  private msg = signal('Inicia sessão');
  message = this.msg;

  private error = signal<string | null>(null);
  errorMessage = this.error;

  private isBrowser = false;
  private intervalId: any | null = null;

  constructor(@Inject(PLATFORM_ID) private platformId: Object, private auth: AuthService, private router: Router) {
    this.isBrowser = isPlatformBrowser(this.platformId as Object);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;

    // If google.accounts is already available, render button, otherwise poll briefly.
    const render = () => {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      if ((window as any).google && (window as any).google.accounts && (window as any).google.accounts.id) {
        // render the official Google button
        try {
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore
          (window as any).google.accounts.id.renderButton(
            document.getElementById('googleButtonDiv'),
            { theme: 'outline', size: 'large' }
          );

          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore
          const initOptions: any = { client_id: environment.googleClientId };
          initOptions['callback'] = (res: any) => this.onCredential(res);
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore
          (window as any).google.accounts.id.initialize(initOptions);
        } catch (err) {
          console.error('Failed to render Google button', err);
          this.error.set('Erro ao carregar o botão de login.');
        }
        return true;
      }
      return false;
    };

    if (!render()) {
      let attempts = 0;
      this.intervalId = setInterval(() => {
        attempts++;
        if (render() || attempts >= 20) {
          if (this.intervalId) { clearInterval(this.intervalId); this.intervalId = null; }
        }
      }, 200);
    }
  }

  private async onCredential(res: any) {
    const credential = res?.credential;
    if (!credential) {
      this.error.set('Não foi possível obter as credenciais do Google.');
      return;
    }

    try {
      await this.auth.signInWithGoogle(credential);
      this.error.set(null);
      // login successful — redirect to home
      this.router.navigateByUrl('/home');
    } catch (err: any) {
      console.error('Google sign-in failed', err);
      this.error.set(err?.message || 'Erro ao autenticar.');
    }
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}

export const routes: Routes = [
  { path: '', component: AuthComponent }
];
