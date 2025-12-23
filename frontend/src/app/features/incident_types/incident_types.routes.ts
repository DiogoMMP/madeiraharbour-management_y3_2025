import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/list/incident_types-list.component').then(m => m.IncidentTypesListComponent)
  },
  {
    path: 'create',
    loadComponent: () => import('./components/create/incident_types-create.component').then(m => m.IncidentTypesCreateComponent)
  },
  // redirect bare 'update' to list to avoid intermediate pages
  { path: 'update', redirectTo: '', pathMatch: 'full' },
  {
    path: 'update/:id',
    loadComponent: () => import('./components/update/incident_types-update.component').then(m => m.IncidentTypesUpdateComponent)
  }
];
