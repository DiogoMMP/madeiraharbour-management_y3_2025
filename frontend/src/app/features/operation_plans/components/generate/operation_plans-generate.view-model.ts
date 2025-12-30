import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// Services
import { OperationPlansService } from '../../services/operation_plans.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';

// Models & Mappers
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';
import { ScheduleRowModel } from '../../models/operation-plan.model';
import { mapScheduleRowToCargoManifestDTO } from '../../mappers/operation_plan.mapper';
import { mapScheduleTableToOperationPlanDTOs } from '../../mappers/operation-plan-persistence.mapper';

/**
 * Base ViewModel for Operation Plans generate screens.
 * Holds state and helpers shared across single-crane, multi-crane, adaptive, and automatic views.
 */
@Injectable({ providedIn: 'root' })
export class OperationPlansGenerateViewModel {

  // --- INJECTIONS ---
  protected opService: OperationPlansService = inject(OperationPlansService);
  protected notification: NotificationService = inject(NotificationService);
  protected tService: TranslationService = inject(TranslationService);

  constructor() {}

  // --- STATE: Filters & Selection ---
  readonly selectedDate$ = new BehaviorSubject<string | null>(null);
  readonly vvnList$ = new BehaviorSubject<VesselVisitNotificationDTO[]>([]);
  readonly filterDock$ = new BehaviorSubject<string | null>(null);

  // --- STATE: Scheduling Configuration (Input) ---
  readonly schedules$ = new BehaviorSubject<{
    [imo: string]: {
      vesselIMO: string;
      requestedArrivalHour: number | null;
      latestDepartureHour: number | null;
      unloadHours: number | null;
      loadHours: number | null;
      configured?: boolean;
      allowsLoad?: boolean;
      allowsUnload?: boolean;
    };
  }>({});

  readonly editedSchedule$ = new BehaviorSubject<any>({});
  readonly showConfigModalFor$ = new BehaviorSubject<string | null>(null);
  readonly modalSubmitted$ = new BehaviorSubject<boolean>(false);
  readonly modalAllowsLoad$ = new BehaviorSubject<boolean | undefined>(undefined);
  readonly modalAllowsUnload$ = new BehaviorSubject<boolean | undefined>(undefined);
  readonly vvnKeys$ = new BehaviorSubject<string[]>([]);

  // --- STATE: Docks & Cranes Options ---
  readonly approvedDocksLoading$ = new BehaviorSubject<boolean>(false);
  readonly approvedDocksError$ = new BehaviorSubject<string | null>(null);
  readonly approvedDocksOptions$ = new BehaviorSubject<{ id: string; name: string }[]>([]);
  readonly selectedApprovedDock$ = new BehaviorSubject<string | null>(null);

  readonly dockCranesLoading$ = new BehaviorSubject<boolean>(false);
  readonly dockCranesError$ = new BehaviorSubject<string | null>(null);
  readonly dockCranesOptions$ = new BehaviorSubject<{ id: string; desc: string }[]>([]);

  // --- STATE: Results (Output Table) ---
  readonly scheduleTable$ = new BehaviorSubject<{
    vesselIMO: string;
    requestedArrivalHour?: any;
    latestDepartureHour?: any;
    actualArrivalHour: number | null;
    estimatedDepartureHour: number | null;
    unloadHours: number | null;
    loadHours: number | null;
    crane?: string | null;
    dock?: string | null;
    staff?: string | null;
    staffIds?: string[];
    delay?: number | null;
    sequenceOrder?: number | null;
  }[]>([]);
  readonly totalDelay$ = new BehaviorSubject<number | null>(null);
  readonly craneSummary$ = new BehaviorSubject<{ craneId: string; workedHours: number; utilizationPercent?: number | null }[]>([]);
  readonly totalCraneHours$ = new BehaviorSubject<number | null>(null);

  // --- STATE: UI Flags ---
  readonly vvnLoaded$ = new BehaviorSubject<boolean>(false);
  readonly runAttempted$ = new BehaviorSubject<boolean>(false);
  readonly inProgress$ = new BehaviorSubject<boolean>(false);
  readonly lastResult$ = new BehaviorSubject<string | null>(null);

  // =================================================================================================
  //  LOGIC: GENERATE (Algoritmo)
  // =================================================================================================

