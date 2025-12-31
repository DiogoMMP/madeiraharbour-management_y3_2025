// src/app/features/vessel_visit_execution/components/update-operations/vessel_visit_execution-update-operations.component.ts
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { VveUpdateOperationsViewModel, ExtendedOperation } from './vessel_visit_execution-update-operations.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-vve-update-operations',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ReactiveFormsModule],
  templateUrl: './vessel_visit_execution-update-operations.component.html',
  styleUrls: ['./vessel_visit_execution-update-operations.component.css'],
  providers: [VveUpdateOperationsViewModel]
})
export class VesselVisitExecutionUpdateOperationsComponent implements OnInit {
  vm = inject(VveUpdateOperationsViewModel);
  t = inject(TranslationService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);

  // Popup Form State
  showModal = false;
  isEditMode = false;
  editId: string | null = null;
  form: FormGroup;

  constructor() {
    this.form = this.fb.group({
      operationType: ['Loading', Validators.required],
      startTime: ['', Validators.required],
      endTime: ['', Validators.required],
      // resourceId and staffId are optional: user can assign none, one or both
      resourceId: [''],
      staffId: [''],
      status: ['Pending']
    });
  }

  ngOnInit() {
    // Subscribe to route params to handle navigation and log diagnostic info
    this.route.paramMap.subscribe(pm => {
      const id = pm.get('id');
      console.debug('VesselVisitExecutionUpdateOperationsComponent ngOnInit - route param id:', id);
      if (id) {
        this.vm.loadData(id);
      } else {
        console.warn('No VVE id found in route params for update-operations');
      }
    });
  }

  // --- Modal Logic ---

  openCreateModal() {
    this.isEditMode = false;
    this.editId = null;
    this.form.reset({
      operationType: 'Loading',
      status: 'Pending',
      startTime: new Date().toISOString().slice(0, 16),
      resourceId: '',
      staffId: ''
    });
    this.showModal = true;
  }

  openEditModal(op: ExtendedOperation) {
    this.isEditMode = true;
    this.editId = op.id!;
    this.form.patchValue({
      operationType: op.operationType,
      startTime: op.startTime.substring(0, 16), // Slice for datetime-local
      endTime: op.endTime.substring(0, 16),
      resourceId: op.resourceId || '',
      staffId: op.staffId || '',
      status: op.status
    });
    // load staff for the resource so the staff select is populated
    if (op.resourceId) {
      this.vm.loadStaffForResource(op.resourceId);
    }
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
  }

  onSubmitForm() {
    if (this.form.valid) {
      const formVal = this.form.value;
      const dto = {
        operationType: formVal.operationType,
        startTime: new Date(formVal.startTime).toISOString(),
        endTime: new Date(formVal.endTime).toISOString(),
        resourceName: formVal.resourceName || '',
        resourceId: formVal.resourceId || undefined,
        staffId: formVal.staffId || undefined,
        status: formVal.status,
        delayMinutes: 0 // Recalculated by VM
      };

      if (this.isEditMode && this.editId) {
        this.vm.updateOperation(this.editId, dto);
      } else {
        this.vm.addOperation(dto as any);
      }
      this.closeModal();
    }
  }

  formatDate(d: string) {
    if(!d) return '-';
    return new Date(d).toLocaleString();
  }
}
