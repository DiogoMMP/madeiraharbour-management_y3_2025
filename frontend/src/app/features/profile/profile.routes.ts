import { Routes } from '@angular/router';
import {ProfileUpdateComponent} from './update/profile-update.component';

/**
 * Routes for the profile feature module.
 */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./profile/profile.component').then(m => m.ProfileComponent)
  },


  { path: 'update', redirectTo: '', pathMatch: 'full' },
  { path: 'update/:id', component: ProfileUpdateComponent }


];
