import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../services/staff/staff.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { DockOptimisationService } from '../services/dock_optimisation.service';
import {mapToConfirmRebalanceRequestDTO} from '../mappers/dock_optimisation.mapper';

@Injectable({ providedIn: 'root' })
export class DockOptimisationViewModel {
  // Services
  protected vvnService = inject(VesselVisitNotificationsService);
  protected notificationService = inject(NotificationService);
  protected dockingService = inject(DockOptimisationService);
  protected docksService = inject(DocksService);
  protected physicalResourcesService = inject(PhysicalResourcesService);
  protected staffService = inject(StaffService);
  protected t = inject(TranslationService);

  // Storage key
  protected formStateKey = 'dockOptimisation.formState';

  // --- State from GenerateViewModel ---
  readonly selectedDate$ = new BehaviorSubject<string | null>(null);
  readonly schedules$ = new BehaviorSubject<{ [key: string]: any }>({});
  readonly vvnKeys$ = new BehaviorSubject<string[]>([]);
  readonly vvnList$ = new BehaviorSubject<any[]>([]); // Use any[] if VesselVisitNotificationDTO causes issues, but try explicit first
  readonly vvnLoaded$ = new BehaviorSubject<boolean>(false);
  readonly imoToVvnIdMap$ = new BehaviorSubject<{ [imo: string]: string }>({}); // Maps IMO to VVN ID

  readonly approvedDocksOptions$ = new BehaviorSubject<{ id: string; name: string }[]>([]);
  readonly approvedDocksLoading$ = new BehaviorSubject<boolean>(false);
  readonly approvedDocksError$ = new BehaviorSubject<string | null>(null);
  readonly selectedApprovedDock$ = new BehaviorSubject<string | null>(null);

  readonly dockCranesOptions$ = new BehaviorSubject<{ id: string; desc: string }[]>([]);
  readonly dockCranesLoading$ = new BehaviorSubject<boolean>(false);
  readonly dockCranesError$ = new BehaviorSubject<string | null>(null);

  // Organize cranes by dock (similar to staff by crane)
  readonly craneOptionsByDock$ = new BehaviorSubject<{ [dockId: string]: { id: string; desc: string }[] }>({});

  readonly editedSchedule$ = new BehaviorSubject<any>({});
  readonly showConfigModalFor$ = new BehaviorSubject<string | null>(null);
  readonly modalSubmitted$ = new BehaviorSubject<boolean>(false);
  readonly modalAllowsLoad$ = new BehaviorSubject<boolean>(true);
  readonly modalAllowsUnload$ = new BehaviorSubject<boolean>(true);

  readonly scheduleTable$ = new BehaviorSubject<any[]>([]);
  readonly totalDelay$ = new BehaviorSubject<number | null>(null);
  readonly craneSummary$ = new BehaviorSubject<any[]>([]);
  readonly totalCraneHours$ = new BehaviorSubject<number | null>(null);
  readonly dockSummary$ = new BehaviorSubject<any[]>([]);

  readonly inProgress$ = new BehaviorSubject<boolean>(false);
  readonly runAttempted$ = new BehaviorSubject<boolean>(false);
  readonly hasRunRebalance$ = new BehaviorSubject<boolean>(false); // Track if rebalance was executed

  protected suppressSave = false;

  // --- State from MultiCraneViewModel ---
  readonly filterCranes$ = new BehaviorSubject<string[]>([]);
  readonly filterStaffByCrane$ = new BehaviorSubject<{ [craneId: string]: string[] }>({});
  readonly staffOptionsByCrane$ = new BehaviorSubject<{ [craneId: string]: { id: string; name?: string }[] }>({});
  readonly staffLoadingByCrane$ = new BehaviorSubject<{ [craneId: string]: boolean }>({});
  readonly staffErrorByCrane$ = new BehaviorSubject<{ [craneId: string]: string | null }>({});
  readonly longRunningFlag$ = new BehaviorSubject<boolean>(false);

  // --- State from AdaptiveViewModel ---
  readonly populationSize$ = new BehaviorSubject<number | null>(null);
  readonly maxGenerations$ = new BehaviorSubject<number | null>(null);
  readonly timeLimitSeconds$ = new BehaviorSubject<number | null>(null);

