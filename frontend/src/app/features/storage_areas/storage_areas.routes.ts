import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'list',
    loadComponent: () => import('./list/storage_areas-list.component').then(m => m.StorageAreasListComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./register/storage_areas-register.component').then(m => m.StorageAreasRegisterComponent)
  },
  {
    path: 'update/:storageId',
    loadComponent: () => import('./update/storage_areas-update.component').then(m => m.StorageAreasUpdateComponent)
  },
];
