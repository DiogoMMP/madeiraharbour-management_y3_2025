import { Injectable, inject } from '@angular/core';
import { CanActivateChild, Router, UrlTree, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { MenuService } from '../services/menu.service';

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

    // Access is entirely defined by the menu roles; no special-case allowlist for guests during development.

    // check if url matches any allowed route (exact or as a prefix + '/').
    const url = state.url;
    const isAllowed = allowed.some(r => this.isUrlAllowedByRoute(r, url));
    if (isAllowed) return true;

    // redirect to home if unauthorized
    return this.router.parseUrl('/home');
  }
}
