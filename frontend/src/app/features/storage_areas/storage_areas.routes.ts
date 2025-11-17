import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./list/storage_areas-list.component').then(m => m.StorageAreasListComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./register/storage_areas-register.component').then(m => m.StorageAreasRegisterComponent)
  },
  // redirect bare 'update' to list to avoid intermediate pages
  {
    path: 'update', redirectTo: '', pathMatch: 'full'
  },
  {
    path: 'update/:storageId',
    loadComponent: () => import('./update/storage_areas-update.component').then(m => m.StorageAreasUpdateComponent)
  }
];
