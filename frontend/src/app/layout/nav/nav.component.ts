import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MenuService } from '../../services/menu.service';
import { AuthService } from '../../services/auth.service';
import { TranslationService } from '../../services/translation.service';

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
  public t = inject(TranslationService);

  // role signal and filtered menu
  readonly role = computed(() => this.auth.user()?.role ?? 'guest');
  readonly menu = this.menuService.filteredForRole(this.role());

  // isActive method (public) used by template to mark current route
  public isActive(route?: string): boolean {
    if (!route) return false;
    return this.router.isActive(route, { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' });
  }

  // Navigate helper used by template click handlers; prevents default navigation and uses router
  public navigate(route: string | undefined, event?: MouseEvent): void {
    if (event) {
      event.preventDefault();
    }
    if (!route) return;
    void this.router.navigateByUrl(route);
  }
}
