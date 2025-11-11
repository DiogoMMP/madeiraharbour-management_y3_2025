import { Component, OnInit, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup, AbstractControl } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DocksService } from '../data/docks.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';
import { ValidationErrors } from '@angular/forms';

/**
 * Docks register component for adding new docks.
 */
@Component({
  selector: 'app-docks-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './docks-register.component.html'
})

/**
 * DocksRegisterComponent class handles the logic for registering new docks.
 */
export class DocksRegisterComponent implements OnInit {
  form!: FormGroup;

  /**
   * Indicates if the form is currently being submitted.
   * @private
   */
  private _submitting = false;

  /**
   * Holds error message if submission fails.
   */
  errorMessage: string | null = null;

  /**
   * Indicates if the form has been submitted.
   */
  formSubmitted = false;

  /**
   * Options for vessel types.
   */
  vesselTypesOptions: string[] = [];

  /**
   * Indicates if vessel types are being loaded.
   */
  vesselTypesLoading = false;

  /**
   * Holds error message if loading vessel types fails.
   */
  vesselTypesError: string | null = null;

  /**
   * Constructor for DocksRegisterComponent.
   * @param fb - FormBuilder
   * @param docks - DocksService
   * @param router - Router
   * @param t - TranslationService
   * @param http - HttpClient
   * @param notification - NotificationService
   * @param cdr - ChangeDetectorRef (used to trigger change detection after async updates)
   * @param zone - NgZone used to run UI updates inside Angular zone so change detection runs
   */
  constructor(
    private fb: FormBuilder,
    private docks: DocksService,
    private router: Router,
    public t: TranslationService,
    private http: HttpClient,
    private notification: NotificationService,
    private cdr: ChangeDetectorRef,
    private zone: NgZone
  ) {}

  /**
   * Initializes the component and sets up the form.
   */
  ngOnInit() {
    this.form = this.fb.group({
      // dockId must follow pattern D12345 (D + 5 digits)
      dockId: ['', [Validators.required, Validators.pattern(/^D\d{5}$/)]],
      dockName: ['', [Validators.required]],
      location: ['', [Validators.required]],
      length: [null, [Validators.required, Validators.min(0)]],
      depth: [null, [Validators.required, Validators.min(0)]],
      maxDraft: [null, [Validators.required, Validators.min(0)]],
      vesselTypes: [[], [this.arrayNotEmptyValidator]]
    });

    // fetch vessel types from backend
    void this.loadVesselTypes();
  }

  /**
   * Custom validator to ensure an array is not empty.
   * @param control - AbstractControl
   * @returns ValidationErrors | null
   */
  arrayNotEmptyValidator(control: AbstractControl) {
    const val = control.value;
    if (Array.isArray(val) && val.length > 0) return null;
    return { required: true };
  }

  /**
   * Loads vessel types from the backend API.
   * @private
   */
  private async loadVesselTypes() {
    // Load vessel types with explicit NgZone.run to ensure change detection updates immediately
    this.vesselTypesLoading = true;
    this.vesselTypesError = null;
    try {
      const list = await firstValueFrom(this.http.get<any[]>('/api/VesselType'));
      const arr = list ?? [];
      // Robust name detection: try several likely fields
      const names = arr.map(i => {
        if (!i) return undefined;
        return i.VesselTypeName ?? i.vesselTypeName ?? i.name ?? i.Name ?? i.vtName ?? i.VesselType?.VesselTypeName;
      }).filter((n: any) => typeof n === 'string' && n.trim().length > 0).map((s: string) => s.trim());
      const uniqueSorted = Array.from(new Set(names)).sort((a, b) => a.localeCompare(b));

      // assign inside zone to ensure Angular picks up changes immediately
      this.zone.run(() => {
        this.vesselTypesOptions = uniqueSorted;
        if (this.vesselTypesOptions.length === 0) {
          this.vesselTypesError = this.t.translate('DOCKS.NO_VESSEL_TYPES');
          this.notification.info(this.vesselTypesError);
        } else {
          this.vesselTypesError = null;
        }
        this.vesselTypesLoading = false;
        try { this.cdr.markForCheck(); } catch {}
      });
    } catch (err: any) {
      console.warn('Failed to load vessel types', err);
      const message = (err && err.message) ? String(err.message) : this.t.translate('DOCKS.FAILED_LOAD_VESSEL_TYPES');
      this.zone.run(() => {
        this.vesselTypesOptions = [];
        this.vesselTypesError = message;
        this.vesselTypesLoading = false;
        this.notification.error(this.vesselTypesError);
        try { this.cdr.markForCheck(); } catch {}
      });
    }
  }

  /**
   * Refreshes the list of vessel types.
   */
  refreshVesselTypes() {
    void this.loadVesselTypes();
  }

  /**
   * Indicates if the form is currently being submitted.
   */
  submitting() {
    return this._submitting;
  }

