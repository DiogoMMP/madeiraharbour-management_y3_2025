import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';
import {LanguageSwitcherComponent} from './language-switcher/language-switcher.component';
import {TranslationService} from '../../services/translation/translation.service';
import { NotificationService } from '../../services/notification/notification.service';

/**
 * Header component displaying the application header with user info and logout functionality.
 */
@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, LanguageSwitcherComponent],
  templateUrl: 'header.component.html',
  styleUrls: ['header.component.css'],
  host: { class: 'layout-header' }
})

/**
 * Header component class.
 */
export class HeaderComponent {
  private auth = inject(AuthService);
  user = this.auth.user;

  private router = inject(Router);

  // Inject router to read current url for return navigation
  private currentRouter = inject(Router);

  /**
   * Translation service instance.
   */
  t = inject(TranslationService);

  // Notification service
  notif = inject(NotificationService);

  /**
   * Logs out the current user and navigates to the home page.
   */
  logout() {
    // call logout if available
    if (typeof this.auth.logout === 'function') {
      this.auth.logout();
    } else {
      // fallback: clear user signal
      this.user.set(null);
    }

    // show confirmation notification
    try {
      const msg = this.t.translate('HEADER.LOGOUT_SUCCESS');
      this.notif.success(msg);
    } catch (e) {
      // fallback message
      this.notif.success('Logged out');
    }

    this.router.navigate(['/']);
  }

  // Navigate to profile and include the current URL as returnUrl state so Profile can return
  goToProfile(ev: Event) {
    ev.preventDefault();
    const returnUrl = this.currentRouter.url || '/';
    this.router.navigate(['/profile'], { state: { returnUrl } });
  }
}
