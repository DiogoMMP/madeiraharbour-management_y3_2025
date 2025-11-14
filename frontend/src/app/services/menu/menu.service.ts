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
    // Home: visible to everyone
    { id: 'home', labelKey: 'Home', route: '/home', roles: ['Admin', 'Guest', 'PortAuthority', 'LogisticsOperator', 'ShippingAgentRepresentative'] },

    // Vessels (2.2.1, 2.2.2) - Port Authority manages vessel types/records; Admin also allowed
    {
      id: 'vessels',
      labelKey: 'MENU.VESSELS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        { id: 'vessels.list', labelKey: 'MENU.VESSELS_LIST', route: '/vessels', roles: ['Admin', 'PortAuthority'] },
        { id: 'vessels.add', labelKey: 'MENU.ADD_VESSEL', route: '/vessels/register', roles: ['Admin', 'PortAuthority'] }
      ]
    },

    // Docks (2.2.3) - Port Authority; Admin also allowed
    {
      id: 'docks',
      labelKey: 'MENU.DOCKS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        { id: 'docks.list', labelKey: 'MENU.DOCKS_LIST', route: '/docks', roles: ['Admin', 'PortAuthority'] },
        { id: 'docks.add', labelKey: 'MENU.ADD_DOCK', route: '/docks/register', roles: ['Admin', 'PortAuthority'] }
      ]
    },

    // Storage Areas (2.2.4) - Port Authority; Admin also allowed
    {
      id: 'storage-areas',
      labelKey: 'MENU.STORAGE_AREAS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        { id: 'storage-areas.list', labelKey: 'MENU.STORAGE_AREAS_LIST', route: '/storage-areas', roles: ['Admin', 'PortAuthority'] },
        { id: 'storage-areas.add', labelKey: 'MENU.ADD_STORAGE_AREA', route: '/storage-areas/register', roles: ['Admin', 'PortAuthority'] },
        // update route intentionally omitted from menu
      ]
    },

    // Shipping Agent Organizations (2.2.5) - Port Authority; Admin also allowed
    {
      id: 'shipping-agents',
      labelKey: 'MENU.SHIPPING_AGENTS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        { id: 'shipping-agents.list', labelKey: 'MENU.SHIPPING_AGENTS_LIST', route: '/shipping-agents', roles: ['Admin', 'PortAuthority'] },
        { id: 'shipping-agents.add', labelKey: 'MENU.ADD_SHIPPING_AGENT', route: '/shipping-agents/register', roles: ['Admin', 'PortAuthority'] },
      ]
    },

    // Shipping Agent Representatives (2.2.6) - Port Authority; Admin also allowed
    {
      id: 'shipping-agent-representatives',
      labelKey: 'MENU.SHIPPING_AGENT_REPRESENTATIVES',
      roles: ['Admin', 'PortAuthority'],
      children: [
        { id: 'shipping-agent-representatives.list', labelKey: 'MENU.SHIPPING_AGENT_REPRESENTATIVES_LIST', route: '/shipping-agent-representatives', roles: ['Admin', 'PortAuthority'] },
        { id: 'shipping-agent-representatives.add', labelKey: 'MENU.ADD_SHIPPING_AGENT_REPRESENTATIVE', route: '/shipping-agent-representatives', roles: ['Admin', 'PortAuthority'] },
        { id: 'shipping-agent-representatives.update', labelKey: 'MENU.UPDATE_SHIPPING_AGENT_REPRESENTATIVE', route: '/shipping-agent-representatives', roles: ['Admin', 'PortAuthority'] },
        { id: 'shipping-agent-representatives.deactivate', labelKey: 'MENU.DEACTIVATE_SHIPPING_AGENT_REPRESENTATIVE', route: '/shipping-agent-representatives', roles: ['Admin', 'PortAuthority']}
      ]
    },

    // Vessel Visit Notifications (2.2.7 - PA review; 2.2.8/9/10 - SAR submit/update/view)
    {
      id: 'vessel-visit-notifications',
      labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS',
      roles: ['Admin', 'PortAuthority', 'ShippingAgentRepresentative'],
      children: [
        // Both PA and SAR can view lists (admin too)
        { id: 'vessel-visit-notifications.list', labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS_LIST', route: '/vessel-visit-notifications', roles: ['Admin', 'PortAuthority', 'ShippingAgentRepresentative'] },
        // View by representative - SAR + Admin
        { id: 'vessel-visit-notifications.byRepresentative', labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS_BY_REPRESENTATIVE', route: '/vessel-visit-notifications/representatives', roles: ['Admin', 'ShippingAgentRepresentative'] },
        // Review/publish decisions - PA + Admin
        { id: 'vessel-visit-notifications.review', labelKey: 'MENU.REVIEW_VESSEL_VISIT_NOTIFICATION', route: '/vessel-visit-notifications/review', roles: ['Admin', 'PortAuthority'] },
        // Submit new VVN - SAR + Admin
        { id: 'vessel-visits-notification.submit', labelKey: 'MENU.SUBMIT_VESSEL_VISIT_NOTIFICATION', route: '/vessel-visit-notifications/submit', roles: ['Admin', 'ShippingAgentRepresentative'] },
        // Update existing VVN - SAR + Admin
        { id: 'vessel-visits-notification.update', labelKey: 'MENU.UPDATE_VESSEL_VISIT_NOTIFICATION', route: '/vessel-visit-notifications', roles: ['Admin', 'ShippingAgentRepresentative'] }
      ]
    },

    // Physical Resources (2.2.12) - Logistics Operator; Admin also allowed
    {
      id: 'physical-resources',
      labelKey: 'MENU.PHYSICAL_RESOURCES',
      route: '/physical-resources',
      roles: ['Admin', 'LogisticsOperator'],
      children: [
        { id: 'physical-resources.list', labelKey: 'MENU.PHYSICAL_RESOURCES_LIST', route: '/physical-resources', roles: ['Admin', 'LogisticsOperator'] },
        { id: 'physical-resources.add', labelKey: 'MENU.ADD_PHYSICAL_RESOURCE', route: '/physical-resources/register', roles: ['Admin', 'LogisticsOperator'] },
        // Removed intermediate 'update' and 'deactivate' menu entries to avoid extra navigation steps.
      ]
    },

    // 3D Modules - neutral, make it available broadly
    {
      id: '3d-modules',
      labelKey: 'MENU.3D_MODULES',
      roles: ['Admin', 'PortAuthority', 'LogisticsOperator'],
      children: [
        { id: '3d-modules.cube', labelKey: 'MENU.CUBE_MODULE', route: '/cube', roles: ['Admin',  'PortAuthority', 'LogisticsOperator'] }
      ]
    },

    // Admin: Create/List users - admin only
    {
      id: 'admin',
      labelKey: 'MENU.ADMIN',
      roles: ['Admin'],
      children: [
        { id: 'admin.create-user', labelKey: 'MENU.CREATE_USER', route: '/admin/create-user', roles: ['Admin'] },
        { id: 'admin.list-users', labelKey: 'MENU.LIST_USERS', route: '/admin', roles: ['Admin' ] }
      ]
    }
  ]);

  // keep getter public and typed (used by other code)
  // getAll removed because it was unused; access via filteredForRole or the menu signal when needed.

  /**
   * Returns a computed menu filtered for `role`.
   * Accepts either a Role value, a string (any casing) or a function returning Role|string;
   * when a function is passed the returned computed will update reactively.
   */
  filteredForRole(role: Role | string | (() => Role | string)) {
    // simple token to compare roles case/separator-insensitively
    const tok = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');

    return computed(() => {
      const r = typeof role === 'function' ? (role as () => Role | string)() : role;
      const rTok = tok(r);

      // recursive filter to support arbitrary submenu depth
      const filterItem = (item: MenuItem): MenuItem | undefined => {
        // if item has children, filter them recursively
        const children = item.children?.map(filterItem).filter((c): c is MenuItem => !!c) ?? [];

        // include item if its roles include r (case-insensitive) or any child remains
        const allowed = item.roles.some(rr => tok(rr) === rTok);
        if (allowed || children.length > 0) {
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
