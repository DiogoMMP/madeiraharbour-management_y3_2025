import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup, ValidationErrors } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { VesselsService } from '../data/vessels.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';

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
    private notification: NotificationService
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      imo: ['', [Validators.required]],
      vesselName: ['', [Validators.required]],
      size: [null, [Validators.min(0)]],
      vesselTypeName: ['', [Validators.required]],
      dockId: [''],
      shippingAgentId: ['']
    });

    this.imoParam = this.route.snapshot.paramMap.get('id');
    if (this.imoParam) {
      this.load(this.imoParam);
    }

    // load vessel types for the select
    void this.loadVesselTypes();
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

  async loadVesselTypes() {
    this.vesselTypesLoading = true;
    this.vesselTypesError = null;
    try {
      const list = await fetch('/api/VesselType').then(r => r.json());
      const arr = list ?? [];
      const names = arr.map((i: any) => i.VesselTypeName ?? i.vesselTypeName ?? i.name ?? i.Name ?? i.vtName ?? (i.VesselType && i.VesselType.VesselTypeName)).filter((n: any) => typeof n === 'string' && n.trim().length > 0).map((s: string) => s.trim());
      this.vesselTypesOptions = (Array.from(new Set(names as string[])) as string[]).sort((a, b) => a.localeCompare(b));
    } catch (err: any) {
      console.warn('Failed to load vessel types', err);
      this.vesselTypesOptions = [];
      this.vesselTypesError = this.t.translate('VESSELS.FAILED_LOAD_VESSEL_TYPES') || this.t.translate('DOCKS.FAILED_LOAD_VESSEL_TYPES');
    } finally {
      this.vesselTypesLoading = false;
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

  submit() {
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
    const raw = this.form.value;
    const payload = {
      imo: raw.imo,
      vesselName: raw.vesselName,
      size: Number(raw.size) || 0,
      vesselTypeName: raw.vesselTypeName || null,
      shippingAgentId: raw.shippingAgentId || null
    };

    this.vessels.update(this.imoParam, payload).subscribe({
      next: () => {
        this._submitting = false;
        this.notification.success(this.t.translate('VESSELS.UPDATED') || 'Vessel updated');
        this.router.navigate(['/vessels']);
      },
      error: (err: HttpErrorResponse) => {
        this._submitting = false;
        this.handleServerError(err);
      }
    });
  }

  private mapServerFieldToControl(field: string) {
    if (!field) return null;
    const f = field.toString().toLowerCase();
    if (f.includes('imo')) return 'imo';
    if (f.includes('vesselname') || f.includes('vessel_name') || f.includes('name')) return 'vesselName';
    if (f.includes('size')) return 'size';
    if (f.includes('vesseltype') || f.includes('vesseltypename')) return 'vesselTypeName';
    if (f.includes('dock')) return 'dockId';
    if (f.includes('agent') || f.includes('shippingagent')) return 'shippingAgentId';
    return null;
  }

  private handleServerError(err: any) {
    const messages: string[] = [];
    if (err instanceof HttpErrorResponse) {
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      if (err.status) messages.push(statusLine);
      const body = err.error;
      if (body) {
        if (typeof body === 'string') { messages.push(body); }
        else if (Array.isArray(body)) { messages.push(...body.map(String)); }
        else {
          if (body.Errors && Array.isArray(body.Errors)) messages.push(...body.Errors.map(String));
          if (body.errors && typeof body.errors === 'object') {
            for (const [field, val] of Object.entries(body.errors)) {
              const msg = Array.isArray(val) ? val.join(' ') : String(val);
              messages.push(`${field}: ${msg}`);
              const controlName = this.mapServerFieldToControl(field);
              if (controlName) {
                const ctrl = this.form.get(controlName);
                if (ctrl) { const prev = ctrl.errors || {}; ctrl.setErrors({ ...prev, server: msg }); ctrl.markAsTouched(); }
              }
            }
            if (body.detail) messages.push(body.detail);
            if (body.title) messages.push(body.title);
            if (body.Message) messages.push(body.Message);
          }
        }
      } else { messages.push(err.message || 'Unknown server error'); }
    } else { messages.push(err?.message ?? String(err)); }

    const final = messages.filter(Boolean).join(' - ');
    this.errorMessage = final || (this.t.translate('VESSELS.FAILED_CREATE') || this.t.translate('ERRORS.FAILED_CREATE'));
    this.notification.error(this.errorMessage);
  }

}
