import { Routes } from '@angular/router';
import { ComplementaryTasksListComponent } from './components/list/complementary-tasks-list.component';
import { ComplementaryTaskRegisterComponent } from './components/register/complementary-task-register.component';
import { ComplementaryTaskUpdateComponent } from './components/update/complementary-task-update.component';

export const complementaryTasksRoutes: Routes = [
  {
    path: '',
    redirectTo: 'records',
    pathMatch: 'full'
  },
  {
    path: 'records',
    component: ComplementaryTasksListComponent
  },
  {
    path: 'records/create',
    component: ComplementaryTaskRegisterComponent
  },
  {
    path: 'records/edit/:id',
    component: ComplementaryTaskUpdateComponent
  },
  // Direct route for convenience (redirects to records/create)
  {
    path: 'create',
    redirectTo: 'records/create',
    pathMatch: 'full'
  },
  {
    path: 'categories',
    loadComponent: () => import('./components/categories/list/categories-list.component').then(m => m.CategoriesListComponent)
  },
  {
    path: 'categories/create',
    loadComponent: () => import('./components/categories/create/categories-create.component').then(m => m.CategoriesCreateComponent)
  },
  {
    path: 'categories/edit/:id',
    loadComponent: () => import('./components/categories/edit/categories-edit.component').then(m => m.CategoriesEditComponent)
  }
];

