import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { CreateVveDTO } from '../../models/vessel_visit_execution.model';
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';

/**
 * Component for creating a new Vessel Visit Execution (VVE)
 */
@Component({
  selector: 'app-vve-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './vessel_visit_execution-create.component.html',
  styleUrls: ['./vessel_visit_execution-create.component.css']
})
export class VesselVisitExecutionCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private vveService = inject(VesselVisitExecutionService);
  private vvnService = inject(VesselVisitNotificationsService);
  private router = inject(Router);
  private notificationService = inject(NotificationService);
  private authService = inject(AuthService);

  public t = inject(TranslationService);

  form!: FormGroup;
  submitting = signal(false);
  errorMessage = signal<string | null>(null);

  // Available VVNs (only approved ones should be shown)
  vvnsLoading = signal(true);
  vvnsError = signal<string | null>(null);
  availableVvns = signal<VesselVisitNotificationDTO[]>([]);

  // Selected VVN details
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
      const vvn = this.availableVvns().find(v => v.vesselVisitNotificationId === vvnId);
      this.selectedVvn.set(vvn || null);
    });
  }

  /**
   * Load approved VVNs from the service
   */
  private loadApprovedVvns(): void {
    this.vvnsLoading.set(true);
    this.vvnsError.set(null);

    this.vvnService.getAll().subscribe({
      next: (vvns: any) => {
        // Filter only approved VVNs
        const approved = vvns.filter((v: any) =>
          v.vvnStatus?.toLowerCase() === 'approved'
        );
        this.availableVvns.set(approved);
        this.vvnsLoading.set(false);
      },
      error: (err: any) => {
        console.error('Failed to load VVNs', err);
        this.vvnsError.set(this.t.translate('VVE.ERROR_LOAD_VVNS'));
        this.vvnsLoading.set(false);
      }
    });
  }

  /**
   * Submit the form
   */
  onSubmit(): void {
    if (this.form.invalid) {
      this.errorMessage.set(this.t.translate('ERRORS.FILL_REQUIRED'));
      return;
    }

    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    const formValue = this.form.value;
    const dto: CreateVveDTO = {
      vvnId: formValue.vvnId,
      arrivalTime: new Date(formValue.arrivalTime).toISOString()
    };

    // Include authenticated user's name (if available)
    const user = this.authService.user();
    if (user && user.name) dto.userId = user.name;

    this.vveService.createVve(dto).subscribe({
      next: (response: any) => {
        this.notificationService.success(
          this.t.translate('VVE.CREATED').replace('{id}', response.data.vveId)
        );
        void this.router.navigate(['/vessel-visit-executions']);
      },
      error: (err: any) => {
        console.error('Failed to create VVE', err);
        const errorMsg = err.error?.error || err.error?.message || err.message;
        this.errorMessage.set(
          this.t.translate('VVE.FAILED_CREATE') + (errorMsg ? ': ' + errorMsg : '')
        );
        this.submitting.set(false);
      }
    });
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
    if (!dateDto) return 'N/A';
    if (dateDto.date) return dateDto.date;
    if (dateDto.year && dateDto.month && dateDto.day) {
      return `${dateDto.year}-${String(dateDto.month).padStart(2, '0')}-${String(dateDto.day).padStart(2, '0')}`;
    }
    return 'N/A';
  }
}
