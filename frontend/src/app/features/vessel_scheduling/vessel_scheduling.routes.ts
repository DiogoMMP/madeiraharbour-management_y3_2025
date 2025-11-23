import { Routes } from '@angular/router';
import { VesselSchedulingSingleCraneComponent } from './single-crane/vessel_scheduling-single-crane.component';

export const routes: Routes = [
  {
    path: '',
    component: VesselSchedulingSingleCraneComponent
  },

  {
    path: 'single-crane',
    loadComponent: () => import('./single-crane/vessel_scheduling-single-crane.component').then(m => m.VesselSchedulingSingleCraneComponent)
  },

  {
    path: 'multi-crane',
    loadComponent: () => import('./multi-crane/vessel_scheduling-multi-crane.component').then(m => m.VesselSchedulingMultiCraneComponent)
  }

];
