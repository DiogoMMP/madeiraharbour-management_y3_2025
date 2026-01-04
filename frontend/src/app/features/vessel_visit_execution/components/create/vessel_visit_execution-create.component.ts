import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { TranslationService } from '../../../../services/translation/translation.service';
import { VesselVisitExecutionCreateViewModel } from './vessel_visit_execution-create.view-model';
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';

/**
 * Component for creating a new Vessel Visit Execution (VVE)
 */
@Component({
  selector: 'app-vve-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  providers: [VesselVisitExecutionCreateViewModel],
  templateUrl: './vessel_visit_execution-create.component.html',
  styleUrls: ['./vessel_visit_execution-create.component.css']
})
export class VesselVisitExecutionCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  public vm = inject(VesselVisitExecutionCreateViewModel);
  public t = inject(TranslationService);

  form!: FormGroup;

  // Selected VVN details (signal for reactivity)
  selectedVvn = signal<VesselVisitNotificationDTO | null>(null);

  ngOnInit(): void {
    this.buildForm();
    this.loadApprovedVvns();
  }

  /**
   * Build the form
   */
  private buildForm(): void {
    // Set default arrival time to current date and time
    const now = new Date();
    const isoString = new Date(now.getTime() - (now.getTimezoneOffset() * 60000))
      .toISOString()
      .slice(0, 16); // Format: YYYY-MM-DDTHH:mm

    this.form = this.fb.group({
      vvnId: ['', Validators.required],
      arrivalTime: [isoString, Validators.required]
    });

    // Watch for VVN selection changes
    this.form.get('vvnId')?.valueChanges.subscribe(vvnId => {
      this.vm.selectVvn(vvnId);
      // Update local signal for template bindings
      this.selectedVvn.set(this.vm.selectedVvn$.value);
    });

    // Also subscribe to ViewModel's selectedVvn$ to keep signal in sync
    this.vm.selectedVvn$.subscribe((vvn: VesselVisitNotificationDTO | null) => {
      this.selectedVvn.set(vvn);
    });
  }

  /**
   * Load approved VVNs from the service
   */
  private loadApprovedVvns(): void {
    this.vm.loadApprovedVvns();
  }

  /**
   * Submit the form
   */
  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.vm.errorMessage$.next(this.t.translate('ERRORS.FILL_REQUIRED'));
      return;
    }

    if (this.vm.submitting$.value) {
      return;
    }

    const formValue = this.form.value;

    try {
      await this.vm.createVve(formValue.vvnId, formValue.arrivalTime);
      await this.router.navigate(['/vessel-visit-executions']);
    } catch (err) {
      // Error already handled in ViewModel
    }
  }

  /**
   * Cancel and navigate back
   */
  onCancel(): void {
    void this.router.navigate(['/vessel-visit-executions']);
  }

  /**
   * Format date for display
   */
  formatDate(dateDto: any): string {
    return this.vm.formatDate(dateDto);
  }
}
