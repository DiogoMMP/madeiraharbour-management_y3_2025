import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { OperationPlansGenerateViewModel } from '../operation_plans-generate.view-model';
import { VesselVisitNotificationsService } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../../services/notification/notification.service';
import { OperationPlansService } from '../../../services/operation_plans.service';
import { DocksService } from '../../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../../services/staff/staff.service';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { VesselVisitNotificationDTO } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.model';
import { mapToMultiCraneSchedulingPayloadDTO } from '../../../mappers/operation-plan-scheduling.mapper';

@Injectable({ providedIn: 'root' })
export class OperationPlansGenerateMultiCraneViewModel extends OperationPlansGenerateViewModel {
  // Services
  protected vvnService = inject(VesselVisitNotificationsService);
  protected notificationService = inject(NotificationService);
  protected dockingService = inject(OperationPlansService);
  protected docksService = inject(DocksService);
  protected physicalResourcesService = inject(PhysicalResourcesService);
  protected staffService = inject(StaffService);
  protected t = inject(TranslationService);

  // Storage key (specific to multi-crane, but extensible)
  protected formStateKey = 'operationPlans.multiCrane.formState';

  // --- Multi-crane specific selection state ---

  /** Selected cranes to be used by the scheduling algorithm. */
  readonly filterCranes$ = new BehaviorSubject<string[]>([]);
  /** For each crane, the list of selected staff member identifiers. */
  readonly filterStaffByCrane$ = new BehaviorSubject<{ [craneId: string]: string[] }>({});

  /** For each crane, the list of available staff options (id + display name). */
  readonly staffOptionsByCrane$ = new BehaviorSubject<{ [craneId: string]: { id: string; name?: string }[] }>({});

  /** Loading/Error states per crane for staff fetching. */
  readonly staffLoadingByCrane$ = new BehaviorSubject<{ [craneId: string]: boolean }>({});
  readonly staffErrorByCrane$ = new BehaviorSubject<{ [craneId: string]: string | null }>({});

  /** Long running flag. */
  readonly longRunningFlag$ = new BehaviorSubject<boolean>(false);

  /** Last algorithm used to run scheduling (used to conditionally show Save buttons in the UI). */
  readonly lastRunAlgorithm$ = new BehaviorSubject<'bruteforce' | 'greedy' | 'genetic' | null>(null);

  protected suppressSave = false;

  initialize(): void {
    this.loadStoredOutput();
    this.loadFormState();
    this.refreshDocks();
    this.refreshCranes();

    const selectedDate = this.selectedDate$.value;
    if (selectedDate) {
      this.fetchVvnsForDate();
    }

    // Restore dependent states
    setTimeout(() => {
      const selectedDock = this.selectedApprovedDock$.value;
      if (selectedDock) {
        this.onApprovedDockSelected(selectedDock).then(() => {
          const cranes = this.filterCranes$.value;
          if (cranes && cranes.length > 0) {
            this.refreshStaff(cranes);
          }
        }).catch(() => {});
      }
    }, 0);
  }

  // --- Persistence ---

  protected hasLocalStorage(): boolean {
    try {
      return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
      return false;
    }
  }

  protected saveFormState(): void {
    if (this.suppressSave) return;
    if (!this.hasLocalStorage()) return;
    const state = {
      selectedDate: this.selectedDate$.value,
      schedules: this.schedules$.value,
      filters: {
        dock: this.filterDock$.value,
        cranes: this.filterCranes$.value,
        staffByCrane: this.filterStaffByCrane$.value
      }
    };
    try {
      localStorage.setItem(this.formStateKey, JSON.stringify(state));
    } catch { }
  }