  /**
   * 1. Builds the payload for the Algorithm (NodeJS generate endpoint).
   */
  buildPayloadForRow(row: any, author: string, algorithm: string) {
    const scheduleRow: ScheduleRowModel = {
      vesselIMO: row.vesselIMO,
      requestedArrivalHour: row.requestedArrivalHour,
      latestDepartureHour: row.latestDepartureHour,
      actualArrivalHour: row.actualArrivalHour,
      estimatedDepartureHour: row.estimatedDepartureHour,
      unloadHours: row.unloadHours,
      loadHours: row.loadHours,
      crane: row.crane ?? null,
      dock: row.dock ?? null,
      staff: row.staff ?? null,
      staffIds: row.staffIds ?? undefined,
    };
    return mapScheduleRowToCargoManifestDTO(scheduleRow, author, this.selectedDate$.getValue() ?? undefined, algorithm);
  }

  /**
   * 2. Calls the Algorithm to get a plan suggestion.
   */
  generateForRow(row: any, author: string, algorithm: string): Observable<any> {
    const payload = this.buildPayloadForRow(row, author, algorithm);

    return this.opService.generateFromCargoManifest(payload).pipe(
      map((resp: any) => {
        if (resp === null || typeof resp === 'undefined' || resp === '') {
          throw new Error(this.tService.translate('OPERATION_PLANS.FAILED_TO_GENERATE_OPERATIONS'));
        }
        if (typeof resp === 'string') {
          try {
            return JSON.parse(resp);
          } catch (e) {
            const snippet = String(resp).slice(0, 600);
            throw new Error(this.tService.translate('OPERATION_PLANS.INVALID_JSON_FROM_GENERATE')?.replace('{snippet}', snippet));
          }
        }
        return resp;
      })
    );
  }

  // =================================================================================================
  //  LOGIC: SAVE (Persistência OEM)
  // =================================================================================================

  /**
   * Maps the entire schedule table to an array of OperationPlanDTOs and sends them all at once.
   * The backend now expects an array of operation plans instead of individual calls.
   */
  generateAndSaveAndNotifyAll(author: string, algorithm: string): void {
    const rows = this.scheduleTable$.getValue();
    if (!rows || rows.length === 0) {
      this.notification.info(this.tService.translate('OPERATION_PLANS.NO_SCHEDULES_TO_PROCESS'));
      return;
    }

    const planDate = this.selectedDate$.getValue();
    if (!planDate) {
      this.notification.error(this.tService.translate('OPERATION_PLANS.SELECT_DATE_FIRST'));
      return;
    }

    this.inProgress$.next(true);

    try {
      // Map schedule table to array of OperationPlanDTOs
      const operationPlans = mapScheduleTableToOperationPlanDTOs(rows, author, algorithm, planDate);

      if (operationPlans.length === 0) {
        this.inProgress$.next(false);
        this.notification.error(this.tService.translate('OPERATION_PLANS.NO_VALID_PLANS_GENERATED'));
        return;
      }

      // Send all operation plans at once
      this.opService.createOperationPlan(operationPlans).subscribe({
        next: (_response) => {
          this.inProgress$.next(false);
          const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_SUCCESS')
            ?.replace('{success}', String(operationPlans.length))
            ?.replace('{total}', String(rows.length));
          this.notification.success(msg);
        },
        error: (err) => {
          this.inProgress$.next(false);
          const detail = (err && err.error && err.error.Errors)
            ? (err.error.Errors.join('; '))
            : (err.message || JSON.stringify(err));
          const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_FAILED')
            ?.replace('{details}', detail);
          this.notification.error(msg);
        }
      });
    } catch (error: any) {
      this.inProgress$.next(false);
      const msg = this.tService.translate('OPERATION_PLANS.UNEXPECTED_ERROR_DURING_SAVE')
        ?.replace('{error}', error.message || String(error));
      this.notification.error(msg);
    }
  }



  /**
   * Maps the entire schedule table to an array of OperationPlanDTOs and sends them all at once.
   * Before saving, checks if there are incomplete operation plans for the day/dock and cleans them up if needed.
   * If plans were deleted (incomplete planning detected), aborts the save and notifies user to reload.
   * The backend now expects an array of operation plans instead of individual calls.
   */
  generateAndSaveAndNotifyAllCheck(author: string, algorithm: string): void {
    const rows = this.scheduleTable$.getValue();
    if (!rows || rows.length === 0) {
      this.notification.info(this.tService.translate('OPERATION_PLANS.NO_SCHEDULES_TO_PROCESS'));
      return;
    }

    const planDate = this.selectedDate$.getValue();
    if (!planDate) {
      this.notification.error(this.tService.translate('OPERATION_PLANS.SELECT_DATE_FIRST'));
      return;
    }

    // Get the selected dock
    const selectedDock = this.filterDock$.getValue();
    if (!selectedDock) {
      this.notification.error(this.tService.translate('OPERATION_PLANS.SELECT_DOCK'));
      return;
    }

    // Parse date from ISO string (YYYY-MM-DD)
    const dateParts = planDate.split('-');
    if (dateParts.length !== 3) {
      this.notification.error('Invalid date format');
      return;
    }
    const year = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10);
    const day = parseInt(dateParts[2], 10);

