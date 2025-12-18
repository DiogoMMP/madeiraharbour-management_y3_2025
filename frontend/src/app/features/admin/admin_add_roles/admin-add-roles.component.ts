import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { UsersService } from '../../../services/user/users.service';
import { UserDTO } from '../data/users.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { AuthService } from '../../../services/auth/auth.service';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * Component for assigning roles to pending users.
 */
@Component({
  selector: 'app-admin-add-roles',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ReactiveFormsModule],
  templateUrl: './admin-add-roles.component.html',
  styleUrl: './admin-add-roles.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page-admin-add-roles' }
})
/**
 * AdminAddRolesComponent allows administrators to assign roles to pending users.
 */
export class AdminAddRolesComponent implements OnInit {
  /**
   * Injected dependencies
   * @private
   */
  private usersService = inject(UsersService);
  /**
   * Injected dependencies
   */
  public t = inject(TranslationService);
  /**
   * Injected dependencies
   * @private
   */
  private notifier = inject(NotificationService);
  /**
   * Injected dependencies
   * @private
   */
  private router = inject(Router);
  /**
   * Injected dependencies
   * @private
   */
  private route = inject(ActivatedRoute);
  /**
   * Injected dependencies
   * @private
   */
  private fb = inject(FormBuilder);
  /**
   * Injected dependencies
   * @private
   */
  private cdr = inject(ChangeDetectorRef);
  /**
   * Injected dependencies
   * @private
   */
  private authService = inject(AuthService);

  // Local signals (matches storage areas pattern)
  loadingSignal = signal(false);
  errorSignal = signal<string | null>(null);
  userSignal = signal<UserDTO | null>(null);

  /**
   * Form group for role assignment
   */
  form = this.fb.group({
    userId: [''],
    name: [''],
    email: [''],
    currentRole: [''],
    selectedRole: ['', [Validators.required]]
  });

  availableRoles: string[] = ['Admin', 'LogisticsOperator', 'PortAuthority', 'ShippingAgentRepresentative'];
  public formSubmitted = false;

  /**
   * Indicates if the form is currently being submitted.
   */
  public submitting(): boolean {
    return this.formSubmitted || this.loadingSignal();
  }

  /**
   * Indicates if data is currently loading.
   */
  public loading(): boolean {
    return this.loadingSignal();
  }

  /**
   * Retrieves the current error message, if any.
   */
  public error(): string | null {
    return this.errorSignal() ?? null;
  }

  /**
   * Gets the current user data.
   */
  public get user(): UserDTO | null {
    return this.userSignal();
  }

  /**
   * Constructor for AdminAddRolesComponent.
   */
  constructor() {
    void this.init();
  }

  /**
   * Initializes the component by loading necessary data.
   * @private
   */
  private async init() {
    const userIdFromParam = this.route.snapshot.paramMap.get('id');

    if (!userIdFromParam) {
      this.notifier.error(this.t.translate('ADMIN_USERS.NO_USER_SELECTED'));
      await this.router.navigate(['/admin']);
      return;
    }

    await this.loadUser(userIdFromParam);
  }

  /**
   * Lifecycle hook that is called after data-bound properties are initialized.
   */
  ngOnInit(): void {
    // React to route param changes
    const pm: any = (this.route as any).paramMap;
    if (pm && typeof pm.subscribe === 'function') {
      pm.subscribe((map: any) => {
        const pid = (typeof map?.get === 'function' ? map.get('id') : null);
        if (pid) {
          void this.loadUser(pid);
          try { this.cdr.markForCheck(); } catch {}
        }
      });
    }
  }

