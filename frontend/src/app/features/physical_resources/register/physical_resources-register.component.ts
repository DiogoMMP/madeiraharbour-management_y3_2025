import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceCreateDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation.service';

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
    QualificationsCsv: [''] // simple comma-separated input for qualifications names
  });

  submitting = signal(false);
  error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.error.set(this.t.translate('ERRORS.FILL_REQUIRED') ?? 'Please fill required fields');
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

      // Qualifications: accept comma-separated list from a simple input
      if (values.QualificationsCsv && typeof values.QualificationsCsv === 'string' && values.QualificationsCsv.trim().length > 0) {
        payload.QualificationsNames = values.QualificationsCsv.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0);
      }

      await this.svc.create(payload);
      await this.router.navigate(['/physical-resources']);
    } catch (err: any) {
      // If backend returned validation errors, try to surface them
      if (err && err.error && err.error.Errors) {
        this.error.set(Array.isArray(err.error.Errors) ? err.error.Errors.join('; ') : String(err.error.Errors));
      } else {
        this.error.set(this.t.translate('ERRORS.FAILED_CREATE') ?? 'Failed to create physical resource');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