  /**
   * Gets the current error message.
   */
  error() {
    return this.errorMessage;
  }

  /**
   * Submits the form to create a new dock.
   */
  submit() {
    this.formSubmitted = true;
    // mark all as touched so UI shows per-field errors
    this.form.markAllAsTouched();

    // clear old server errors before validating/submitting
    this.clearServerErrors();

    if (this.form.invalid) {
      this.errorMessage = this.t.translate('ERRORS.FILL_REQUIRED');
      // collect invalid fields to show more informative notification
      const invalidFields: string[] = [];
      const mapping: { [key: string]: string } = {
        dockId: this.t.translate('DOCKS.DOCK_ID'),
        dockName: this.t.translate('DOCKS.DOCK_NAME'),
        location: this.t.translate('DOCKS.LOCATION'),
        length: this.t.translate('DOCKS.LENGTH'),
        depth: this.t.translate('DOCKS.DEPTH'),
        maxDraft: this.t.translate('DOCKS.MAX_DRAFT'),
        vesselTypes: this.t.translate('DOCKS.VESSEL_TYPES')
      };
      Object.keys(this.form.controls).forEach(k => {
        const c = this.form.get(k);
        if (c && c.invalid) {
          invalidFields.push(mapping[k] ?? k);
        }
      });
      const message = (invalidFields.length > 0)
        ? `${this.t.translate('ERRORS.FILL_REQUIRED')}`
        : this.errorMessage;
      this.notification.error(message);
      return;
    }

    /**
     * Set submitting state and clear previous error messages.
     */
    this._submitting = true;

    /**
     * Clear previous error messages.
     */
    this.errorMessage = null;

    /**
     * Prepare payload from form values.
     */
    const raw = this.form.value;
    const payload = {
      dockId: raw.dockId,
      dockName: raw.dockName,
      location: raw.location,
      length: Number(raw.length) || 0,
      depth: Number(raw.depth) || 0,
      maxDraft: Number(raw.maxDraft) || 0,
      vesselTypes: Array.isArray(raw.vesselTypes) ? raw.vesselTypes : ((raw.vesselTypes || '').toString().split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0))
    };

