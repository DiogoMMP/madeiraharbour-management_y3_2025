import { Routes } from '@angular/router';

export const routes: Routes = [
  // default landing for /admin
  { path: '', loadComponent: () => import('./admin-list-users/admin-list-users.component').then(m => m.AdminListUsersComponent) },
  // explicit route matching the menu's '/admin/create-user'
  { path: 'create-user', loadComponent: () => import('./admin_create_user/admin_create_user.component').then(m => m.AdminCreateUserComponent) },
  // redirect bare 'add-roles' to list to avoid intermediate pages
  { path: 'add-roles', redirectTo: '', pathMatch: 'full' },
  // route with userId parameter (like storage areas update/:storageId)
  { path: 'add-roles/:id', loadComponent: () => import('./admin_add_roles/admin-add-roles.component').then(m => m.AdminAddRolesComponent) },
  // new admin access log route (Admin only; parent already guarded in app.routes)
  { path: 'access-log', loadComponent: () => import('./admin_access_log/admin-access-log-list.component').then(m => m.AdminAccessLogListComponent) },
];
