import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { OperationPlansGenerateMultiCraneViewModel } from '../generate/multi-crane/operation_plans-generate-multi-crane.view-model';
import { VvnsService } from '../../services/missing-plans.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { mapToMultiCraneSchedulingPayloadDTO } from '../../mappers/operation-plan-scheduling.mapper';
import {
  VesselVisitNotificationDTO,
  CargoManifestDTO,
} from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';

// Keep a local convenience type that matches what this screen uses,
// but ensure cargoManifest is strongly typed.
export type IVVNDTO = VesselVisitNotificationDTO & {
  vvnId: string;
  imo?: string;
  vesselIMO?: string;
  vesselName?: string;
  expectedArrivalDate?: any;
  expectedDepartureDate?: any;
  dateArrival?: any;
  dateDeparture?: any;
  status?: string;
  vvnStatus?: string;
  assignedDock?: string;
  reason?: string;
  cargoManifest?: CargoManifestDTO | null;
  [key: string]: any;
};

@Injectable({ providedIn: 'root' })
export class MissingPlansViewModel extends OperationPlansGenerateMultiCraneViewModel {
  private vvnsMissingService = inject(VvnsService);
  private tMissing = inject(TranslationService);

  // VVNs without operation plans (list)
  readonly allVvns$ = new BehaviorSubject<IVVNDTO[]>([]);
  readonly filteredVvns$ = new BehaviorSubject<IVVNDTO[]>([]);
  readonly vvnsLoading$ = new BehaviorSubject<boolean>(false);
  readonly vvnsError$ = new BehaviorSubject<string | null>(null);

  // View dialog
  readonly selectedItem$ = new BehaviorSubject<IVVNDTO | null>(null);

  // Regenerate legacy section (kept for compatibility with existing HTML)
  readonly regenerating$ = new BehaviorSubject<boolean>(false);
  readonly regenerationError$ = new BehaviorSubject<string | null>(null);
  readonly regenerationSuccess$ = new BehaviorSubject<string | null>(null);

  // storage key override to avoid colliding with automatic screen state
  protected override formStateKey = 'operationPlans.missingPlans.formState';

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

  /** The VVN object currently being configured in the modal (so templates don't rely on keys). */
  readonly configModalVvn$ = new BehaviorSubject<IVVNDTO | null>(null);

  /**
   * Initializes the screen. Mirrors the automatic screen initialization but also preloads VVNs without plans.
   */
  init(): void {
    // Keep exactly the same behavior as the generate screens
    super.initialize();

    // Preload VVNs without plans (list section)
    this.loadAllVvnsWithoutPlans().catch(() => {});

    // When date changes: refresh approved docks for that date, refresh missing list filter,
    // and if a dock is already selected, fetch VVNs for the generate section.
    this.selectedDate$.subscribe((d) => {
      this.applyFilterToMissingVvns(d);

      if (!d) {
        // Clear dependent selections when date is cleared
        this.schedules$.next({});
        this.vvnKeys$.next([]);
        this.filterDock$.next(null);
        this.selectedApprovedDock$.next(null);
        this.filterCranes$.next([]);
        this.filterStaffByCrane$.next({});
        return;
      }

      void this.fetchApprovedDocksForDate(d);

      // IMPORTANT: do NOT call fetchVvnsForDate() here.
      // MissingPlans uses the "VVNs without plans" list (filteredVvns$) for configuration.
      // When date changes, we just refresh that list filter; dock selection will rebuild schedules.
      this.rebuildSchedulesFromMissingForSelectedDate();
    });

    // When dock changes (via onApprovedDockSelected): base VM already fetches VVNs,
    // but we also refresh missing VVNs list to keep UI fresh.
    this.selectedApprovedDock$.subscribe((dockId) => {
      if (!dockId) return;
      // Refresh the list of VVNs without plans; backend state may have changed after saves/regenerations.
      void this.loadAllVvnsWithoutPlans();
    });

    // If state was restored with both date+dock set, ensure VVNs are loaded.
    const hasDate = !!this.selectedDate$.value;
    const hasDock = !!(this.filterDock$.value || this.selectedApprovedDock$.value);
    if (hasDate && hasDock) {
      // MissingPlans uses filteredVvns$; rebuild schedules instead of fetching VVNs by range.
      this.rebuildSchedulesFromMissingForSelectedDate();
    }
  }

