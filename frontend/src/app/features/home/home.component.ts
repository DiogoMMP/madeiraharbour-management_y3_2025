import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {RouterModule, Routes} from '@angular/router';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  template: `
    <section class="home">
      <h1 *ngIf="message()">{{ message() }}</h1>
      <p class="lead">Bem-vindo à página inicial.</p>
    </section>
  `,
  styles: [`
    .home { padding: 1rem }
    .lead { color: #555 }
  `],
  host: { class: 'page-home' }
})
export class HomeComponent {
  private msg = signal('Olá — esta é a Home');
  message = this.msg;
}

export const routes: Routes = [
  { path: '', component: HomeComponent }
];
