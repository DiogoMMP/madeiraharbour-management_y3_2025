import { Component, inject, computed, Signal, effect, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { AuthService, User } from '../../../services/auth/auth.service';
import { UsersService } from '../../../services/user/users.service';
import { ProfileDTO } from '../data/profile.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { jsPDF } from 'jspdf';

/**
 * ProfileComponent displays the user's profile information, including name, email, role, and profile picture.
 * It allows the user to log out and download their profile data as a PDF.
 */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})

/**
 * ProfileComponent class handles user profile display and actions.
 */
export class ProfileComponent {

  /**
   * AuthService is used to access authentication state and user information.
   * @private
   */
  private auth = inject(AuthService);

  /**
   * UsersService is used to fetch user profile data from the backend API.
   * @private
   */
  private usersService = inject(UsersService);

  /**
   * TranslationService is used for translating UI text.
   * @private
   */
  private tService = inject(TranslationService);
  t = this.tService;

  /**
   * NotificationService is used to show user notifications.
   * @private
   */
  private notificationService = inject(NotificationService);

  /**
   * ChangeDetectorRef is used to trigger change detection manually.
   * @private
   */
  private cdr = inject(ChangeDetectorRef);

  /**
   * Router is used for navigation and accessing navigation state.
   * @private
   */
  private router = inject(Router);

  /**
   * Component state variables
   */
  loading = false;
  error: string | null = null;
  profile: ProfileDTO | null = null;
  imageLoadFailed = false;

  /**
   * Return URL for navigation after profile actions.
   * @private
   */
  private returnUrl: string | null = null;

  /**
   * Readonly signal for the current authenticated user.
   */
  user: Signal<User | null> = this.auth.user.asReadonly();

  /**
   * Computed initials derived from the user's name for avatar fallback.
   */
  initials = computed(() => {
    const name = this.profile?.name || this.user()?.name || '';
    const parts = name.trim().split(/\s+/).filter(p => !!p);
    if (!parts.length) return '';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  });

  /**
   * Mapping of user roles to translation keys and CSS classes.
   * @private
   */
  private readonly ROLE_MAP: { [role: string]: { key: string; cls: string } } = {
    'Admin': { key: 'PROFILE.ROLES.ADMIN', cls: 'role-admin' },
    'PortAuthority': { key: 'PROFILE.ROLES.PORT_AUTHORITY', cls: 'role-port-authority' },
    'ShippingAgentRepresentative': { key: 'PROFILE.ROLES.SHIPPING_AGENT_REPRESENTATIVE', cls: 'role-shipping-agent' },
    'LogisticsOperator': { key: 'PROFILE.ROLES.LOGISTICS_OPERATOR', cls: 'role-logistics-operator' }
  };

  /**
   * Computed label for the user's role, translated if possible.
   */
  roleLabel = computed(() => {
    const role = this.profile?.role || this.user()?.role || '';
    const m = this.ROLE_MAP[role];
    if (m) {
      const translated = this.t.translate(m.key);
      return translated || role;
    }
    return role;
  });

  /**
   * Computed CSS class for the user's role for styling purposes.
   */
  roleClass = computed(() => {
    const role = this.profile?.role || this.user()?.role || '';
    const m = this.ROLE_MAP[role];
    return m ? m.cls : '';
  });

  /**
   * Constructor initializes the component, loads the user profile, and reads navigation state.
   */
  constructor() {
    effect(() => {
      const u = this.user();
      if (u) {
        this.loadProfile(u.id);
      }
    });

    // Read navigation state to obtain an optional returnUrl for back navigation
    try {
      const nav = this.router.getCurrentNavigation();
      const state = nav && nav.extras && (nav.extras as any).state;
      this.returnUrl = state && state.returnUrl ? String(state.returnUrl) : null;
    } catch {
      this.returnUrl = null;
    }
  }

  /**
   * Loads the user profile from the backend using the UsersService.
   * @param userId The ID of the user whose profile to load.
   * @private
   */
  private loadProfile(userId: string): void {
    // Set loading state, reset flags, and trigger change detection so the UI shows a loading indicator immediately
    this.loading = true;
    this.error = null;
    this.imageLoadFailed = false;
    this.cdr.detectChanges();

    this.usersService.getUserById(userId).subscribe({
      next: (p: ProfileDTO) => {
        if (p.picture && p.picture.startsWith('http://')) {
          p.picture = p.picture.replace('http://', 'https://');
        }

        this.profile = p;
        this.loading = false;

        // Trigger change detection after profile data is assigned so the view updates
        this.cdr.detectChanges();
      },
      error: () => {
        // Set a localized error message when profile fetch fails and notify the user
        this.error = this.t.translate('ERRORS.FAILED_LOAD') || 'Failed to load profile';
        try {
          this.notificationService.error(this.t.translate('ERRORS.FAILED_LOAD'));
        } catch {
          this.notificationService.error(this.error);
        }
        this.loading = false;

        // Trigger change detection to reflect the error state in the UI
        this.cdr.detectChanges();
      }
    });
  }

