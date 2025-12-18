import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { OperationPlansGenerateMultiCraneViewModel } from '../multi-crane/operation_plans-generate-multi-crane.view-model';

@Injectable({ providedIn: 'root' })
export class OperationPlansGenerateAutomaticViewModel extends OperationPlansGenerateMultiCraneViewModel {
  // Storage key override
  protected override formStateKey = 'operationPlans.automatic.formState';

  // Automatic specific state
  readonly lastRunMessage$ = new BehaviorSubject<string | null>(null);
  readonly lastRunAlgorithmKey$ = new BehaviorSubject<'OTIMA' | 'EVOLUTIVA' | 'HEURISTICA' | null>(null);
  readonly lastRunStats$ = new BehaviorSubject<{ vesselCount: number; scheduledVessels: number; unscheduledVessels: number } | null>(null);
  readonly lastRunSummaryTranslated$ = new BehaviorSubject<string | null>(null);
  readonly lastRunAlgorithmLabelTranslated$ = new BehaviorSubject<string | null>(null);

  // Genetic params are also used in automatic if it chooses Genetic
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

  protected override saveFormTable(): void {
    if (!this.hasLocalStorage()) return;
    try {
      localStorage.setItem(
        this.formStateKey + '.table',
        JSON.stringify({
          table: this.scheduleTable$.value,
          totalDelay: this.totalDelay$.value,
          craneSummary: this.craneSummary$.value,
          totalCraneHours: this.totalCraneHours$.value,
          lastRunSummaryTranslated: this.lastRunSummaryTranslated$.value
        })
      );
    } catch { }
  }

  protected override loadStoredOutput(): void {
    if (!this.hasLocalStorage()) return;
    try {
      const json = localStorage.getItem(this.formStateKey + '.table');
      if (!json) return;
      const parsed = JSON.parse(json);
      this.scheduleTable$.next(parsed.table || []);
      this.totalDelay$.next(parsed.totalDelay || null);
      this.craneSummary$.next(parsed.craneSummary || []);
      this.totalCraneHours$.next(parsed.totalCraneHours || null);
      this.lastRunSummaryTranslated$.next(parsed.lastRunSummaryTranslated || null);
    } catch { }
  }

  override clearOutput(): void {
      super.clearOutput();
      this.lastRunMessage$.next(null);
      this.lastRunSummaryTranslated$.next(null);
  }

  override clearAll(): void {
      super.clearAll();
      this.populationSize$.next(null);
      this.maxGenerations$.next(null);
      this.timeLimitSeconds$.next(null);

      // Ensure UI save buttons are hidden after clearing everything
      try { (this as any).lastRunAlgorithm$?.next(null); } catch (e) {}
      try { this.lastRunAlgorithmKey$.next(null); } catch (e) {}
      try { this.lastRunMessage$.next(null); } catch (e) {}
      try { this.lastRunSummaryTranslated$.next(null); } catch (e) {}
      try { this.lastRunAlgorithmLabelTranslated$.next(null); } catch (e) {}
      try { this.lastRunStats$.next(null); } catch (e) {}
  }

  // --- Automatic specific helpers ---

  private normalizeAlgorithmKey(raw: any): 'OTIMA' | 'EVOLUTIVA' | 'HEURISTICA' | null {
    if (!raw) return null;
    const s = String(raw).toUpperCase();
    if (s.includes('OTIMA') || s.includes('ÓTIMA') || s.includes('OPTIMA')) return 'OTIMA';
    if (s.includes('EVOLUTIVA')) return 'EVOLUTIVA';
    if (s.includes('HEURISTICA') || s.includes('HEURÍSTICA')) return 'HEURISTICA';
    return null;
  }

  private extractAlgorithmFromMessage(message: string | null | undefined): string | null {
    if (!message) return null;
    const m = message.match(/Algorithm:\s*([^.]+)\./i);
    if (m && m[1]) return m[1].trim();
    if (message.toUpperCase().includes('OTIMA')) return 'OTIMA (Algoritmo Forca Bruta)';
    if (message.toUpperCase().includes('EVOLUTIVA')) return 'EVOLUTIVA (Algoritmo Genetico)';
    if (message.toUpperCase().includes('HEURISTICA')) return 'HEURISTICA (Algoritmo Greedy)';
    return null;
  }

  async runAutomatic(): Promise<void> {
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
      const longTimer = setTimeout(() => {
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SCHEDULING_TAKING_LONGER'));
          this.longRunningFlag$.next(true);
      }, 3000);

      try {
          // If vessels are 10 or fewer, the GA params are not shown and we send 0 to the backend
          const vesselCountForGA = this.vvnKeys$.value.length;
          const popSizeArg = vesselCountForGA > 10 ? (this.populationSize$.value ?? undefined) : 0;
          const maxGenArg = vesselCountForGA > 10 ? (this.maxGenerations$.value ?? undefined) : 0;
          const timeLimitArg = vesselCountForGA > 10 ? (this.timeLimitSeconds$.value ?? undefined) : 0;

          const obs = this.dockingService.runMultiCraneAuto(
              payload,
              effectiveDock,
              popSizeArg,
              maxGenArg,
              timeLimitArg
          );
          const respAny: any = await firstValueFrom(obs);
          const resp = respAny || {};
          clearTimeout(longTimer);

          this.lastRunMessage$.next(resp.message ?? null);
          const rawAlgo = resp.selectedAlgorithm ?? this.extractAlgorithmFromMessage(resp.message);
          const algoKey = this.normalizeAlgorithmKey(rawAlgo);
          this.lastRunAlgorithmKey$.next(algoKey);

          const vesselCount = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule.length : this.vvnKeys$.value.length;
          const scheduledVessels = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule.length : (resp.assignments?.length || 0);
          const unscheduledVessels = Math.max(0, vesselCount - scheduledVessels);
          this.lastRunStats$.next({ vesselCount, scheduledVessels, unscheduledVessels });

          if (algoKey) {
            const tKey = 'OPERATION_PLANS.AUTOMATIC_ALGO_' + algoKey;
            const algoName = this.t.translate(tKey);
            this.lastRunAlgorithmLabelTranslated$.next(
                this.t.translate('OPERATION_PLANS.AUTOMATIC_SELECTED_ALGORITHM_LABEL').replace('{{algorithm}}', algoName)
            );

            let summary = this.t.translate('OPERATION_PLANS.AUTOMATIC_RUN_SUMMARY');
            summary = summary.replace('{{algorithm}}', algoName);
            summary = summary.replace('{{vesselCount}}', String(vesselCount));
            summary = summary.replace('{{scheduledVessels}}', String(scheduledVessels));
            summary = summary.replace('{{unscheduledVessels}}', String(unscheduledVessels));
            this.lastRunSummaryTranslated$.next(summary);
          } else {
              this.lastRunAlgorithmLabelTranslated$.next(null);
              this.lastRunSummaryTranslated$.next(null);
          }

          // Map automatic's algo key to base lastRunAlgorithm$ values used by templates/buttons
          try {
            let baseAlgo: 'bruteforce' | 'greedy' | 'genetic' | null = null;
            if (algoKey === 'OTIMA') baseAlgo = 'bruteforce';
            else if (algoKey === 'EVOLUTIVA') baseAlgo = 'genetic';
            else if (algoKey === 'HEURISTICA') baseAlgo = 'greedy';
            (this as any).lastRunAlgorithm$?.next(baseAlgo);
          } catch (e) {}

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
