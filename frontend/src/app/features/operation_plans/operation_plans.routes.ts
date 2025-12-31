import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/generate/single-crane/operation_plans-generate-single-crane.component')
      .then(m => m.OperationPlansGenerateSingleCraneComponent)
  },
  {
    path: 'list',
    loadComponent: () => import('./components/list/operation_plans-list.component')
      .then(m => m.OperationPlansListComponent)
  },
  {
    path: 'generate',
    loadComponent: () => import('./components/generate/generate-menu/operation_plans-generate-menu.component')
      .then(m => m.OperationPlansGenerateMenuComponent)
  },
  {
    path: 'single-crane',
    loadComponent: () => import('./components/generate/single-crane/operation_plans-generate-single-crane.component')
      .then(m => m.OperationPlansGenerateSingleCraneComponent)
  },
  {
    path: 'multi-crane',
    loadComponent: () => import('./components/generate/multi-crane/operation_plans-generate-multi-crane.component')
      .then(m => m.OperationPlansGenerateMultiCraneComponent)
  },
  {
    path: 'adaptive-schedule',
    loadComponent: () => import('./components/generate/adaptive/operation_plans-generate-adaptive.component')
      .then(m => m.OperationPlansGenerateAdaptiveComponent)
  },
  {
    path: 'automatic-schedule',
    loadComponent: () => import('./components/generate/automatic/operation_plans-generate-automatic.component')
      .then(m => m.OperationPlansGenerateAutomaticComponent)
  },
  {
    path: 'missing-plans',
    loadComponent: () => import('./components/missing_plans/missing-plans.component')
      .then(m => m.MissingPlansComponent)
  }
];