  /**
   * Handles profile image load errors by switching to initials display.
   */
  onImageError(): void {
    console.warn('Profile image failed to load. Switching to initials.');
    this.imageLoadFailed = true;
    // Notify the user that the profile image failed to load and the UI will show initials instead
    try { this.notificationService.info(this.t.translate('PROFILE.IMAGE_LOAD_FAILED')); } catch { this.notificationService.info('Failed to load profile image'); }
    // Trigger a view update so the fallback initials are rendered immediately
    this.cdr.detectChanges();
  }

  /**
   * Navigates back to the return URL if specified, otherwise attempts to go back in browser history.
   */
  goBack(): void {
    if (this.returnUrl) {
      this.router.navigateByUrl(this.returnUrl).catch(() => this.router.navigate(['/']));
      return;
    }
    // try history back
    try {
      window.history.back();
    } catch {
      this.router.navigate(['/']);
    }
  }

  /**
   * Logs out the current user and navigates to the home page.
   */
  logout(): void {
    // Call AuthService.logout() if available to clear authentication state
    try {
      if (typeof (this.auth as any).logout === 'function') {
        (this.auth as any).logout();
      }
    } catch {
      // Ignore errors from the logout implementation
    }

    // Show a translated notification indicating logout success (with fallback text)
    const msg = this.t.translate('HEADER.LOGOUT_SUCCESS');
    try {
      this.notificationService.success(msg);
    } catch {
      // Fallback to an info notification if success isn't available
      try { this.notificationService.info(msg); } catch { /* intentionally ignore notification failures */ }
    }

    // Navigate to the application home route
    void this.router.navigate(['/']);
  }