    /**
     * Call the DocksService to create a new dock.
     */
    this.docks.create(payload).subscribe({
      next: () => {
        this._submitting = false;
        // success notification
        this.notification.success(this.t.translate('DOCKS.CREATED'));
        this.router.navigate(['/docks']);
      },
      error: (err) => {
        console.error('create dock failed', err);
        this._submitting = false;
        // parse server error and attach per-field errors if available
        this.handleServerError(err);
      }
    });
  }

  /**
   * Clears server-side validation errors from the form controls.
   * @private
   */
  private clearServerErrors() {
    Object.keys(this.form.controls).forEach(k => {
      const ctrl = this.form.get(k);
      if (!ctrl) return;
      const errs = { ...(ctrl.errors || {}) } as ValidationErrors | null;
      if (errs && errs['server']) {
        delete errs['server'];
        const remaining = Object.keys(errs).length ? errs : null;
        ctrl.setErrors(remaining);
      }
    });
  }

  /**
   * Maps server field names to form control names.
   * @param field - The field name from the server.
   * @returns The corresponding form control name or null if not found.
   * @private
   */
  private mapServerFieldToControl(field: string) {
    if (!field) return null;
    const f = field.toString().toLowerCase();
    if (f.includes('dockid') || f.includes('id')) return 'dockId';
    if (f.includes('dockname') || f.includes('name')) return 'dockName';
    if (f.includes('location')) return 'location';
    if (f.includes('length')) return 'length';
    if (f.includes('depth')) return 'depth';
    if (f.includes('maxdraft') || f.includes('draft')) return 'maxDraft';
    if (f.includes('vessel') || f.includes('vesseltypes') || f.includes('vesseltype')) return 'vesselTypes';
    return null;
  }

  /**
   * Handles server errors and maps them to form controls if applicable.
   * @param err - The error object from the server.
   * @private
   */
  private handleServerError(err: any) {
    const messages: string[] = [];
    const addGlobal = (m: string | null | undefined) => { if (m) messages.push(m); };

    const translateOrRaw = (key: string | null, raw?: string) => {
      if (key) return this.t.translate(key) ?? raw ?? '';
      return raw ?? '';
    };

    // helper to map a single server message to a friendly translated message
    const mapMessage = (rawMsg: string | null | undefined) => {
      if (!rawMsg) return null;
      const msg = String(rawMsg);
      // duplicate dock id
      const dupMatch = msg.match(/DockId\s*'?([^'\s]+)'?\s*(already exists|exists|duplicate)/i) || msg.match(/duplicate\s+dock\s+id\s*[:=]?\s*('?)([^'\s]+)\1/i);
      if (dupMatch) {
        const id = dupMatch[1] || dupMatch[2];
        const tpl = this.t.translate('DOCK_ERRORS.DOCK_ID_EXISTS') || this.t.translate('DOCKS.DOCK_ID_EXISTS') || 'Dock ID {dockId} already exists.';
        return tpl.replace('{dockId}', id);
      }
      // vessel type not found
      if (/vessel\s*type/i.test(msg) && /not\s*found|does not exist/i.test(msg)) {
        return this.t.translate('DOCK_ERRORS.VESSEL_TYPE_NOT_FOUND') || 'One or more vessel types were not found.';
      }
      // invalid numeric fields
      if (/length/i.test(msg) && /(invalid|must|min|positive)/i.test(msg)) return this.t.translate('DOCK_ERRORS.INVALID_LENGTH') || 'Invalid length value.';
      if (/depth/i.test(msg) && /(invalid|must|min|positive)/i.test(msg)) return this.t.translate('DOCK_ERRORS.INVALID_DEPTH') || 'Invalid depth value.';
      if (/maxdraft|draft/i.test(msg) && /(invalid|must|min|positive)/i.test(msg)) return this.t.translate('DOCK_ERRORS.INVALID_MAX_DRAFT') || 'Invalid max draft value.';
      // missing / required
      if (/required/i.test(msg) || /is required/.test(msg)) return this.t.translate('DOCK_ERRORS.REQUIRED_FIELDS') || 'Please fill all required fields.';

      // fallback to raw message
      return msg;
    };

    if (err instanceof HttpErrorResponse) {
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      if (err.status) addGlobal(statusLine);
      const body = err.error;
      if (body) {
        if (typeof body === 'string') {
          const friendly = mapMessage(body);
          addGlobal(friendly || body);
          // attach to dockId if duplicate
          const dupMatch = body.match(/DockId\s*'([^']+)'/i) || body.match(/DockId\s*:?\s*(D\d{5})/i);
          if (dupMatch) {
            const ctrl = this.form.get('dockId');
            if (ctrl) {
              const prev = ctrl.errors || {};
              // include both friendly translation key/message and raw server text so tests and UI can show either
              const serverMsg = friendly ? `${friendly} - ${body}` : String(body);
              ctrl.setErrors({ ...prev, server: serverMsg });
              ctrl.markAsTouched();
            }
          }
        } else if (Array.isArray(body)) {
          body.forEach((b: any) => addGlobal(mapMessage(String(b)) || String(b)));
        } else {
          if (body.Errors && Array.isArray(body.Errors)) {
            (body.Errors as any[]).forEach(e => addGlobal(mapMessage(String(e)) || String(e)));
          }
          if (body.errors && typeof body.errors === 'object') {
            for (const [field, val] of Object.entries(body.errors)) {
              const raw = Array.isArray(val) ? val.join(' ') : String(val);
              const friendly = mapMessage(raw);
              // attach to control if possible
              const controlName = this.mapServerFieldToControl(field);
              if (controlName) {
                const ctrl = this.form.get(controlName);
                if (ctrl) {
                  const prev = ctrl.errors || {};
                  const serverMsg = friendly ? `${friendly} - ${raw}` : raw;
                  ctrl.setErrors({ ...prev, server: serverMsg });
                  ctrl.markAsTouched();
                }
              }
              addGlobal(friendly || `${field}: ${raw}`);
            }
            if (body.detail) addGlobal(String(body.detail));
            if (body.title) addGlobal(String(body.title));
            if (body.Message) addGlobal(String(body.Message));
          }
        }
      } else {
        addGlobal(err.message || translateOrRaw('DOCK_ERRORS.FAILED_CREATE', 'Failed to create dock'));
      }
    } else {
      addGlobal(err?.message ?? String(err));
    }

    const final = messages.filter(Boolean).join(' - ');
    this.errorMessage = final || this.t.translate('DOCK_ERRORS.FAILED_CREATE') || this.t.translate('DOCKS.FAILED_CREATE') || this.t.translate('ERRORS.FAILED_CREATE');
    this.notification.error(this.errorMessage || 'Failed to create dock');
  }

  /**
   * Checks if a vessel type is selected.
   * @param vt - The vessel type to check.
   * @returns True if selected, false otherwise.
   */
  isSelected(vt: string) {
    const arr = this.form.get('vesselTypes')?.value || [];
    return Array.isArray(arr) && arr.includes(vt);
  }

  /**
   * Toggles the selection of a vessel type.
   * @param vt - The vessel type to toggle.
   * @param ev - The event object.
   */
  toggleVesselType(vt: string, ev: Event) {
    const checked = (ev.target as HTMLInputElement).checked;
    const control = this.form.get('vesselTypes');
    const arr: string[] = Array.isArray(control?.value) ? [...control!.value] : [];
    if (checked) {
      if (!arr.includes(vt)) arr.push(vt);
    } else {
      const idx = arr.indexOf(vt);
      if (idx >= 0) arr.splice(idx, 1);
    }
    control?.setValue(arr);
  }
}
