import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { CreateVveDTO } from '../../models/vessel_visit_execution.model';
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';

/**
 * ViewModel for creating a new Vessel Visit Execution (VVE)
 */
@Injectable()
export class VesselVisitExecutionCreateViewModel {
  private vveService = inject(VesselVisitExecutionService);
  private vvnService = inject(VesselVisitNotificationsService);
  private notificationService = inject(NotificationService);
  private authService = inject(AuthService);
  public t = inject(TranslationService);

  // --- STATE ---
  readonly submitting$ = new BehaviorSubject<boolean>(false);
  readonly errorMessage$ = new BehaviorSubject<string | null>(null);
  readonly vvnsLoading$ = new BehaviorSubject<boolean>(false);
  readonly vvnsError$ = new BehaviorSubject<string | null>(null);
  readonly availableVvns$ = new BehaviorSubject<VesselVisitNotificationDTO[]>([]);
  readonly selectedVvn$ = new BehaviorSubject<VesselVisitNotificationDTO | null>(null);

  constructor() {}

  /**
   * Load approved VVNs from the service
   */
  async loadApprovedVvns(): Promise<void> {
    this.vvnsLoading$.next(true);
    this.vvnsError$.next(null);

    try {
      const vvns: any = await firstValueFrom(this.vvnService.getAll());
      // Filter only approved VVNs
      const approved = (vvns || []).filter((v: any) =>
        v.vvnStatus?.toLowerCase() === 'approved'
      );
      this.availableVvns$.next(approved);
    } catch (err: any) {
      console.error('Failed to load VVNs', err);
      this.vvnsError$.next(this.t.translate('VVE.ERROR_LOAD_VVNS') || 'Failed to load VVNs');
    } finally {
      this.vvnsLoading$.next(false);
    }
  }

  /**
   * Set the selected VVN by ID
   */
  selectVvn(vvnId: string): void {
    const vvn = this.availableVvns$.value.find(v => v.vesselVisitNotificationId === vvnId);
    this.selectedVvn$.next(vvn || null);
  }

  /**
   * Create a new VVE
   */
  async createVve(vvnId: string, arrivalTime: string): Promise<any> {
    if (this.submitting$.value) {
      return;
    }

    this.submitting$.next(true);
    this.errorMessage$.next(null);

    try {
      const dto: CreateVveDTO = {
        vvnId: vvnId,
        arrivalTime: new Date(arrivalTime).toISOString()
      };

      // Include authenticated user's name (if available)
      const user = this.authService.user();
      if (user && user.name) {
        dto.userId = user.name;
      }

      const response = await firstValueFrom(this.vveService.createVve(dto));
      this.notificationService.success(
        this.t.translate('VVE.CREATED').replace('{id}', response.data?.vveId || 'N/A')
      );
      return response;
    } catch (err: any) {
      console.error('Failed to create VVE', err);
      const errorMsg = err.error?.error || err.error?.message || err.message;
      const message = this.t.translate('VVE.FAILED_CREATE') + (errorMsg ? ': ' + errorMsg : '');
      this.errorMessage$.next(message);
      this.notificationService.error(message);
      throw err;
    } finally {
      this.submitting$.next(false);
    }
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

