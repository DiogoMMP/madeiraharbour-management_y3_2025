import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  { path: 'representatives', loadComponent: () => import('./list_rep_notificacions/vessel_visit_notifications-representatives.component').then(m => m.VesselVisitNotificationsRepresentativesComponent) },

  // route for representative notifications: /vessel-visit-notifications/representatives/:id/notifications
  { path: 'representatives/:id/notifications', loadComponent: () => import('./list_rep_notificacions/vessel_visit_notifications-list-representative.component').then(m => m.VesselVisitNotificationsListRepresentativeComponent) },

  // submit a new Vessel Visit Notification
  { path: 'submit', loadComponent: () => import('./submit/vessel_visit_notifications-submit.component').then(m => m.VesselVisitNotificationsSubmitComponent) },

  // review pending submitted VVNs (Port Authority Officer)
  { path: 'review', loadComponent: () => import('./review/vessel_visit_notifications-review.component').then(m => m.VesselVisitNotificationsReviewComponent) },

  // redirect bare 'update' to list to avoid intermediate pages
  { path: 'update', redirectTo: '', pathMatch: 'full' },
  { path: 'update/:id', loadComponent: () => import('./update/vessel_visit_notifications.update.component').then(m => m.VesselVisitNotificationsUpdateComponent) }

];
