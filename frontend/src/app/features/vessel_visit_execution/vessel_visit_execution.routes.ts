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
  },

  // redirect bare 'update-berth' to list to avoid intermediate pages
  {
    path: 'update-berth', redirectTo: '', pathMatch: 'full'
  },
  {
    path: 'update-berth/:id',
    loadComponent: () => import('./components/update-berth/vessel_visit_execution-update-berth.component').then(m => m.VesselVisitExecutionUpdateBerthComponent)
  },
  {
    path: 'update-operations/:id',
    loadComponent: () => import('./components/update-operations/vessel_visit_execution-update-operations.component').then(m => m.VesselVisitExecutionUpdateOperationsComponent),
    data: { allowedRoles: ['LogisticsOperator', 'Admin'] }
  }
];

