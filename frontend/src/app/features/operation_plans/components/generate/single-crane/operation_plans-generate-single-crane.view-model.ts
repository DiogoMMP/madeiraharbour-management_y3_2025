import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom, of, catchError } from 'rxjs';
import { VesselVisitNotificationsService } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.model';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { NotificationService } from '../../../../../services/notification/notification.service';
import { OperationPlansService } from '../../../services/operation_plans.service';
import { DocksService } from '../../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../../services/staff/staff.service';
import { OperationPlansGenerateViewModel } from '../operation_plans-generate.view-model';

@Injectable({ providedIn: 'root' })
export class OperationPlansGenerateSingleCraneViewModel extends OperationPlansGenerateViewModel {
  // Services
  private vvnService = inject(VesselVisitNotificationsService);
  private notificationService = inject(NotificationService);
  private dockingService = inject(OperationPlansService);
  private docksService = inject(DocksService);
  private physicalResourcesService = inject(PhysicalResourcesService);
  private staffService = inject(StaffService);
  private t = inject(TranslationService);

  // Storage keys (single-crane specific)
  private readonly storageKey = 'operationPlans.singleCrane.output';
  private readonly jobKey = 'operationPlans.singleCrane.job';
  private readonly formStateKey = 'operationPlans.singleCrane.formState';

  // Single Crane specific state
  filterCrane$ = new BehaviorSubject<string | null>(null);
  filterStaff$ = new BehaviorSubject<string[]>([]);

  docksLoading$ = new BehaviorSubject<boolean>(false);
  docksError$ = new BehaviorSubject<string | null>(null);
  docksOptions$ = new BehaviorSubject<string[]>([]);

  cranesLoading$ = new BehaviorSubject<boolean>(false);
  cranesError$ = new BehaviorSubject<string | null>(null);
  craneOptions$ = new BehaviorSubject<string[]>([]);

  staffLoading$ = new BehaviorSubject<boolean>(false);
  staffError$ = new BehaviorSubject<string | null>(null);
  staffOptions$ = new BehaviorSubject<{ id: string; name: string }[]>([]);

  private suppressSave = false;
  private longRequestMs = 3000;

  /** Last algorithm used to run scheduling (used to conditionally show Save buttons in the UI). */
  readonly lastRunAlgorithm$ = new BehaviorSubject<'bruteforce' | 'greedy' | null>(null);

  initialize(): void {
    this.loadStoredOutput();
    this.loadFormState();
    this.refreshDocks();
    this.refreshCranes();

    const selectedDate = this.selectedDate$.value;
    if (selectedDate) {
      this.fetchVvnsForDate();
    }

    setTimeout(() => {
      const selectedDock = this.selectedApprovedDock$.value;
      const filterCrane = this.filterCrane$.value;
      if (selectedDock) {
        this.onApprovedDockSelected(selectedDock).then(() => {
          if (filterCrane) {
            this.onCraneSelected(filterCrane).catch(() => {});
          }
        }).catch(() => {});
      }
    }, 0);
  }

  // --- helpers ---

  private hasLocalStorage(): boolean {
    try {
      return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
      return false;
    }
  }

  private loadStoredOutput(): void {
    if (!this.hasLocalStorage()) return;
    const stored = localStorage.getItem(this.storageKey);
    if (stored) this.lastResult$.next(stored);

    const jobJson = localStorage.getItem(this.jobKey);
    if (jobJson) {
      try {
        const job = JSON.parse(jobJson);
        if (job && job.status === 'running') {
          this.inProgress$.next(true);
          this.notificationService.info(this.t.translate('OPERATION_PLANS.SCHEDULING_JOB_RUNNING'));
        }
      } catch {
        // ignore
      }
    }

    try {
      const tableJson = localStorage.getItem(this.formStateKey + '.table');
      if (tableJson) {
        const parsed = JSON.parse(tableJson);
        if (parsed && Array.isArray(parsed.table)) {
          this.scheduleTable$.next(parsed.table);
          const existingTotal = this.totalDelay$.value;
          this.totalDelay$.next(
            typeof parsed.totalDelay !== 'undefined' ? parsed.totalDelay : existingTotal
          );
        }
      }
    } catch {
      // ignore malformed stored table
    }
  }

  clearOutput(): void {
    this.lastResult$.next(null);
    this.scheduleTable$.next([]);
    this.totalDelay$.next(null);
    if (this.hasLocalStorage()) {
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(this.jobKey);
      localStorage.removeItem(this.formStateKey + '.table');
    }
    this.inProgress$.next(false);
  }

