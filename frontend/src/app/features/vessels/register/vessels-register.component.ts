import { Component, OnInit, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup, ValidationErrors } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { VesselsService } from '../data/vessels.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';

/**
 * VesselsRegisterComponent - form to create a new vessel
 */
@Component({
  selector: 'app-vessels-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './vessels-register.component.html',
  styleUrls: ['./vessels-register.component.css']
})
export class VesselsRegisterComponent implements OnInit, OnDestroy {
  form!: FormGroup;
  private _submitting = false;
  formSubmitted = false;
  errorMessage: string | null = null;

  vesselTypesOptions: string[] = [];
  vesselTypesLoading = false;
  vesselTypesError: string | null = null;

  // inject services
  constructor(
    private fb: FormBuilder,
    private vessels: VesselsService,
    private router: Router,
    public t: TranslationService,
    private http: HttpClient,
    private notification: NotificationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.form = this.fb.group({
      imo: ['', [Validators.required]],
      vesselName: ['', [Validators.required]],
      size: [null, [Validators.min(0)]],
      vesselTypeName: ['', [Validators.required]],
      shippingAgentId: ['']
    });

    void this.loadVesselTypes();
  }

  ngOnDestroy(): void {
    // no-op
  }

  // public wrapper to refresh vessel types
  refreshVesselTypes() {
    void this.loadVesselTypes();
  }

  // changed from private to public so template can call it
  async loadVesselTypes() {
    this.vesselTypesLoading = true;
    this.vesselTypesError = null;
    try {
      const list = await firstValueFrom(this.http.get<any[]>('/api/VesselType'));
      const arr = list ?? [];
      const names = arr.map(i => {
        if (!i) return undefined;
        return i.VesselTypeName ?? i.vesselTypeName ?? i.name ?? i.Name ?? i.vtName ?? (i.VesselType && i.VesselType.VesselTypeName);
      }).filter((n: any) => typeof n === 'string' && n.trim().length > 0).map((s: string) => s.trim());
      this.vesselTypesOptions = Array.from(new Set(names)).sort((a,b)=>a.localeCompare(b));
      if (this.vesselTypesOptions.length === 0) {
        this.vesselTypesError = this.t.translate('VESSELS.NO_VESSEL_TYPES') || this.t.translate('DOCKS.NO_VESSEL_TYPES');
        this.notification.info(this.vesselTypesError);
      }
      try { this.cdr.detectChanges(); } catch {}
    } catch (err: any) {
      console.warn('Failed to load vessel types', err);
      this.vesselTypesOptions = [];
      this.vesselTypesError = (err && err.message) ? String(err.message) : this.t.translate('VESSELS.FAILED_LOAD_VESSEL_TYPES') || this.t.translate('DOCKS.FAILED_LOAD_VESSEL_TYPES');
      this.notification.error(this.vesselTypesError);
      try { this.cdr.detectChanges(); } catch {}
    } finally {
      this.vesselTypesLoading = false;
    }
  }

  submitting() { return this._submitting; }
  error() { return this.errorMessage; }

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
    const payload = {
      imo: raw.imo,
      vesselName: raw.vesselName,
      size: Number(raw.size) || 0,
      vesselTypeName: raw.vesselTypeName || null,
      dockId: undefined as string | undefined,
      shippingAgentId: raw.shippingAgentId || null
    };

    this.vessels.create(payload).subscribe({
      next: () => {
        this._submitting = false;
        this.notification.success(this.t.translate('VESSELS.CREATED') || 'Vessel created');
        this.router.navigate(['/vessels']);
      },
      error: (err) => {
        console.error('create vessel failed', err);
        this._submitting = false;
        this.handleServerError(err);
      }
    });
  }

  // cancel is handled by routerLink in the template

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
    const setFields: string[] = [];

    if (err instanceof HttpErrorResponse) {
      // Prefer status line for non-400 errors
      if (err.status && err.status !== 400) {
        const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
        if (statusLine) messages.push(statusLine);
      }

      const body = err.error;
      if (body) {
        if (typeof body === 'string') {
          messages.push(body);
        } else if (Array.isArray(body)) {
          messages.push(...body.map(String));
        } else if (typeof body === 'object') {
          if (body.Errors && Array.isArray(body.Errors)) messages.push(...body.Errors.map(String));

          if (body.errors && typeof body.errors === 'object') {
            for (const [field, val] of Object.entries(body.errors)) {
              const msg = Array.isArray(val) ? val.join(' ') : String(val);
              messages.push(`${field}: ${msg}`);
              const controlName = this.mapServerFieldToControl(field);
              if (controlName) {
                const ctrl = this.form.get(controlName);
                if (ctrl) {
                  const prev = ctrl.errors || {};
                  ctrl.setErrors({ ...prev, server: msg });
                  try { ctrl.markAsTouched(); } catch {}
                  try { ctrl.updateValueAndValidity({ onlySelf: true, emitEvent: false }); } catch {}
                  setFields.push(controlName);
                }
              }
            }
          }
        }
      } else {
        messages.push(err.message || 'Unknown server error');
      }
    } else {
      // non-HttpErrorResponse (plain object or string)
      if (typeof err === 'string') messages.push(err);
      else if (Array.isArray(err)) messages.push(...err.map(String));
      else if (err && typeof err === 'object') {
        if (err.Errors && Array.isArray(err.Errors)) messages.push(...err.Errors.map(String));
        if (err.errors && typeof err.errors === 'object') {
          for (const [field, val] of Object.entries(err.errors)) {
            const msg = Array.isArray(val) ? val.join(' ') : String(val);
            messages.push(`${field}: ${msg}`);
            const controlName = this.mapServerFieldToControl(field);
            if (controlName) {
              const ctrl = this.form.get(controlName);
              if (ctrl) {
                const prev = ctrl.errors || {};
                ctrl.setErrors({ ...prev, server: msg });
                try { ctrl.markAsTouched(); } catch {}
                try { ctrl.updateValueAndValidity({ onlySelf: true, emitEvent: false }); } catch {}
                setFields.push(controlName);
              }
            }
          }
        }
      } else {
        messages.push(String(err));
      }
    }

    // Deduplicate and set errorMessage
    const seen = new Set<string>();
    this.errorMessage = messages.filter(m => {
      const s = (m || '').toString().trim();
      if (!s) return false;
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    }).join(' ');

    if (setFields.length) {
      // ensure the template sees touched/invalid state
      try { this.cdr.detectChanges(); } catch (e) { /* ignore */ }
    }

    if (this.errorMessage) {
      try { this.notification.error(this.errorMessage); } catch (e) { /* ignore */ }
      try { this.cdr.detectChanges(); } catch (e) { /* ignore */ }
    }
  }
}
