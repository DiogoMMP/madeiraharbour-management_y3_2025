import {Injectable, signal, computed, inject} from '@angular/core';
import { Role } from '../auth/auth.service';
import {TranslationService} from '../translation/translation.service';

/**
 * Menu item definition.
 */
export interface MenuItem {
  id: string;
  labelKey: string; // i18n key
  route?: string;
  roles: Role[]; // allowed roles
  children?: MenuItem[];
}

/**
 * Service providing the application menu structure and filtering by user role.
 */
@Injectable({
  providedIn: 'root'
})
export class MenuService {

  public tService = inject(TranslationService);
  t = this.tService;

  private all = signal<MenuItem[]>([
    // Home
    { id: 'home', labelKey: 'Home', route: '/home', roles: ['admin', 'user', 'guest'] },

    // Vessels
    {
      id: 'vessels',
      labelKey: 'MENU.VESSELS',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'vessels.list', labelKey: 'MENU.VESSELS_LIST', route: '/vessels', roles: ['admin', 'user', 'guest'] },
        { id: 'vessels.add', labelKey: 'MENU.ADD_VESSEL', route: '/vessels/register', roles: ['admin', 'user', 'guest'] }
      ]
    },

    // Docks
    {
      id: 'docks',
      labelKey: 'MENU.DOCKS',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'docks.list', labelKey: 'MENU.DOCKS_LIST', route: '/docks', roles: ['admin', 'user', 'guest'] },
        { id: 'docks.add', labelKey: 'MENU.ADD_DOCK', route: '/docks/register', roles: ['admin', 'user', 'guest'] }
      ]
    },

    // Storage Areas
    {
      id: 'storage-areas',
      labelKey: 'MENU.STORAGE_AREAS',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'storage-areas.list', labelKey: 'MENU.STORAGE_AREAS_LIST', route: '/storage-areas', roles: ['admin', 'user', 'guest'] },
        { id: 'storage-areas.add', labelKey: 'MENU.ADD_STORAGE_AREA', route: '/storage-areas/register', roles: ['admin', 'user', 'guest'] },
        // update route intentionally omitted from menu; access handled by RoleGuard hidden allowlist
      ]
    },

    // Shipping Agent
    {
      id: 'shipping-agents',
      labelKey: 'MENU.SHIPPING_AGENTS',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'shipping-agents.list', labelKey: 'MENU.SHIPPING_AGENTS_LIST', route: '/shipping-agents', roles: ['admin', 'user', 'guest'] },
        { id: 'shipping-agents.add', labelKey: 'MENU.ADD_SHIPPING_AGENT', route: '/shipping-agents/register', roles: ['admin', 'user', 'guest'] },
      ]
    },

    // Shipping Agent Representative
    {
      id: 'shipping-agent-representatives',
      labelKey: 'MENU.SHIPPING_AGENT_REPRESENTATIVES',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'shipping-agent-representatives.list', labelKey: 'MENU.SHIPPING_AGENT_REPRESENTATIVES_LIST', route: '/shipping-agent-representatives', roles: ['admin', 'user', 'guest'] },
        { id: 'shipping-agent-representatives.add', labelKey: 'MENU.ADD_SHIPPING_AGENT_REPRESENTATIVE', route: '/shipping-agent-representatives', roles: ['admin', 'user', 'guest'] },
        { id: 'shipping-agent-representatives.update', labelKey: 'MENU.UPDATE_SHIPPING_AGENT_REPRESENTATIVE', route: '/shipping-agent-representatives', roles: ['admin', 'user', 'guest'] },
        { id: 'shipping-agent-representatives.deactivate', labelKey: 'MENU.DEACTIVATE_SHIPPING_AGENT_REPRESENTATIVE', route: '/shipping-agent-representatives', roles: ['admin', 'user', 'guest']}
      ]
    },

    // Vessel Visits Notifications
    {
      id: 'vessel-visit-notifications',
      labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'vessel-visit-notifications.list', labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS_LIST', route: '/vessel-visit-notifications', roles: ['admin', 'user', 'guest'] },
        { id: 'vessel-visit-notifications.byRepresentative', labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS_BY_REPRESENTATIVE', route: '/vessel-visit-notifications/representatives', roles: ['admin', 'user', 'guest'] },
        { id: 'vessel-visit-notifications.review', labelKey: 'MENU.REVIEW_VESSEL_VISIT_NOTIFICATION', route: '/vessel-visit-notifications/review', roles: ['admin', 'user', 'guest'] },
        { id: 'vessel-visits-notification.submit', labelKey: 'MENU.SUBMIT_VESSEL_VISIT_NOTIFICATION', route: '/vessel-visit-notifications/submit', roles: ['admin', 'user', 'guest'] },
        { id: 'vessel-visits-notification.update', labelKey: 'MENU.UPDATE_VESSEL_VISIT_NOTIFICATION', route: '/vessel-visit-notifications', roles: ['admin', 'user', 'guest'] }
      ]
    },

    // Physical Resources
    {
      id: 'physical-resources',
      labelKey: 'MENU.PHYSICAL_RESOURCES',
      route: '/physical-resources',
      roles: ['admin', 'user', 'guest', 'logistics-operator'],
      children: [
        { id: 'physical-resources.list', labelKey: 'MENU.PHYSICAL_RESOURCES_LIST', route: '/physical-resources', roles: ['admin', 'user', 'guest', 'logistics-operator'] },
        { id: 'physical-resources.add', labelKey: 'MENU.ADD_PHYSICAL_RESOURCE', route: '/physical-resources/register', roles: ['admin', 'user', 'guest', 'logistics-operator'] },
        // Removed intermediate 'update' and 'deactivate' menu entries to avoid extra navigation steps.
      ]
    },

    // 3D Modules can be added here
    {
      id: '3d-modules',
      labelKey: 'MENU.3D_MODULES',
      roles: ['admin', 'user', 'guest', 'logistics-operator'],
      children: [
        { id: '3d-modules.cube', labelKey: 'MENU.CUBE_MODULE', route: '/cube', roles: ['admin', 'user', 'guest', 'logistics-operator'] }
      ]
    },

    // Admin: Create user (visible to admin, and temporarily to guest for testing)
    {
      id: 'admin',
      labelKey: 'MENU.ADMIN',
      roles: ['admin', 'user', 'guest'],
      children: [
        { id: 'admin.create-user', labelKey: 'MENU.CREATE_USER', route: '/admin/create-user', roles: ['admin', 'guest'] },
        { id: 'admin.list-users', labelKey: 'MENU.LIST_USERS', route: '/admin', roles: ['admin', 'guest' ] }
      ]
    }
  ]);

  // keep getter public and typed (used by other code)
  // getAll removed because it was unused; access via filteredForRole or the menu signal when needed.

  /**
   * Returns a computed menu filtered for `role`.
   * Accepts either a Role value or a function (signal/computed) returning a Role;
   * when a function is passed the returned computed will update reactively.
   */
  filteredForRole(role: Role | (() => Role)) {
    return computed(() => {
      const r: Role = typeof role === 'function' ? (role as () => Role)() : role;

      // recursive filter to support arbitrary submenu depth
      const filterItem = (item: MenuItem): MenuItem | undefined => {
        // if item has children, filter them recursively
        const children = item.children?.map(filterItem).filter((c): c is MenuItem => !!c) ?? [];

        // include item if its roles include r or any child remains
        if (item.roles.includes(r) || children.length > 0) {
          // return a shallow copy, only include children when present
          return children.length > 0 ? { ...item, children } : { ...item, children: undefined };
        }

        return undefined;
      };

      // filter items and their children by role
      return this.all().map(filterItem).filter((it): it is MenuItem => !!it);
    });
  }
}