  clearAll(): void {
    this.suppressSave = true;
    this.clearOutput();
    this.clearFormState();

    this.selectedDate$.next(null);
    this.vvnList$.next([]);
    this.vvnKeys$.next([]);
    this.schedules$.next({});
    this.editedSchedule$.next({});
    this.selectedApprovedDock$.next(null);
    this.filterDock$.next(null);
    this.filterCrane$.next(null);
    this.filterStaff$.next([]);
    this.dockCranesOptions$.next([]);
    this.staffOptions$.next([]);
    this.scheduleTable$.next([]);
    this.totalDelay$.next(null);
    this.lastResult$.next(null);
    this.vvnLoaded$.next(false);
    this.runAttempted$.next(false);
    this.inProgress$.next(false);

    setTimeout(() => {
      this.suppressSave = false;
    }, 0);
  }

  // --- form state persistence ---

  private normalizeSchedulesForSave(): any {
    const src = this.schedules$.value;
    const out: any = {};
    for (const k of Object.keys(src || {})) {
      const s = src[k];
      out[k] = {
        vesselIMO: s.vesselIMO ?? k,
        requestedArrivalHour:
          s.requestedArrivalHour !== null && s.requestedArrivalHour !== undefined
            ? Number(s.requestedArrivalHour)
            : null,
        latestDepartureHour:
          s.latestDepartureHour !== null && s.latestDepartureHour !== undefined
            ? Number(s.latestDepartureHour)
            : null,
        unloadHours:
          s.unloadHours !== null && s.unloadHours !== undefined
            ? Number(s.unloadHours)
            : null,
        loadHours:
          s.loadHours !== null && s.loadHours !== undefined ? Number(s.loadHours) : null,
        configured: !!s.configured
      };
    }
    return out;
  }

  private saveFormState(): void {
    if (this.suppressSave) return;
    if (!this.hasLocalStorage()) return;

    const state = {
      selectedDate: this.selectedDate$.value,
      schedules: this.normalizeSchedulesForSave(),
      filters: {
        crane: this.filterCrane$.value,
        dock: this.filterDock$.value,
        staff: this.filterStaff$.value
      }
    };
    try {
      localStorage.setItem(this.formStateKey, JSON.stringify(state));
    } catch {}
  }

  private loadFormState(): void {
    if (!this.hasLocalStorage()) return;
    const json = localStorage.getItem(this.formStateKey);
    if (!json) return;

    try {
      const state = JSON.parse(json);
      this.selectedDate$.next(state.selectedDate || null);

      const loadedSchedules: any = state.schedules || {};
      const normalized: any = {};
      for (const k of Object.keys(loadedSchedules)) {
        const s = loadedSchedules[k];
        normalized[k] = {
          vesselIMO: s.vesselIMO ?? k,
          requestedArrivalHour:
            s.requestedArrivalHour !== null && s.requestedArrivalHour !== undefined
              ? Number(s.requestedArrivalHour)
              : null,
          latestDepartureHour:
            s.latestDepartureHour !== null && s.latestDepartureHour !== undefined
              ? Number(s.latestDepartureHour)
              : null,
          unloadHours:
            s.unloadHours !== null && s.unloadHours !== undefined ? Number(s.unloadHours) : null,
          loadHours:
            s.loadHours !== null && s.loadHours !== undefined ? Number(s.loadHours) : null,
          configured: !!s.configured
        };
      }
      this.schedules$.next(normalized);

      this.filterCrane$.next(state.filters?.crane || null);
      this.filterDock$.next(state.filters?.dock || null);
      this.selectedApprovedDock$.next(state.filters?.dock || null);

      const staff = state.filters?.staff;
      if (!staff) this.filterStaff$.next([]);
      else if (Array.isArray(staff)) this.filterStaff$.next(staff);
      else this.filterStaff$.next([String(staff)]);

      this.vvnKeys$.next(Object.keys(normalized));
    } catch (e) {
      console.error('Failed to load form state:', e);
    }
  }

  private clearFormState(): void {
    if (!this.hasLocalStorage()) return;
    localStorage.removeItem(this.formStateKey);
  }

  // --- public handlers mirrored from old component ---

  setDate(date: string | null): void {
    this.selectedDate$.next(date);
    this.saveFormState();
    if (!date) return;
    this.fetchVvnsForDate();
  }

