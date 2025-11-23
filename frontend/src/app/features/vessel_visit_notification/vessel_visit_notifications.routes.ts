import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },

  // new list route (replaces representatives/:id/notifications)
  { path: 'list', loadComponent: () => import('./list_rep_notificacions/vessel_visit_notifications-list-representative.component').then(m => m.VesselVisitNotificationsListRepresentativeComponent) },

  // legacy entry points kept for backward compatibility
  { path: 'representatives', redirectTo: 'list', pathMatch: 'full' },
  { path: 'representatives/:id/notifications', redirectTo: 'list', pathMatch: 'full' },

  // submit a new Vessel Visit Notification
  { path: 'submit', loadComponent: () => import('./submit/vessel_visit_notifications-submit.component').then(m => m.VesselVisitNotificationsSubmitComponent) },

  // review pending submitted VVNs (Port Authority Officer)
  { path: 'review', loadComponent: () => import('./review/vessel_visit_notifications-review.component').then(m => m.VesselVisitNotificationsReviewComponent) },

  // redirect bare 'update' to list to avoid intermediate pages
  { path: 'update', redirectTo: 'list', pathMatch: 'full' },
  { path: 'update/:id', loadComponent: () => import('./update/vessel_visit_notifications.update.component').then(m => m.VesselVisitNotificationsUpdateComponent) }

];
