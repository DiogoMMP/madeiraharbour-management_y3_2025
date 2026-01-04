import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { take } from 'rxjs/operators';
import { OperationPlansEditViewModel } from './operation_plans-edit.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { IOperationPlanDTO } from '../../dto/operation-plan.dto';

/**
 * Component for manually editing an Operation Plan (US 4.1.4)
 */
@Component({
  selector: 'app-operation-plans-edit',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './operation_plans-edit.component.html',
  styleUrls: ['./operation_plans-edit.component.css'],
  providers: [OperationPlansEditViewModel]
})
export class OperationPlansEditComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  public vm = inject(OperationPlansEditViewModel);
  public t = inject(TranslationService);

  editForm!: FormGroup;
  operationPlanId: string | null = null;

  // Component-level state for template
  isSaving = false;
  currentPlan: IOperationPlanDTO | null = null;
  error: string | null = null;

  ngOnInit(): void {
    console.log('🟢 OperationPlansEditComponent ngOnInit started');

    // Subscribe to ViewModel state changes
    this.vm.saving$.subscribe(saving => {
      console.log('🔄 Saving state changed:', saving);
      this.isSaving = saving;
      this.cdr.detectChanges();
    });

    this.vm.error$.subscribe(error => {
      console.log('🔄 Error state changed:', error);
      this.error = error;
      this.cdr.detectChanges();
    });

    this.operationPlanId = this.route.snapshot.paramMap.get('id');
    console.log('📋 Operation Plan ID from route:', this.operationPlanId);

    if (!this.operationPlanId) {
      console.error('❌ No operation plan ID found in route');
      this.vm.error$.next('OPERATION_PLANS.EDIT.ERROR_NO_ID');
      return;
    }

    console.log('🔨 Building form...');
    this.buildForm();
    console.log('✅ Form built successfully');

    console.log('📡 Loading operation plan:', this.operationPlanId);
    this.loadOperationPlan(this.operationPlanId);
  }

  private buildForm(): void {
    this.editForm = this.fb.group({
      day: this.fb.group({
        day: [1, [Validators.required, Validators.min(1), Validators.max(31)]],
        month: [1, [Validators.required, Validators.min(1), Validators.max(12)]],
        year: [2026, [Validators.required, Validators.min(2024), Validators.max(2030)]]
      }),
      docks: this.fb.array([]),
      resources: this.fb.array([]),
      staff: this.fb.array([]),
      changeReason: ['', [Validators.required, Validators.minLength(10)]],
      operations: this.fb.array([])
    });
  }

  private loadOperationPlan(id: string): void {
    console.log('⏳ loadOperationPlan called with ID:', id);
    this.vm.loadOperationPlan(id).pipe(take(1)).subscribe({
      next: (plan: IOperationPlanDTO | null) => {
        console.log('📦 loadOperationPlan received response:', plan);
        if (plan) {
          console.log('✅ Plan loaded successfully, populating form...');
          this.populateForm(plan);

          // Set currentPlan for display
          console.log('🔄 Setting component state: currentPlan set');
          this.currentPlan = plan;
          this.cdr.detectChanges();
          console.log('✅ UI updated with form data');
        } else {
          console.warn('⚠️ Plan is null - check ViewModel error$');
        }
      },
      error: (err: any) => {
        console.error('❌ Failed to load operation plan:', err);
        // Error already handled in ViewModel
      }
    });
  }

  private populateForm(plan: IOperationPlanDTO): void {
    console.log('🔵 populateForm called with plan:', plan);
    console.log('📦 Plan operations:', plan.operations);
    console.log('📦 Operations count:', plan.operations?.length || 0);

    // Populate Day
    if (plan.day) {
      this.editForm.patchValue({
        day: {
          day: plan.day.day,
          month: plan.day.month,
          year: plan.day.year
        }
      });
      console.log('📅 Day populated:', plan.day);
    }

    // Populate Docks
    const docksArray = this.editForm.get('docks') as FormArray;
    docksArray.clear();
    if (plan.docks && plan.docks.length > 0) {
      plan.docks.forEach((dock, index) => {
        console.log(`🚢 Adding dock ${index + 1}:`, dock);
        docksArray.push(this.fb.group({
          dockId: [dock.dockId, Validators.required]
        }));
      });
      console.log(`✅ ${docksArray.length} docks populated`);
    }

    // Populate Resources
    const resourcesArray = this.editForm.get('resources') as FormArray;
    resourcesArray.clear();
    if (plan.resources && plan.resources.length > 0) {
      plan.resources.forEach((resource, index) => {
        console.log(`🏗️ Adding resource ${index + 1}:`, resource);
        resourcesArray.push(this.fb.group({
          resourceId: [resource.resourceId, Validators.required],
          dockId: [resource.dockId, Validators.required],
          assignedStaffId: [resource.assignedStaffId]
        }));
      });
      console.log(`✅ ${resourcesArray.length} resources populated`);
    }

    // Populate Staff
    const staffArray = this.editForm.get('staff') as FormArray;
    staffArray.clear();
    if (plan.staff && plan.staff.length > 0) {
      plan.staff.forEach((staffMember, index) => {
        console.log(`👷 Adding staff ${index + 1}:`, staffMember);
        staffArray.push(this.fb.group({
          staffId: [staffMember.staffId, Validators.required],
          dockId: [staffMember.dockId, Validators.required],
          assignedResourceId: [staffMember.assignedResourceId]
        }));
      });
      console.log(`✅ ${staffArray.length} staff members populated`);
    }

    // Populate Operations
    const operationsArray = this.editForm.get('operations') as FormArray;
    operationsArray.clear();
    console.log('🧹 FormArray cleared, length:', operationsArray.length);

    if (!plan.operations || plan.operations.length === 0) {
      console.warn('⚠️ No operations found in plan');
      this.vm.error$.next('OPERATION_PLANS.EDIT.ERROR_NO_OPERATIONS');
      return;
    }

    plan.operations.forEach((op, index) => {
      console.log(`📝 Adding operation ${index + 1}:`, op);
      const formGroup = this.fb.group({
        imo: [op.imo],
        operationType: [op.operationType],
        dockId: [op.dockId],
        startHour: [op.timeWindow?.startHour, [Validators.required, Validators.min(0), Validators.max(23)]],
        endHour: [op.timeWindow?.endHour, [Validators.required, Validators.min(0), Validators.max(23)]],
        assignedResourceId: [op.assignedResourceId, Validators.required],
        assignedStaffId: [op.assignedStaffId, Validators.required]
      });
      console.log(`📝 FormGroup created for operation ${index + 1}:`, formGroup.value);
      operationsArray.push(formGroup);
      console.log(`📝 FormArray length after push: ${operationsArray.length}`);
    });

    console.log(`✅ Form fully populated with ${operationsArray.length} operations`);
    console.log('📋 Complete form value:', this.editForm.value);

    // Force Angular to detect the changes and re-render the template
    this.cdr.detectChanges();
    console.log('✅ Change detection triggered after form population');
  }

  get operations(): FormArray {
    const ops = this.editForm.get('operations') as FormArray;
    console.log('🔍 operations getter called, length:', ops?.length || 0);
    return ops;
  }

  get docks(): FormArray {
    return this.editForm.get('docks') as FormArray;
  }

  get resources(): FormArray {
    return this.editForm.get('resources') as FormArray;
  }

  get staff(): FormArray {
    return this.editForm.get('staff') as FormArray;
  }

  addDock(): void {
    this.docks.push(this.fb.group({
      dockId: ['', Validators.required]
    }));
  }

  addResource(): void {
    this.resources.push(this.fb.group({
      resourceId: ['', Validators.required],
      dockId: ['', Validators.required],
      assignedStaffId: [null]
    }));
  }

  removeResource(index: number): void {
    this.resources.removeAt(index);
  }

  addStaff(): void {
    this.staff.push(this.fb.group({
      staffId: ['', Validators.required],
      dockId: ['', Validators.required],
      assignedResourceId: [null]
    }));
  }

  removeStaff(index: number): void {
    this.staff.removeAt(index);
  }

  async onSubmit(): Promise<void> {
    console.log('🔵 onSubmit called');
    console.log('📋 Form valid:', this.editForm.valid);
    console.log('📋 Form value:', this.editForm.value);
    console.log('📋 Form errors:', this.editForm.errors);

    // Log each control's validation state
    Object.keys(this.editForm.controls).forEach(key => {
      const control = this.editForm.get(key);
      console.log(`📋 Control ${key}:`, {
        valid: control?.valid,
        errors: control?.errors,
        value: control?.value
      });
    });

    if (this.editForm.invalid) {
      console.warn('⚠️ Form is invalid');
      console.warn('📋 Invalid controls:');
      Object.keys(this.editForm.controls).forEach(key => {
        const control = this.editForm.get(key);
        if (control?.invalid) {
          console.warn(`  - ${key}:`, control.errors);
        }
      });
      this.editForm.markAllAsTouched();
      return;
    }

    if (!this.operationPlanId) {
      console.error('❌ No operation plan ID');
      return;
    }

    const formValue = this.editForm.value;
    console.log('📦 Form value:', formValue);
    console.log('📝 Change reason:', formValue.changeReason);

    try {
      const updateDTO = this.buildUpdateDTO(formValue);
      console.log('📤 Update DTO:', JSON.stringify(updateDTO, null, 2));
      console.log('🚀 Calling ViewModel updateOperationPlan...');
      this.vm.updateOperationPlan(this.operationPlanId, updateDTO, formValue.changeReason);
    } catch (error) {
      console.error('❌ Error in onSubmit:', error);
      if (error instanceof Error) {
        console.error('📋 Error message:', error.message);
        console.error('📋 Error stack:', error.stack);
      }
    }
  }

  private buildUpdateDTO(formValue: any): Partial<IOperationPlanDTO> {
    if (!this.currentPlan) {
      throw new Error('No current plan loaded');
    }

    return {
      imo: this.currentPlan.imo,
      day: {
        day: Number(formValue.day.day),
        month: Number(formValue.day.month),
        year: Number(formValue.day.year)
      },
      docks: formValue.docks.map((dock: any) => ({
        dockId: dock.dockId
      })),
      resources: formValue.resources.map((resource: any) => ({
        resourceId: resource.resourceId,
        dockId: resource.dockId,
        assignedStaffId: resource.assignedStaffId || null
      })),
      staff: formValue.staff.map((staffMember: any) => ({
        staffId: staffMember.staffId,
        dockId: staffMember.dockId,
        assignedResourceId: staffMember.assignedResourceId || null
      })),
      operations: formValue.operations.map((op: any) => ({
        imo: op.imo,
        operationType: op.operationType,
        dockId: op.dockId,
        timeWindow: {
          startHour: Number(op.startHour),
          endHour: Number(op.endHour)
        },
        assignedResourceId: op.assignedResourceId,
        assignedStaffId: op.assignedStaffId
      }))
    };
  }

  onCancel(): void {
    this.router.navigate(['/operation-plans']);
  }
}