  protected loadFormState(): void {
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
    } catch (e) {
      console.warn('Failed to load saved form state', e);
    }
  }

  protected saveFormTable(): void {
    if (!this.hasLocalStorage()) return;
    try {
      localStorage.setItem(
        this.formStateKey + '.table',
        JSON.stringify({
          table: this.scheduleTable$.value,
          totalDelay: this.totalDelay$.value,
          craneSummary: this.craneSummary$.value,
          totalCraneHours: this.totalCraneHours$.value
        })
      );
    } catch { }
  }

  protected loadStoredOutput(): void {
    if (!this.hasLocalStorage()) return;
    try {
      const json = localStorage.getItem(this.formStateKey + '.table');
      if (!json) return;
      const parsed = JSON.parse(json);
      this.scheduleTable$.next(parsed.table || []);
      this.totalDelay$.next(parsed.totalDelay || null);
      this.craneSummary$.next(parsed.craneSummary || []);
      this.totalCraneHours$.next(parsed.totalCraneHours || null);
    } catch { }
  }

  clearOutput(): void {
    this.scheduleTable$.next([]);
    this.totalDelay$.next(null);
    this.craneSummary$.next([]);
    this.totalCraneHours$.next(null);
    if (this.hasLocalStorage()) {
      localStorage.removeItem(this.formStateKey + '.table');
    }
  }

  clearAll(): void {
    this.suppressSave = true;
    this.clearOutput();
    this.schedules$.next({});
    this.editedSchedule$.next({});
    this.showConfigModalFor$.next(null);
    this.modalSubmitted$.next(false);

    this.selectedDate$.next(null);
    this.vvnList$.next([]);
    this.vvnKeys$.next([]);
    this.vvnLoaded$.next(false);

    this.selectedApprovedDock$.next(null);
    this.filterDock$.next(null);
    this.dockCranesOptions$.next([]);
    this.filterCranes$.next([]);
    this.filterStaffByCrane$.next({});
    this.staffOptionsByCrane$.next({});
    this.staffLoadingByCrane$.next({});
    this.staffErrorByCrane$.next({});

    this.runAttempted$.next(false);

    if (this.hasLocalStorage()) {
      localStorage.removeItem(this.formStateKey);
      localStorage.removeItem(this.formStateKey + '.table');
    }

    setTimeout(() => {
      this.suppressSave = false;
    }, 0);
  }

  // --- Handlers ---

  setDate(date: string | null): void {
    this.selectedDate$.next(date);
    this.saveFormState();
    if (!date) return;
    this.fetchApprovedDocksForDate(date).catch(() => {});
    // Don't fetch VVNs yet - wait for dock selection
  }

  async fetchVvnsForDate(): Promise<void> {
    const selectedDate = this.selectedDate$.value;
    if (!selectedDate) {
      this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_DATE_FIRST'));
      return;
    }

    const selectedDock = this.filterDock$.value || this.selectedApprovedDock$.value;
    if (!selectedDock) {
      this.notificationService.info(this.t.translate('OPERATION_PLANS.SELECT_DOCK_FIRST'));
      return;
    }

    this.vvnLoaded$.next(false);

    const parts = selectedDate.split('-');
    let dateForApi = selectedDate;
    if (parts.length === 3) {
      const [y, m, d] = parts;
      dateForApi = `${d}/${m}/${y}`;
    }

    try {
      const vvns = await firstValueFrom(this.vvnService.getBySubmissionDateRange(dateForApi, dateForApi));

      // Filter to show only VVNs with assigned dock matching the selected dock
      const vvnsWithDock = (vvns || []).filter(vvn =>
        vvn.assignedDock &&
        vvn.assignedDock.trim().length > 0 &&
        vvn.assignedDock.trim() === selectedDock.trim()
      );
      this.vvnList$.next(vvnsWithDock);

      const schedules = { ...this.schedules$.value };
      const keys: string[] = [];
      vvnsWithDock.forEach((vvn: VesselVisitNotificationDTO, idx: number) => {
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

      this.fetchApprovedDocksForDate(dateForApi).catch(() => {});

    } catch (err) {
      console.error('Failed to load VVNs', err);
      this.vvnLoaded$.next(true);
    }
  }

  async fetchApprovedDocksForDate(dateDdMmYyyy: string): Promise<void> {
    // Normalize date if needed (YYYY-MM-DD -> DD/MM/YYYY)
    if (dateDdMmYyyy.includes('-')) {
      const parts = dateDdMmYyyy.split('-');
      if (parts.length === 3) dateDdMmYyyy = `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    try {
      const resp: any = await firstValueFrom(this.vvnService.getApprovedBySubmissionDateRangeGroupedByDock(dateDdMmYyyy, dateDdMmYyyy));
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
    }
  }

  async refreshDocks(): Promise<void> {
    try {
      // Fetch docks to warm cache / ensure service is reachable. The approved docks options are driven
      // by fetchApprovedDocksForDate, so we simply await the call here.
      await firstValueFrom(this.docksService.getAll());
    } catch {}
  }

  async refreshCranes(): Promise<void> {
    try {
      // Warm crane/resource cache; actual dock-specific cranes are fetched in onApprovedDockSelected.
      await this.physicalResourcesService.list();
    } catch {}
  }

  async onApprovedDockSelected(dockId: string | null): Promise<void> {
    const prevDock = this.filterDock$.value;
    this.selectedApprovedDock$.next(dockId);
    this.filterDock$.next(dockId);
    this.onFiltersChange();

    this.dockCranesOptions$.next([]);

    if (prevDock !== dockId) {
      this.filterCranes$.next([]);
      this.filterStaffByCrane$.next({});
      this.staffOptionsByCrane$.next({});
      // Clear VVNs when dock changes
      this.vvnList$.next([]);
      this.vvnKeys$.next([]);
      this.schedules$.next({});
    }

    if (!dockId) {
      return;
    }

    // Fetch VVNs for this dock and date
    if (this.selectedDate$.value) {
      await this.fetchVvnsForDate();
    }

    this.dockCranesLoading$.next(true);
    this.dockCranesError$.next(null);
    try {
      const list: any = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
      const options = (list || []).map((r: any) => ({
        id: r.PhysicalResourceId ?? '',
        desc: r.Description ?? r.PhysicalResourceId ?? ''
      })).filter((x: any) => !!x.id);
      this.dockCranesOptions$.next(options);
    } catch (e) {
      console.error('Failed to load cranes for dock', e);
      this.dockCranesError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.dockCranesLoading$.next(false);
    }
  }

  async loadStaffForCrane(craneId: string): Promise<void> {
    if (!craneId) return;
    const loading = { ...this.staffLoadingByCrane$.value, [craneId]: true };
    const errors = { ...this.staffErrorByCrane$.value, [craneId]: null };
    this.staffLoadingByCrane$.next(loading);
    this.staffErrorByCrane$.next(errors);

    try {
      const users: any = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(craneId));
      const options = (users || []).map((u: any) => ({
        id: u.staffMemberId ?? u.StaffMemberId ?? u.userId ?? u.id ?? '',
        name: u.staffMemberName ?? u.StaffMemberName ?? u.name ?? u.email ?? (u.staffMemberId ?? u.StaffMemberId ?? '')
      }));
      const allOptions = { ...this.staffOptionsByCrane$.value, [craneId]: options };
      this.staffOptionsByCrane$.next(allOptions);

      // Auto-select if single staff
      if (options.length === 1) {
        const only = options[0].id;
        const currentStaff = this.filterStaffByCrane$.value[craneId] || [];
        if (currentStaff.length === 0) {
          const newMap = { ...this.filterStaffByCrane$.value, [craneId]: [only] };
          this.filterStaffByCrane$.next(newMap);
          this.saveFormState();
        }
      }
    } catch (e: any) {
      console.error('Failed to load staff for crane', craneId, e);
      const msg = (e && e.status === 401) ? this.t.translate('COMMON.NOT_AUTHORIZED') : this.t.translate('COMMON.LOAD_FAILED');
      this.staffErrorByCrane$.next({ ...this.staffErrorByCrane$.value, [craneId]: msg });
    } finally {
      this.staffLoadingByCrane$.next({ ...this.staffLoadingByCrane$.value, [craneId]: false });
    }
  }

  refreshStaff(cranes?: string[] | null): void {
    const ids = Array.isArray(cranes) ? cranes : this.filterCranes$.value;
    for (const id of ids || []) {
      if (!this.staffOptionsByCrane$.value[id]) {
        // Initial placeholder
        this.staffOptionsByCrane$.next({ ...this.staffOptionsByCrane$.value, [id]: [] });
      }
      this.loadStaffForCrane(id).catch(() => {});
    }

    // Cleanup deselected cranes
    const currentOptions = { ...this.staffOptionsByCrane$.value };
    let changed = false;
    for (const k of Object.keys(currentOptions)) {
      if (!ids || !ids.includes(k)) {
        delete currentOptions[k];
        changed = true;
      }
    }
    if (changed) this.staffOptionsByCrane$.next(currentOptions);
    this.saveFormState();
  }

  toggleCrane(id: string, checked: boolean): void {
    const current = [...this.filterCranes$.value];
    if (checked) {
      if (!current.includes(id)) current.push(id);
      // Initialize staff array
      if (!this.staffOptionsByCrane$.value[id]) {
        this.staffOptionsByCrane$.next({ ...this.staffOptionsByCrane$.value, [id]: [] });
      }
      this.loadStaffForCrane(id).catch(() => {});
    } else {
      const idx = current.indexOf(id);
      if (idx >= 0) current.splice(idx, 1);

      // Cleanup
      const opts = { ...this.staffOptionsByCrane$.value }; delete opts[id]; this.staffOptionsByCrane$.next(opts);
      const loads = { ...this.staffLoadingByCrane$.value }; delete loads[id]; this.staffLoadingByCrane$.next(loads);
      const errs = { ...this.staffErrorByCrane$.value }; delete errs[id]; this.staffErrorByCrane$.next(errs);
      const staff = { ...this.filterStaffByCrane$.value }; delete staff[id]; this.filterStaffByCrane$.next(staff);
    }
    this.filterCranes$.next(current);
    this.onFiltersChange();
  }

  toggleStaff(craneId: string, staffId: string, checked: boolean): void {
    const currentMap = { ...this.filterStaffByCrane$.value };
    const currentList = [...(currentMap[craneId] || [])];

    if (checked) {
      if (!currentList.includes(staffId)) currentList.push(staffId);
    } else {
      const idx = currentList.indexOf(staffId);
      if (idx >= 0) currentList.splice(idx, 1);
    }
    currentMap[craneId] = currentList;
    this.filterStaffByCrane$.next(currentMap);
    this.saveFormState();
  }

  isStaffSelected(craneId: string, staffId: string): boolean {
    const list = this.filterStaffByCrane$.value[craneId];
    return Array.isArray(list) && list.includes(staffId);
  }

  isCraneSelected(craneId: string): boolean {
    return this.filterCranes$.value.includes(craneId);
  }

  onFiltersChange(): void {
    this.saveFormState();
  }

  openConfigModal(key: string): void {
    const schedules = this.schedules$.value;
    const existing = schedules[key] || {
      vesselIMO: key,
      requestedArrivalHour: null,
      latestDepartureHour: null,
      unloadHours: null,
      loadHours: null
    } as any;

    // Prepare edited model and ensure disabled fields are set to 0 so the UI shows 0 and the backend receives 0
    const editedCopy: any = { ...existing };
    if (key.startsWith('new-')) {
      this.modalAllowsLoad$.next(true);
      this.modalAllowsUnload$.next(true);
    } else {
      this.modalAllowsLoad$.next(!!existing.allowsLoad);
      this.modalAllowsUnload$.next(!!existing.allowsUnload);
    }

    // If load/unload are not allowed, make sure the edited value is 0 (not null) so the field appears "0" in UI
    // and is sent as 0 to backend when saving. Use modal flags (which were just set above).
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
      this.notificationService.info(this.t.translate('OPERATION_PLANS.PLEASE_PROVIDE_VESSEL_IMO'));
      return;
    }

    const existing = schedules[key];

    // Use the modal flags to determine whether load/unload are required. If the modal disallows a field,
    // it should be treated as present with value 0.
    const needsUnload = this.modalAllowsUnload$.value !== false; // true when allowed/required
    const needsLoad = this.modalAllowsLoad$.value !== false;

    const valid = edited.requestedArrivalHour != null &&
      edited.latestDepartureHour != null &&
      (!needsUnload || edited.unloadHours != null) &&
      (!needsLoad || edited.loadHours != null);

    if (!valid) {
      this.notificationService.info(this.t.translate('OPERATION_PLANS.PLEASE_FILL_ALL_FIELDS_BEFORE_SAVING'));
      return;
    }

    const finalKey = isNew ? edited.vesselIMO!.trim() : key;
    const keys = [...this.vvnKeys$.value];

    if (isNew && keys.includes(finalKey)) {
      const msg = this.t.translate('OPERATION_PLANS.SCHEDULE_ALREADY_EXISTS').replace('{vessel}', finalKey);
      this.notificationService.info(msg);
      return;
    }

    schedules[finalKey] = {
      vesselIMO: edited.vesselIMO || finalKey,
      requestedArrivalHour: edited.requestedArrivalHour ?? null,
      latestDepartureHour: edited.latestDepartureHour ?? null,
      // If the modal does not allow unload/load, persist 0 instead of null so backend receives 0.
      unloadHours: (!needsUnload) ? 0 : (edited.unloadHours ?? null),
      loadHours: (!needsLoad) ? 0 : (edited.loadHours ?? null),
      configured: true,
      // Keep allows flags consistent with modal/existing state
      allowsLoad: this.modalAllowsLoad$.value ?? existing?.allowsLoad ?? true,
      allowsUnload: this.modalAllowsUnload$.value ?? existing?.allowsUnload ?? true
    } as any;

    if (isNew) keys.push(finalKey);

    this.schedules$.next(schedules);
    this.vvnKeys$.next(keys);
    this.saveFormState();
    this.closeConfigModal();
  }

  // --- Run Logic ---

  protected getSelectedStaffUnion(): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    const map = this.filterStaffByCrane$.value;
    for (const k of Object.keys(map)) {
      for (const s of map[k]) {
        if (s && !seen.has(s)) {
          seen.add(s);
          out.push(s);
        }
      }
    }
    return out;
  }

  async run(algorithm?: 'bruteforce' | 'greedy'): Promise<void> {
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
      const algo = algorithm === 'greedy' ? 'greedy' : 'bruteforce';
      // record which algorithm was triggered so the UI can show the corresponding Save buttons
      this.lastRunAlgorithm$.next(algo);
      let obs;
      if (algo === 'greedy') {
        obs = this.dockingService.runMultiCraneGreedy(payload, effectiveDock);
      } else {
        obs = this.dockingService.runMultiCraneBruteforce(payload, effectiveDock);
      }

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

  protected findAssignmentForIMO(assignments: any[] | undefined, imo: string): any | null {
    if (!Array.isArray(assignments) || !imo) return null;
    const target = String(imo).trim();
    for (const a of assignments) {
      const cand = String(a.vesselImo ?? a.vesselIMO ?? a.vesselImo ?? '').trim();
      if (!cand) continue;
      if (cand === target) return a;
      if (cand.replace(/^0+/, '') === target.replace(/^0+/, '')) return a;
      const n1 = Number(cand);
      const n2 = Number(target);
      if (!isNaN(n1) && !isNaN(n2) && n1 === n2) return a;
    }
    return null;
  }

  protected handleRunResponse(resp: any, effectiveCranes: string[], effectiveDock: string | null): void {
    const assignments = Array.isArray(resp.assignments) ? resp.assignments : [];
    const ordered = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule : [];
    const table: any[] = [];

    const staffByCrane = { ...this.filterStaffByCrane$.value };

    for (const s of ordered) {
      const vesselImo = String(s.vesselImo ?? s.vesselIMO ?? s.vesselImo ?? '');
      const asg = this.findAssignmentForIMO(assignments, vesselImo);

      const craneIdFromAssignment = asg && (asg.craneId || asg.crane) ? (asg.craneId ?? asg.crane) : null;
      const craneIdsFromSchedule = Array.isArray(s.assignedCraneIds) ? s.assignedCraneIds : [];
      const effectiveCraneIds: string[] = [];
      if (craneIdFromAssignment) effectiveCraneIds.push(String(craneIdFromAssignment));
      else if (craneIdsFromSchedule.length > 0) effectiveCraneIds.push(...craneIdsFromSchedule.map((id: any) => String(id)));
      else if (effectiveCranes.length > 0) effectiveCraneIds.push(String(effectiveCranes[0]));

      const staffIdsSet = new Set<string>();
      for (const cid of effectiveCraneIds) {
        const craneStaff = staffByCrane[cid] || [];
        for (const sid of craneStaff) if (sid) staffIdsSet.add(String(sid));
      }
      const staffIds = Array.from(staffIdsSet);

      table.push({
        vesselIMO: vesselImo,
        requestedArrivalHour: s.expectedArrivalHour ?? s.requestedArrivalHour ?? null,
        latestDepartureHour: s.expectedDepartureHour ?? s.latestDepartureHour ?? null,
        actualArrivalHour: asg?.assignedStartHour ?? s.actualArrivalHour ?? null,
        estimatedDepartureHour: asg?.assignedEndHour ?? s.actualDepartureHour ?? null,
        unloadHours: s.unloadHours ?? null,
        loadHours: s.loadHours ?? null,
        delay: (typeof s.delayHours !== 'undefined' && s.delayHours !== null) ? Number(s.delayHours) : (asg && typeof asg.delayHours !== 'undefined' ? Number(asg.delayHours) : null),
        crane: effectiveCraneIds.length > 0 ? effectiveCraneIds[0] : null,
        dock: s.assignedDockId ?? effectiveDock,
        staff: staffIds.join(', '),
        sequenceOrder: s.sequenceOrder ?? null
      });
    }

    this.scheduleTable$.next(table);
    this.totalDelay$.next(resp.totalDelayHours ?? resp.totalDelay ?? table.reduce((acc, r) => acc + (Number(r.delay) || 0), 0));

    // Crane summary
    if (Array.isArray(resp.craneUsages) && resp.craneUsages.length > 0) {
      const summary = resp.craneUsages.map((c: any) => ({
        craneId: c.craneId ?? c.crane ?? 'Unknown',
        workedHours: Number(c.workedHours ?? c.worked ?? 0),
        utilizationPercent: c.utilizationPercent != null ? Number(c.utilizationPercent) : null
      }));
      this.craneSummary$.next(summary);
      this.totalCraneHours$.next(summary.reduce((acc: number, r: any) => acc + r.workedHours, 0));
    } else if (assignments.length > 0) {
      const map = new Map<string, number>();
      for (const a of assignments) {
        const cid = a.craneId ?? a.crane ?? 'Unknown';
        const worked = (typeof a.assignedStartHour !== 'undefined' && typeof a.assignedEndHour !== 'undefined')
          ? (Number(a.assignedEndHour) - Number(a.assignedStartHour))
          : ((a.unloadHours ?? 0) + (a.loadHours ?? 0));
        map.set(cid, (map.get(cid) || 0) + Math.max(0, Number(worked) || 0));
      }
      const summary = Array.from(map.entries()).map(([k, v]) => ({ craneId: k, workedHours: v, utilizationPercent: null }));
      this.craneSummary$.next(summary);
      this.totalCraneHours$.next(summary.reduce((acc, r) => acc + r.workedHours, 0));
    } else {
      this.craneSummary$.next([]);
      this.totalCraneHours$.next(null);
    }

    this.saveFormTable();
    this.saveFormState();
  }

  get isReadyToRun(): boolean {
    const selectedDate = this.selectedDate$.value;
    const dock = this.filterDock$.value || this.selectedApprovedDock$.value;
    const cranes = this.filterCranes$.value;
    const staff = this.getSelectedStaffUnion();
    const keys = this.vvnKeys$.value;
    return !!selectedDate && !!dock && cranes.length > 0 && staff.length > 0 && keys.length > 0;
  }

  get configuredCount(): number {
    const keys = this.vvnKeys$.value;
    const schedules = this.schedules$.value;
    let cnt = 0;
    for (const k of keys) {
      if (this.isScheduleComplete(schedules[k])) cnt++;
    }
    return cnt;
  }
}
