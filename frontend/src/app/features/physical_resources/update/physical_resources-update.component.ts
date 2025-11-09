import { Component, ChangeDetectionStrategy, signal, inject, computed } from '@angular/core';
import { Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceDTO, PhysicalResourceUpdateDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';

@Component({
  selector: 'app-physical-resources-update',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: 'physical_resources-update.component.html',
  styleUrls: ['physical_resources-update.component.css'],
  host: { class: 'page-physical-resources-update' }
})
export class PhysicalResourcesUpdateComponent {
  private svc = inject(PhysicalResourcesService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  t = inject(TranslationService);
  // qualification options loaded from backend
  qualificationsOptions = signal<string[]>([]);

  items = signal<PhysicalResourceDTO[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  item = signal<PhysicalResourceDTO | null>(null);

  id = computed(() => this.route.snapshot.paramMap.get('id'));

  // Days used for OperationalWindow keys (backend expects DayOfWeek names)
  private days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

  form = this.fb.group({
    Description: [''],
    PhysicalResourceType: [''],
    SetupMinutes: [null],

    // OperationalCapacity flattened fields
    OperationalCapacity_CapacityKind: [''],
    OperationalCapacity_GenericValue: [null],
    OperationalCapacity_ContainersPerHour: [null],
    OperationalCapacity_ContainersPerTrip: [null],
    OperationalCapacity_AverageSpeedKmph: [null],

    // OperationalWindow per-day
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

  private http = inject(HttpClient);
  private notifier = inject(NotificationService);

  constructor() {
    void this.init();
    // react to type changes to show/hide and validate OperationalCapacity fields
    const typeControl = this.form.get('PhysicalResourceType');
    typeControl?.valueChanges.subscribe((v) => this.onTypeChange(v));
  }

  get selectedType(): string | null {
    return this.form.get('PhysicalResourceType')?.value ?? null;
  }

  // Helper to check if a qualification is selected
  isQualificationSelected(name: string): boolean {
    const arr = this.form.get('QualificationsSelected')?.value as string[] | null;
    return Array.isArray(arr) && arr.indexOf(name) !== -1;
  }

  // Toggle qualification selection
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

  private onTypeChange(v: string | null): void {
    // clear previous validators
    const gc = (name: string) => this.form.get(name) as any;

    // remove all validators first
    gc('OperationalCapacity_GenericValue')?.clearValidators();
    gc('OperationalCapacity_ContainersPerHour')?.clearValidators();
    gc('OperationalCapacity_ContainersPerTrip')?.clearValidators();
    gc('OperationalCapacity_AverageSpeedKmph')?.clearValidators();

    // set appropriate validators based on type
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
        // Other / empty
        gc('OperationalCapacity_GenericValue')?.setValidators([Validators.required, Validators.min(1)]);
        this.form.patchValue({ OperationalCapacity_CapacityKind: 'Generic' }, { emitEvent: false });
        break;
    }

    // Clear values that are not relevant for the selected type to avoid sending stale fields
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
        // Other
        this.form.patchValue({ OperationalCapacity_ContainersPerHour: null, OperationalCapacity_ContainersPerTrip: null, OperationalCapacity_AverageSpeedKmph: null }, { emitEvent: false });
        break;
    }

    // update validity
    gc('OperationalCapacity_GenericValue')?.updateValueAndValidity({ emitEvent: false });
    gc('OperationalCapacity_ContainersPerHour')?.updateValueAndValidity({ emitEvent: false });
    gc('OperationalCapacity_ContainersPerTrip')?.updateValueAndValidity({ emitEvent: false });
    gc('OperationalCapacity_AverageSpeedKmph')?.updateValueAndValidity({ emitEvent: false });
  }

  async init(): Promise<void> {
    const id = this.id();
    // load qualifications options once
    void this.loadQualificationsOptions();
    if (id) {
      await this.loadItem(id);
    } else {
      await this.loadList();
    }
  }

  async loadQualificationsOptions(): Promise<void> {
    try {
      const api = '/api/Qualification';
      const raw = await firstValueFrom(this.http.get<any[]>(api));
      const opts = (raw ?? []).map(r => r.qualificationName ?? r.QualificationName ?? '').filter((s: string) => !!s);
      this.qualificationsOptions.set(opts);
    } catch (e) {
      // ignore failures; qualifications will be empty
    }
  }

  async loadList(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.svc.list();
      this.items.set(res);
      this.error.set(null);
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load resources');
    } finally {
      this.loading.set(false);
    }
  }

  async loadItem(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const it = await this.svc.get(id);
      this.item.set(it);
      // populate form with all editable fields expected by backend
      const patch: any = {
        Description: it.Description ?? '',
        PhysicalResourceType: it.PhysicalResourceType ?? '',
        SetupMinutes: it.SetupMinutes != null ? it.SetupMinutes : null,

        // OperationalCapacity flattened fields
        OperationalCapacity_CapacityKind: it.OperationalCapacity?.capacityKind ?? '',
        OperationalCapacity_GenericValue: it.OperationalCapacity?.genericValue ?? null,
        OperationalCapacity_ContainersPerHour: it.OperationalCapacity?.containersPerHour ?? null,
        OperationalCapacity_ContainersPerTrip: it.OperationalCapacity?.containersPerTrip ?? null,
        OperationalCapacity_AverageSpeedKmph: it.OperationalCapacity?.averageSpeedKmph ?? null,

        // Assignments
        AssignedDockName: it.AssignedDockName ?? '',
        AssignedStorageAreaId: it.AssignedStorageAreaId ?? '',

        // Qualifications: keep as array for multi-select
        QualificationsSelected: Array.isArray(it.Qualifications) ? it.Qualifications : []
      } as any;

      // OperationalWindow per-day fields
      for (const d of this.days) {
        const key = `OperationalWindow_${d}`;
        (patch as any)[key] = it.OperationalWindow && it.OperationalWindow[d] ? it.OperationalWindow[d] : '';
      }

      this.form.patchValue(patch as any);
       this.error.set(null);
     } catch (err) {
       this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load item');
     } finally {
       this.loading.set(false);
     }
   }

   goToEdit(id: string): void {
     void this.router.navigate(['/physical-resources/update', id]);
   }

   async submit(): Promise<void> {
     const id = this.id();
     if (!id) return;
     if (this.form.invalid) {
       this.error.set(this.t.translate('ERRORS.FILL_REQUIRED') ?? 'Please fill required fields');
       this.notifier.error(this.error() || 'Please fix validation errors');
       return;
     }
     this.loading.set(true);
     this.error.set(null);
     try {
      const values = this.form.value as any;

      const payload: PhysicalResourceUpdateDTO = {
        Description: values.Description || null,
        PhysicalResourceType: values.PhysicalResourceType || null,
        SetupMinutes: values.SetupMinutes != null ? Number(values.SetupMinutes) : null,
        OperationalCapacity: null,
        OperationalWindow: null,
        AssignedDockName: values.AssignedDockName || null,
        AssignedStorageAreaId: values.AssignedStorageAreaId || null,
        Qualifications: null
      };

      // Build OperationalCapacity if any subfield present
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

      // Build OperationalWindow dictionary from per-day inputs. If all empty, leave null to preserve previous value server-side
      const opWindow: Record<string,string> = {};
      for (const d of this.days) {
        const key = `OperationalWindow_${d}`;
        const val = values[key];
        if (val && typeof val === 'string' && val.trim().length > 0) opWindow[d] = val.trim();
      }
      if (Object.keys(opWindow).length > 0) payload.OperationalWindow = opWindow;

      // Qualifications: use selected array from multi-select
      if (Array.isArray(values.QualificationsSelected) && values.QualificationsSelected.length > 0) payload.Qualifications = values.QualificationsSelected;

      await this.svc.update(id, payload);
       this.notifier.success(this.t.translate('PHYSICAL_RESOURCES.UPDATED') ?? 'Physical resource updated');
       await this.router.navigate(['/physical-resources']);
     } catch (err: any) {
       this.error.set(this.t.translate('ERRORS.FAILED_CREATE') ?? 'Failed to update resource');
       this.notifier.error(this.error() || 'Failed to update resource');
     } finally {
       this.loading.set(false);
     }
   }

   back(): void {
     void this.router.navigate(['/physical-resources']);
   }
 }