  async fetchVvnsForDate(): Promise<void> {
    const selectedDate = this.selectedDate$.value;
    if (!selectedDate) {
        this.lastResult$.next(this.t.translate('OPERATION_PLANS.SELECT_DATE_FIRST'));
        this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_DATE_FIRST'));
        return;
    }

    this.vvnLoaded$.next(false);

    // convert yyyy-mm-dd to dd/mm/yyyy
    const parts = selectedDate.split('-');
    let dateForApi = selectedDate;
    if (parts.length === 3) {
      const [y, m, d] = parts;
      dateForApi = `${d}/${m}/${y}`;
    }

    try {
      const vvns: VesselVisitNotificationDTO[] = await firstValueFrom(
        this.vvnService.getBySubmissionDateRange(dateForApi, dateForApi).pipe(
          catchError(err => {
            console.error('Failed to load VVNs', err);
            return of([] as VesselVisitNotificationDTO[]);
          })
        )
      );
      this.vvnList$.next(vvns || []);

      const schedules = { ...this.schedules$.value };
      const keys: string[] = [];

      vvns.forEach((vvn: VesselVisitNotificationDTO, idx: number) => {
        const key = vvn.vesselIMO?.trim() || vvn.vesselVisitNotificationId?.trim() || `vvn-${idx}`;
        keys.push(key);
        if (!schedules[key]) {
          const allowsLoad = !!(vvn.cargoManifest && (vvn.cargoManifest as any).loading);
          const allowsUnload = !!(vvn.cargoManifest && (vvn.cargoManifest as any).unloading);
          schedules[key] = {
            vesselIMO: vvn.vesselIMO || key,
            requestedArrivalHour: null,
            latestDepartureHour: null,
            unloadHours: null,
            loadHours: null,
            configured: false,
            allowsLoad,
            allowsUnload
          };
        }
      });

      this.schedules$.next(schedules);
      this.vvnKeys$.next(keys);
      this.vvnLoaded$.next(true);

      // notify if not configured
      const configured = this.configuredCount;
      if (keys.length > 0 && configured < keys.length) {
         this.notificationService.info(this.t.translate('OPERATION_PLANS.PLEASE_CONFIGURE'));
      }

      await this.fetchApprovedDocksForDate(dateForApi);
      this.saveFormState();
    } catch (e) {
      console.error('Failed to load VVNs', e);
      this.vvnLoaded$.next(true);
      this.notificationService.error(this.t.translate('ERRORS.FAILED_LOAD'));
    }
  }

  async fetchApprovedDocksForDate(dateDdMmYyyy: string): Promise<void> {
    this.approvedDocksLoading$.next(true);
    this.approvedDocksError$.next(null);
    try {
      const resp: any = await firstValueFrom(
        this.vvnService.getApprovedBySubmissionDateRangeGroupedByDock(dateDdMmYyyy, dateDdMmYyyy)
      );
      if (Array.isArray(resp)) {
        const options = resp.map((g: any) => ({
          id: g.dockId ?? g.dock ?? '',
          name: g.dockName ?? g.dockLabel ?? g.dock ?? ''
        }));
        this.approvedDocksOptions$.next(options);
        const currentDock = this.filterDock$.value;
        if (currentDock && options.find(o => o.id === currentDock)) {
          this.selectedApprovedDock$.next(currentDock);
        }
      } else {
        this.approvedDocksOptions$.next([]);
      }
    } catch (e) {
      this.approvedDocksOptions$.next([]);
      this.approvedDocksError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.approvedDocksLoading$.next(false);
    }
  }

  async onApprovedDockSelected(dockId: string | null): Promise<void> {
    const prevDock = this.filterDock$.value;
    this.selectedApprovedDock$.next(dockId);
    this.filterDock$.next(dockId);
    this.onFiltersChange();

    this.dockCranesOptions$.next([]);

    if (prevDock !== dockId) {
        this.filterCrane$.next(null);
        this.staffOptions$.next([]);
    }

    if (!dockId) {
      return;
    }

    this.dockCranesLoading$.next(true);
    this.dockCranesError$.next(null);

    try {
      const list: any = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
      const options = (list || [])
        .map((r: any) => ({
          id: r.PhysicalResourceId ?? '',
          desc: r.Description ?? r.PhysicalResourceId ?? ''
        }))
        .filter((x: any) => !!x.id);
      this.dockCranesOptions$.next(options);
    } catch (e) {
      console.error('Failed to load cranes for dock', e);
      this.dockCranesError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.dockCranesLoading$.next(false);
    }
  }

