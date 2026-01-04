import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {Router, RouterLink} from '@angular/router';
import { UsersService } from '../../../services/user/users.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { FormsModule } from '@angular/forms';

/**
 * Admin Create User Component
 *
 * Allows an admin to create a new user by providing a name and email.
 */
@Component({
  selector: 'app-admin-create-user',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin_create_user.component.html',
  styleUrls: ['./admin_create_user.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})

/**
 * AdminCreateUserComponent
 *
 * Component for creating a new user in the admin interface.
 */
export class AdminCreateUserComponent {
  private users = inject(UsersService);
  private notifier = inject(NotificationService);
  public t = inject(TranslationService);
  private router = inject(Router);

  name = '';
  email = '';

  /**
   * Submit the form to create a new user.
   */
  async submit() {
    if (!this.name || !this.email) {
      this.notifier.error(this.t.translate('COMMON.REQUIRED_FIELD'));
      return;
    }

    // normalize inputs
    const name = this.name.trim();
    const email = this.email.trim().toLowerCase();

    // no restriction on spaces: multi-word names allowed

    try {
      await this.users.createUser({ name, email }).toPromise();
      this.notifier.success(this.t.translate('ADMIN_CREATE_USER.CREATED'));
      void this.router.navigateByUrl('/home');
    } catch (err: any) {
      console.error('Create user failed', err);

      // Map backend responses to localized messages for user creation
      const body = err?.error;
      let msgKey = 'ADMIN_CREATE_USER.FAILED';

      // Prefer structured messages / known conflict messages
      const rawText = (typeof body === 'string') ? body : (body?.Message ?? (Array.isArray(body?.Errors) ? (body.Errors as any[]).join(' | ') : (Array.isArray(body?.errors) ? (body.errors as any[]).join(' | ') : null)));

      // Conflict on email
      if (err?.status === 409 && /email/i.test(String(rawText))) {
        msgKey = 'ADMIN_CREATE_USER.EMAIL_EXISTS';
      }
      // Conflict on user id
      else if (err?.status === 409 && /(user id|userId|user id already)/i.test(String(rawText))) {
        msgKey = 'ADMIN_CREATE_USER.USERID_EXISTS';
      }
      // Conflict on external auth id
      else if (err?.status === 409 && /(external auth id|external auth)/i.test(String(rawText))) {
        msgKey = 'ADMIN_CREATE_USER.EXTERNAL_AUTH_EXISTS';
      }
      // Missing required email
      else if (err?.status === 400 && /email is required|Missing required fields|Email is required/i.test(String(rawText))) {
        msgKey = 'ADMIN_CREATE_USER.EMAIL_REQUIRED';
      }
      // Invalid email format (backend might return validation text)
      else if (/invalid.*email/i.test(String(rawText))) {
        msgKey = 'ADMIN_CREATE_USER.INVALID_EMAIL';
      }

      const translated = this.t.translate(msgKey);
      const fallback = (typeof rawText === 'string' && rawText.length > 0) ? String(rawText) : this.t.translate('ADMIN_CREATE_USER.FAILED');
      this.notifier.error(translated ?? fallback);
    }
  }
}
