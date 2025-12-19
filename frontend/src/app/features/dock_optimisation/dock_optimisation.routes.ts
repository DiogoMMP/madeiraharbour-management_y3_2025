import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/dock_optimisation.component')
      .then(m => m.DockOptimisationComponent)
  }
];