  async onCraneSelected(craneId: string | null): Promise<void> {
    this.filterCrane$.next(craneId);
    this.onFiltersChange();
    this.staffOptions$.next([]);
    if (!craneId) {
      return;
    }
    await this.refreshStaff(craneId);
  }

  async refreshDocks(): Promise<void> {
    this.docksLoading$.next(true);
    this.docksError$.next(null);
    try {
      const d: any = await firstValueFrom(this.docksService.getAll());
      const options = (d || [])
        .map((x: any) => x.dockId || x.dockName || '')
        .filter((s: string) => !!s);
      this.docksOptions$.next(options);
    } catch (e: any) {
      console.error('Failed to load docks', e);
      if (e && e.status === 401) this.docksError$.next(this.t.translate('COMMON.NOT_AUTHORIZED'));
      else this.docksError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.docksLoading$.next(false);
    }
  }

  async refreshCranes(): Promise<void> {
    this.cranesLoading$.next(true);
    this.cranesError$.next(null);
    try {
      const list: any = await this.physicalResourcesService.list();
      const options = (list || [])
        .filter((r: any) => (r.PhysicalResourceType || '').toLowerCase().includes('crane'))
        .map((r: any) => r.Description || r.PhysicalResourceId || '')
        .filter((s: string) => !!s);
      this.craneOptions$.next(options);
    } catch (e: any) {
      console.error('Failed to load cranes', e);
      if (e && e.status === 401) this.cranesError$.next(this.t.translate('COMMON.NOT_AUTHORIZED'));
      else this.cranesError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.cranesLoading$.next(false);
    }
  }

