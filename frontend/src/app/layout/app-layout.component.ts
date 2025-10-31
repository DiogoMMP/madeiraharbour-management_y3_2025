import { Component, ChangeDetectionStrategy, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { HeaderComponent } from './header/header.component';
import { NavComponent } from './nav/nav.component';
import { FooterComponent } from './footer/footer.component';

@Component({
  selector: 'app-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, HeaderComponent, NavComponent, FooterComponent],
  template: `
    <div class="app-shell">
      <app-header></app-header>
      <div class="main">
        <app-nav></app-nav>
        <main class="content">
          <router-outlet></router-outlet>
        </main>
      </div>
      <app-footer></app-footer>
    </div>
  `,
  styles: [
    `
    .app-shell{display:flex;flex-direction:column;height:100vh}
    .main{display:flex;flex:1;overflow:hidden}
    .content{flex:1;overflow:auto;padding:1rem}
    @media(max-width:800px){ .layout-nav{display:none} }
  `],
  host: { class: 'app-layout' }
})
export class AppLayoutComponent implements OnInit {
  private auth = inject(AuthService);
  ngOnInit(): void {
    this.auth.loadCurrentUser();
  }
}
