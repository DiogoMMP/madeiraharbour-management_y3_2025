import { Routes } from '@angular/router';

/**
 * Routes for the docks feature module.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./list/docks-list.component').then(m => m.DocksListComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./register/docks-register.component').then(m => m.DocksRegisterComponent)
  },
  // redirect bare 'update' to list to avoid intermediate pages
  {
    path: 'update', redirectTo: '', pathMatch: 'full'
  },
  {
    path: 'update/:id',
    loadComponent: () => import('./update/docks-update.component').then(m => m.DocksUpdateComponent)
  }
];
