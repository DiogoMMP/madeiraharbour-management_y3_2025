import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import {LanguageSwitcherComponent} from './language-switcher.component';
import {TranslationService} from '../../services/translation.service';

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

  /**
   * Translation service instance for localization.
   */
  // translation helper (use inject() directly)
  t = inject(TranslationService);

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
    this.router.navigate(['/']);
  }
}