  override async onApprovedDockSelected(dockId: string | null): Promise<void> {
    // Use base implementation to set dock + load cranes.
    await super.onApprovedDockSelected(dockId);

    // Re-apply filter (date + dock) for the missing list table
    this.applyFilterToMissingVvns(this.selectedDate$.value);

    // Then rebuild the VVNs-to-configure list from the missing-VVNs list.
    this.rebuildSchedulesFromMissingForSelectedDate();
  }

  // -------------------------------------------------------------------------------------------------
  // Missing VVNs list
  // -------------------------------------------------------------------------------------------------

    async loadAllVvnsWithoutPlans(): Promise<void> {
    this.vvnsLoading$.next(true);
    this.vvnsError$.next(null);

    try {
      // getVVNsWithoutOperationPlan may return either { vvnIds: string[] } or an array.
      const response: any = await firstValueFrom(this.vvnsMissingService.getVVNsWithoutOperationPlan());
      const vvnIds: string[] = Array.isArray(response)
        ? response.map((x: any) => String(x.vvnId ?? x.id ?? x).trim()).filter(Boolean)
        : (Array.isArray(response?.vvnIds) ? response.vvnIds : []);

      if (vvnIds.length === 0) {
        this.allVvns$.next([]);
        this.filteredVvns$.next([]);
        this.notificationService.info(
          this.t.translate('OPERATION_PLANS.NO_VVNS_WITHOUT_PLANS') || 'All VVNs have operation plans'
        );
        return;
      }

      // Fetch full VVN details and filter
      const allVvnsResponse: any[] = await firstValueFrom(this.vvnsMissingService.getAllVVNs());

      const allVvns = (allVvnsResponse || []).map((vvn: any) => ({
        vvnId: vvn.vvnId || vvn.vesselVisitNotificationId || vvn.VesselVisitNotificationId || '',
        imo: vvn.imo || vvn.vesselIMO || vvn.vesselImo || '',
        vesselIMO: vvn.vesselIMO || vvn.vesselImo || vvn.imo || '',
        vesselName: vvn.vesselName || vvn.name || `Vessel ${vvn.imo || vvn.vesselIMO || 'Unknown'}`,
        expectedArrivalDate: vvn.expectedArrivalDate || vvn.dateArrival,
        expectedDepartureDate: vvn.expectedDepartureDate || vvn.dateDeparture,
        dateArrival: vvn.dateArrival || vvn.expectedArrivalDate,
        dateDeparture: vvn.dateDeparture || vvn.expectedDepartureDate,
        status: vvn.status || vvn.vvnStatus || '',
        vvnStatus: vvn.vvnStatus || vvn.status || '',
        assignedDock: vvn.assignedDock || null,
        reason: vvn.reason || null,
        cargoManifest: vvn.cargoManifest || null,
        ...vvn,
      })) as IVVNDTO[];

      const set = new Set(vvnIds.map((x) => String(x).trim()));
      const vvnsWithoutPlans = allVvns.filter((vvn: any) => set.has(String(vvn.vvnId).trim()));

      this.allVvns$.next(vvnsWithoutPlans);
      this.applyFilterToMissingVvns(this.selectedDate$.value);

    } catch (error: any) {
      console.error('[MissingPlans] Error loading VVNs without plans:', error);
      const errorMsg = error?.message || error?.error?.error || this.tMissing.translate('COMMON.LOAD_FAILED') || 'Failed to load VVNs without operation plans';
      this.vvnsError$.next(errorMsg);
      this.filteredVvns$.next([]);
      this.allVvns$.next([]);
      this.notificationService.error(errorMsg);
    } finally {
      this.vvnsLoading$.next(false);
    }
  }

  /**
   * Override para garantir que ao selecionar a data no UI, o filtro de VVNs sem plano é aplicado imediatamente.
   */
  override setDate(date: string | null): void {
    super.setDate(date);
    this.applyFilterToMissingVvns(date);
  }

