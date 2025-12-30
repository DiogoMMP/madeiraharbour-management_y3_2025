import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  {
    path: 'list',
    loadComponent: () => import('./components/list/vessel_visit_execution-list.component').then(m => m.VesselVisitExecutionListComponent),
    data: { allowedRoles: ['Admin', 'LogisticsOperator'] }
  },
  {
    path: 'create',
    loadComponent: () => import('./components/create/vessel_visit_execution-create.component').then(m => m.VesselVisitExecutionCreateComponent),
    data: { allowedRoles: ['Admin', 'LogisticsOperator'] }
  }
];

