import { Routes } from '@angular/router';
import { Cube } from './cube';

/**
 * Routes for the Cube 3D module.
 */
export const routes: Routes = [

  // Redirect to the cube component on app load
  { path: '', loadComponent: () => import('./cube').then(m => m.Cube) },

  // Route for the cube component
  { path: 'cube', loadComponent: () => import('./cube').then(m => m.Cube) },
];