  /**
   * Loads a specific user by their ID.
   * @param userId The ID of the user to load.
   */
  async loadUser(userId: string): Promise<void> {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    // Check if trying to edit own role
    const currentUserId = this.authService.user()?.id;
    if (currentUserId && userId === currentUserId) {
      this.showBackendError(
        { message: this.t.translate('ADMIN_USERS.CANNOT_EDIT_OWN_ROLE') },
        'ADMIN_USERS.CANNOT_EDIT_OWN_ROLE'
      );
      await this.router.navigate(['/admin']);
      return;
    }

    // Disable form during loading
    this.form.get('selectedRole')?.disable();

    try {
      const user = await firstValueFrom(this.usersService.getUserById(userId));

      if (!user) {
        this.showBackendError(
          { message: this.t.translate('ADMIN_USERS.USER_NOT_FOUND') },
          'ADMIN_USERS.USER_NOT_FOUND'
        );
        await this.router.navigate(['/admin']);
        return;
      }


      this.userSignal.set(user);
      this.applyUser(user);

      // Re-enable selectedRole after loading
      this.form.get('selectedRole')?.enable();

    } catch (err: any) {
      console.error('Failed to load user', err);
      this.showBackendError(err, 'ADMIN_USERS.USER_NOT_FOUND');
      await this.router.navigate(['/admin']);
    } finally {
      this.loadingSignal.set(false);
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Applies the loaded user data to the form.
   * @param user The user data to apply.
   * @private
   */
  private applyUser(user: UserDTO) {
    if (!user) return;

    this.form.patchValue({
      userId: user.userId,
      name: user.name,
      email: user.email,
      currentRole: user.role,
      selectedRole: ''
    });

    // Disable read-only fields
    this.form.get('userId')?.disable();
    this.form.get('name')?.disable();
    this.form.get('email')?.disable();
    this.form.get('currentRole')?.disable();
  }

  /**
   * Submits the role assignment.
   */
  public async submit(): Promise<void> {
    const user = this.userSignal();
    if (!user) return;

    this.form.markAllAsTouched();
    this.clearServerErrors();

    if (this.form.invalid) {
      const msg = this.t.translate('ADMIN_USERS.SELECT_ROLE') || 'Please select a role';
      this.errorSignal.set(msg);
      try { this.notifier.error(msg); } catch {}
      try { this.cdr.markForCheck(); } catch {}
      return;
    }

    const selectedRole = this.form.get('selectedRole')?.value;
    if (!selectedRole) return;

    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.formSubmitted = true;

    // Disable form during submission
    this.form.get('selectedRole')?.disable();

    try {
      await firstValueFrom(this.usersService.addRole(user.userId, selectedRole));

      try {
        this.notifier.success(this.t.translate('ADMIN_USERS.ROLE_ASSIGNED') || 'Role assigned successfully');
      } catch {}
      await this.router.navigate(['/admin']);

    } catch (err: any) {
      console.error('Failed to assign role', err);
      this.handleServerError(err);
      // Re-enable on error
      this.form.get('selectedRole')?.enable();
    } finally {
      this.loadingSignal.set(false);
      this.formSubmitted = false;
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Clears server-side errors from the form controls.
   * @private
   */
  private clearServerErrors() {
    Object.keys(this.form.controls).forEach(k => {
      const ctrl = this.form.get(k);
      if (!ctrl) return;
      const errs: any = { ...(ctrl.errors || {}) };
      if (errs && errs['server']) {
        delete errs['server'];
        const remaining = Object.keys(errs).length ? errs : null;
        ctrl.setErrors(remaining);
      }
    });
  }

  /**
   * Handles server errors by parsing and displaying them appropriately.
   * @param err The error object received from the server.
   * @private
   */
  private handleServerError(err: any) {
    const fieldErrors: { field: string; msg: string }[] = [];
    const generalMessages: string[] = [];
    let statusCode: number | undefined;
    let statusText: string | undefined;

    const assignFieldError = (field: string, msg: string) => {
      const ctrl = this.form.get(field);
      if (ctrl) {
        const prev = ctrl.errors || {};
        ctrl.setErrors({ ...prev, server: msg });
        ctrl.markAsTouched();
      }
      fieldErrors.push({ field, msg });
    };

    const parseBodyObject = (body: any) => {
      if (!body || typeof body !== 'object') return;

      const topMsg = body.Message || body.message || body.detail || body.title;
      if (topMsg) generalMessages.push(String(topMsg));

      if (body.errors && typeof body.errors === 'object') {
        for (const [field, val] of Object.entries(body.errors)) {
          if (Array.isArray(val)) {
            for (const v of val) assignFieldError(field, String(v));
          } else if (val) assignFieldError(field, String(val));
        }
      }

      if (Array.isArray(body.Errors)) {
        for (const v of body.Errors) {
          if (v && typeof v === 'object') {
            const f = (v as any).field || (v as any).Field;
            const m = (v as any).message || (v as any).Message || JSON.stringify(v);
            if (f) assignFieldError(String(f), String(m));
            else generalMessages.push(String(m));
          } else {
            generalMessages.push(String(v));
          }
        }
      }
    };

    if (err instanceof HttpErrorResponse) {
      statusCode = err.status;
      statusText = err.statusText;
      const body = err.error;

      if (typeof body === 'string') {
        generalMessages.push(body);
      } else parseBodyObject(body);

    } else if (err && (err as any).status && (err as any).error) {
      statusCode = (err as any).status;
      statusText = (err as any).statusText;
      const body = (err as any).error;

      if (typeof body === 'string') {
        generalMessages.push(body);
      } else parseBodyObject(body);

    } else if (err && typeof err === 'object') {
      parseBodyObject(err);
    } else if (typeof err === 'string') {
      generalMessages.push(err);
    }

    const isValidationOnly = (statusCode === 400 || statusCode === 422) &&
                             fieldErrors.length > 0 &&
                             generalMessages.length === 0;

    if (isValidationOnly) {
      this.errorSignal.set(null);
      try { this.cdr.markForCheck(); } catch {}
      return;
    }

    const combined: string[] = [];
    if (typeof statusCode === 'number') {
      combined.push(`HTTP ${statusCode} ${statusText || ''}`.trim());
    }
    combined.push(...generalMessages);

    if (!generalMessages.length && fieldErrors.length) {
      combined.push(...fieldErrors.map(fe => `${fe.field}: ${fe.msg}`));
    }

    const finalMsg = combined.filter(Boolean).join(' - ') ||
                     this.t.translate('ADMIN_USERS.ROLE_ASSIGNMENT_FAILED') ||
                     'Failed to assign role';

    this.errorSignal.set(finalMsg);
    try { this.notifier.error(finalMsg); } catch {}
    try { this.cdr.markForCheck(); } catch {}
  }

  /**
   * Shows backend error with fallback translation key.
   * @param err The error object.
   * @param fallbackKey The fallback translation key.
   * @private
   */
  private showBackendError(err: any, fallbackKey: string) {
    const msg = this.extractServerMessage(err) || this.t.translate(fallbackKey) || 'An error occurred';
    this.errorSignal.set(msg);
    try { this.notifier.error(msg); } catch {}
    try { this.cdr.markForCheck(); } catch {}
  }

  /**
   * Extracts a user-friendly error message from a server error object.
   * @param err The error object received from the server.
   * @private
   */
  private extractServerMessage(err: any): string {
    if (!err) return '';

    const parts: string[] = [];
    const push = (v: any) => {
      if (v !== undefined && v !== null && v !== '') parts.push(String(v));
    };

    const status = (err as any)?.status;
    const statusText = (err as any)?.statusText;
    if (typeof status === 'number') push(`HTTP ${status} ${statusText || ''}`.trim());

    const getMsg = (o: any) => (
      o?.message ?? o?.Message ?? o?.errorMessage ?? o?.ErrorMessage ?? o?.detail ?? o?.title
    );

    const handleValue = (val: any) => {
      if (val == null) return;
      if (typeof val === 'string') push(val);
      else if (Array.isArray(val)) val.forEach(handleValue);
      else if (typeof val === 'object') {
        const msg = getMsg(val);
        if (msg) push(msg);
        else push(JSON.stringify(val));
      }
    };

    if ((err as any)?.error !== undefined) {
      const body = (err as any)?.error;

      if (typeof body === 'string') push(body);
      else if (body && typeof body === 'object') {
        const msg = getMsg(body);
        if (msg) push(msg);

        if ((body as any).errors && typeof (body as any).errors === 'object') {
          for (const [field, rawVal] of Object.entries((body as any).errors)) {
            if (Array.isArray(rawVal)) {
              rawVal.forEach(rv => push(`${field}: ${rv}`));
            } else {
              push(`${field}: ${rawVal}`);
            }
          }
        }

        if (Array.isArray((body as any).Errors)) {
          (body as any).Errors.forEach(handleValue);
        }
      }
    } else if ((err as any)?.message) {
      push((err as any).message);
    }

    const seen = new Set<string>();
    return parts.filter(p => {
      if (seen.has(p)) return false;
      seen.add(p);
      return true;
    }).join(' - ');
  }

  /**
   * Cancels the role assignment and navigates back to the list.
   */
  public cancel(): void {
    void this.router.navigate(['/admin']);
  }

  /**
   * Navigates back to the user list.
   */
  public back(): void {
    this.cancel();
  }
}