  async refreshStaff(physicalResourceId?: string | null): Promise<void> {
    const physId = physicalResourceId ?? this.filterCrane$.value ?? null;
    if (!physId) {
      this.staffOptions$.next([]);
      return;
    }

    this.staffLoading$.next(true);
    this.staffError$.next(null);

    try {
      const users: any = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(physId));
      const staffOptions = (users || []).map((u: any) => ({
        id: u.staffMemberId ?? u.StaffMemberId ?? u.userId ?? u.id ?? '',
        name:
          u.staffMemberName ??
          u.StaffMemberName ??
          u.name ??
          u.email ??
          (u.staffMemberId ?? u.StaffMemberId ?? '')
      }));
      this.staffOptions$.next(staffOptions);
    } catch (e: any) {
      console.error('Failed to load staff', e);
      if (e && e.status === 401) this.staffError$.next(this.t.translate('COMMON.NOT_AUTHORIZED'));
      else this.staffError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.staffLoading$.next(false);
    }
  }

  isStaffSelected(staffId: string): boolean {
    return this.filterStaff$.value.indexOf(staffId) >= 0;
  }

  toggleStaff(staffId: string, checked: boolean): void {
    const current = [...this.filterStaff$.value];
    if (checked) {
      if (!current.includes(staffId)) current.push(staffId);
    } else {
      const idx = current.indexOf(staffId);
      if (idx >= 0) current.splice(idx, 1);
    }
    this.filterStaff$.next(current);
    this.onFiltersChange();
  }

  openConfigModal(key: string): void {
    const schedules = this.schedules$.value;
    const existing =
      schedules[key] ||
      ({
        vesselIMO: key,
        requestedArrivalHour: null,
        latestDepartureHour: null,
        unloadHours: null,
        loadHours: null
      } as any);
    // Prepare edited model and ensure disabled fields are set to 0 so the UI shows 0 and the backend receives 0
    const editedCopy: any = { ...existing };
    if (key.startsWith('new-')) {
      this.modalAllowsLoad$.next(true);
      this.modalAllowsUnload$.next(true);
    } else {
      this.modalAllowsLoad$.next(!!existing.allowsLoad);
      this.modalAllowsUnload$.next(!!existing.allowsUnload);
    }

    // If load/unload are not allowed, set edited value to 0 so the input shows 0 and will be sent as 0 when saved
    if (this.modalAllowsUnload$.value === false) editedCopy.unloadHours = 0;
    if (this.modalAllowsLoad$.value === false) editedCopy.loadHours = 0;

    this.editedSchedule$.next(editedCopy);
    this.showConfigModalFor$.next(key);
    this.modalSubmitted$.next(false);
  }

  closeConfigModal(): void {
    this.showConfigModalFor$.next(null);
    this.editedSchedule$.next({});
  }

  saveConfigFromModal(): void {
    const key = this.showConfigModalFor$.value;
    if (!key) return;

    this.modalSubmitted$.next(true);
    const schedules = { ...this.schedules$.value };
    const edited = this.editedSchedule$.value;

    const isNew = key.startsWith('new-');
    if (isNew && (!edited.vesselIMO || edited.vesselIMO.trim().length === 0)) {
      this.notificationService.info(
        this.t.translate('OPERATION_PLANS.PLEASE_PROVIDE_VESSEL_IMO')
      );
      return;
    }

    const existing = schedules[key];
    const needsUnload = existing?.allowsUnload ?? true;
    const needsLoad = existing?.allowsLoad ?? true;

    const valid =
      edited.requestedArrivalHour != null &&
      edited.latestDepartureHour != null &&
      (!needsUnload || edited.unloadHours != null) &&
      (!needsLoad || edited.loadHours != null);

    if (!valid) {
      this.notificationService.info(
        this.t.translate('OPERATION_PLANS.PLEASE_FILL_ALL_FIELDS_BEFORE_SAVING')
      );
      return;
    }

    const finalKey = isNew ? edited.vesselIMO!.trim() : key;
    const keys = [...this.vvnKeys$.value];

    if (isNew && keys.includes(finalKey)) {
      const msg = this.t
        .translate('OPERATION_PLANS.SCHEDULE_ALREADY_EXISTS')
        .replace('{vessel}', finalKey);
      this.notificationService.info(msg);
      return;
    }

    schedules[finalKey] = {
      vesselIMO: edited.vesselIMO || finalKey,
      requestedArrivalHour: edited.requestedArrivalHour ?? null,
      latestDepartureHour: edited.latestDepartureHour ?? null,
      unloadHours: edited.unloadHours ?? null,
      loadHours: edited.loadHours ?? null,
      configured: true,
      allowsLoad: existing?.allowsLoad ?? true,
      allowsUnload: existing?.allowsUnload ?? true
    } as any;

    if (isNew) keys.push(finalKey);

    this.schedules$.next(schedules);
    this.vvnKeys$.next(keys);
    this.saveFormState();
    this.closeConfigModal();
  }

  onFiltersChange(): void {
    this.saveFormState();
  }

  // --- Run Logic ---

  private saveOutput(result: string) {
    this.lastResult$.next(result);
    if (this.hasLocalStorage()) {
      localStorage.setItem(this.storageKey, result);
      try { localStorage.setItem(this.formStateKey + '.table', JSON.stringify({ table: this.scheduleTable$.value, totalDelay: this.totalDelay$.value })); } catch {}
    }
    // clear job
    if (this.hasLocalStorage()) localStorage.removeItem(this.jobKey);
    this.inProgress$.next(false);
  }

  private extractSequence(resp: any): any[] {
    if (resp && Array.isArray(resp.sequenceTriplets)) return resp.sequenceTriplets;
    if (resp && Array.isArray(resp.Triplets)) return resp.Triplets;
    if (resp && Array.isArray(resp.triplets)) return resp.triplets;
    return [];
  }

  private extractTotalDelay(resp: any): number | null {
    if (resp && typeof resp.totalDelay === 'number') return resp.totalDelay;
    if (Array.isArray(resp.sequenceTriplets)) {
      return resp.sequenceTriplets.reduce((acc: number, t: any) => {
        const d = t.delayInMinutes ?? t.delayInMinutesTotal ?? 0;
        return acc + (typeof d === 'number' ? d : 0);
      }, 0);
    }
    return null;
  }

  private toNumberOrNull(v: any): number | null {
    if (v === null || typeof v === 'undefined') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  // Common run preparation
  private prepareRun(): any[] | null {
     if (!this.selectedDate$.value) {
        const msg = this.t.translate('OPERATION_PLANS.SELECT_DATE_FIRST');
        this.notificationService.info(msg);
        return null;
     }

     const keys = this.vvnKeys$.value;
     if (keys.length > 0 && this.configuredCount < keys.length) {
         this.notificationService.info(this.t.translate('OPERATION_PLANS.PLEASE_CONFIGURE'));
         return null;
     }

     const schedules = this.schedules$.value;
     const items = keys.map((k: string) => {
       const s = schedules[k];
       return {
         vesselIMO: s?.vesselIMO ?? k,
         requestedArrivalHour: (s && s.requestedArrivalHour != null) ? Number(s.requestedArrivalHour) : null,
         latestDepartureHour: (s && s.latestDepartureHour != null) ? Number(s.latestDepartureHour) : null,
         unloadHours: (s && s.unloadHours != null) ? Number(s.unloadHours) : null,
         loadHours: (s && s.loadHours != null) ? Number(s.loadHours) : null,
         preferredDockId: this.filterDock$.value || null
       };
     });

     if (items.length === 0) {
       this.notificationService.info(this.t.translate('OPERATION_PLANS.NO_VESSELS_CONFIGURED'));
       return null;
     }

     const schedulesPayload: any[] = [];
     for (let idx = 0; idx < items.length; idx++) {
        const i = items[idx];
        schedulesPayload.push({
          vesselImo: i.vesselIMO,
          unloadHours: i.unloadHours ?? null,
          loadHours: i.loadHours ?? null,
          assignedDockId: this.filterDock$.value ?? i.preferredDockId ?? null,
          assignedStaffIds: (this.filterStaff$.value && this.filterStaff$.value.length > 0) ? this.filterStaff$.value : [],
          assignedCraneIds: (this.filterCrane$.value ? [this.filterCrane$.value] : []),
          expectedArrivalHour: i.requestedArrivalHour ?? null,
          actualArrivalHour: i.requestedArrivalHour ?? null,
          expectedDepartureHour: i.latestDepartureHour ?? null,
          actualDepartureHour: i.latestDepartureHour ?? null,
          // 'delay' is not present on the temporary item; send 0 as fallback
          delayHours: 0,
          sequenceOrder: idx
        });
      }
      return schedulesPayload;
  }

  private handleRunResponse(runResp: any, successMsgKey: string) {
      if (runResp && runResp.error) {
        const reason = runResp.reason || '';
        const base = this.t.translate('OPERATION_PLANS.SCHEDULING_FAILED');
        const msg = reason ? `${base}: ${reason}` : base;
        this.notificationService.error(msg);
        this.saveOutput(msg);
      } else {
        const resp: any = runResp;
        const seq = this.extractSequence(resp);
        const schedulesArr = resp.schedules || resp.Schedules || resp.SchedulesList || resp.SchedulesArr || resp.SCHEDULES || null;
        // build helper maps: by sequenceOrder and grouped by vesselImo
        const scheduleBySeq = new Map<number, any>();
        const schedulesByVessel = new Map<string, any[]>();
        if (Array.isArray(schedulesArr)) {
          for (const s of schedulesArr) {
            const seqNum = Number(s.sequenceOrder ?? s.SequenceOrder ?? s.sequence ?? null);
            if (!Number.isNaN(seqNum) && seqNum > 0) scheduleBySeq.set(seqNum, s);
            const key = (s.vesselImo ?? s.vesselIMO ?? s.VesselImo ?? s.VesselIMO ?? '').toString().toLowerCase();
            if (!schedulesByVessel.has(key)) schedulesByVessel.set(key, []);
            schedulesByVessel.get(key)!.push(s);
          }
          // sort per-vessel arrays by sequenceOrder if present
          for (const arr of schedulesByVessel.values()) {
            arr.sort((a: any, b: any) => (Number(a.sequenceOrder ?? a.SequenceOrder ?? 0) - Number(b.sequenceOrder ?? b.SequenceOrder ?? 0)));
          }
        }
        const schedulesMap = new Map<string, any>();
        if (Array.isArray(schedulesArr)) {
          for (const s of schedulesArr) {
            const key = (s.vesselImo ?? s.vesselIMO ?? s.VesselImo ?? s.VesselIMO ?? '').toString();
            if (key) schedulesMap.set(key.toLowerCase(), s);
          }
        }

        if (!seq || seq.length === 0) {
          const msg = `Scheduling finished but no sequenceTriplets found.`;
          this.saveOutput(msg);
          this.notificationService.info(this.t.translate('OPERATION_PLANS.NO_SCHEDULE_DATA'));
          this.scheduleTable$.next([]);
          this.totalDelay$.next(this.extractTotalDelay(resp));
        } else {
          // Deduplicate sequenceTriplets by vessel IMO: keep first occurrence and merge with schedule array
          const seen = new Set<string>();
          const table: any[] = [];
          for (let idx = 0; idx < seq.length; idx++) {
            const it = seq[idx];
            const vesselIMO = (it.vesselImo ?? it.vesselIMO ?? it.VesselImo ?? it.VesselIMO ?? '').toString();
            const key = vesselIMO.toLowerCase();
            if (!vesselIMO || seen.has(key)) continue;
            seen.add(key);

            const seqIndex = idx + 1;
            let scheduleSrc: any = scheduleBySeq.get(seqIndex) ?? schedulesMap.get(key);
            if (!scheduleSrc) {
              const list = schedulesByVessel.get(key);
              if (Array.isArray(list) && list.length > 0) scheduleSrc = list.shift();
            }

            const requestedArrival = scheduleSrc?.expectedArrivalHour ?? scheduleSrc?.requestedArrivalHour ?? scheduleSrc?.expectedArrival ?? scheduleSrc?.requestedArrival ?? null;
            const latestDeparture = scheduleSrc?.expectedDepartureHour ?? scheduleSrc?.latestDepartureHour ?? scheduleSrc?.expectedDeparture ?? scheduleSrc?.latestDeparture ?? null;

            const actualNum = (typeof it.inUnload !== 'undefined' && it.inUnload !== null) ? Number(it.inUnload) : (typeof it.in_unload !== 'undefined' ? Number(it.in_unload) : null);
            const estNum = (typeof it.estimatedDeparture !== 'undefined' && it.estimatedDeparture !== null) ? Number(it.estimatedDeparture) : (typeof it.endLoad !== 'undefined' && it.endLoad !== null) ? Number(it.endLoad) : (typeof it.end_load !== 'undefined' ? Number(it.end_load) : null);

            const unloadNum = this.toNumberOrNull(it.unloadHours ?? it.unload_hours ?? it.unload ?? scheduleSrc?.unloadHours ?? null);
            const loadNum = this.toNumberOrNull(it.loadHours ?? it.load_hours ?? it.load ?? scheduleSrc?.loadHours ?? null);

            const delayNum = scheduleSrc?.delayHours ?? scheduleSrc?.delay ?? null;

            const rowCrane = (scheduleSrc?.assignedCraneIds && scheduleSrc.assignedCraneIds.length > 0) ? String(scheduleSrc.assignedCraneIds[0]) : (this.filterCrane$.value || null);
            const rowDock = scheduleSrc?.assignedDockId ?? this.filterDock$.value ?? null;
            const rowStaff = (scheduleSrc?.assignedStaffIds && scheduleSrc.assignedStaffIds.length > 0) ? scheduleSrc.assignedStaffIds.join(', ') : ((this.filterStaff$.value && this.filterStaff$.value.length > 0) ? this.filterStaff$.value.join(', ') : null);

            table.push({
              vesselIMO: vesselIMO,
              requestedArrivalHour: (requestedArrival !== null && requestedArrival !== undefined) ? Number(requestedArrival) : null,
              latestDepartureHour: (latestDeparture !== null && latestDeparture !== undefined) ? Number(latestDeparture) : null,
              actualArrivalHour: actualNum,
              estimatedDepartureHour: estNum,
              unloadHours: unloadNum,
              loadHours: loadNum,
              delay: (typeof delayNum === 'number') ? Number(delayNum) : null,
              crane: rowCrane,
              dock: rowDock,
              staff: rowStaff,
              sequenceOrder: scheduleSrc?.sequenceOrder ?? seqIndex
            });
          }
          this.scheduleTable$.next(table);
          this.totalDelay$.next(this.extractTotalDelay(resp));

          const resultText = `Scheduling finished for date=${this.selectedDate$.value}.\nResult:\n${JSON.stringify(resp, null, 2)}`;
          this.saveOutput(resultText);
          this.saveFormState();
          this.notificationService.success(`${this.t.translate('OPERATION_PLANS.RUN_SCHEDULING')} — ${this.t.translate(successMsgKey)}`);
        }
      }
  }

  async runScheduling(): Promise<void> {
    const payload = this.prepareRun();
    if (!payload) return;

    // record which algorithm was triggered so the UI can show the corresponding Save buttons
    this.lastRunAlgorithm$.next('greedy');

    this.runAttempted$.next(true);
    if (this.hasLocalStorage()) localStorage.setItem(this.jobKey, JSON.stringify({ startedAt: new Date().toISOString(), status: 'running' }));
    this.inProgress$.next(true);

    const longTimer = setTimeout(() => {
      this.notificationService.info(this.t.translate('OPERATION_PLANS.SCHEDULING_TAKING_LONGER'));
    }, this.longRequestMs);

    try {
      const obs = this.dockingService.run(payload, this.filterDock$.value, this.filterStaff$.value, this.filterCrane$.value ? [this.filterCrane$.value] : []).pipe(
        catchError((err: any) => {
          const reason = err && err.message ? err.message : null;
          return of({ error: true, reason });
        })
      );
      const runResp: any = await firstValueFrom(obs);
      clearTimeout(longTimer);
      this.handleRunResponse(runResp, 'OPERATION_PLANS.SCHEDULING_COMPLETED');
    } catch (ex: any) {
      clearTimeout(longTimer);
      console.error(ex);
      const msg = `${this.t.translate('OPERATION_PLANS.SCHEDULING_ERROR')}: ${ex?.message || ex}`;
      this.notificationService.error(msg);
      this.saveOutput(msg);
    } finally {
        if (this.hasLocalStorage()) localStorage.removeItem(this.jobKey);
        this.inProgress$.next(false);
    }
  }

  async runSchedulingBruteforce(): Promise<void> {
    const payload = this.prepareRun();
    if (!payload) return;

    // record which algorithm was triggered so the UI can show the corresponding Save buttons
    this.lastRunAlgorithm$.next('bruteforce');

    this.runAttempted$.next(true);
    if (this.hasLocalStorage()) localStorage.setItem(this.jobKey, JSON.stringify({ startedAt: new Date().toISOString(), status: 'running' }));
    this.inProgress$.next(true);

    const longTimer = setTimeout(() => {
        this.notificationService.info(this.t.translate('OPERATION_PLANS.SCHEDULING_TAKING_LONGER'));
    }, this.longRequestMs);

    try {
        const obs = this.dockingService.runBruteforce(payload, this.filterDock$.value, this.filterStaff$.value, this.filterCrane$.value ? [this.filterCrane$.value] : []).pipe(
            catchError((err: any) => {
              const reason = err && err.message ? err.message : (err && err.error ? JSON.stringify(err.error) : 'Run failed');
              const status = err && (err.status || err.statusCode) ? (err.status || err.statusCode) : null;
              return of({ error: true, reason, status });
            })
        );
        const response: any = await firstValueFrom(obs);
        clearTimeout(longTimer);

        if (response && response.error) {
            const status = response.status ?? null;
            if (status === 400) {
              const friendly = this.t.translate('OPERATION_PLANS.PLEASE_CONFIGURE');
              this.notificationService.info(friendly);
              this.saveOutput(friendly);
            } else {
              const reason = response.reason || '';
              const msg = this.t.translate('OPERATION_PLANS.BRUTEFORCE_FAILED') + (reason ? (': ' + reason) : '');
              this.notificationService.error(msg);
              this.saveOutput(msg);
            }
        } else {
            this.handleRunResponse(response, 'OPERATION_PLANS.BRUTEFORCE_COMPLETED');
        }

    } catch (ex: any) {
        clearTimeout(longTimer);
        console.error(ex);
        const msg = `${this.t.translate('OPERATION_PLANS.BRUTEFORCE_FAILED')}: ${ex?.message || ex}`;
        this.notificationService.error(msg);
        this.saveOutput(msg);
    } finally {
        if (this.hasLocalStorage()) localStorage.removeItem(this.jobKey);
        this.inProgress$.next(false);
    }
  }

  // --- computed convenience methods for the component ---

  get isReadyToRun(): boolean {
    const selectedDate = this.selectedDate$.value;
    const selectedDock = this.selectedApprovedDock$.value || this.filterDock$.value;
    const crane = this.filterCrane$.value;
    const staff = this.filterStaff$.value;
    const keys = this.vvnKeys$.value;
    return !!selectedDate && !!selectedDock && !!crane && staff.length > 0 && keys.length > 0;
  }

  get configuredCount(): number {
    const keys = this.vvnKeys$.value;
    const schedules = this.schedules$.value;
    if (!Array.isArray(keys) || keys.length === 0) return 0;
    let cnt = 0;
    for (const k of keys) {
      const s = schedules[k];
      if (this.isScheduleComplete(s)) {
        cnt++;
      }
    }
    return cnt;
  }
}
