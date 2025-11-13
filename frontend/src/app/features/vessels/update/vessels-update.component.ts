import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup, ValidationErrors } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { VesselsService } from '../data/vessels.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-vessels-update',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './vessels-update.component.html',
  styleUrls: ['./vessels-update.component.css']
})
export class VesselsUpdateComponent implements OnInit {
  form!: FormGroup;
  imoParam: string | null = null;
  private _submitting = false;
  formSubmitted = false;
  errorMessage: string | null = null;

  vesselTypesOptions: string[] = [];
  vesselTypesLoading = false;
  vesselTypesError: string | null = null;

  constructor(
    private fb: FormBuilder,
    private vessels: VesselsService,
    private router: Router,
    private route: ActivatedRoute,
    public t: TranslationService,
    private notification: NotificationService,
    private http: HttpClient
  ) {}

  async ngOnInit(): Promise<void> {
    // initialize form in ngOnInit for runtime, but ensure init() can also create it when called directly by tests
    this.ensureForm();
    this.imoParam = this.route.snapshot.paramMap.get('id');
    await this.init();
  }

  // Ensure the reactive form exists (safe to call multiple times)
  private ensureForm(): void {
    if (this.form) return;
    this.form = this.fb.group({
      imo: ['', [Validators.required]],
      vesselName: ['', [Validators.required]],
      size: [null, [Validators.min(0)]],
      vesselTypeName: ['', [Validators.required]],
      dockId: [''],
      shippingAgentId: ['']
    });
    // if route contains id, pre-fill imo so the form shows it immediately (mirrors docks behaviour)
    try {
      const id = this.route.snapshot.paramMap.get('id');
      if (id) this.form.patchValue({ imo: id });
    } catch (e) { /* ignore in tests if route not available */ }
  }

  /**
   * Public init method that tests can await to ensure vessel types and item are loaded.
   */
  // Public init method similar to docks update: loads vessel types then item or list
  public async init(): Promise<void> {
    // ensure form present (tests may call init before ngOnInit)
    this.ensureForm();
    // load vessel types options
    await this.loadVesselTypes();
    // determine id from route snapshot (so tests can call init() directly)
    const id = this.route.snapshot.paramMap.get('id');
    this.imoParam = id;
    if (id) {
      await this.loadItem(id);
    } else {
      await this.loadList();
    }
  }

  /**
   * Async loader for a vessel by IMO that returns a promise (used by tests).
   */
  // Loads a single vessel by IMO and patches the form (async)
  public async loadItem(imo: string): Promise<void> {
    try {
      const v = await firstValueFrom(this.vessels.getByImo(imo));
      if (!v) {
        this.errorMessage = this.t.translate('ERRORS.MISSING_DATA');
        return;
      }
      this.form.patchValue({
        imo: v.imo,
        vesselName: v.vesselName,
        size: v.size,
        vesselTypeName: v.vesselTypeName,
        dockId: v.dockId,
        shippingAgentId: v.shippingAgentId
      });
      this.errorMessage = null;
    } catch (err) {
      console.error('Failed to load vessel', err);
      this.errorMessage = this.t.translate('ERRORS.FAILED_LOAD');
    }
  }

  /**
   * Safe translate helper: uses the TranslationService and falls back to a sensible
   * value when the translation is missing or the service returns a dotted/key-like
   * token (for example "Vessel.Size"). In that case we prefer the last segment
   * or an explicit fallback string.
   */
  translateKey(key: string, fallback?: string) {
    try {
      const res = this.t.translate(key);
      if (!res) return fallback ?? key;
      // If translation returns the raw key, fallback
      if (res === key) {
        if (key.includes('.')) return fallback ?? key.split('.').pop()!;
        return fallback ?? key;
      }
      // If translation returned a dotted token like "Vessel.Size", show last segment
      if (typeof res === 'string' && res.includes('.') && !res.includes(' ')) {
        return res.split('.').pop();
      }
      return res;
    } catch (e) {
      return fallback ?? key;
    }
  }

  /**
   * Builds the update title showing the IMO when available.
   */
  getUpdateTitle() {
    // Keep same behaviour as register: only show the translated update title
    return this.translateKey('VESSELS.UPDATE_TITLE', 'Update Vessel');
  }

  getUpdateHint() {
    return this.translateKey('VESSELS.UPDATE_HINT', 'Update the vessel fields below.');
  }

  private load(imo: string) {
    this.vessels.getByImo(imo).subscribe({
      next: (v) => {
        if (!v) {
          this.errorMessage = this.t.translate('ERRORS.MISSING_DATA');
          return;
        }
        // patch form values (note DTO fields are camelCase)
        this.form.patchValue({
          imo: v.imo,
          vesselName: v.vesselName,
          size: v.size,
          vesselTypeName: v.vesselTypeName,
          dockId: v.dockId,
          shippingAgentId: v.shippingAgentId
        });
      },
      error: (err) => {
        console.error('Failed to load vessel', err);
        this.errorMessage = this.t.translate('ERRORS.FAILED_LOAD');
      }
    });
  }

