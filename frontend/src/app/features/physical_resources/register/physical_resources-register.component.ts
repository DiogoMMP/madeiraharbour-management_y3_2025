import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceCreateDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';

@Component({
  selector: 'app-physical-resources-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: 'physical_resources-register.component.html',
  styleUrls: ['physical_resources-register.component.css'],
  host: { class: 'page-physical-resources-register' }
})
export class PhysicalResourcesRegisterComponent {
  private fb = inject(FormBuilder);
  private svc = inject(PhysicalResourcesService);
  private router = inject(Router);
  t = inject(TranslationService);
  private http = inject(HttpClient);
  private notifier = inject(NotificationService);
  constructor() {
    // subscribe to type changes to adjust operational capacity validators
    const typeControl = this.form.get('PhysicalResourceType');
    typeControl?.valueChanges.subscribe((v) => this.onTypeChange(v));
    void this.ngOnInit();
  }

  // Days used for OperationalWindow keys (use English day names because backend parses DayOfWeek)
  private days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

  // Add additional form controls that map to backend create DTO optional fields.
  form = this.fb.group({
    PhysicalResourceId: ['', Validators.required],
    Description: [''],
    PhysicalResourceType: [''],
    SetupMinutes: [null],

    // OperationalCapacity sub-fields (optional)
    OperationalCapacity_CapacityKind: [''],
    OperationalCapacity_GenericValue: [null],
    OperationalCapacity_ContainersPerHour: [null],
    OperationalCapacity_ContainersPerTrip: [null],
    OperationalCapacity_AverageSpeedKmph: [null],

    // Operational window: one control per day (format: "07:00-12:00;13:00-17:00")
    OperationalWindow_Monday: [''],
    OperationalWindow_Tuesday: [''],
    OperationalWindow_Wednesday: [''],
    OperationalWindow_Thursday: [''],
    OperationalWindow_Friday: [''],
    OperationalWindow_Saturday: [''],
    OperationalWindow_Sunday: [''],

    // Assignments and qualifications
    AssignedDockName: [''],
    AssignedStorageAreaId: [''],
    QualificationsSelected: [[] as string[]]
  });

  submitting = signal(false);
  error = signal<string | null>(null);
  qualificationsOptions = signal<string[]>([]);
  // resource types loaded from backend (e.g. FixedCrane, MobileCrane, Truck, Other)
  resourceTypes = signal<string[]>([]);

  // Helper to check if a qualification is selected
  isQualificationSelected(name: string): boolean {
    const arr = this.form.get('QualificationsSelected')?.value as string[] | null;
    return Array.isArray(arr) && arr.indexOf(name) !== -1;
  }

