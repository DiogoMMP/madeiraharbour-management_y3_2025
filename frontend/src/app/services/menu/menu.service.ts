import {Injectable, signal, computed, inject} from '@angular/core';
import {Role} from '../auth/auth.service';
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
    {
      id: 'home',
      labelKey: 'Home',
      route: '/home',
      roles: ['Admin', 'LogisticsOperator', 'PortAuthority', 'ShippingAgentRepresentative', 'Guest']
    },

    // Vessels
    {
      id: 'vessels',
      labelKey: 'MENU.VESSELS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        {id: 'vessels.list', labelKey: 'MENU.VESSELS_LIST', route: '/vessels', roles: ['Admin', 'PortAuthority']},
        {id: 'vessels.add', labelKey: 'MENU.ADD_VESSEL', route: '/vessels/register', roles: ['Admin', 'PortAuthority']}
      ]
    },

    // Docks
    {
      id: 'docks',
      labelKey: 'MENU.DOCKS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        {id: 'docks.list', labelKey: 'MENU.DOCKS_LIST', route: '/docks', roles: ['Admin', 'PortAuthority']},
        {id: 'docks.add', labelKey: 'MENU.ADD_DOCK', route: '/docks/register', roles: ['Admin', 'PortAuthority']}
      ]
    },

    // Storage Areas
    {
      id: 'storage-areas',
      labelKey: 'MENU.STORAGE_AREAS',
      roles: ['Admin', 'PortAuthority'],
      children: [
        {
          id: 'storage-areas.list',
          labelKey: 'MENU.STORAGE_AREAS_LIST',
          route: '/storage-areas',
          roles: ['Admin', 'PortAuthority']
        },
        {
          id: 'storage-areas.add',
          labelKey: 'MENU.ADD_STORAGE_AREA',
          route: '/storage-areas/register',
          roles: ['Admin', 'PortAuthority']
        },
      ]
    },

    // Vessel Visits Notifications
    {
      id: 'vessel-visit-notifications',
      labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS',
      roles: ['Admin', 'PortAuthority', 'ShippingAgentRepresentative'],
      children: [
        {
          id: 'vessel-visit-notifications.byRepresentative',
          labelKey: 'MENU.VESSEL_VISIT_NOTIFICATIONS_LIST',
          route: '/vessel-visit-notifications/representatives',
          roles: ['Admin', 'ShippingAgentRepresentative']
        },
        {
          id: 'vessel-visit-notifications.review',
          labelKey: 'MENU.REVIEW_VESSEL_VISIT_NOTIFICATION',
          route: '/vessel-visit-notifications/review',
          roles: ['Admin', 'PortAuthority']
        },
        {
          id: 'vessel-visits-notification.submit',
          labelKey: 'MENU.SUBMIT_VESSEL_VISIT_NOTIFICATION',
          route: '/vessel-visit-notifications/submit',
          roles: ['Admin', 'ShippingAgentRepresentative']
        }
      ]
    },

    // Vessel Visit Executions
    {
      id: 'vessel-visit-executions',
      labelKey: 'MENU.VESSEL_VISIT_EXECUTIONS',
      roles: ['Admin', 'LogisticsOperator'],
      children: [
        {
          id: 'vessel-visit-executions.list',
          labelKey: 'MENU.VESSEL_VISIT_EXECUTIONS_LIST',
          route: '/vessel-visit-executions',
          roles: ['Admin', 'LogisticsOperator']
        },
        {
          id: 'vessel-visit-executions.create',
          labelKey: 'MENU.CREATE_VESSEL_VISIT_EXECUTION',
          route: '/vessel-visit-executions/create',
          roles: ['Admin', 'LogisticsOperator']
        }
      ]
    },

    // Dock Optimisation
    {
      id: 'dock_optimisation',
      labelKey: 'MENU.DOCK_OPTIMISATION',
      route: '/dock-optimisation',
      roles: ['Admin', 'PortAuthority']
    },

    // Operation Plans
    {
      id: 'operation_plans',
      labelKey: 'MENU.OPERATION_PLAN',
      route: '/operation_plans',
      roles: ['Admin', 'LogisticsOperator'],
      children: [
        {
          id: 'operation_plans.list',
          labelKey: 'MENU.OPERATION_PLAN_LIST',
          route: '/operation-plans',
          roles: ['Admin', 'LogisticsOperator']
        },
        {
          id: 'operation_plans.generate',
          labelKey: 'MENU.OPERATION_PLAN_GENERATE',
          route: '/operation-plans/generate',
          roles: ['Admin', 'LogisticsOperator']
        }
      ]
    },

    // Complementary Tasks
    {
      id: 'complementary-tasks',
      labelKey: 'MENU.COMPLEMENTARY_TASKS',
      route: '/complementary-tasks',
      roles: ['Admin', 'LogisticsOperator'],
      children: [
        {
          id: 'complementary-tasks.list',
          labelKey: 'MENU.COMPLEMENTARY_TASKS_LIST',
          route: '/complementary-tasks',
          roles: ['Admin', 'LogisticsOperator']
        },
        {
          id: 'complementary-tasks.add',
          labelKey: 'MENU.ADD_COMPLEMENTARY_TASK',
          route: '/complementary-tasks/create',
          roles: ['Admin', 'LogisticsOperator']
        }
      ]
    },

    // Incident Types (only List and Create accessible via menu)
    {
      id: 'incident-types',
      labelKey: 'MENU.INCIDENT_TYPES',
      route: '/incident-types',
      roles: ['Admin', 'PortAuthority'],
      children: [
        { id: 'incident-types.list', labelKey: 'MENU.INCIDENT_TYPES_LIST', route: '/incident-types', roles: ['Admin', 'PortAuthority'] },
        { id: 'incident-types.add', labelKey: 'MENU.ADD_INCIDENT_TYPE', route: '/incident-types/create', roles: ['Admin', 'PortAuthority'] }
      ]
    },

    // Incidents
    {
      id: 'incidents',
      labelKey: 'MENU.INCIDENTS',
      route: '/incidents',
      roles: ['Admin', 'LogisticsOperator'],
      children: [
        { id: 'incidents.list', labelKey: 'MENU.INCIDENTS_LIST', route: '/incidents', roles: ['Admin', 'LogisticsOperator'] },
        { id: 'incidents.create', labelKey: 'MENU.CREATE_INCIDENT', route: '/incidents/create', roles: ['Admin', 'LogisticsOperator'] }
      ]
    },

    // Physical Resources
    {
      id: 'physical-resources',
      labelKey: 'MENU.PHYSICAL_RESOURCES',
      route: '/physical-resources',
      roles: ['Admin', 'LogisticsOperator'],
      children: [
        {
          id: 'physical-resources.list',
          labelKey: 'MENU.PHYSICAL_RESOURCES_LIST',
          route: '/physical-resources',
          roles: ['Admin', 'LogisticsOperator']
        },
        {
          id: 'physical-resources.add',
          labelKey: 'MENU.ADD_PHYSICAL_RESOURCE',
          route: '/physical-resources/register',
          roles: ['Admin', 'LogisticsOperator']
        },
      ]
    },

    // Shared Folder
    {
      id: 'shared-folder',
      labelKey: 'MENU.SHARED_FOLDER',
      route: '/shared-folder',
      roles: ['Admin', 'PortAuthority', 'LogisticsOperator', 'ShippingAgentRepresentative']
    },

    // 3D Visualization
    {
      id: 'port-3d',
      labelKey: 'MENU.PORT_VISUALIZATION',
      roles: ['Admin', 'LogisticsOperator', 'PortAuthority', 'ShippingAgentRepresentative'],
      route: '/port-3d'
    },

    // Admin
    {
      id: 'admin',
      labelKey: 'MENU.ADMIN',
      roles: ['Admin'],
      children: [
        {id: 'admin.create-user', labelKey: 'MENU.CREATE_USER', route: '/admin/create-user', roles: ['Admin']},
        {id: 'admin.list-users', labelKey: 'MENU.LIST_USERS', route: '/admin', roles: ['Admin']},
        {id: 'admin.access-log', labelKey: 'MENU.ACCESS_LOG', route: '/admin/access-log', roles: ['Admin']}
      ]
    }
  ]);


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
          return children.length > 0 ? {...item, children} : {...item, children: undefined};
        }

        return undefined;
      };

      // filter items and their children by role
      return this.all().map(filterItem).filter((it): it is MenuItem => !!it);
    });
  }
}
