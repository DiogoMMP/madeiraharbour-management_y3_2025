import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { OperationPlansGenerateMultiCraneViewModel } from '../multi-crane/operation_plans-generate-multi-crane.view-model';

@Injectable({ providedIn: 'root' })
export class OperationPlansGenerateAdaptiveViewModel extends OperationPlansGenerateMultiCraneViewModel {
  // Storage key override
  protected override formStateKey = 'operationPlans.adaptive.formState';

  // Adaptive (Genetic) specific parameters
  readonly populationSize$ = new BehaviorSubject<number | null>(null);
  readonly maxGenerations$ = new BehaviorSubject<number | null>(null);
  readonly timeLimitSeconds$ = new BehaviorSubject<number | null>(null);

  protected override saveFormState(): void {
    if (this.suppressSave) return;
    if (!this.hasLocalStorage()) return;
    const state = {
      selectedDate: this.selectedDate$.value,
      schedules: this.schedules$.value,
      filters: {
        dock: this.filterDock$.value,
        cranes: this.filterCranes$.value,
        staffByCrane: this.filterStaffByCrane$.value
      },
      genetic: {
        populationSize: this.populationSize$.value,
        maxGeneration: this.maxGenerations$.value,
        timeLimitSeconds: this.timeLimitSeconds$.value
      }
    };
    try {
      localStorage.setItem(this.formStateKey, JSON.stringify(state));
    } catch { }
  }

  protected override loadFormState(): void {
    if (!this.hasLocalStorage()) return;
    try {
      const json = localStorage.getItem(this.formStateKey);
      if (!json) return;
      const state = JSON.parse(json);
      this.selectedDate$.next(state.selectedDate || null);
      this.schedules$.next(state.schedules || {});
      this.filterDock$.next(state.filters?.dock || null);
      this.selectedApprovedDock$.next(state.filters?.dock || null);
      this.filterCranes$.next(Array.isArray(state.filters?.cranes) ? state.filters.cranes : (state.filters?.cranes ? [state.filters.cranes] : []));
      this.filterStaffByCrane$.next(state.filters?.staffByCrane || {});
      this.vvnKeys$.next(Object.keys(this.schedules$.value));

      this.populationSize$.next(state.genetic?.populationSize ?? null);
      this.maxGenerations$.next(state.genetic?.maxGeneration ?? null);
      this.timeLimitSeconds$.next(state.genetic?.timeLimitSeconds ?? null);
    } catch (e) {
      console.warn('Failed to load saved form state', e);
    }
  }

  override clearAll(): void {
      super.clearAll();
      this.populationSize$.next(null);
      this.maxGenerations$.next(null);
      this.timeLimitSeconds$.next(null);
  }

  // --- Run ---

  async runAdaptive(): Promise<void> {
      if (!this.selectedDate$.value) {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_DATE'));
          return;
      }
      if (this.vvnKeys$.value.length === 0) {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.NO_VESSELS_CONFIGURED'));
          return;
      }
      if (this.configuredCount < this.vvnKeys$.value.length) {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.PLEASE_CONFIGURE'));
          return;
      }

      this.scheduleTable$.next([]);
      this.totalDelay$.next(null);
      this.craneSummary$.next([]);
      this.totalCraneHours$.next(null);
      this.runAttempted$.next(true);

      const staffUnion = this.getSelectedStaffUnion();
      const effectiveDock = this.filterDock$.value || this.selectedApprovedDock$.value;
      const effectiveCranes = [...this.filterCranes$.value];

      if (!effectiveDock) {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_DOCK'));
          return;
      }
      if (effectiveCranes.length === 0) {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_AT_LEAST_ONE_CRANE'));
          return;
      }
      if (staffUnion.length === 0) {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_STAFF'));
          return;
      }

      const vesselsPayload = this.vvnKeys$.value.map((k, idx) => {
          const s = this.schedules$.value[k];
          return {
              vesselImo: s?.vesselIMO ?? k,
              unloadHours: Number(s?.unloadHours ?? 0),
              loadHours: Number(s?.loadHours ?? 0),
              assignedDockId: effectiveDock,
              assignedStaffIds: staffUnion,
              assignedCraneIds: effectiveCranes,
              expectedArrivalHour: Number(s?.requestedArrivalHour ?? 0),
              actualArrivalHour: Number(s?.requestedArrivalHour ?? 0),
              expectedDepartureHour: Number(s?.latestDepartureHour ?? 0),
              actualDepartureHour: Number(s?.latestDepartureHour ?? 0),
              delayHours: 0,
              sequenceOrder: idx + 1
          };
      });

      const payload = {
          vessels: vesselsPayload,
          craneCount: effectiveCranes.length,
          cranes: effectiveCranes.map(id => ({ craneId: id, availableFromHour: 0, availableUntilHour: 23, maxConcurrentJobs: 1 })),
          availableStaffCount: staffUnion.length,
          maxHorizonHours: null
      };

      this.inProgress$.next(true);
      // record algorithm so UI can show Save button (adaptive uses Genetic)
      try { (this as any).lastRunAlgorithm$?.next('genetic'); } catch {}
      const longTimer = setTimeout(() => {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SCHEDULING_TAKING_LONGER'));
          this.longRunningFlag$.next(true);
      }, 3000);

      try {
          const obs = this.dockingService.runMultiCraneGenetic(
              payload,
              effectiveDock,
              this.populationSize$.value ?? undefined,
              this.maxGenerations$.value ?? undefined,
              this.timeLimitSeconds$.value ?? undefined
          );
          const respAny: any = await firstValueFrom(obs);
          clearTimeout(longTimer);
          this.handleRunResponse(respAny, effectiveCranes, effectiveDock);
      } catch (err) {
          clearTimeout(longTimer);
          console.error('Run error', err);
          this.notificationService.error(this.t.translate('OPERATION_PLANS.SCHEDULING_ERROR'));
      } finally {
          this.inProgress$.next(false);
          this.longRunningFlag$.next(false);
      }
  }
}
