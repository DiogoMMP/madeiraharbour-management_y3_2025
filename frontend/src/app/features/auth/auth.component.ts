import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {RouterModule, Routes} from '@angular/router';

@Component({
  selector: 'app-auth',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  template: `
    <section class="auth">
      <h1 *ngIf="message()">{{ message() }}</h1>
      <p class="lead">Bem-vindo ao login.</p>
    </section>
  `,
  styles: [`
    .auth { padding: 1rem }
    .lead { color: #555 }
  `],
  host: { class: 'page-auth' }
})
export class AuthComponent {
  private msg = signal('Olá — esta é a Auth');
  message = this.msg;
}

export const routes: Routes = [
  { path: '', component: AuthComponent }
];
