import { Routes } from '@angular/router';
import { PrivacyPolicyComponent } from './privacy-policy.component';

/**
 * Privacy Policy routes - accessible to all users (no authentication required)
 */
export const routes: Routes = [
  {
    path: '',
    component: PrivacyPolicyComponent
  }
];
