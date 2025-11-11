import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import {Router, RouterModule} from '@angular/router';
import {StorageAreasService} from '../data/storage_areas.service';
import {StorageAreaCreateDto} from '../data/storage_areas.model';
import {TranslationService} from '../../../services/translation/translation.service';
import {NotificationService} from '../../../services/notification/notification.service';
import {combineLatest, Subscription} from 'rxjs';
import {startWith} from 'rxjs/operators';
import { ValidationErrors } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * Component for registering a new Storage Area.
 */
@Component({
  selector: 'app-storage-areas-register',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ReactiveFormsModule],
  templateUrl: 'storage_areas-register.component.html',
})
/**
 * StorageAreasRegisterComponent class handles the registration of new storage areas.
 */
export class StorageAreasRegisterComponent implements OnInit, OnDestroy{
  /**
   * The form group for the storage area registration form.
   */
  form!: FormGroup;

  /**
   * Indicates whether the form is currently being submitted.
   * @private
   */
  private _submitting = false;

  /**
   * Holds any error message that occurs during form submission.
   */
  errorMessage: string | null = null;

  /**
   * Indicates whether the form has been submitted.
   */
  formSubmitted = false;

  /**
   * List of unique storage types for the storage type select input.
   */
  public uniqueTypes: string[] = [];

  /**
   * Subscription container for managing subscriptions.
   * @private
   */
  private subs = new Subscription();

  /**
   * Constructor for StorageAreasRegisterComponent.
   * @param fb The FormBuilder service.
   * @param service The StorageAreasService for API interactions.
   * @param router The Router service for navigation.
   * @param t The TranslationService for translations.
   * @param notification The NotificationService for user notifications.
   */
  constructor(
    private fb: FormBuilder,
    private service: StorageAreasService,
    private router: Router,
    public t: TranslationService,
    private notification: NotificationService
  ) {
  }

  /**
   * Initializes the component and builds the registration form.
   */
  ngOnInit() {
    // build the form matching StorageAreaCreateDto
    this.form = this.fb.group({
      storageId: ['', [Validators.required]],
      storageType: ['', [Validators.required]],
      capacity: [0, [Validators.min(0)]],
      location: ['', [Validators.required]],
      rows: [0, [Validators.required, Validators.min(0)]],
      bays: [0, [Validators.required, Validators.min(0)]],
      tiers: [0, [Validators.required, Validators.min(0)]]
    });

    // Disable capacity so it's not editable; we'll set its value programmatically
    const capacityCtrl = this.form.get('capacity');
    capacityCtrl?.disable({emitEvent: false});

    /**
     * Computes and sets the capacity based on rows, bays, and tiers.
     * @param r The number of rows.
     * @param b The number of bays.
     * @param t The number of tiers.
     */
    const computeAndSetCapacity = (r?: any, b?: any, t?: any) => {
      const rowsVal = Number(r ?? this.form.get('rows')?.value) || 0;
      const baysVal = Number(b ?? this.form.get('bays')?.value) || 0;
      const tiersVal = Number(t ?? this.form.get('tiers')?.value) || 0;
      const cap = rowsVal * baysVal * tiersVal;
      capacityCtrl?.setValue(cap, {emitEvent: false});
    };

    /**
     * Initial computation of capacity.
     */
    computeAndSetCapacity();

    // subscribe to rows/bays/tiers changes and recompute capacity
    const rows$ = this.form.get('rows')!.valueChanges.pipe(startWith(this.form.get('rows')!.value));
    const bays$ = this.form.get('bays')!.valueChanges.pipe(startWith(this.form.get('bays')!.value));
    const tiers$ = this.form.get('tiers')!.valueChanges.pipe(startWith(this.form.get('tiers')!.value));

    /**
     * Subscription to changes in rows, bays, and tiers to update capacity.
     */
    this.subs.add(
      combineLatest([rows$, bays$, tiers$]).subscribe(([r, b, t]) => {
        computeAndSetCapacity(r, b, t);
      })
    );

    /**
     * Loads unique storage area types for the storage type select input.
     */
    this.subs.add(
      this.service.getAll().subscribe({
        next: (all) => {
          const list = all || [];
          this.uniqueTypes = Array.from(new Set(list.map(s => s.storageType).filter(x => !!x))).sort();
        },
        error: (err) => {
          console.warn('Failed to load storage area types', err);
          this.uniqueTypes = [];
        }
      })
    );
  }

