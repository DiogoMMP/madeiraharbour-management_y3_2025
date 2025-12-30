import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { VesselVisitExecutionDTO } from '../../models/vessel_visit_execution.model';
import { UpdateBerthInfoDTO } from '../../dto/vessel_visit_execution.dto';
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';
import { DocksService } from '../../../docks/data/docks.service';

/**
 * ViewModel for updating berth information for a Vessel Visit Execution
 */
@Injectable()
export class VesselVisitExecutionUpdateBerthViewModel {
  private vveService = inject(VesselVisitExecutionService);
  private vvnService = inject(VesselVisitNotificationsService);
  private docksService = inject(DocksService);
  private notification = inject(NotificationService);
  public t = inject(TranslationService);

  // --- STATE ---
  readonly loading$ = new BehaviorSubject<boolean>(false);
  readonly error$ = new BehaviorSubject<string | null>(null);
  readonly vve$ = new BehaviorSubject<VesselVisitExecutionDTO | null>(null);
  readonly docksLoading$ = new BehaviorSubject<boolean>(false);
  readonly docksOptions$ = new BehaviorSubject<{ id: string; name: string }[]>([]);
  readonly fallbackDockId$ = new BehaviorSubject<string | null>(null); // Dock from VVN if VVE has none

  constructor() {}

  /**
   * Load VVE by ID
   */
  async loadVve(vveId: string): Promise<void> {
    this.loading$.next(true);
    this.error$.next(null);
    try {
      const vve = await firstValueFrom(this.vveService.getVveById(vveId));
      this.vve$.next(vve);

      // If VVE has no dockId, fetch it from the corresponding VVN
      if (!vve.dockId && vve.vvnId) {
        await this.loadVvnDock(vve.vvnId);
      }
    } catch (err: any) {
      console.error('Failed to load VVE', err);
      this.error$.next(this.t.translate('VVE.ERROR_LOAD_VVE') || 'Failed to load VVE');
      this.notification.error(this.error$.value || 'Failed to load VVE');
    } finally {
      this.loading$.next(false);
    }
  }

  /**
   * Load VVN to get the assigned dock when VVE doesn't have one
   */
  async loadVvnDock(vvnId: string): Promise<void> {
    try {
      const vvn: VesselVisitNotificationDTO = await firstValueFrom(this.vvnService.getById(vvnId));

      if (vvn && vvn.assignedDock) {
        this.fallbackDockId$.next(vvn.assignedDock);
      }
    } catch (err) {
      console.error('Failed to load VVN dock', err);
      // Don't show error to user, just log it - this is a fallback operation
    }
  }

  /**
   * Load available docks from the backend
   */
  async loadDocks(): Promise<void> {
    this.docksLoading$.next(true);
    try {
      const docks = await firstValueFrom(this.docksService.getAll());
      const options = (docks || []).map((d) => ({
        id: d.dockId,
        name: d.dockName
      }));
      this.docksOptions$.next(options);
    } catch (err) {
      console.error('Failed to load docks', err);
      this.docksOptions$.next([]);
    } finally {
      this.docksLoading$.next(false);
    }
  }

  /**
   * Update berth information
   */
  async updateBerthInfo(vveId: string, payload: UpdateBerthInfoDTO): Promise<void> {
    this.loading$.next(true);
    this.error$.next(null);
    try {
      // Determine current assigned dock: use VVE dock, or fallback from VVN if VVE has none
      const currentVve = this.vve$.getValue();
      const currentDock = currentVve?.dockId || this.fallbackDockId$.getValue() || null;

      // Build payload copy
      const payloadToSend: any = { ...payload };

      // If the selected dock equals the current assigned dock, notes must NOT be sent
      if (payloadToSend.dockId && currentDock && payloadToSend.dockId === currentDock) {
        delete payloadToSend.notes;
      } else {
        // Only include notes when dock changed and notes is non-empty after trim
        if (
          payloadToSend.notes == null ||
          (typeof payloadToSend.notes === 'string' && payloadToSend.notes.trim() === '')
        ) {
          // Ensure notes is not sent when empty AND dock changed: remove field
          delete payloadToSend.notes;
        }
      }

      await firstValueFrom(this.vveService.updateBerthInfo(vveId, payloadToSend));
      this.notification.success(this.t.translate('VVE.UPDATE_BERTHING.SUCCESS') || 'Berth information updated successfully');
    } catch (err: any) {
      console.error('Failed to update berth info', err);
      const errorMessage = err?.error?.message || err?.message || this.t.translate('VVE.UPDATE_BERTHING.ERROR') || 'Failed to update berth information';
      this.error$.next(errorMessage);
      this.notification.error(errorMessage);
      throw err;
    } finally {
      this.loading$.next(false);
    }
  }
}
