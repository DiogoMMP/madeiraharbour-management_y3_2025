import { Routes } from '@angular/router';
import { AdminCreateUserComponent } from './admin_create_user.component';

// Expose both '/admin' (default) and '/admin/create-user' so menu links match.
export const routes: Routes = [
  // default landing for /admin
  { path: '', component: AdminCreateUserComponent },
  // explicit route matching the menu's '/admin/create-user'
  { path: 'create-user', component: AdminCreateUserComponent }
];