  /**
   * Indicates whether the form is currently being submitted.
   */
  submitting() {
    return this._submitting;
  }

  /**
   * Returns the current error message, if any.
   */
  error() {
    return this.errorMessage;
  }

  /**
   * Submits the storage area registration form.
   */
  submit() {
    this.formSubmitted = true;
    this.form.markAllAsTouched();
    this.clearServerErrors();

    if (this.form.invalid) {
      this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED');
      this.notification.error(this.errorMessage);
      return;
    }

    this._submitting = true;
    this.errorMessage = null;

    const raw = this.form.value;
    // compute capacity from the current form controls (capacity control is disabled so excluded from raw)
    const rowsVal = Number(this.form.get('rows')?.value) || 0;
    const baysVal = Number(this.form.get('bays')?.value) || 0;
    const tiersVal = Number(this.form.get('tiers')?.value) || 0;
    const computedCapacity = rowsVal * baysVal * tiersVal;

    const payload: StorageAreaCreateDto = {
      storageId: (raw.storageId || '').toString(),
      storageType: (raw.storageType || '').toString(),
      ocuppancy: 0,
      capacity: computedCapacity,
      location: (raw.location || '').toString(),
      rows: rowsVal,
      bays: baysVal,
      tiers: tiersVal,
    };

    this.subs.add(
      this.service.create(payload).subscribe({
        next: (res) => {
          this._submitting = false;
          if (res) {
            this.notification.success(this.t.translate('STORAGE_AREAS.CREATED') || this.t.translate('COMMON.SAVE'));
            void this.router.navigate(['/storage-areas/list']);
            return;
          }

          const svcErr = (this.service as any).error?.() ?? null;
          this.errorMessage = svcErr || this.t.translate('ERRORS.FAILED_CREATE');
          this.notification.error(this.errorMessage ?? this.t.translate('ERRORS.FAILED_CREATE'));
        },
        error: (err: any) => {
          console.error('create storage area failed', err);
          this._submitting = false;
          this.handleServerError(err);
        }
      })
    );
  }

  /**
   * Clears server-side validation errors from the form controls.
   * @private
   */
  private clearServerErrors() {
    Object.keys(this.form.controls).forEach(k => {
      const ctrl = this.form.get(k);
      if (!ctrl) return;
      const errs = {...(ctrl.errors || {})} as ValidationErrors | null;
      if (errs && errs['server']) {
        delete errs['server'];
        const remaining = Object.keys(errs).length ? errs : null;
        ctrl.setErrors(remaining);
      }
    });
  }

  private mapServerFieldToControl(field: string) {
    if (!field) return null;
    const f = field.toString().toLowerCase();
    if (f.includes('storageid') || f.includes('id')) return 'storageId';
    if (f.includes('storagetype') || f.includes('type')) return 'storageType';
    if (f.includes('occu') || f.includes('occup')) return 'ocuppancy';
    if (f.includes('capacity')) return 'capacity';
    if (f.includes('location')) return 'location';
    if (f.includes('rows')) return 'rows';
    if (f.includes('bays')) return 'bays';
    if (f.includes('tiers') || f.includes('levels')) return 'tiers';
    return null;
  }