  private applyFilterToMissingVvns(selectedDate: string | null): void {
    const all = this.allVvns$.value || [];

    const targetIso = this.toIsoDate(selectedDate);

    // Also filter by selected dock when present
    const selectedDock = (this.filterDock$.value || this.selectedApprovedDock$.value || '').toString().trim();

    // If no date selected, still allow dock-only filtering
    if (!targetIso) {
      const dockOnly = selectedDock
        ? all.filter(v => (v.assignedDock || '').toString().trim() === selectedDock)
        : all;
      this.filteredVvns$.next(dockOnly);
      return;
    }

    const filtered = all.filter((v) => {
      const arrivalIso = this.toIsoDate(v.expectedArrivalDate || v.dateArrival);
      const departureIso = this.toIsoDate(v.expectedDepartureDate || v.dateDeparture);

      const matchesDate = (arrivalIso && arrivalIso === targetIso) || (departureIso && departureIso === targetIso);
      if (!matchesDate) return false;

      if (selectedDock) {
        return (v.assignedDock || '').toString().trim() === selectedDock;
      }
      return true;
    });

    this.filteredVvns$.next(filtered);
  }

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

  /**
   * Build/refresh schedules + vvnKeys using ALL missing VVNs for the currently selected date.
   * This avoids any implicit limiting/paging that may happen in other VVN fetch flows.
   */
  private rebuildSchedulesFromMissingForSelectedDate(): void {
    const selectedDate = this.selectedDate$.value;
    if (!selectedDate) return;

    // filteredVvns$ is already date-filtered by applyFilterToMissingVvns()
    const vvnsForDate = this.filteredVvns$.value || [];

    // For generation we should only consider VVNs assigned to the selected dock
    const selectedDock = (this.filterDock$.value || this.selectedApprovedDock$.value || '').toString().trim();
    const vvns = selectedDock
      ? vvnsForDate.filter(v => (v.assignedDock || '').toString().trim() === selectedDock)
      : vvnsForDate;

    const schedules = { ...this.schedules$.value };
    const keys: string[] = [];

    vvns.forEach((vvn, idx) => {
      const key = (vvn.vesselIMO || vvn.imo || vvn.vvnId || vvn.vesselVisitNotificationId || `vvn-${idx}`).toString().trim();
      if (!key) return;
      keys.push(key);

      const allowsLoad = vvn.cargoManifest?.loading === true;
      const allowsUnload = vvn.cargoManifest?.unloading === true;

      if (!schedules[key]) {
        schedules[key] = {
          vesselIMO: vvn.vesselIMO || vvn.imo || key,
          requestedArrivalHour: null,
          latestDepartureHour: null,
          unloadHours: allowsUnload ? null : 0,
          loadHours: allowsLoad ? null : 0,
          configured: false,
          allowsLoad,
          allowsUnload,
        } as any;
      } else {
        schedules[key] = {
          ...schedules[key],
          allowsLoad,
          allowsUnload,
          unloadHours: allowsUnload ? schedules[key].unloadHours : 0,
          loadHours: allowsLoad ? schedules[key].loadHours : 0,
        } as any;
      }
    });

    this.schedules$.next(schedules);
    this.vvnKeys$.next(keys);

    console.log('[MissingPlans] runAutomatic will analyze vessels:', keys.length, keys, 'dock:', selectedDock);
  }

  async runAutomatic(): Promise<void> {
    // Always rebuild from the full missing list for the selected date.
    this.rebuildSchedulesFromMissingForSelectedDate();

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

    // Use the mapper to create properly typed DTO
    const payload = mapToMultiCraneSchedulingPayloadDTO(
      this.schedules$.value,
      this.vvnKeys$.value,
      effectiveDock,
      effectiveCranes,
      staffUnion
    );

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

  // -------------------------------------------------------------------------------------------------
  // UI helpers
  // -------------------------------------------------------------------------------------------------

  /**
   * Translates and formats the date for display in the UI.
   * @param d - The date to format, can be a string, Date object, or null/undefined.
   * @returns The formatted date string or '-' if the date is invalid or not provided.
   */
  public displayDate(d?: any): string {
    if (!d) return '-';

    if (d.day !== undefined && d.month !== undefined && d.year !== undefined) {
      return `${d.day}/${d.month}/${d.year}`;
    }

    if (d.date) {
      try {
        const date = new Date(d.date);
        return date.toLocaleDateString();
      } catch {
        return d.date;
      }
    }

    try {
      const date = new Date(d);
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString();
      }
    } catch {}

    return '-';
  }