  /**
   * Generate and download a PDF containing the user's profile.
   * Uses jsPDF to create a direct PDF download. When a profile picture exists the method attempts to embed it.
   */
  async dataDownload(): Promise<void> {
    if (!this.profile) {
      const err = this.t.translate('PROFILE.NO_PROFILE_TO_DOWNLOAD');
      try { this.notificationService.error(err); } catch { /* ignore notification errors */ }
      return;
    }

    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const left = 40;
      let y = 50;

      doc.setFontSize(18);
      doc.text(this.t.translate('PROFILE.PROFILE_TITLE'), left, y);
      y += 28;

      doc.setFontSize(12);

      // Try to embed profile picture if present
      if (this.profile.picture) {
        try {
          const dataUrl = await this.fetchImageAsDataURL(this.profile.picture);
          // Reserve space on the right side for the image
          const imgWidth = 90;
          const imgHeight = 90;
          doc.addImage(dataUrl, 'JPEG', 450, 50, imgWidth, imgHeight);
        } catch (e) {
          // ignore image embed failures, continue with text only
        }
      }

      // Write profile fields
      const lines = [
        { label: this.t.translate('PROFILE.NAME'), value: this.profile.name || '' },
        { label: this.t.translate('PROFILE.EMAIL'), value: this.profile.email || '' },
        { label: this.t.translate('PROFILE.ROLE'), value: this.roleLabel() || '' },
      ];

      for (const l of lines) {
        // Use an explicit font name to satisfy TypeScript typings and ensure consistent rendering across platforms
        doc.setFont('Helvetica', 'bold');
        doc.text(`${l.label}:`, left, y);
        doc.setFont('Helvetica', 'normal');
        doc.text(String(l.value), left + 120, y);
        y += 20;
      }

      y += 8;
      doc.setFontSize(10);
      doc.setTextColor('#666666');
      doc.text(this.t.translate('PROFILE.DOWNLOAD_FOOTER'), left, y);

      const filename = `${this.t.translate('PROFILE.PERSONAL_DATA')}-${this.profile.name}.pdf`;
      doc.save(filename);

      try { this.notificationService.success(this.t.translate('PROFILE.DOWNLOAD_PDF_SUCCESS')); } catch { /* ignore */ }
    } catch (err) {
      const msg = this.t.translate('PROFILE.DOWNLOAD_PDF_FAIL');
      try { this.notificationService.error(msg); } catch { /* ignore */ }
    }
  }

  /**
   * Fetches an image from a URL and converts it to a Data URL for embedding in a PDF.
   * @param url The URL of the image to fetch.
   * @private
   */
  private async fetchImageAsDataURL(url: string): Promise<string> {
    const res = await fetch(url, {
      mode: 'cors',
      referrerPolicy: 'no-referrer'
    });

    if (!res.ok) throw new Error('Image fetch failed');
    const blob = await res.blob();

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Delete the user's profile picture from their profile.
   */
  deleteProfilePicture(): void {
    // Ensure we have a profile and a userId before attempting deletion
    if (!this.profile || !this.profile.userId) {
      const msg = this.t.translate('PROFILE.NO_PROFILE_TO_DELETE');
      try { this.notificationService.error(msg); } catch { /* ignore */ }
      return;
    }

    // Confirm with the user before deleting
    const confirmMsg = this.t.translate('PROFILE.CONFIRM_DELETE_PICTURE');
    const confirmed = window.confirm(confirmMsg);
    if (!confirmed) return;

    // Call the service to delete the picture and handle responses
    this.usersService.deleteUserProfilePicture(this.profile.userId).subscribe({
      next: () => {
        // Clear local picture reference and reset any image-failure flags
        this.profile!.picture = null as any;
        this.imageLoadFailed = false;
        this.cdr.detectChanges();

        // Notify success
        const successMsg = this.t.translate('PROFILE.DELETE_PICTURE_SUCCESS');
        try { this.notificationService.success(successMsg); } catch { /* ignore */ }

        // Give the notification a moment, then reload the page to ensure all state is refreshed
        setTimeout(() => window.location.reload(), 350);
      },
      error: () => {
        const failMsg = this.t.translate('PROFILE.DELETE_PICTURE_FAIL');
        try { this.notificationService.error(failMsg); } catch { /* ignore */ }
      }
    });
  }

  /**
   * Delete the user's name from their profile.
   */
  deleteName(): void {
    // Ensure we have a profile and a userId before attempting deletion
    if (!this.profile || !this.profile.userId) {
      const msg = this.t.translate('PROFILE.NO_PROFILE_TO_DELETE');
      try { this.notificationService.error(msg); } catch { /* ignore */ }
      return;
    }

    // Confirm with the user before deleting the name
    const confirmMsg = this.t.translate('PROFILE.CONFIRM_DELETE_NAME');
    const confirmed = window.confirm(confirmMsg);
    if (!confirmed) return;

    // Call the service to delete the name and handle responses
    this.usersService.deleteUserName(this.profile.userId).subscribe({
      next: () => {
        // Clear local name reference
        this.profile!.name = '';
        this.cdr.detectChanges();

        // Notify success
        const successMsg = this.t.translate('PROFILE.DELETE_NAME_SUCCESS');
        try { this.notificationService.success(successMsg); } catch { /* ignore */ }

        // Reload the page shortly after so the UI is consistent
        setTimeout(() => window.location.reload(), 350);
      },
      error: () => {
        const failMsg = this.t.translate('PROFILE.DELETE_NAME_FAIL');
        try { this.notificationService.error(failMsg); } catch { /* ignore */ }
      }
    });
  }

  /**
   * Delete the user's entire account.
   */
  deleteAccount(): void {
    // Ensure we have a profile and a userId before attempting deletion
    if (!this.profile || !this.profile.userId) {
      const msg = this.t.translate('PROFILE.NO_PROFILE_TO_DELETE');
      try { this.notificationService.error(msg); } catch { /* ignore */ }
      return;
    }

    // Confirm with the user before deleting the account
    const confirmMsg = this.t.translate('PROFILE.CONFIRM_DELETE_ACCOUNT');
    const confirmed = window.confirm(confirmMsg);
    if (!confirmed) return;

    // Call the service to delete the account and handle responses
    this.usersService.deleteUser(this.profile.userId).subscribe({
      next: () => {
        // Clear local profile reference
        this.profile = null;
        this.cdr.detectChanges();

        // Notify success
        const successMsg = this.t.translate('PROFILE.DELETE_ACCOUNT_SUCCESS');
        try { this.notificationService.success(successMsg); } catch { /* ignore */ }

        // Reload the page shortly after so the UI is consistent
        setTimeout(() => window.location.reload(), 350);
      },
      error: () => {
        const failMsg = this.t.translate('PROFILE.DELETE_ACCOUNT_FAIL');
        try { this.notificationService.error(failMsg); } catch { /* ignore */ }
      }
    });
  }
}
