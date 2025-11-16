import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/scene/scene.component').then(m => m.SceneComponent)
  }
];