  // Load vessel types using HttpClient and firstValueFrom to match docks pattern
  public async loadVesselTypes(): Promise<void> {
    this.vesselTypesLoading = true;
    this.vesselTypesError = null;
    try {
      const list = await firstValueFrom(this.http.get<any[]>('/api/VesselType'));
      const arr = list ?? [];
      const names = arr.map((i: any) => i.VesselTypeName ?? i.vesselTypeName ?? i.name ?? i.Name ?? i.vtName ?? (i.VesselType && i.VesselType.VesselTypeName)).filter((n: any) => typeof n === 'string' && n.trim().length > 0).map((s: string) => s.trim());
      this.vesselTypesOptions = (Array.from(new Set(names as string[])) as string[]).sort((a, b) => a.localeCompare(b));
      this.vesselTypesError = null;
    } catch (err: any) {
      console.warn('Failed to load vessel types', err);
      this.vesselTypesOptions = [];
      this.vesselTypesError = this.t.translate('VESSELS.FAILED_LOAD_VESSEL_TYPES') || this.t.translate('DOCKS.FAILED_LOAD_VESSEL_TYPES');
    } finally {
      this.vesselTypesLoading = false;
    }
  }

  // Items/list support to match docks update (optional usage)
  public items: any[] = [];
  public loading = false;
  public async loadList(): Promise<void> {
    this.loading = true;
    try {
      const res = await firstValueFrom(this.vessels.getAll());
      this.items = res || [];
      this.errorMessage = null;
    } catch (err) {
      console.error('Failed to load vessels list', err);
      this.items = [];
      this.errorMessage = this.t.translate('ERRORS.FAILED_LOAD');
    } finally {
      this.loading = false;
    }
  }

  submitting() { return this._submitting; }

  // expose error accessor for tests and templates
  error() { return this.errorMessage; }

  clearServerErrors() {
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

  // Submit update using async/await (like docks.update)
  public async submit(): Promise<void> {
    this.formSubmitted = true;
    this.form.markAllAsTouched();
    this.clearServerErrors();

    if (this.form.invalid) {
      this.notification.error(this.t.translate('ERRORS.FILL_REQUIRED'));
      return;
    }

    if (!this.imoParam) {
      this.notification.error(this.t.translate('ERRORS.MISSING_ID'));
      return;
    }

    this._submitting = true;
    this.loading = true;
    const raw = this.form.value;
    const payload = {
      imo: raw.imo,
      vesselName: raw.vesselName,
      size: Number(raw.size) || 0,
      vesselTypeName: raw.vesselTypeName || null,
      shippingAgentId: raw.shippingAgentId || null
    };

    try {
      await firstValueFrom(this.vessels.update(this.imoParam, payload));
      this.notification.success(this.t.translate('VESSELS.UPDATED') || 'Vessel updated');
      await this.router.navigate(['/vessels']);
    } catch (err: any) {
      this.handleServerError(err);
    } finally {
      this._submitting = false;
      this.loading = false;
    }
  }

  private mapServerFieldToControl(field?: string | null): string | null {
    if (!field) return null;
    const f = String(field).toLowerCase();
    if (f.includes('imo')) return 'imo';
    if (f.includes('vesselname') || f.includes('vessel_name') || f.includes('name')) return 'vesselName';
    if (f.includes('size')) return 'size';
    if (f.includes('vesseltype') || f.includes('vesseltypename')) return 'vesselTypeName';
    if (f.includes('dock')) return 'dockId';
    if (f.includes('agent') || f.includes('shippingagent')) return 'shippingAgentId';
    return null;
  }

  private handleServerError(err: any) {
    // Normalize body like docks component: support plain objects and HttpErrorResponse
    const globalMessages: string[] = [];
    const body = err && (err.error ?? err.message) ? (err.error ?? err.message) : null;

    // attach HTTP status (non-400) as global
    if (err && typeof err.status === 'number' && err.status !== 400) {
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      if (statusLine) globalMessages.push(statusLine);
    }

    if (typeof body === 'string') {
      globalMessages.push(body);
    } else if (Array.isArray(body)) {
      globalMessages.push(...body.map(String));
    } else if (body && typeof body === 'object') {
      if (body.Errors && Array.isArray(body.Errors)) globalMessages.push(...body.Errors.map(String));
      if (body.errors && typeof body.errors === 'object') {
        for (const [field, val] of Object.entries(body.errors)) {
          const msg = Array.isArray(val) ? val.join(' ') : String(val);
          const controlName = this.mapServerFieldToControl(field);
          // always add a global representation so tests can assert a visible message
          globalMessages.push(`${field}: ${msg}`);
          if (controlName) {
            // set individual field error (like docks) and mark touched
            const ctrl = this.form.get(controlName);
            if (ctrl) {
              const prev = ctrl.errors || {};
              ctrl.setErrors({ ...prev, server: msg });
              try { ctrl.markAsTouched(); } catch {}
            }
          }
        }
      }
    }

    // trim messages and remove duplicates (like docks)
    const seen = new Set<string>();
    this.errorMessage = globalMessages.filter(m => {
      const s = m.trim();
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    }).join(' ');
    if (this.errorMessage) {
      try { this.notification.error(this.errorMessage); } catch {}
    }
  }

}
