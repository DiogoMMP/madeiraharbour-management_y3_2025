import { Component, ChangeDetectionStrategy, signal, inject, computed } from '@angular/core';
import { Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DocksService } from '../data/docks.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';

/**
 * Component for updating an existing dock.
 */
@Component({
  selector: 'app-docks-update',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: 'docks-update.component.html',
  styleUrls: [],
  host: { class: 'page-docks-update' }
})

/**
 * DocksUpdateComponent class handles the
 */
export class DocksUpdateComponent {
  private svc = inject(DocksService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  t = inject(TranslationService);
  private http = inject(HttpClient);
  private notifier = inject(NotificationService);

  /**
   * Component state signals
   */
  items = signal<any[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  item = signal<any | null>(null);

  /**
   * Get the dock ID from the route parameters.
   */
  id = computed(() => this.route.snapshot.paramMap.get('id'));

  /**
   * Vessel types options for the multi-select field.
   */
  vesselTypesOptions = signal<string[]>([]);

  /**
   * Indicates whether the form has been submitted.
   */
  public formSubmitted = false;

  /**
   * Reactive form for dock update.
   */
  form = this.fb.group({
    // dockId is shown but read-only (we don't allow changing primary key)
    dockId: [''],
    dockName: ['', [Validators.required]],
    location: ['', [Validators.required]],
    length: [null, [Validators.required, Validators.min(0)]],
    depth: [null, [Validators.required, Validators.min(0)]],
    maxDraft: [null, [Validators.required, Validators.min(0)]],
    vesselTypes: [[] as string[]]
  });

  /**
   * Constructor initializes the component and loads data.
   */
  constructor() {
    void this.init();
  }

  /**
   * Initializes the component by loading vessel types and either a specific dock or the list of docks.
   */
  async init(): Promise<void> {
    const id = this.id();
    // load vessel types options
    void this.loadVesselTypes();
    if (id) {
      await this.loadItem(id);
    } else {
      await this.loadList();
    }
  }

  /**
   * Loads vessel types from the API and populates the vesselTypesOptions signal.
   */
  async loadVesselTypes(): Promise<void> {
    try {
      const list = await firstValueFrom(this.http.get<any[]>('/api/VesselType'));
      const arr = list ?? [];
      const names = arr.map(i => {
        if (!i) return undefined;
        return i.VesselTypeName ?? i.vesselTypeName ?? i.name ?? i.Name ?? i.vtName ?? i.VesselType?.VesselTypeName;
      }).filter((n: any) => typeof n === 'string' && n.trim().length > 0).map((s: string) => s.trim());
      this.vesselTypesOptions.set(Array.from(new Set(names)).sort((a,b)=>a.localeCompare(b)));
    } catch (e) {
      this.vesselTypesOptions.set([]);
    }
  }

  /**
   * Loads the list of docks and updates the items signal.
   */
  async loadList(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(this.svc.getAll());
      this.items.set(res || []);
      this.error.set(null);
    } catch (err: any) {
      console.error('Failed to load docks list', err);
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load docks');
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Loads a specific dock by ID and populates the form.
   * @param id - The ID of the dock to load.
   */
  async loadItem(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const it = await firstValueFrom(this.svc.getById(id));
      this.item.set(it);
      const patch: any = {
        dockId: it.dockId ?? '',
        dockName: it.dockName ?? '',
        location: it.location ?? '',
        length: it.length != null ? it.length : null,
        depth: it.depth != null ? it.depth : null,
        maxDraft: it.maxDraft != null ? it.maxDraft : null,
        vesselTypes: Array.isArray(it.vesselTypes) ? it.vesselTypes : []
      };
      this.form.patchValue(patch);
      this.error.set(null);
    } catch (err) {
      console.error('Failed to load dock', err);
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load dock');
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Checks if a vessel type is selected in the form.
   * @param vt - The vessel type to check.
   * @returns True if the vessel type is selected, false otherwise.
   */
  isSelected(vt: string) {
    const arr = this.form.get('vesselTypes')?.value || [];
    return Array.isArray(arr) && arr.includes(vt);
  }

  /**
   * Toggles the selection of a vessel type in the form.
   * @param vt - The vessel type to toggle.
   * @param ev - The event triggering the toggle (optional).
   */
  toggleVesselType(vt: string, ev?: Event) {
    let checked: boolean | null = null;
    if (ev && (ev as any).target && typeof (ev as any).target.checked === 'boolean') checked = (ev as any).target.checked;
    const control = this.form.get('vesselTypes');
    const arr: string[] = Array.isArray(control?.value) ? [...control!.value] : [];
    if (checked === null) {
      // toggle
      const idx = arr.indexOf(vt);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(vt);
    } else if (checked) {
      if (!arr.includes(vt)) arr.push(vt);
    } else {
      const idx = arr.indexOf(vt);
      if (idx >= 0) arr.splice(idx, 1);
    }
    control?.setValue(arr);
  }

  /**
   * Submits the form to update the dock.
   */
  async submit(): Promise<void> {
    const id = this.id();
    if (!id) return;
    // mark form touched so UI shows validation messages
    this.form.markAllAsTouched();
    // clear previous server-side errors
    this.clearServerErrors();

    if (this.form.invalid) {
      this.error.set(this.t.translate('ERRORS.FILL_REQUIRED') ?? 'Please fill required fields');
      // only show notification for general validation, keep server-detailed errors attached to fields
      this.notifier.error(this.error() || 'Please fix validation errors');
      return;
    }

    /**
     * Proceed with update
     */
    this.loading.set(true);
    this.error.set(null);
    this.formSubmitted = true;
    try {
      const raw = this.form.value;
      const payload: any = {
          // Use route id as authoritative DockId so the field is effectively read-only
        dockId: id,
        dockName: raw.dockName || null,
        location: raw.location || null,
        length: raw.length != null ? Number(raw.length) : null,
        depth: raw.depth != null ? Number(raw.depth) : null,
        maxDraft: raw.maxDraft != null ? Number(raw.maxDraft) : null,
        vesselTypes: Array.isArray(raw.vesselTypes) ? raw.vesselTypes : []
      };
      await firstValueFrom(this.svc.update(id, payload));
      this.notifier.success(this.t.translate('DOCKS.UPDATED') ?? 'Dock updated');
      await this.router.navigate(['/docks']);
    } catch (err: any) {
      console.error('Failed to update dock', err);
      // handle server-side validation / friendly messages; this will attach field errors when applicable
      this.handleServerError(err);
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Navigates back to the docks list.
   */
  back(): void {
    void this.router.navigate(['/docks']);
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
   * Maps server-side field names to form control names.
   * @param field - The server-side field name.
   * @returns The corresponding form control name, or null if not found.
   * @private
   */
  private mapServerFieldToControl(field: string | undefined | null): string | null {
    if (!field) return null;
    const f = String(field).toLowerCase();
    if (f.includes('dockname') || f.includes('name')) return 'dockName';
    if (f.includes('location')) return 'location';
    if (f.includes('length')) return 'length';
    if (f.includes('depth')) return 'depth';
    if (f.includes('maxdraft') || f.includes('draft')) return 'maxDraft';
    if (f.includes('vessel') || f.includes('vesseltypes') || f.includes('vesseltype')) return 'vesselTypes';
    return null;
  }

  /**
   * Handles server-side errors by parsing the error response and updating the form and global error state.
   * @param err - The error object from the server response.
   * @private
   */
  private handleServerError(err: any) {
    const globalMessages: string[] = [];
    // collect field-specific messages separately so we don't echo them globally
    const body = err && err.error ? err.error : (err && err.message ? err.message : null);

    // attach HTTP status to global if present
    if (err && err.status !== undefined && err.status !== 400) {
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      if (statusLine) globalMessages.push(statusLine);
    }

    if (typeof body === 'string') {
      // treat plain string body as a global error message (don't attach to dockId)
      globalMessages.push(body);
    } else if (Array.isArray(body)) {
      globalMessages.push(...body.map(String));
    } else if (body && typeof body === 'object') {
      if (body.Errors && Array.isArray(body.Errors)) globalMessages.push(...body.Errors.map(String));
      if (body.errors && typeof body.errors === 'object') {
        for (const [field, val] of Object.entries(body.errors)) {
          const msg = Array.isArray(val) ? val.join(' ') : String(val);
          const controlName = this.mapServerFieldToControl(field);
          if (controlName) {
            const ctrl = this.form.get(controlName);
            if (ctrl) {
              const prev = ctrl.errors || {};
              ctrl.setErrors({ ...prev, server: msg });
            }
          } else {
            globalMessages.push(`${field}: ${msg}`);
          }
        }
      }
    } else if (body) {
      globalMessages.push(String(body));
    }

    const final = globalMessages.filter(Boolean).join(' - ');
    if (final) {
      // set inline global error (visible above the form)
      this.error.set(final);
      try { this.notifier.error(final); } catch { /* swallow */ }
    }
  }
}
