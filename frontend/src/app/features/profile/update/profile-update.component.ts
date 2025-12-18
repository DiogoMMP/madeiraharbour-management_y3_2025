import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { UsersService } from '../../../services/user/users.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { ProfileDTO } from '../data/profile.model';

/**
 * Component for updating user profile information.
 */
@Component({
  selector: 'app-profile-update',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './profile-update.component.html',
  styleUrls: ['./profile-update.component.css']
})

/**
 * ProfileUpdateComponent allows users to update their profile information such as name.
 */
export class ProfileUpdateComponent {

  /**
   * UsersService instance for API calls.
   * @private
   */
  private usersService = inject(UsersService);

  /**
   * NotificationService instance for user notifications.
   * @private
   */
  private notificationService = inject(NotificationService);

  /**
   * TranslationService instance for translations.
   * @private
   */
  private tService = inject(TranslationService);
  t = this.tService;

  /**
   * ActivatedRoute instance for accessing route parameters.
   * @private
   */
  private route = inject(ActivatedRoute);

  /**
   * Router instance for navigation.
   * @private
   */
  private router = inject(Router);

  /**
   * FormBuilder instance for building reactive forms.
   * @private
   */
  private fb = inject(FormBuilder);

  /**
   * ChangeDetectorRef instance for manual change detection.
   * @private
   */
  private cdr = inject(ChangeDetectorRef);

  /**
   * Loading state indicator.
   */
  loading = false;

  /**
   * User profile data.
   */
  profile: ProfileDTO | null = null;

  /**
   * Indicator for image load failure.
   */
  imageLoadFailed = false;

  /**
   * Reactive form for profile update.
   */
  form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: [{ value: '', disabled: true }],
    role: [{ value: '', disabled: true }]
  });

  /**
   * Constructor initializes the component and loads the user profile based on route parameters.
   */
  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.loadProfile(id);
  }

  /**
   * Load user profile by ID.
   * @param userId - The ID of the user whose profile is to be loaded.
   * @private
   */
  private loadProfile(userId: string): void {
    this.loading = true;
    this.usersService.getUserById(userId).subscribe({
      next: (p) => {
        this.profile = p;
        this.imageLoadFailed = false;
        this.form.patchValue({ name: p.name || '', email: p.email || '', role: p.role || '' });
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        const msg = this.t.translate('PROFILE.LOAD_FAIL');
        try { this.notificationService.error(msg); } catch { /* ignore */ }
      }
    });
  }

  /**
   * Handle image load error event.
   */
  onImageError(): void {
    this.imageLoadFailed = true;
    this.cdr.detectChanges();
  }

  /**
   * Compute avatar initials safely for template use.
   */
  get initials(): string {
    const name = this.profile?.name || '';
    const parts = name.trim().split(/\s+/).filter(p => !!p);
    if (!parts.length) return '';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  /**
   * Cancel the update and navigate back to profile view.
   */
  cancel(): void {
    // Navigate back to profile view
    void this.router.navigate(['/profile']);
  }

  /**
   * Save the updated profile information.
   */
  save(): void {
    if (!this.profile) return;
    if (!this.profile.userId) {
      const msg = this.t.translate('PROFILE.NO_PROFILE_TO_UPDATE');
      try { this.notificationService.error(msg); } catch { /* ignore */ }
      return;
    }

    if (this.form.invalid) {
      const msg = this.t.translate('PROFILE.NAME_REQUIRED');
      try { this.notificationService.info(msg); } catch { /* ignore */ }
      return;
    }

    const newName = this.form.get('name')!.value as string;
    this.usersService.updateName(this.profile.userId, newName).subscribe({
      next: () => {
        const successMsg = this.t.translate('PROFILE.UPDATE_NAME_SUCCESS');
        try { this.notificationService.success(successMsg); } catch { /* ignore */ }
        // Navigate back to profile page
        void this.router.navigate(['/profile']);
      },
      error: () => {
        const failMsg = this.t.translate('PROFILE.UPDATE_NAME_FAIL');
        try { this.notificationService.error(failMsg); } catch { /* ignore */ }
      }
    });
  }
}
