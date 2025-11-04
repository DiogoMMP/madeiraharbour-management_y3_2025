import { Routes } from '@angular/router';
import {AppLayoutComponent} from './layout/app-layout.component';

export const routes: Routes = [
  {
    path: '',
    component: AppLayoutComponent,
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', loadChildren: () => import('./features/home/home.component').then(m => m.routes) },
      { path: 'login', loadChildren: () => import('./features/auth/auth.component').then(m => m.routes) },
      { path: 'storage-areas', loadChildren: () => import('./features/storage_areas/storage_areas.routes').then(m => m.routes) },
      { path: 'physical-resources', loadChildren: () => import('./features/physical_resources/physical_resources.routes').then(m => m.routes) }
    ]
  },
  { path: '**', redirectTo: '' }
];
