import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

// Services
import { OperationPlansService } from '../../services/operation_plans.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';

// Models & Mappers
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';
import { ScheduleRowModel } from '../../models/operation-plan.model';
import { mapScheduleRowToCargoManifestDTO } from '../../mappers/operation_plan.mapper';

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
            const trimmed = snippet.trim().toLowerCase();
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
   * Step 1: Call generateFromCargoManifest for EACH vessel to get generated IOperationPlanDTO from the algorithm.
   * Step 2: For EACH generated plan, persist it via createOperationPlan (one plan per IMO).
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

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    // Step 1: Call generateFromCargoManifest for each row
    const generateCalls = rows.map((row) =>
      this.generateForRow(row, author, algorithm).pipe(
        map((generatedPlan) => {
          // no console logs; success silently returned for further processing
          return { row, generatedPlan, error: null };
        }),
        catchError((err) => {
          // notify generation error per vessel
          const imo = row.vesselIMO ?? 'unknown';
          const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_ITEM_FAILED')?.replace('{imo}', imo);
          this.notification.error(msg);
          return of({ row, generatedPlan: null, error: err });
        })
      )
    );

    // Use forkJoin to wait for all generate calls to complete
    forkJoin(generateCalls).subscribe({
      next: (results: any[]) => {

        // Step 2: For each successfully generated plan, persist it individually
        const saveCalls = results
          .filter((r) => r.generatedPlan && !r.error)
          .map((r) => {
            const imo = r.row.vesselIMO || r.generatedPlan.imo;
            return this.opService.createOperationPlan(r.generatedPlan).pipe(
              map(() => {
                // notify individual success
                const successMsg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_ITEM_SUCCESS')?.replace('{imo}', imo);
                this.notification.success(successMsg);
                return { imo, success: true, error: null };
              }),
              catchError((err) => {
                // notify individual failure with translation
                const detail = (err && err.error && err.error.Errors) ? (err.error.Errors.join('; ')) : (err.message || JSON.stringify(err));
                const failedMsg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_ITEM_FAILED')?.replace('{imo}', imo)?.replace('{details}', detail);
                this.notification.error(failedMsg);
                return of({ imo, success: false, error: err });
              })
            );
          });

        if (saveCalls.length === 0) {
          this.inProgress$.next(false);
          this.notification.error(this.tService.translate('OPERATION_PLANS.NO_VALID_PLANS_GENERATED'));
          return;
        }

        forkJoin(saveCalls).subscribe({
          next: (saveResults: any[]) => {
            this.inProgress$.next(false);

            successCount = saveResults.filter((r) => r.success).length;
            errorCount = saveResults.filter((r) => !r.success).length;

            saveResults.forEach((r) => {
              if (!r.success) {
                const errMsg = r.error?.error?.message || r.error?.message || JSON.stringify(r.error);
                errors.push(`${r.imo}: ${errMsg}`);
              }
            });

            // Final notification using translations
            if (errorCount === 0) {
              const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_SUCCESS')?.replace('{success}', String(successCount))?.replace('{total}', String(rows.length));
              this.notification.success(msg);
            } else if (successCount > 0) {
              const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_PARTIAL')?.replace('{success}', String(successCount))?.replace('{total}', String(rows.length))?.replace('{errors}', String(errorCount));
              this.notification.info(msg);
            } else {
              const msg = this.tService.translate('OPERATION_PLANS.GENERATE_SAVE_FAILED')?.replace('{details}', errors.join('; '));
              this.notification.error(msg);
            }
          },
          error: (err) => {
            this.inProgress$.next(false);
            const msg = this.tService.translate('OPERATION_PLANS.UNEXPECTED_ERROR_DURING_SAVE')?.replace('{error}', err.message || String(err));
            this.notification.error(msg);
          }
        });
      },
      error: (err) => {
        this.inProgress$.next(false);
        const msg = this.tService.translate('OPERATION_PLANS.FAILED_TO_GENERATE_OPERATIONS')?.replace('{error}', err.message || String(err));
        this.notification.error(msg);
      }
    });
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
