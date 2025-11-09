import { Injectable, inject } from '@angular/core';
import { CanActivateChild, Router, UrlTree, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth/auth.service';
import { MenuService } from '../services/menu/menu.service';

@Injectable({ providedIn: 'root' })
export class RoleGuard implements CanActivateChild {
  private auth = inject(AuthService);
  private menu = inject(MenuService);
  private router = inject(Router);

  private isUrlAllowedByRoute(allowedRoute: string, url?: string): boolean {
    if (!allowedRoute || !url) return false;
    // exact match or subpath match (allowedRoute + '/') as prefix
    return url === allowedRoute || url.startsWith(allowedRoute + '/');
  }

  canActivateChild(childRoute: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    const role = this.auth.role;

    // build allowed routes from menu for the role
    const allowed = this.menu.filteredForRole(role)().flatMap(item => {
      const collect = (it: any): string[] => [it.route || ''].concat((it.children || []).flatMap((c: any) => collect(c)));
      return collect(item);
    }).filter(r => !!r) as string[];

    // hidden allowlist (routes we allow even if not visible in menu)
    const hiddenAllowed: string[] = [
      '/storage-areas/update'
    ];

    const combined = allowed.concat(hiddenAllowed);

    const url = state.url;
    const isAllowed = combined.some(r => this.isUrlAllowedByRoute(r, url));
    if (isAllowed) return true;

    // redirect to home if unauthorized
    return this.router.parseUrl('/home');
  }
}
