import { Injectable, signal, computed } from '@angular/core';
import { Role } from './auth.service';

export interface MenuItem {
  id: string;
  labelKey: string; // i18n key
  route?: string;
  roles: Role[]; // allowed roles
  children?: MenuItem[];
}

@Injectable({
  providedIn: 'root'
})
export class MenuService {
  private all = signal<MenuItem[]>([
    { id: 'home', labelKey: 'menu.home', route: '/home', roles: ['admin', 'user', 'guest'] },
    { id: 'profile', labelKey: 'menu.profile', route: '/profile', roles: ['admin', 'user'] }
  ]);

  // keep getter public and typed (used by other code)
  getAll(): MenuItem[] { return this.all(); }

  filteredForRole(role: Role) {
    return computed(() => this.all().filter(m => m.roles.includes(role)));
  }
}