  // --- Specific to DockOptimisation (Multiple Docks) ---
  readonly selectedDocks$ = new BehaviorSubject<string[]>([]);

  // Helpers
  private hasLocalStorage(): boolean {
    try {
      return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
      return false;
    }
  }

  initialize(): void {
    this.loadStoredOutput();
    this.loadFormState();
    this.refreshDocks(); // Just warms cache
    this.refreshCranes(); // Just warms cache

    const selectedDate = this.selectedDate$.value;
    if (selectedDate) {
      this.fetchVvnsForDate();
      this.fetchApprovedDocksForDate(selectedDate);
    }

    // Restore dependent states
    setTimeout(() => {
      const selectedDocks = this.selectedDocks$.value;
      if (selectedDocks.length > 0) {
        this.updateCranesForSelectedDocks().then(() => {
          const cranes = this.filterCranes$.value;
          if (cranes && cranes.length > 0) {
            this.refreshStaff(cranes);
          }
        });
      }
    }, 0);
  }

  protected saveFormState(): void {
    if (this.suppressSave) return;
    if (!this.hasLocalStorage()) return;
    const state = {
      selectedDate: this.selectedDate$.value,
      schedules: this.schedules$.value,
      filters: {
        docks: this.selectedDocks$.value, // Changed from 'dock' (single) to 'docks' (array)
        cranes: this.filterCranes$.value,
        staffByCrane: this.filterStaffByCrane$.value
      },
      genetic: {
        populationSize: this.populationSize$.value,
        maxGeneration: this.maxGenerations$.value,
        timeLimitSeconds: this.timeLimitSeconds$.value
      },
      hasRunRebalance: this.hasRunRebalance$.value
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

      // Load selected docks
      if (state.filters?.docks && Array.isArray(state.filters.docks)) {
        this.selectedDocks$.next(state.filters.docks);
      } else if (state.filters?.dock) {
        // Fallback for migration if single dock was saved
        this.selectedDocks$.next([state.filters.dock]);
      } else {
        this.selectedDocks$.next([]);
      }

      this.filterCranes$.next(Array.isArray(state.filters?.cranes) ? state.filters.cranes : (state.filters?.cranes ? [state.filters.cranes] : []));
      this.filterStaffByCrane$.next(state.filters?.staffByCrane || {});
      this.vvnKeys$.next(Object.keys(this.schedules$.value));

      this.populationSize$.next(state.genetic?.populationSize ?? null);
      this.maxGenerations$.next(state.genetic?.maxGeneration ?? null);
      this.timeLimitSeconds$.next(state.genetic?.timeLimitSeconds ?? null);

      // Load hasRunRebalance - ensures button persists when page reloads
      if (state.hasRunRebalance === true) {
        this.hasRunRebalance$.next(true);
      }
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
          dockSummary: this.dockSummary$.value,
          craneSummary: this.craneSummary$.value,
          totalCraneHours: this.totalCraneHours$.value,
          imoToVvnIdMap: this.imoToVvnIdMap$.value // Save the mapping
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
      this.dockSummary$.next(parsed.dockSummary || []);
      this.craneSummary$.next(parsed.craneSummary || []);
      this.totalCraneHours$.next(parsed.totalCraneHours || null);
      this.imoToVvnIdMap$.next(parsed.imoToVvnIdMap || {}); // Restore the mapping
    } catch { }
  }

  clearOutput(): void {
    this.scheduleTable$.next([]);
    this.totalDelay$.next(null);
    this.craneSummary$.next([]);
    this.totalCraneHours$.next(null);
    this.dockSummary$.next([]);
    this.hasRunRebalance$.next(false);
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
    this.imoToVvnIdMap$.next({});

    this.selectedDocks$.next([]);
    this.approvedDocksOptions$.next([]);
    this.dockCranesOptions$.next([]);
    this.filterCranes$.next([]);
    this.filterStaffByCrane$.next({});
    this.staffOptionsByCrane$.next({});
    this.staffLoadingByCrane$.next({});
    this.staffErrorByCrane$.next({});

    this.populationSize$.next(null);
    this.maxGenerations$.next(null);
    this.timeLimitSeconds$.next(null);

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
    this.fetchVvnsForDate();
  }