  /**
   * Handles server errors and maps them to form controls if applicable.
   * @param err The error object received from the server.
   * @private
   */
  private handleServerError(err: any) {
    const messages: string[] = [];
    const setDuplicateError = (id: string) => {
      const tpl = this.t.translate('STORAGE_AREAS.STORAGE_ID_EXISTS');
      const friendly = (tpl && tpl.includes('{storageId}')) ? tpl.replace('{storageId}', id) : `Storage ID ${id} already exists.`;
      messages.push(friendly);
      const ctrl = this.form.get('storageId');
      if (ctrl) {
        const prev = ctrl.errors || {};
        ctrl.setErrors({ ...prev, server: friendly });
        ctrl.markAsTouched();
      }
    };

    if (err instanceof HttpErrorResponse) {
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      if (err.status) messages.push(statusLine);
      const body = err.error;
      if (body) {
        if (typeof body === 'string') {
          const dupMatch = body.match(/StorageId\s*'([^']+)'/i);
          if (dupMatch) {
            setDuplicateError(dupMatch[1]);
          } else {
            messages.push(body);
          }
        } else if (Array.isArray(body)) {
          // scan array items for duplicate pattern
          let dupHandled = false;
          for (const item of body) {
            const msg = String(item);
            const m = msg.match(/StorageId\s*'([^']+)'/i);
            if (m && !dupHandled) { setDuplicateError(m[1]); dupHandled = true; }
            messages.push(msg);
          }
        } else {
          if (body.Errors && Array.isArray(body.Errors)) {
            for (const x of body.Errors) {
              const msg = String(x);
              const m = msg.match(/StorageId\s*'([^']+)'/i);
              if (m) setDuplicateError(m[1]);
              messages.push(msg);
            }
          }
          if (body.errors && typeof body.errors === 'object') {
            for (const [field, val] of Object.entries(body.errors)) {
              const msg = Array.isArray(val) ? val.join(' ') : String(val);
              messages.push(`${field}: ${msg}`);
              const controlName = this.mapServerFieldToControl(field as string);
              if (controlName) {
                const ctrl = this.form.get(controlName);
                if (ctrl) {
                  const prev = ctrl.errors || {};
                  ctrl.setErrors({ ...prev, server: msg });
                  ctrl.markAsTouched();
                }
              }
            }
            if (body.detail) messages.push(body.detail);
            if (body.title) messages.push(body.title);
            if (body.Message) messages.push(body.Message);
          }
        }
      } else {
        messages.push(err.message || 'Unknown server error');
      }
    } else if (err && err.error) {
      const body = err.error;
      if (typeof body === 'string') {
        const dupMatch = body.match?.(/StorageId\s*'([^']+)'/i);
        if (dupMatch) {
          setDuplicateError(dupMatch[1]);
        } else {
          messages.push(body);
        }
      } else if (Array.isArray(body)) {
        let dupHandled = false;
        for (const item of body) {
          const msg = String(item);
          const m = msg.match(/StorageId\s*'([^']+)'/i);
          if (m && !dupHandled) { setDuplicateError(m[1]); dupHandled = true; }
          messages.push(msg);
        }
      } else {
        if (body.Errors && Array.isArray(body.Errors)) body.Errors.forEach((x: any) => messages.push(String(x)));
        if (body.errors && typeof body.errors === 'object') {
          for (const [field, val] of Object.entries(body.errors)) {
            const msg = Array.isArray(val) ? val.join(' ') : String(val);
            messages.push(`${field}: ${msg}`);
            const controlName = this.mapServerFieldToControl(field as string);
            if (controlName) {
              const ctrl = this.form.get(controlName);
              if (ctrl) {
                const prev = ctrl.errors || {};
                ctrl.setErrors({ ...prev, server: msg });
                ctrl.markAsTouched();
              }
            }
          }
          if ((body as any).detail) messages.push((body as any).detail);
          if ((body as any).title) messages.push((body as any).title);
          if ((body as any).Message) messages.push((body as any).Message);
        }
      }
    } else if (err?.message) {
      messages.push(err.message);
    } else {
      messages.push(this.t.translate('ERRORS.FAILED_CREATE'));
    }

    const final = messages.filter(Boolean).join(' - ');
    this.errorMessage = final || this.t.translate('ERRORS.FAILED_CREATE');
    this.notification.error(this.errorMessage ?? this.t.translate('ERRORS.FAILED_CREATE'));
  }

  /**
   * Cleans up subscriptions when the component is destroyed.
   */
  ngOnDestroy(): void {
    try { this.subs.unsubscribe(); } catch {}
  }
}

