import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import {LanguageSwitcherComponent} from './language-switcher.component';
import {TranslationService} from '../../services/translation.service';

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, NgOptimizedImage, LanguageSwitcherComponent],
  templateUrl: 'header.component.html',
  styleUrls: ['header.component.css'],
  host: { class: 'layout-header' }
})
export class HeaderComponent {
  private auth = inject(AuthService);
  user = this.auth.user;

  private router = inject(Router);

  // translation helper (use inject() directly)
  t = inject(TranslationService);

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
