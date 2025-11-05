import { Routes } from '@angular/router';
import { PhysicalResourcesListComponent } from './list/physical_resources-list.component';
import { PhysicalResourcesRegisterComponent } from './register/physical_resources-register.component';
import { PhysicalResourcesDeactivateComponent } from './deactivate/physical_resources-deactivate.component';
import { PhysicalResourcesUpdateComponent } from './update/physical_resources-update.component';

export const routes: Routes = [
  { path: '', component: PhysicalResourcesListComponent },

  { path: 'register', component: PhysicalResourcesRegisterComponent },

  // redirect bare 'update' to list to avoid intermediate pages
  { path: 'update', redirectTo: '', pathMatch: 'full' },
  { path: 'update/:id', component: PhysicalResourcesUpdateComponent },

  // redirect bare 'deactivate' to list to avoid intermediate pages
  { path: 'deactivate', redirectTo: '', pathMatch: 'full' },
  { path: 'deactivate/:id', component: PhysicalResourcesDeactivateComponent }
];