  // Toggle a qualification in the QualificationsSelected array
  toggleQualification(name: string): void {
    const ctrl = this.form.get('QualificationsSelected');
    if (!ctrl) return;
    const arr = Array.isArray(ctrl.value) ? [...ctrl.value] : [];
    const idx = arr.indexOf(name);
    if (idx === -1) arr.push(name);
    else arr.splice(idx, 1);
    ctrl.setValue(arr);
    ctrl.markAsDirty();
    ctrl.updateValueAndValidity();
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.error.set(this.t.translate('ERRORS.FILL_REQUIRED') ?? 'Please fill required fields');
      this.notifier.error(this.error() || 'Please fix validation errors');
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      // Build payload matching PhysicalResourceCreateDTO expected by backend
      const values = this.form.value;

      const payload: PhysicalResourceCreateDTO = {
        PhysicalResourceId: values.PhysicalResourceId!,
        Description: values.Description || null,
        PhysicalResourceType: values.PhysicalResourceType || null,
        SetupMinutes: values.SetupMinutes != null ? Number(values.SetupMinutes) : null,
        AssignedDockName: values.AssignedDockName || null,
        AssignedStorageAreaId: values.AssignedStorageAreaId || null,
        OperationalCapacity: null,
        OperationalWindow: null,
        QualificationsNames: null
      };

      // Populate OperationalCapacity only if any of its subfields are provided (non-null/ non-empty)
      const hasOpCap = values.OperationalCapacity_CapacityKind || values.OperationalCapacity_GenericValue != null || values.OperationalCapacity_ContainersPerHour != null || values.OperationalCapacity_ContainersPerTrip != null || values.OperationalCapacity_AverageSpeedKmph != null;
      if (hasOpCap) {
        payload.OperationalCapacity = {
          capacityKind: values.OperationalCapacity_CapacityKind || null,
          genericValue: values.OperationalCapacity_GenericValue != null ? Number(values.OperationalCapacity_GenericValue) : null,
          containersPerHour: values.OperationalCapacity_ContainersPerHour != null ? Number(values.OperationalCapacity_ContainersPerHour) : null,
          containersPerTrip: values.OperationalCapacity_ContainersPerTrip != null ? Number(values.OperationalCapacity_ContainersPerTrip) : null,
          averageSpeedKmph: values.OperationalCapacity_AverageSpeedKmph != null ? Number(values.OperationalCapacity_AverageSpeedKmph) : null
        };
      }

      // Build OperationalWindow dictionary from per-day inputs. Only include days with non-empty values.
      const opWindow: Record<string,string> = {};
      for (const d of this.days) {
        const key = `OperationalWindow_${d}` as keyof typeof values;
        const val = values[key];
        if (val && typeof val === 'string' && val.trim().length > 0) {
          // use DayOfWeek name as key (e.g. "Monday"). Backend mapper accepts full names and short names.
          opWindow[d] = val.trim();
        }
      }
      if (Object.keys(opWindow).length > 0) payload.OperationalWindow = opWindow;

      // Qualifications: use selected array from multi-select if provided
      if (Array.isArray(values.QualificationsSelected) && values.QualificationsSelected.length > 0) payload.QualificationsNames = values.QualificationsSelected;

      await this.svc.create(payload);
      this.notifier.success(this.t.translate('PHYSICAL_RESOURCES.CREATED') ?? 'Physical resource created');
      await this.router.navigate(['/physical-resources']);
    } catch (err: any) {
      // If backend returned validation errors, try to surface them
      if (err && err.error && err.error.Errors) {
        this.error.set(Array.isArray(err.error.Errors) ? err.error.Errors.join('; ') : String(err.error.Errors));
        this.notifier.error(this.error() || (this.t.translate('ERRORS.FAILED_CREATE') ?? 'Failed to create physical resource'));
      } else {
        const msg = this.t.translate('ERRORS.FAILED_CREATE') ?? 'Failed to create physical resource';
        this.error.set(msg);
        this.notifier.error(msg);
      }
    } finally {
      this.submitting.set(false);
    }
  }

  async ngOnInit(): Promise<void> {
    // load qualifications options for multi-select
    try {
      const api = '/api/Qualification';
      const raw = await firstValueFrom(this.http.get<any[]>(api));
      const opts = (raw ?? []).map(r => r.qualificationName ?? r.QualificationName ?? '').filter((s: string) => !!s);
      this.qualificationsOptions.set(opts);
    } catch (e) { /* ignore */ }

    // load physical resource types from backend if endpoint exists
    try {
      const api = '/api/PhysicalResource/types';
      const raw = await firstValueFrom(this.http.get<any[]>(api));
      const opts = (raw ?? []).map(r => (r.name ?? r.type ?? r) as string).filter((s: string) => !!s);
      this.resourceTypes.set(opts);
    } catch (e) {
      // fallback to a reasonable default list if backend endpoint not available
      this.resourceTypes.set(['FixedCrane', 'MobileCrane', 'Truck', 'Other']);
    }
  }

  get selectedType(): string | null {
    return this.form.get('PhysicalResourceType')?.value ?? null;
  }

  private onTypeChange(v: string | null): void {
    const gc = (name: string) => this.form.get(name) as any;
    gc('OperationalCapacity_GenericValue')?.clearValidators();
    gc('OperationalCapacity_ContainersPerHour')?.clearValidators();
    gc('OperationalCapacity_ContainersPerTrip')?.clearValidators();
    gc('OperationalCapacity_AverageSpeedKmph')?.clearValidators();

    switch (v) {
      case 'FixedCrane':
        gc('OperationalCapacity_ContainersPerHour')?.setValidators([Validators.required, Validators.min(0.000001)]);
        this.form.patchValue({ OperationalCapacity_CapacityKind: 'Crane' }, { emitEvent: false });
        break;
      case 'MobileCrane':
        gc('OperationalCapacity_ContainersPerHour')?.setValidators([Validators.required, Validators.min(0.000001)]);
        gc('OperationalCapacity_AverageSpeedKmph')?.setValidators([Validators.required, Validators.min(0.000001)]);
        this.form.patchValue({ OperationalCapacity_CapacityKind: 'Crane' }, { emitEvent: false });
        break;
      case 'Truck':
        gc('OperationalCapacity_ContainersPerTrip')?.setValidators([Validators.required, Validators.min(1)]);
        gc('OperationalCapacity_AverageSpeedKmph')?.setValidators([Validators.required, Validators.min(0.000001)]);
        this.form.patchValue({ OperationalCapacity_CapacityKind: 'Truck' }, { emitEvent: false });
        break;
      default:
        gc('OperationalCapacity_GenericValue')?.setValidators([Validators.required, Validators.min(1)]);
        this.form.patchValue({ OperationalCapacity_CapacityKind: 'Generic' }, { emitEvent: false });
        break;
    }

    // Clear non relevant values
    switch (v) {
      case 'FixedCrane':
        this.form.patchValue({ OperationalCapacity_GenericValue: null, OperationalCapacity_ContainersPerTrip: null, OperationalCapacity_AverageSpeedKmph: null }, { emitEvent: false });
        break;
      case 'MobileCrane':
        this.form.patchValue({ OperationalCapacity_GenericValue: null, OperationalCapacity_ContainersPerTrip: null }, { emitEvent: false });
        break;
      case 'Truck':
        this.form.patchValue({ OperationalCapacity_GenericValue: null, OperationalCapacity_ContainersPerHour: null }, { emitEvent: false });
        break;
      default:
        this.form.patchValue({ OperationalCapacity_ContainersPerHour: null, OperationalCapacity_ContainersPerTrip: null, OperationalCapacity_AverageSpeedKmph: null }, { emitEvent: false });
        break;
    }

    gc('OperationalCapacity_GenericValue')?.updateValueAndValidity({ emitEvent: false });
    gc('OperationalCapacity_ContainersPerHour')?.updateValueAndValidity({ emitEvent: false });
    gc('OperationalCapacity_ContainersPerTrip')?.updateValueAndValidity({ emitEvent: false });
    gc('OperationalCapacity_AverageSpeedKmph')?.updateValueAndValidity({ emitEvent: false });
  }
}
