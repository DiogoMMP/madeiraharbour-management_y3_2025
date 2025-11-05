import { Routes } from '@angular/router';

/**
 * Routes for the vessels feature module.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./list/vessels-list.component').then(m => m.VesselsListComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./register/vessels-register.component').then(m => m.VesselsRegisterComponent)
  },
  // redirect bare 'update' to list to avoid intermediate pages
  {
    path: 'update', redirectTo: '', pathMatch: 'full'
  },
  {
    path: 'update/:id',
    loadComponent: () => import('./update/vessels-update.component').then(m => m.VesselsUpdateComponent)
  }
];
