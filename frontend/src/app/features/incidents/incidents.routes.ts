import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/list/incidents-list.component').then(m => m.IncidentsListComponent)
  },
  {
    path: 'create',
    loadComponent: () => import('./components/create/incidents-create.component').then(m => m.IncidentsCreateComponent)
  },
  {
    path: 'update',
    redirectTo: '',
    pathMatch: 'full'
  },
  {
    path: 'update/:id',
    loadComponent: () => import('./components/update/incidents-update.component').then(m => m.IncidentsUpdateComponent)
  }
];

