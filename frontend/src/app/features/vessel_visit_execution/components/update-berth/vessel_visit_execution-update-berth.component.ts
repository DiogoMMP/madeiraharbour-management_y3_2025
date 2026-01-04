import { Component, ChangeDetectionStrategy, ChangeDetectorRef, inject, computed, OnInit } from '@angular/core';
import { Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { VesselVisitExecutionUpdateBerthViewModel } from './vessel_visit_execution-update-berth.view-model';
import { AuthService } from '../../../../services/auth/auth.service';
import { UpdateBerthInfoModel } from '../../models/vessel_visit_execution.model';
import { mapModelToUpdateBerthInfoDTO } from '../../mappers/vessel_visit_execution.mapper';

/**
 * Component for updating berth information for a Vessel Visit Execution.
 */
@Component({
  selector: 'app-vessel-visit-execution-update-berth',
  changeDetection: ChangeDetectionStrategy.Default,  // Changed from OnPush to Default for simplicity
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './vessel_visit_execution-update-berth.component.html',
  styleUrls: ['./vessel_visit_execution-update-berth.component.css'],
  host: { class: 'page-vve-update-berth' },
  providers: [VesselVisitExecutionUpdateBerthViewModel]
})
export class VesselVisitExecutionUpdateBerthComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private notifier = inject(NotificationService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  public t = inject(TranslationService);
  public vm = inject(VesselVisitExecutionUpdateBerthViewModel);

  /**
   * Get the VVE ID from the route parameters.
   */
  vveId = computed(() => this.route.snapshot.paramMap.get('id'));

  /**
   * Indicates whether the form has been submitted.
   */
  public formSubmitted = false;

  /**
   * Reactive form for berth info update.
   */
  form = this.fb.group({
    dockId: ['', [Validators.required]],
    actualArrive: ['', [Validators.required]]
  });

  ngOnInit(): void {
    // Subscribe to view model state changes to trigger change detection
    this.vm.loading$.subscribe(() => this.cdr.markForCheck());
    this.vm.error$.subscribe(() => this.cdr.markForCheck());
    this.vm.vve$.subscribe(() => this.cdr.markForCheck());
    this.vm.docksOptions$.subscribe(() => this.cdr.markForCheck());
    this.vm.docksLoading$.subscribe(() => this.cdr.markForCheck());
    this.vm.fallbackDockId$.subscribe(() => this.cdr.markForCheck());

    void this.init();
  }

  /**
   * Initializes the component by loading VVE data and docks
   */
  async init(): Promise<void> {
    const id = this.vveId();
    if (!id) {
      this.vm.error$.next('No VVE ID provided');
      return;
    }

    // Load docks and VVE in parallel
    await Promise.all([
      this.vm.loadDocks(),
      this.vm.loadVve(id)
    ]);

    // Pre-populate dockId with current dock if available
    // Priority: VVE.dockId > VVN.assignedDock (fallback)
    const currentVve = this.vve;
    const dockToUse = currentVve?.dockId || this.vm.fallbackDockId$.value;

    if (dockToUse) {
      this.form.patchValue({
        dockId: dockToUse
      });
    }
  }

  /**
   * Submits the form to update berth information
   */
  async submit(): Promise<void> {
    const id = this.vveId();
    if (!id) return;

    // Mark form touched so UI shows validation messages
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      const errMsg = this.t.translate('ERRORS.FILL_REQUIRED') ?? 'Please fill required fields';
      this.vm.error$.next(errMsg);
      this.notifier.error(errMsg);
      return;
    }

    /**
     * Proceed with update
     */
    this.formSubmitted = true;
    const raw = this.form.value;

    // Get authenticated user name
    const currentUser = this.authService.user();
    const userName = currentUser?.name || currentUser?.id || 'unknown';

    // Auto-generate notes if dock has changed
    // Use VVE's dockId if exists, otherwise fallback to VVN's assignedDock
    const currentDockId = this.vve?.dockId || this.vm.fallbackDockId$.value;
    const newDockId = raw.dockId;
    let autoNotes: string | null = null;

    if (currentDockId && newDockId && currentDockId !== newDockId) {
      // Dock changed - generate automatic note
      const timestamp = new Date().toISOString();
      autoNotes = `Dock changed from ${currentDockId} to ${newDockId} at ${timestamp} by ${userName}`;
    }

    // Build UI model from form values
    const model: UpdateBerthInfoModel = {
      dockId: raw.dockId || null,
      actualArrive: raw.actualArrive || null,
      notes: autoNotes
    };

    // Use mapper to convert model to DTO
    const payload = mapModelToUpdateBerthInfoDTO(model, userName);

    try {
      await this.vm.updateBerthInfo(id, payload);
      await this.router.navigate(['/vessel-visit-executions']);
    } catch (err: any) {
      // Error handling is done in the view model
      console.error('Update failed', err);
    }
  }

  /**
   * Navigates back to the VVE list.
   */
  back(): void {
    void this.router.navigate(['/vessel-visit-executions']);
  }

  // Getters for template convenience
  get loading() {
    return this.vm.loading$.value;
  }

  get error() {
    return this.vm.error$.value;
  }

  get vve() {
    return this.vm.vve$.value;
  }

  get docksOptions() {
    return this.vm.docksOptions$.value;
  }

  get docksLoading() {
    return this.vm.docksLoading$.value;
  }

  get fallbackDockId() {
    return this.vm.fallbackDockId$.value;
  }
}