  /**
   * Opens the detail view for a specific VVN.
   * @param item - The VVN item to display in the detail view.
   */
  public openView(item: IVVNDTO): void {
    this.selectedItem$.next(item);
  }

  /**
   * Closes the detail view.
   */
  public closeView(): void {
    this.selectedItem$.next(null);
  }

  // -------------------------------------------------------------------------------------------------
  // Helper: normalize dates for filtering.
  // -------------------------------------------------------------------------------------------------

  private toIsoDate(d: any): string | null {
    if (!d) return null;

    // string YYYY-MM-DD or YYYY-MM-DDTHH:mm...
    if (typeof d === 'string') {
      const s = d.trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
      if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
        const [dd, mm, yyyy] = s.split('/');
        return `${yyyy}-${mm}-${dd}`;
      }
    }

    // backend may return { day, month, year }
    if (typeof d === 'object' && d && d.day != null && d.month != null && d.year != null) {
      const yyyy = String(d.year).padStart(4, '0');
      const mm = String(d.month).padStart(2, '0');
      const dd = String(d.day).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }

    // backend may return { date: '...' }
    if (typeof d === 'object' && d && typeof d.date === 'string') {
      return this.toIsoDate(d.date);
    }

    // Date or timestamp-like
    try {
      const dt = d instanceof Date ? d : new Date(d);
      if (isNaN(dt.getTime())) return null;
      const yyyy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    } catch {
      return null;
    }
  }
  override openConfigModal(arg: string | IVVNDTO): void {
    // Resolve item + key/imo
    let item: IVVNDTO | undefined;
    let key: string | null = null;

    if (typeof arg === 'string') {
      key = arg;
      item = (this.allVvns$.value || []).find(v => (v.imo || v.vesselIMO || v.vvnId) === arg);
    } else {
      item = arg;
      key = arg.imo || arg.vesselIMO || arg.vvnId;
    }

    if (!key) return;

    // Store the VVN for the modal/template usage
    this.configModalVvn$.next(item ?? null);

    const cargoManifest = item?.cargoManifest;
    const allowsLoad = cargoManifest?.loading === true;
    const allowsUnload = cargoManifest?.unloading === true;

    // Keep these flags for any existing logic that depends on them
    this.modalAllowsLoad$.next(allowsLoad);
    this.modalAllowsUnload$.next(allowsUnload);

    super.openConfigModal(key);

    // Force 0 for not-allowed ops
    setTimeout(() => {
      try {
        const edited = { ...(this.editedSchedule$.value || {}) };
        if (!allowsUnload) edited.unloadHours = 0;
        if (!allowsLoad) edited.loadHours = 0;
        this.editedSchedule$.next(edited);
      } catch {}
    }, 0);
  }

  /** True only when the provided VVN has cargoManifest.loading === true */
  vvnAllowsLoading(vvn: IVVNDTO | null | undefined): boolean {
    return vvn?.cargoManifest?.loading === true;
  }

  /** True only when the provided VVN has cargoManifest.unloading === true */
  vvnAllowsUnloading(vvn: IVVNDTO | null | undefined): boolean {
    return vvn?.cargoManifest?.unloading === true;
  }

  override saveConfigFromModal(): void {
    // Enforce 0 for non-allowed based on current modal VVN
    try {
      const edited = this.editedSchedule$?.value;
      const vvn = this.configModalVvn$?.value;
      if (edited) {
        if (!this.vvnAllowsUnloading(vvn)) edited.unloadHours = 0;
        if (!this.vvnAllowsLoading(vvn)) edited.loadHours = 0;
        this.editedSchedule$.next({ ...edited });
      }
    } catch {}

    super.saveConfigFromModal();
  }

  override closeConfigModal(): void {
    super.closeConfigModal();
    this.configModalVvn$.next(null);
  }
}