  async fetchVvnsForDate(): Promise<void> {
    const selectedDate = this.selectedDate$.value;
    if (!selectedDate) {
      this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.SELECT_DATE_FIRST'));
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
      this.vvnList$.next(vvns || []);

      const schedules = { ...this.schedules$.value };
      const keys: string[] = [];
      const imoToVvnIdMap: { [imo: string]: string } = {};

      vvns.forEach((vvn: any, idx: number) => {
        const key = vvn.vesselIMO?.trim() || vvn.vesselVisitNotificationId?.trim() || `vvn-${idx}`;
        keys.push(key);

        // Store IMO to VVN ID mapping
        if (vvn.vesselIMO && vvn.vesselVisitNotificationId) {
          const imoKey = vvn.vesselIMO.trim();
          const vvnIdValue = vvn.vesselVisitNotificationId.trim();
          imoToVvnIdMap[imoKey] = vvnIdValue;
          console.log(`Stored mapping: IMO "${imoKey}" -> VVN ID "${vvnIdValue}"`);
        } else {
          console.warn(`VVN missing IMO or ID:`, vvn);
        }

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
      this.imoToVvnIdMap$.next(imoToVvnIdMap);
      this.vvnLoaded$.next(true);

      // Also refresh docks when date changes
      this.fetchApprovedDocksForDate(dateForApi).catch(() => {});

    } catch (err) {
      console.error('Failed to load VVNs', err);
      this.vvnLoaded$.next(true);
    }
  }

  async fetchApprovedDocksForDate(dateDdMmYyyy: string): Promise<void> {
    if (dateDdMmYyyy.includes('-')) {
      const parts = dateDdMmYyyy.split('-');
      if (parts.length === 3) dateDdMmYyyy = `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    this.approvedDocksLoading$.next(true);
    try {
      const resp: any = await firstValueFrom(this.vvnService.getApprovedBySubmissionDateRangeGroupedByDock(dateDdMmYyyy, dateDdMmYyyy));
      if (Array.isArray(resp)) {
        const options = resp.map((g: any) => ({
          id: g.dockId ?? g.dock ?? '',
          name: g.dockName ?? g.dockLabel ?? g.dock ?? ''
        }));
        this.approvedDocksOptions$.next(options);

        // Auto-select ALL available docks
        const allDockIds = options.map(o => o.id);
        this.selectedDocks$.next(allDockIds);
        this.updateCranesForSelectedDocks();
        this.saveFormState(); // Ensure state is saved with all docks selected
      } else {
        this.approvedDocksOptions$.next([]);
        this.selectedDocks$.next([]);
        this.dockCranesOptions$.next([]);
      }
    } catch (e) {
      this.approvedDocksOptions$.next([]);
    } finally {
        this.approvedDocksLoading$.next(false);
    }
  }

  async refreshDocks(): Promise<void> {
    try {
      await firstValueFrom(this.docksService.getAll());
    } catch {}
  }

  async refreshCranes(): Promise<void> {
    try {
      await this.physicalResourcesService.list();
    } catch {}
  }

  async onApprovedDockSelected(dockId: string | null): Promise<void> {
    this.selectedApprovedDock$.next(dockId);

    // Load cranes for ALL approved docks
    const allDocks = this.approvedDocksOptions$.value;
    if (allDocks.length === 0) {
      this.dockCranesOptions$.next([]);
      this.craneOptionsByDock$.next({});
      return;
    }

    this.dockCranesLoading$.next(true);
    this.dockCranesError$.next(null);

    try {
      const promises = allDocks.map(d => this.physicalResourcesService.getCranesByAssignedDock(d.id));
      const results = await Promise.all(promises);

      const allCranes: any[] = [];
      const cranesByDock: { [dockId: string]: { id: string; desc: string }[] } = {};

      // Organize cranes by dock
      allDocks.forEach((dock, idx) => {
        const list = results[idx];
        const dockCranes: { id: string; desc: string }[] = [];

        if (Array.isArray(list)) {
          list.forEach((c: any) => {
            const id = c.PhysicalResourceId ?? '';
            if (id) {
              const crane = { id, desc: c.Description ?? id };
              dockCranes.push(crane);
              allCranes.push(crane);
            }
          });
        }

        cranesByDock[dock.id] = dockCranes;
      });

      // Deduplicate all cranes
      const seen = new Set<string>();
      const options = [];
      for (const c of allCranes) {
        if (!seen.has(c.id)) {
          seen.add(c.id);
          options.push(c);
        }
      }

      this.dockCranesOptions$.next(options);
      this.craneOptionsByDock$.next(cranesByDock);
    } catch (e) {
      console.error('Failed to load cranes for docks', e);
      this.dockCranesError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.dockCranesLoading$.next(false);
    }
  }

  // --- Dock Selection ---

  isDockSelected(dockId: string): boolean {
      return this.selectedDocks$.value.includes(dockId);
  }

  // Fetches cranes for all selected docks
  async updateCranesForSelectedDocks(): Promise<void> {
    const docks = this.selectedDocks$.value;
    if (docks.length === 0) {
        this.dockCranesOptions$.next([]);
        this.craneOptionsByDock$.next({});
        this.filterCranes$.next([]);
        this.filterStaffByCrane$.next({});
        return;
    }

    this.dockCranesLoading$.next(true);
    this.dockCranesError$.next(null);

    try {
        const promises = docks.map(d => this.physicalResourcesService.getCranesByAssignedDock(d));
        const results = await Promise.all(promises);

        const allCranes: any[] = [];
        const cranesByDock: { [dockId: string]: { id: string; desc: string }[] } = {};

        // Organize cranes by dock
        docks.forEach((dockId, idx) => {
            const list = results[idx];
            const docCranes: { id: string; desc: string }[] = [];

            if (Array.isArray(list)) {
                list.forEach((c: any) => {
                    const id = c.PhysicalResourceId ?? '';
                    if (id) {
                        const crane = {
                            id: id,
                            desc: c.Description ?? id
                        };
                        docCranes.push(crane);
                        allCranes.push(crane);
                    }
                });
            }

            cranesByDock[dockId] = docCranes;
        });

        // Deduplicate all cranes (for legacy dockCranesOptions$)
        const seen = new Set<string>();
        const options = [];
        for (const c of allCranes) {
            if (!seen.has(c.id)) {
                seen.add(c.id);
                options.push(c);
            }
        }

        this.dockCranesOptions$.next(options);
        this.craneOptionsByDock$.next(cranesByDock);

        // Remove selected cranes that are no longer available
        const currentSelectedCranes = this.filterCranes$.value;
        const availableCraneIds = options.map(o => o.id);
        const validCranes = currentSelectedCranes.filter(c => availableCraneIds.includes(c));
        if (validCranes.length !== currentSelectedCranes.length) {
            this.filterCranes$.next(validCranes);
            // Refresh staff for remaining cranes
            this.refreshStaff(validCranes);
        }

    } catch (e) {
        console.error('Failed to load cranes for docks', e);
        this.dockCranesError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
        this.dockCranesLoading$.next(false);
    }
  }

  // --- Staff Selection ---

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
        this.staffOptionsByCrane$.next({ ...this.staffOptionsByCrane$.value, [id]: [] });
      }
      this.loadStaffForCrane(id).catch(() => {});
    }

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
      if (!this.staffOptionsByCrane$.value[id]) {
        this.staffOptionsByCrane$.next({ ...this.staffOptionsByCrane$.value, [id]: [] });
      }
      this.loadStaffForCrane(id).catch(() => {});
    } else {
      const idx = current.indexOf(id);
      if (idx >= 0) current.splice(idx, 1);

      const opts = { ...this.staffOptionsByCrane$.value }; delete opts[id]; this.staffOptionsByCrane$.next(opts);
      const loads = { ...this.staffLoadingByCrane$.value }; delete loads[id]; this.staffLoadingByCrane$.next(loads);
      const errs = { ...this.staffErrorByCrane$.value }; delete errs[id]; this.staffErrorByCrane$.next(errs);
      const staff = { ...this.filterStaffByCrane$.value }; delete staff[id]; this.filterStaffByCrane$.next(staff);
    }
    this.filterCranes$.next(current);
    this.saveFormState();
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

  // --- Configuration Modal ---

  openConfigModal(key: string): void {
    const schedules = this.schedules$.value;
    const existing = schedules[key] || {
      vesselIMO: key,
      requestedArrivalHour: null,
      latestDepartureHour: null,
      unloadHours: null,
      loadHours: null
    } as any;

    const editedCopy: any = { ...existing };
    if (key.startsWith('new-')) {
      this.modalAllowsLoad$.next(true);
      this.modalAllowsUnload$.next(true);
    } else {
      this.modalAllowsLoad$.next(!!existing.allowsLoad);
      this.modalAllowsUnload$.next(!!existing.allowsUnload);
    }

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

  saveScheduleConfig(): void {
    const key = this.showConfigModalFor$.value;
    if (!key) return;

    this.modalSubmitted$.next(true);
    const schedules = { ...this.schedules$.value };
    const edited = this.editedSchedule$.value;

    const isNew = key.startsWith('new-');
    if (isNew && (!edited.vesselIMO || edited.vesselIMO.trim().length === 0)) {
      this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.PLEASE_PROVIDE_VESSEL_IMO'));
      return;
    }

    const existing = schedules[key];

    const needsUnload = this.modalAllowsUnload$.value !== false;
    const needsLoad = this.modalAllowsLoad$.value !== false;

    const valid = edited.requestedArrivalHour != null &&
      edited.latestDepartureHour != null &&
      (!needsUnload || edited.unloadHours != null) &&
      (!needsLoad || edited.loadHours != null);

    if (!valid) {
      this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.PLEASE_FILL_ALL_FIELDS_BEFORE_SAVING'));
      return;
    }

    const finalKey = isNew ? edited.vesselIMO!.trim() : key;
    const keys = [...this.vvnKeys$.value];

    if (isNew && keys.includes(finalKey)) {
      const msg = this.t.translate('DOCK_OPTIMISATION.SCHEDULE_ALREADY_EXISTS').replace('{vessel}', finalKey);
      this.notificationService.info(msg);
      return;
    }

    schedules[finalKey] = {
      vesselIMO: edited.vesselIMO || finalKey,
      requestedArrivalHour: edited.requestedArrivalHour ?? null,
      latestDepartureHour: edited.latestDepartureHour ?? null,
      unloadHours: (!needsUnload) ? 0 : (edited.unloadHours ?? null),
      loadHours: (!needsLoad) ? 0 : (edited.loadHours ?? null),
      configured: true,
      allowsLoad: this.modalAllowsLoad$.value ?? existing?.allowsLoad ?? true,
      allowsUnload: this.modalAllowsUnload$.value ?? existing?.allowsUnload ?? true
    } as any;

    if (isNew) keys.push(finalKey);

    this.schedules$.next(schedules);
    this.vvnKeys$.next(keys);
    this.saveFormState();
    this.closeConfigModal();
  }

  // --- Run Rebalance ---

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

  isScheduleComplete(s: any): boolean {
    if (!s) return false;
    return (
      s.requestedArrivalHour != null &&
      s.latestDepartureHour != null &&
      s.unloadHours != null &&
      s.loadHours != null
    );
  }

  get isReadyToRun(): boolean {
      // In multiple docks, we need at least 1 dock, some cranes, some staff, and date/vvns
      const selectedDate = this.selectedDate$.value;
      const docks = this.selectedDocks$.value;
      const cranes = this.filterCranes$.value;
      const staff = this.getSelectedStaffUnion();
      const keys = this.vvnKeys$.value;
      return !!selectedDate && docks.length > 0 && cranes.length > 0 && staff.length > 0 && keys.length > 0;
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

  async runRebalance(): Promise<void> {
      if (!this.selectedDate$.value) {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.SELECT_DATE'));
          return;
      }
      if (this.vvnKeys$.value.length === 0) {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.NO_VESSELS_CONFIGURED'));
          return;
      }
      if (this.configuredCount < this.vvnKeys$.value.length) {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.PLEASE_CONFIGURE'));
          return;
      }

      if (this.selectedDocks$.value.length === 0) {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.SELECT_AT_LEAST_ONE_DOCK'));
          return;
      }

      const effectiveCranes = [...this.filterCranes$.value];
      if (effectiveCranes.length === 0) {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.SELECT_AT_LEAST_ONE_CRANE'));
          return;
      }

      const staffUnion = this.getSelectedStaffUnion();
      if (staffUnion.length === 0) {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.SELECT_STAFF'));
          return;
      }

      this.scheduleTable$.next([]);
      this.totalDelay$.next(null);
      this.craneSummary$.next([]);
      this.totalCraneHours$.next(null);
      this.dockSummary$.next([]); // Clear dock summary when starting new run
      this.runAttempted$.next(true);
      this.hasRunRebalance$.next(true); // Show button IMMEDIATELY
      this.saveFormState(); // Save state so button persists

      const allDocks = this.approvedDocksOptions$.value.map(d => d.id);

      // Get cranes per dock - IMPORTANT: each dock only gets its own cranes
      const cranesByDock: { [dockId: string]: string[] } = {};
      const staffByDock: { [dockId: string]: string[] } = {};

      for (const dockId of allDocks) {
          try {
              const cranesList: any = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
              const craneIds = (cranesList || [])
                  .map((c: any) => c.PhysicalResourceId ?? '')
                  .filter((id: string) => id && effectiveCranes.includes(id)); // Only selected cranes

              cranesByDock[dockId] = craneIds;

              // Get staff for each crane in this dock
              const staffSet = new Set<string>();
              for (const craneId of craneIds) {
                  const craneStaff = this.filterStaffByCrane$.value[craneId] || [];
                  craneStaff.forEach(s => staffSet.add(s));
              }
              staffByDock[dockId] = Array.from(staffSet);
          } catch (e) {
              console.warn(`Failed to load cranes for dock ${dockId}`, e);
              cranesByDock[dockId] = [];
              staffByDock[dockId] = [];
          }
      }

      // Build vessels payload - each vessel will be optimized across all docks
      const vesselsPayload = this.vvnKeys$.value.map((k, idx) => {
          const s = this.schedules$.value[k];
          return {
              vesselImo: s?.vesselIMO ?? k,
              unloadHours: Number(s?.unloadHours ?? 0),
              loadHours: Number(s?.loadHours ?? 0),
              assignedDockId: allDocks[0] || '', // Initial dock assignment (will be optimized)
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

      // Build docks array with ONLY their own cranes and staff
      const docksPayload = allDocks.map(dockId => ({
          dockId,
          craneIds: cranesByDock[dockId] || [],
          staffIds: staffByDock[dockId] || []
      }));

      const payload = {
          vessels: vesselsPayload,
          docks: docksPayload,
          popSize: this.populationSize$.value || 50,
          maxGen: this.maxGenerations$.value || 100,
          timeLimit: this.timeLimitSeconds$.value || 30
      };

      this.inProgress$.next(true);
      const longTimer = setTimeout(() => {
          this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.SCHEDULING_TAKING_LONGER'));
          this.longRunningFlag$.next(true);
      }, 3000);

      try {
          const obs = this.dockingService.runRebalance(payload);
          const respAny: any = await firstValueFrom(obs);
          clearTimeout(longTimer);
          this.handleRebalanceResponse(respAny);
      } catch (err) {
          clearTimeout(longTimer);
          console.error('Run error', err);
          this.notificationService.error(this.t.translate('DOCK_OPTIMISATION.SCHEDULING_ERROR'));
      } finally {
          this.inProgress$.next(false);
          this.longRunningFlag$.next(false);
      }
  }

  protected handleRebalanceResponse(respAny: any): void {
    if (!respAny || !respAny.orderedSchedule) {
      this.notificationService.error(this.t.translate('DOCK_OPTIMISATION.NO_RESULTS'));
      return;
    }

    const table: any[] = [];
    const assignments = Array.isArray(respAny.assignments) ? respAny.assignments : [];
    const orderedSchedule = Array.isArray(respAny.orderedSchedule) ? respAny.orderedSchedule : [];
    const imoToVvnIdMap = this.imoToVvnIdMap$.value;

    // Build table from orderedSchedule
    orderedSchedule.forEach((vessel: any) => {
      // Find corresponding assignment for this vessel
      const assignment = assignments.find((a: any) =>
        String(a.vesselImo ?? '').trim() === String(vessel.vesselImo ?? '').trim()
      );

      const vesselIMO = vessel.vesselImo;
      const vesselIMOTrimmed = String(vesselIMO || '').trim();

      // Try to find VVN ID with trimmed IMO
      let vvnId = imoToVvnIdMap[vesselIMOTrimmed] || '';

      // If not found, try without trimming (in case map has untrimmed keys)
      if (!vvnId && vesselIMO) {
        vvnId = imoToVvnIdMap[vesselIMO] || '';
      }

      // Debug: log if VVN ID not found
      if (!vvnId) {
        console.warn(`VVN ID not found for IMO: "${vesselIMO}" (trimmed: "${vesselIMOTrimmed}")`, 'Available mappings:', imoToVvnIdMap);
      }

      const row = {
        vesselIMO: vesselIMO,
        vvnId: vvnId, // Add VVN ID to the row
        requestedArrivalHour: vessel.expectedArrivalHour,
        latestDepartureHour: vessel.expectedDepartureHour,
        actualArrivalHour: vessel.actualArrivalHour ?? vessel.expectedArrivalHour,
        estimatedDepartureHour: vessel.actualDepartureHour ?? vessel.expectedDepartureHour,
        unloadHours: vessel.unloadHours,
        loadHours: vessel.loadHours,
        crane: (vessel.assignedCraneIds || []).join(', '),
        dock: vessel.assignedDockId,
        staff: (vessel.assignedStaffIds || []).join(', '),
        delay: vessel.delayHours ?? 0,
        sequenceOrder: vessel.sequenceOrder
      };
      table.push(row);
    });

    this.scheduleTable$.next(table);

    // Total delay
    const totalDelay = respAny.totalGlobalDelayHours ??
      table.reduce((acc, r) => acc + (Number(r.delay) || 0), 0);
    this.totalDelay$.next(totalDelay);

    // Crane summary from craneUsages
    if (Array.isArray(respAny.craneUsages) && respAny.craneUsages.length > 0) {
      const craneSummary = respAny.craneUsages.map((c: any) => ({
        craneId: c.craneId ?? 'Unknown',
        workedHours: Number(c.workedHours ?? 0),
        utilizationPercent: c.utilizationPercent != null ? Number(c.utilizationPercent) : null
      }));
      this.craneSummary$.next(craneSummary);
      this.totalCraneHours$.next(craneSummary.reduce((acc: number, r: any) => acc + r.workedHours, 0));
    } else {
      this.craneSummary$.next([]);
      this.totalCraneHours$.next(null);
    }

    // Dock summary from dockResults
    if (Array.isArray(respAny.dockResults) && respAny.dockResults.length > 0) {
      const dockSummary = respAny.dockResults.map((d: any) => ({
        dockId: d.dockId ?? 'Unknown',
        activeResources: Number(d.activeResources ?? 0),
        utilizationPercentage: Number(d.utilizationPercentage ?? 0),
        accumulatedDelay: Number(d.accumulatedDelay ?? 0)
      }));
      this.dockSummary$.next(dockSummary);
    } else {
      this.dockSummary$.next([]);
    }

    this.saveFormTable();
    this.saveFormState();
    this.notificationService.success(this.t.translate('DOCK_OPTIMISATION.REBALANCE_SUCCESS'));
  }

  async confirmRebalance(officerId: string): Promise<void> {
    const table = this.scheduleTable$.value;
    if (!table || table.length === 0) {
      this.notificationService.info(this.t.translate('DOCK_OPTIMISATION.NO_RESULTS_TO_CONFIRM'));
      return;
    }

    console.log('confirmRebalance - table before mapping:', table);
    console.log('confirmRebalance - imoToVvnIdMap:', this.imoToVvnIdMap$.value);

    // Use mapper to build the DTO
    const payload = mapToConfirmRebalanceRequestDTO(officerId, table);

    console.log('confirmRebalance - final payload:', payload);

    this.inProgress$.next(true);
    try {
      const obs = this.dockingService.confirmRebalance(payload);
      await firstValueFrom(obs);
      this.notificationService.success(this.t.translate('DOCK_OPTIMISATION.CONFIRM_SUCCESS'));
    } catch (err: any) {
      console.error('Confirm error', err);
      const detail = (err?.error?.Errors) ? err.error.Errors.join('; ') : (err.message || JSON.stringify(err));
      this.notificationService.error(this.t.translate('DOCK_OPTIMISATION.CONFIRM_ERROR') + ': ' + detail);
    } finally {
      this.inProgress$.next(false);
    }
  }
}
