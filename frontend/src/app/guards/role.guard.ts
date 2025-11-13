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
    // normalize leading slashes so comparisons work whether routes in menu have '/' or not
    const normalize = (s: string) => s.startsWith('/') ? s : '/' + s;
    const a = normalize(allowedRoute);
    const u = url.startsWith('/') ? url : '/' + url;
    // exact match or subpath match (allowedRoute + '/') as prefix
    return u === a || u.startsWith(a + '/');
  }

  canActivateChild(childRoute: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    // if routeConfig is missing, let the router resolve (this allows wildcard 404 to work)
    if (!childRoute || !childRoute.routeConfig) {
      return true;
    }

    // allow the wildcard NotFound route to be activated so 404 page can render
    if (childRoute.routeConfig.path === '**') {
      return true;
    }

    const role = this.auth.role;

    // build allowed routes from menu for the role
    const allowed = this.menu.filteredForRole(role)().flatMap(item => {
      const collect = (it: any): string[] => [it.route || ''].concat((it.children || []).flatMap((c: any) => collect(c)));
      return collect(item);
    }).filter(r => !!r) as string[];

    // hidden allowlist (routes we allow even if not visible in menu)
    const hiddenAllowed: string[] = [
      '/storage-areas/update',
      // allow direct access to the not-authorized page even when it's not in the menu
      '/not-authorized'
    ];

    const combined = allowed.concat(hiddenAllowed);

    const url = state.url;
    const isAllowed = combined.some(r => this.isUrlAllowedByRoute(r, url));
    if (isAllowed) {
      return true;
    }

    // determine if the requested url actually matches any configured route
    // (either top-level routes or children of the layout route). If it doesn't,
    // let the router resolve the navigation (so it can show the 404 page).
    const urlPath = url.split('?')[0].split('#')[0];
    const segments = urlPath.split('/').filter(s => !!s);
    const firstSeg = segments[0] || '';

    const topLevelPaths = (this.router.config || []).map(r => r.path || '');
    let childPaths: string[] = [];
    const layoutRoute = (this.router.config || []).find(r => r.path === '' && Array.isArray(r.children));
    if (layoutRoute && layoutRoute.children) {
      childPaths = layoutRoute.children.map((c: any) => c.path || '');
    }

    const allPaths = topLevelPaths.concat(childPaths);
    const normalizeFirst = (p: string) => (p || '').split('/')[0];

    const routeExists = allPaths.some(p => {
      const pFirst = normalizeFirst(p);
      if (pFirst === '') return firstSeg === '';
      // treat parameterized paths (starting with ':') as matches
      if (pFirst.startsWith(':')) return true;
      return pFirst === firstSeg;
    });

    if (!routeExists) {
      return true;
    }

    // redirect to not-authorized if unauthorized
    return this.router.parseUrl('/not-authorized');
  }
}
