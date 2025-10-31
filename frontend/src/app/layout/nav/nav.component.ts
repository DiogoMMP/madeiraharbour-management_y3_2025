import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MenuService } from '../../services/menu.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: './nav.component.html',
  styleUrls: ['./nav.component.css'],
  host: { class: 'layout-nav' }
})
export class NavComponent {
  private menuService = inject(MenuService);
  private auth = inject(AuthService);
  private router = inject(Router);

  private role = computed(() => this.auth.user()?.role ?? 'guest');
  menu = this.menuService.filteredForRole(this.role());

  isActive(route?: string) {
    if (!route) return false;
    return this.router.isActive(route, { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' });
  }
}
