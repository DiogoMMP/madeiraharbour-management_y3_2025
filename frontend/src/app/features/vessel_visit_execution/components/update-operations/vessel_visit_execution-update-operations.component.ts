// src/app/features/vessel_visit_execution/components/update-operations/vessel_visit_execution-update-operations.component.ts
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { VveUpdateOperationsViewModel, ExtendedOperation } from './vessel_visit_execution-update-operations.view-model';
import { OperationVVEStatus } from '../../models/vessel_visit_execution.model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';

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
  private notification = inject(NotificationService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);

  // Expose enum to template
  OperationVVEStatus = OperationVVEStatus;

  // Track the currently selected plan id from the UI
  selectedPlanId: string | null = null;

  // Popup Form State
  showModal = false;
  isEditMode = false;
  editId: string | null = null;
  form: FormGroup;

  // Save Motive Modal State
  showSaveMotiveModal = false;
  saveMotive: string = '';

  constructor() {
    this.form = this.fb.group({
      operationType: ['Loading', Validators.required],
      startTime: ['', Validators.required],
      endTime: ['', Validators.required],
      // include dockId in the operation form so dock can vary per operation
      dockId: [''],
      // resourceId and staffId are optional: user can assign none, one or both
      resourceId: [''],
      staffId: [''],
      status: [OperationVVEStatus.Started]
    });
  }

  // Called from the plan select in template so we can track UI selection
  onPlanChange(planId: string) {
    this.selectedPlanId = planId || null;
    // Keep existing apply behavior
    this.vm.applyPlan(planId);
    // Persist user selection per-VVE so page reload preserves choice unless a draft exists
    const vveId = this.vm.vve()?.vveId;
    if (vveId) {
      try {
        if (!planId) { if (typeof localStorage !== 'undefined') localStorage.removeItem(`vve_selected_plan_${vveId}`); }
        else { if (typeof localStorage !== 'undefined') localStorage.setItem(`vve_selected_plan_${vveId}`, planId); }
      } catch (e) { /* ignore storage errors */ }
    }
  }

  ngOnInit() {
    // Subscribe to route params to handle navigation and log diagnostic info
    this.route.paramMap.subscribe(pm => {
      const id = pm.get('id');
      console.debug('VesselVisitExecutionUpdateOperationsComponent ngOnInit - route param id:', id);
      if (id) {
        // Await view model initialization so we can decide plan selection based on restored draft
        (async () => {
          await this.vm.loadData(id);
          // If operations were restored from a local draft, default to no plan (user had altered)
          if (this.vm.restoredDraft()) {
            this.selectedPlanId = null;
            try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.removeItem(`vve_selected_plan_${id}`); } catch {}
          } else {
            // Check if VVE has existing operations loaded - if so, select 'custom'
            const vve = this.vm.vve();
            const hasExistingOps = vve?.operations && Array.isArray(vve.operations) && vve.operations.length > 0;

            if (hasExistingOps) {
              // VVE has existing operations in database - show as 'custom'
              this.selectedPlanId = 'custom';
            } else {
              // First check if VM has a current plan from applied plan
              const vmCurrentPlan = this.vm.currentPlanId();
              if (vmCurrentPlan) {
                this.selectedPlanId = vmCurrentPlan;
              } else {
                // If a plan was previously selected and saved, restore selection
                // guard localStorage for SSR
                let saved: string | null;
                try { saved = (typeof localStorage === 'undefined') ? null : localStorage.getItem(`vve_selected_plan_${id}`); } catch { saved = null; }
                if (saved) {
                  this.selectedPlanId = saved;
                } else {
                  this.selectedPlanId = null;
                }
              }
            }
          }
        })();
      } else {
        console.warn('No VVE id found in route params for update-operations');
      }
    });
  }

  // --- Modal Logic ---

  openCreateModal() {
    this.isEditMode = false;
    this.editId = null;// Determine a sensible default start time:
    // - If there are no operations yet, use the VVE arrivalTime (if present) or now
    // - If selected plan is 'custom' and there is at least one operation, use the end time of the last operation
    let defaultStartIso = new Date().toISOString();
    try {
      const ops = (this.vm.operations() || []).slice();
      const vveArrival = this.vm.vve()?.arrivalTime;
      if (!ops || ops.length === 0) {
        if (vveArrival) defaultStartIso = new Date(vveArrival).toISOString();
      } else {
        // find the latest end among existing ops
        const sorted = ops.sort((a: any, b: any) => new Date(a.endTime || a.plannedEndTime || a.startTime).getTime() - new Date(b.endTime || b.plannedEndTime || b.startTime).getTime());
        const last = sorted[sorted.length - 1];
        if (this.selectedPlanId === 'custom') {
          defaultStartIso = last.endTime || last.plannedEndTime || last.startTime || defaultStartIso;
        } else {
          // non-custom: default to vveArrival for new operations if present, else last end
          defaultStartIso = vveArrival || last.endTime || last.plannedEndTime || last.startTime || defaultStartIso;
        }
      }
    } catch (e) {
      console.warn('Failed to compute default start time for new operation, falling back to now', e);
    }

    // Default end to one hour after chosen start (user can change later)
    const startDate = new Date(defaultStartIso);
    const defaultEndIso = new Date(startDate.getTime() + 60 * 60 * 1000).toISOString();

    this.form.reset({
      operationType: 'Loading',
      status: OperationVVEStatus.Started,
      startTime: defaultStartIso.slice(0, 16),
      endTime: defaultEndIso.slice(0, 16),
      // default dock to VVE dock if available
      dockId: this.vm.vve()?.dockId || '',
      resourceId: '',
      staffId: ''
    });
    this.showModal = true;
    // If a dock is already selected from VVE, preload cranes for convenience
    const d = this.form.get('dockId')?.value;
    if (d) this.vm.loadCranesForDock(d).catch(()=>{});
  }

  openEditModal(op: ExtendedOperation) {
    this.isEditMode = true;
    this.editId = op.id!;
    this.form.patchValue({
      operationType: op.operationType,
      startTime: op.startTime.substring(0, 16), // Slice for datetime-local
      endTime: op.endTime.substring(0, 16),
      // If operation has an associated dockId use it, otherwise default to VVE dock
      dockId: (op as any).dockId || this.vm.vve()?.dockId || '',
      resourceId: op.resourceId || '',
      staffId: op.staffId || '',
      status: op.status || OperationVVEStatus.Started
    });
    // load staff for the resource so the staff select is populated
    if (op.resourceId) {
      this.vm.loadStaffForResource(op.resourceId);
    }
    // load cranes for the dock assigned to this edit (if present)
    const d = this.form.get('dockId')?.value;
    if (d) this.vm.loadCranesForDock(d).catch(()=>{});
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
  }

  // Called when user changes the dock in the modal - clear crane & staff selection and load cranes
  onDockChange(dockId: string) {
    // clear resource and staff selections
    this.form.patchValue({ resourceId: '', staffId: '' });
    if (dockId) {
      this.vm.loadCranesForDock(dockId).catch(()=>{});
    } else {
      // no dock: clear cranes list
      this.vm.cranes.set([]);
    }
  }

  // Called when user changes the crane/resource in the modal - clear staff selection and load staff
  onCraneChange(resourceId: string) {
    this.form.patchValue({ staffId: '' });
    if (resourceId) {
      this.vm.loadStaffForResource(resourceId);
    } else {
      this.vm.staffList.set([]);
    }
  }

  onSubmitForm() {
    if (this.form.valid) {
      const formVal = this.form.value;
      // Validate and normalize times: ensure end >= start. Auto-correct with 1 hour default if invalid and notify user.
      let startIso = new Date(formVal.startTime).toISOString();
      let endIso = new Date(formVal.endTime).toISOString();
      try {
        const s = new Date(startIso);
        const e = new Date(endIso);
        if (isNaN(s.getTime())) startIso = new Date().toISOString();
        if (isNaN(e.getTime())) endIso = new Date(s.getTime() + 60 * 60 * 1000).toISOString();
        if (e.getTime() < s.getTime()) {
          // Auto-fix: set end = start + 1 hour
          endIso = new Date(s.getTime() + 60 * 60 * 1000).toISOString();
          this.notification.info('End time was before start time — adjusted to 1 hour after start.');
        }
      } catch (err) {
        console.warn('Time normalization failed, using conservative defaults', err);
        startIso = new Date().toISOString();
        endIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      }

      // Derive a human-friendly resourceName if user selected a resource or staff
      let resourceName = '';
      try {
        if (formVal.resourceId) {
          const crane = (this.vm.cranes() || []).find((c:any) => (c.PhysicalResourceId || c.Id || c.physicalResourceId) == formVal.resourceId);
          resourceName = crane ? (crane.Description || crane.PhysicalResourceId || crane.Id || formVal.resourceId) : formVal.resourceId;
        } else if (formVal.staffId) {
          const staff = (this.vm.staffList() || []).find((s:any) => (s.staffId || s.id) == formVal.staffId);
          resourceName = staff ? (staff.name || staff.displayName || formVal.staffId) : formVal.staffId;
        }
      } catch (e) { resourceName = formVal.resourceName || ''; }

      const dto = {
        operationType: formVal.operationType,
        startTime: startIso,
        endTime: endIso,
        resourceName: resourceName || formVal.resourceName || '',
        resourceId: formVal.resourceId || undefined,
        staffId: formVal.staffId || undefined,
        status: formVal.status,
        delayMinutes: 0, // Recalculated by VM
        // include chosen dock id in the operation record so UI/consumer can use it
        dockId: formVal.dockId || this.vm.vve()?.dockId || undefined
      };

      if (this.isEditMode && this.editId) {
        this.vm.updateOperation(this.editId, dto);
        // An edit constitutes an alteration -> clear selected plan so UI defaults to no plan
        const vid = this.vm.vve()?.vveId; if (vid) { this.selectedPlanId = null; try { if (typeof localStorage !== 'undefined') localStorage.removeItem(`vve_selected_plan_${vid}`); } catch {} }
      } else {
        this.vm.addOperation(dto as any);
        // A new operation indicates alteration -> clear selected plan
        const vid = this.vm.vve()?.vveId; if (vid) { this.selectedPlanId = null; try { if (typeof localStorage !== 'undefined') localStorage.removeItem(`vve_selected_plan_${vid}`); } catch {} }
      }
      this.closeModal();
    }
  }

  onRemoveOperation(id: string) {
    this.vm.removeOperation(id);
    const vid = this.vm.vve()?.vveId; if (vid) { this.selectedPlanId = null; try { if (typeof localStorage !== 'undefined') localStorage.removeItem(`vve_selected_plan_${vid}`); } catch {} }
  }

  formatDate(d: string) {
    if(!d) return '-';
    return new Date(d).toLocaleString();
  }

  // --- Save Motive Modal ---
  openSaveMotiveModal() {
    this.saveMotive = '';
    this.showSaveMotiveModal = true;
  }

  closeSaveMotiveModal() {
    this.showSaveMotiveModal = false;
    this.saveMotive = '';
  }

  confirmSave() {
    if (!this.saveMotive.trim()) {
      this.notification.error('Please provide a motive/reason for saving.');
      return;
    }
    this.closeSaveMotiveModal();
    this.vm.save(this.saveMotive.trim());
  }
}
