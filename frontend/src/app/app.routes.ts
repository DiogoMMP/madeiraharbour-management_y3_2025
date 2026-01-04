import { Routes } from '@angular/router';
import {AppLayoutComponent} from './layout/app-layout.component';
import { RoleGuard } from './guards/role.guard';
import { NoLoginGuard } from './guards/no-login.guard';

/**
 * Application routes configuration.
 * Defines the main layout and lazy-loaded feature modules.
 */
export const routes: Routes = [
  // Make the login route available at top-level so it is reachable even when RoleGuard
  // protects the children of AppLayout. The header's login link uses `/login`.
  {
    path: 'login',
    component: AppLayoutComponent,
    canActivate: [NoLoginGuard],
    loadChildren: () => import('./features/auth/auth.component').then(m => m.routes)
  },
  // Activation page (public, no guards)
  {
    path: 'activation',
    loadComponent: () => import('./features/activation/activation.component').then(m => m.ActivationComponent)
  },
  {
    path: '',
    component: AppLayoutComponent,
    canActivateChild: [RoleGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', loadChildren: () => import('./features/home/home.component').then(m => m.routes), data: { allowedRoles: ['Admin','Guest','PortAuthority','LogisticsOperator','ShippingAgentRepresentative'] } },

      { path: 'profile', loadChildren: () => import('./features/profile/profile.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority','LogisticsOperator','ShippingAgentRepresentative'] } },

      // Privacy Policy page
      {
        path: 'privacy-policy',
        loadChildren: () => import('./features/privacy-policy/privacy-policy.component').then(m => m.routes), data: { allowedRoles: ['Admin','Guest','PortAuthority','LogisticsOperator','ShippingAgentRepresentative'] }
      },

      // Additional feature routes can be added here
      { path: 'docks', loadChildren: () => import('./features/docks/docks.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority'] } },
      { path: 'vessels', loadChildren: () => import('./features/vessels/vessels.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority'] } },
      { path: 'storage-areas', loadChildren: () => import('./features/storage_areas/storage_areas.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority'] } },
      { path: 'physical-resources', loadChildren: () => import('./features/physical_resources/physical_resources.routes').then(m => m.routes), data: { allowedRoles: ['Admin','LogisticsOperator'] }},
      { path: 'vessel-visit-notifications', loadChildren: () => import('./features/vessel_visit_notification/vessel_visit_notifications.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority','ShippingAgentRepresentative'] } },
      { path: 'vessel-visit-executions', loadChildren: () => import('./features/vessel_visit_execution/vessel_visit_execution.routes').then(m => m.routes), data: { allowedRoles: ['Admin','LogisticsOperator'] } },

      { path: 'port-3d', loadChildren: () => import('./features/3d_visualization/scene.routes').then(m => m.routes) },

      // Dock optimisation
      { path: 'dock-optimisation', loadChildren: () => import('./features/dock_optimisation/dock_optimisation.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority'] } },

      // Operation plans
      { path: 'operation-plans', loadChildren: () => import('./features/operation_plans/operation_plans.routes').then(m => m.routes), data: { allowedRoles: ['Admin','LogisticsOperator'] } },

      // Complementary tasks
      { path: 'complementary-tasks', loadChildren: () => import('./features/complementary_tasks/complementary_tasks.routes').then(m => m.complementaryTasksRoutes), data: { allowedRoles: ['Admin','LogisticsOperator'] } },

      // Incident types management
      { path: 'incident-types', loadChildren: () => import('./features/incident_types/incident_types.routes').then(m => m.routes), data: { allowedRoles: ['Admin','PortAuthority'] } },

      // Incidents management
      { path: 'incidents', loadChildren: () => import('./features/incidents/incidents.routes').then(m => m.routes), data: { allowedRoles: ['Admin','LogisticsOperator'] } },

      // Admin user creation (lazy-loaded feature)
      { path: 'admin', loadChildren: () => import('./features/admin/admin.routes').then(m => m.routes), data: { allowedRoles: ['Admin'] } },

      // Not authorized route (accessible without matching other feature routes)
      { path: 'not-authorized', loadChildren: () => import('./features/not_authorized/not_authorized.component').then(m => m.routes) },
      { path: 'shared-folder', loadComponent: () => import('./features/shared-folder/shared-folder.component').then(m => m.SharedFolderComponent), data: { allowedRoles: ['Admin','PortAuthority','LogisticsOperator','ShippingAgentRepresentative'] } },
      { path: '**', loadChildren: () => import('./features/not_found/not_found.component').then(m => m.routes) }
    ]
  }

];