    this.inProgress$.next(true);

    // First, check and cleanup incomplete operation plans
    // Note: This requires access to vvnsMissingService, which is only available in MissingPlansViewModel
    // For base ViewModel, we skip this check (can be overridden in subclass)
    const vvnsService = (this as any).vvnsMissingService;
    if (!vvnsService || typeof vvnsService.checkAndCleanupOperationPlans !== 'function') {
      // Service not available (not in MissingPlansViewModel), proceed directly to save
      this.proceedWithSave(rows, author, algorithm, planDate);
      return;
    }

    // Call cleanup endpoint
    vvnsService.checkAndCleanupOperationPlans(day, month, year, selectedDock).subscribe({
      next: (cleanupResult: any) => {
        const deleted = cleanupResult?.deleted || 0;
        const message = cleanupResult?.message || '';

        if (deleted > 0) {
          // Plans were deleted - incomplete planning detected
          // Abort save and notify user to reload VVNs
          this.inProgress$.next(false);
          this.notification.info(
            `${deleted} operation plan(s) were deleted because planning was incomplete. Please reload the VVN list to regenerate all plans.`
          );

          // Trigger reload if method exists (MissingPlansViewModel)
          if (typeof (this as any).loadAllVvnsWithoutPlans === 'function') {
            (this as any).loadAllVvnsWithoutPlans();
          }
          return;
        }

        // No plans deleted - safe to proceed with save
        console.log('[generateAndSaveAndNotifyAllCheck] No cleanup needed, proceeding with save:', message);
        this.proceedWithSave(rows, author, algorithm, planDate);
      },
      error: (err: any) => {
        // Cleanup check failed - log warning but proceed with save anyway
        console.warn('[generateAndSaveAndNotifyAllCheck] Cleanup check failed, proceeding anyway:', err);
        this.notification.info('Could not verify existing plans. Proceeding with save...');
        this.proceedWithSave(rows, author, algorithm, planDate);
      }
    });
  }

  /**
   * Helper method to proceed with saving operation plans after cleanup check passes.
   */
  private proceedWithSave(rows: any[], author: string, algorithm: string, planDate: string): void {
    try {
      // Map schedule table to array of OperationPlanDTOs
      const operationPlans = mapScheduleTableToOperationPlanDTOs(rows, author, algorithm, planDate);

      if (operationPlans.length === 0) {
        this.inProgress$.next(false);
        this.notification.error(this.tService.translate('OPERATION_PLANS.NO_VALID_PLANS_GENERATED'));
        return;
      }

      // Send all operation plans at once
      this.opService.createOperationPlan(operationPlans).subscribe({
        next: (_response) => {
          this.inProgress$.next(false);
          const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_SUCCESS')
            ?.replace('{success}', String(operationPlans.length))
            ?.replace('{total}', String(rows.length));
          this.notification.success(msg);
        },
        error: (err) => {
          this.inProgress$.next(false);
          const detail = (err && err.error && err.error.Errors)
            ? (err.error.Errors.join('; '))
            : (err.message || JSON.stringify(err));
          const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_FAILED')
            ?.replace('{details}', detail);
          this.notification.error(msg);
        }
      });
    } catch (error: any) {
      this.inProgress$.next(false);
      const msg = this.tService.translate('OPERATION_PLANS.UNEXPECTED_ERROR_DURING_SAVE')
        ?.replace('{error}', error.message || String(error));
      this.notification.error(msg);
    }
  }

  // =================================================================================================
  //  HELPERS: UI
  // =================================================================================================


  // --- UI Helpers ---
  formatHour(h: any): string {
    if (h === null || typeof h === 'undefined') return '-';
    const n = Number(h);
    if (!Number.isFinite(n)) return String(h);
    const hh = Math.max(0, Math.floor(n)) % 24;
    return (hh < 10 ? '0' + hh : '' + hh) + ':00';
  }

  isScheduleComplete(s: any): boolean {
    if (!s) return false;
    return (
      s.requestedArrivalHour != null &&
      s.latestDepartureHour != null &&
      s.unloadHours != null &&
      s.loadHours != null
    );
  }
}
