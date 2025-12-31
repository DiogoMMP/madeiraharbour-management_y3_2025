import { Routes } from '@angular/router';
import { ComplementaryTasksListComponent } from './components/list/complementary-tasks-list.component';
import { ComplementaryTaskRegisterComponent } from './components/register/complementary-task-register.component';
import { ComplementaryTaskUpdateComponent } from './components/update/complementary-task-update.component';

export const complementaryTasksRoutes: Routes = [
  {
    path: '',
    component: ComplementaryTasksListComponent
  },
  {
    path: 'create',
    component: ComplementaryTaskRegisterComponent
  },
  {
    path: 'edit/:id',
    component: ComplementaryTaskUpdateComponent
  }
];

