import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../../vessel_visit_notification/data/vessel_visit_notifications.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { firstValueFrom, timeout as rxTimeout, catchError } from 'rxjs';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../data/staff.service';


@Component({
  selector: 'app-vessel-scheduling-multi-crane',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './vessel_scheduling-multi-crane.component.html',
  styleUrls: ['./vessel_scheduling-multi-crane.component.css'],
  host: { class: 'page-vessel-scheduling' }
})
export class VesselSchedulingMultiCraneComponent implements OnInit {
  // translation helper used in template
  private tService = inject(TranslationService);
  t = this.tService;

  // VVN service
  private vvnService: VesselVisitNotificationsService = inject(VesselVisitNotificationsService);

  // inject new services
  private notificationService = inject(NotificationService);
  private dockingService = inject(VesselSchedulingService);
  private docksService = inject(DocksService);
  private physicalResourcesService = inject(PhysicalResourcesService);
  private staffService = inject(StaffService);
  // change detector to force update before showing blocking notifications
  private cd = inject(ChangeDetectorRef);

  // UI state
  selectedDate: string | null = null; // YYYY-MM-DD
  vvnList: VesselVisitNotificationDTO[] = [];

  // Filters to be sent with run
  // allow selecting multiple cranes
  filterDock: string | null = null;
  // allow multiple staff selection
  // filterStaff: string[] = [];
  // (filterStaff not used; staff selection is stored per-crane in filterStaffByCrane)

  // Per-IMO scheduling form model (removed preferredDockId - dock is global filter)
  schedules: {
    [imo: string]: {
      vesselIMO: string;
      requestedArrivalHour: number | null;
      latestDepartureHour: number | null;
      unloadHours: number | null;
      loadHours: number | null;
      configured?: boolean;
    }
  } = {};

  // editedSchedule type no longer has preferredDockId
  editedSchedule: {
    vesselIMO?: string;
    requestedArrivalHour?: number | null;
    latestDepartureHour?: number | null;
    unloadHours?: number | null;
    loadHours?: number | null
  } = {};

  // Modal state
  showConfigModalFor: string | null = null; // IMO currently being configured

  // Modal validation state
  modalSubmitted = false;

  // Keys aligned with vvnList to ensure uniqueness (use IMO if present, otherwise VVN id or index)
  vvnKeys: string[] = [];

  // Docks / Cranes / Staff options for the filters
  // (we use approvedDocksOptions and dockCranesOptions declared elsewhere)

  // single selected crane and staff (same UX as single-crane component)
  // Support multi-crane selection and staff per crane
  public filterCranes: string[] = [];
  // selected staff per crane: map craneId -> selected staff ids
  public filterStaffByCrane: { [craneId: string]: string[] } = {};
  // staff options per crane id: map craneId -> array of staff (id + name)
  public staffOptionsByCrane: { [craneId: string]: { id: string; name?: string }[] } = {};
  // per-crane loading/error state
  public staffLoadingByCrane: { [craneId: string]: boolean } = {};
  public staffErrorByCrane: { [craneId: string]: string | null } = {};

  // Docks approved for selected date (from VesselVisitNotificationsService.getApprovedBySubmissionDateRangeGroupedByDock)
  approvedDocksLoading = false;
  approvedDocksError: string | null = null;
  approvedDocksOptions: { id: string; name: string }[] = [];
  selectedApprovedDock: string | null = null;

  // Crane options when a dock is selected
  dockCranesLoading = false;
  dockCranesError: string | null = null;
  dockCranesOptions: { id: string; desc: string }[] = []; // store id + description

  // Manual run override (useful when APIs for docks/cranes/staff are unauthorized during dev)
  // forceRun = false;
  // manualDock: string | null = null;
  // manualCranesText = ''; // comma separated IDs
  // manualStaffText = ''; // comma separated IDs

  // persistent form state key (multi-crane specific)
  private readonly formStateKey = 'vesselSchedulingFormState.multicrane';

  // in-progress flag
  inProgress = false;
  // long running indicator
  longRunningFlag = false;

  // long request threshold (ms) to notify user that the run is taking long
  // kept as a constant literal where needed

  // schedule table rows derived from server response (sequenceTriplets)
  scheduleTable: {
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
    delay?: number | null
  }[] = [];
  totalDelay: number | null = null;

  // crane summary (per-crane usage) — declare here to avoid TS errors
  craneSummary: { craneId: string; workedHours: number; utilizationPercent?: number | null }[] = [];
  totalCraneHours: number | null = null;

  // state flags
  vvnLoaded = false;
  runAttempted = false;

  // Indicates whether all required inputs are present to enable running scheduling
  public get isReadyToRun(): boolean {
    const staffUnion = this.getSelectedStaffUnion();
    return !!this.selectedDate && !!(this.selectedApprovedDock || this.filterDock) && Array.isArray(this.filterCranes) && this.filterCranes.length > 0 && Array.isArray(staffUnion) && staffUnion.length > 0 && Array.isArray(this.vvnKeys) && this.vvnKeys.length > 0;
  }

  // Number of schedules that are fully configured (used to show friendly message)
  public get configuredCount(): number {
    if (!Array.isArray(this.vvnKeys) || this.vvnKeys.length === 0) return 0;
    let cnt = 0;
    for (const k of this.vvnKeys) {
      try {
        if (this.isScheduleComplete(this.schedules[k])) cnt++;
      } catch {
        // ignore
      }
    }
    return cnt;
  }

  // flag to prevent saveFormState from persisting while we programmatically clear/reset state
  // private suppressSave = false;

  ngOnInit(): void {
    // If user agreed to lose current stored data once, clear legacy/old keys now.
    try { this.clearLegacyStorageIfNeeded(); } catch {}
    this.loadStoredOutput();
    this.loadFormState();

    // Load filter option data (docks, cranes)
    this.refreshDocks();
    this.refreshCranes();
    // staff should load after a crane is selected -> do not auto-load here

    // If a date was present in stored form state, refresh VVNs
    if (this.selectedDate) {
      this.fetchVvnsForDate();
    }

    // If we restored a selectedApprovedDock/filterCrane from storage, ensure the dependent option lists are loaded
    setTimeout(() => {
      if (this.selectedApprovedDock) {
        // fire and forget — this will load dock cranes and persist state
        this.onApprovedDockSelected(this.selectedApprovedDock).then(() => {
          if (Array.isArray(this.filterCranes) && this.filterCranes.length > 0) {
            // load staff for restored crane selections
            this.refreshStaff(this.filterCranes);
          }
        }).catch(() => {
        });
      }
    }, 0);
    // reference computed getter to avoid unused-property warning from static checker
    void this.isReadyToRun;
  }

  // helper to check localStorage availability (SSR safe)
  private hasLocalStorage(): boolean {
    try {
      return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
      return false;
    }
  }

  // Provide small stubs for methods referenced elsewhere but not defined in this component
  private clearLegacyStorageIfNeeded(): void {
    // kept intentionally simple: no-op for now
  }

  // Persist form state (date, schedules and filters)
  private saveFormState() {
    if (!this.hasLocalStorage()) return;
    const state = {
      selectedDate: this.selectedDate,
      schedules: this.schedules,
      filters: { dock: this.filterDock, cranes: this.filterCranes, staffByCrane: this.filterStaffByCrane }
    };
    try { localStorage.setItem(this.formStateKey, JSON.stringify(state)); } catch { }
  }

  private loadFormState() {
    if (!this.hasLocalStorage()) return;
    try {
      const json = localStorage.getItem(this.formStateKey);
      if (!json) return;
      const state = JSON.parse(json);
      this.selectedDate = state.selectedDate ?? null;
      this.schedules = state.schedules ?? {};
      this.filterDock = state.filters?.dock ?? null;
      this.selectedApprovedDock = this.filterDock;
      this.filterCranes = Array.isArray(state.filters?.cranes) ? state.filters.cranes : (state.filters?.cranes ? [state.filters.cranes] : []);
      this.filterStaffByCrane = state.filters?.staffByCrane ?? {};
      this.vvnKeys = Object.keys(this.schedules || {});
    } catch (ex) {
      console.warn('Failed to load saved form state', ex);
    }
  }

  // Persist the last schedule table
  private saveFormTable() {
    if (!this.hasLocalStorage()) return;
    try { localStorage.setItem(this.formStateKey + '.table', JSON.stringify({ table: this.scheduleTable, totalDelay: this.totalDelay, craneSummary: this.craneSummary, totalCraneHours: this.totalCraneHours })); } catch { }
  }

  private loadStoredOutput() {
    if (!this.hasLocalStorage()) return;
    try {
      const json = localStorage.getItem(this.formStateKey + '.table');
      if (!json) return;
      const parsed = JSON.parse(json);
      this.scheduleTable = parsed.table ?? [];
      this.totalDelay = parsed.totalDelay ?? null;
      this.craneSummary = parsed.craneSummary ?? [];
      this.totalCraneHours = parsed.totalCraneHours ?? null;
    } catch { }
  }

  // Docks
  async refreshDocks() {
    try {
      const d: any = await firstValueFrom(this.docksService.getAll().pipe(catchError(err => { throw err; })));
      // template binds approvedDocksOptions (declare it on the fly)
      (this as any).approvedDocksOptions = (d || []).map((x: any) => ({ id: x.dockId || x.dock || '', name: x.dockName || x.dockLabel || x.dock || '' }));
    } catch (e) {
      // ignore; UI shows fallback
    }
  }

  // Cranes
  async refreshCranes() {
    try {
      const list: any = await this.physicalResourcesService.list();
      this.dockCranesOptions = (list || []).filter((r: any) => (r.PhysicalResourceType || '').toLowerCase().includes('crane')).map((r: any) => ({ id: r.PhysicalResourceId || '', desc: r.Description || r.PhysicalResourceId || '' }));
    } catch (e) {
      // ignore
    }
  }

  // When an approved dock is chosen, propagate and load cranes
  async onApprovedDockSelected(dockId: string | null) {
    const prevDock = this.filterDock;
    this.selectedApprovedDock = dockId;
    this.filterDock = dockId;
    this.onFiltersChange();

    this.dockCranesOptions = [];
    // only clear crane/staff if the dock actually changed
    if (prevDock !== dockId) {
      this.filterCranes = [];
      this.staffOptionsByCrane = {};
    }
    if (dockId) {
      this.dockCranesLoading = true;
      this.dockCranesError = null;
      try {
        // PhysicalResourcesService.getCranesByAssignedDock returns a Promise, await it directly
        const list: any = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
        this.dockCranesOptions = (list || []).map((r: any) => ({
          id: r.PhysicalResourceId ?? r.PhysicalResourceId ?? '',
          desc: r.Description ?? r.PhysicalResourceId ?? ''
        })).filter((x: any) => !!x.id);
      } catch (e: any) {
        console.error('Failed to load cranes for dock', e);
        if (e && (e as any).status === 401) this.dockCranesError = this.t.translate('COMMON.NOT_AUTHORIZED') || 'Not authorized';
        else this.dockCranesError = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load cranes for dock';
      } finally {
        this.dockCranesLoading = false;
        try { this.cd.detectChanges(); } catch {}
      }
    } else {
      this.dockCranesOptions = [];
      this.staffOptionsByCrane = {};
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // Load staff for a given crane and store in staffOptionsByCrane
  public async loadStaffForCrane(craneId: string) {
    if (!craneId) return;
    this.staffLoadingByCrane[craneId] = true;
    this.staffErrorByCrane[craneId] = null;
    try {
      const users: any = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(craneId).pipe(catchError(err => { throw err; })));
      this.staffOptionsByCrane[craneId] = (users || []).map((u: any) => ({ id: (u.staffMemberId ?? u.StaffMemberId ?? u.userId ?? u.id ?? ''), name: (u.staffMemberName ?? u.StaffMemberName ?? u.name ?? u.email ?? (u.staffMemberId ?? u.StaffMemberId ?? '')) }));
    } catch (e: any) {
      console.error('Failed to load staff for crane', craneId, e);
      if (e && (e as any).status === 401) this.staffErrorByCrane[craneId] = this.t.translate('COMMON.NOT_AUTHORIZED') || 'Not authorized';
      else this.staffErrorByCrane[craneId] = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load staff';
    } finally {
      this.staffLoadingByCrane[craneId] = false;
      try { this.cd.detectChanges(); } catch {}
    }
  }

  onFiltersChange() { this.saveFormState(); }

  // Refresh staff for provided crane IDs (or for currently selected filterCranes if none provided)
  public refreshStaff(cranes?: string[] | null) {
    const ids = Array.isArray(cranes) ? cranes : this.filterCranes;
    for (const id of ids || []) {
      // ensure containers exist
      if (!this.staffOptionsByCrane[id]) this.staffOptionsByCrane[id] = [];
      if (typeof this.staffLoadingByCrane[id] === 'undefined') this.staffLoadingByCrane[id] = false;
      if (typeof this.staffErrorByCrane[id] === 'undefined') this.staffErrorByCrane[id] = null;
      // load
      this.loadStaffForCrane(id).catch(() => {});
    }
    // remove unselected
    for (const k of Object.keys(this.staffOptionsByCrane)) if (!ids || !ids.includes(k)) delete this.staffOptionsByCrane[k];
    this.saveFormState();
  }

  // Template-friendly aggregated staff loading/error indicators
  public get staffLoading(): boolean {
    return Object.values(this.staffLoadingByCrane || {}).some(v => !!v) || false;
  }

  public get staffError(): string | null {
    const arr = Object.values(this.staffErrorByCrane || {}).filter(x => !!x);
    return arr.length > 0 ? String(arr[0]) : null;
  }

  // Called when the date input changes
  onDateChange(val: string | null) {
    this.selectedDate = val;
    this.saveFormState();
    if (this.selectedDate) this.fetchVvnsForDate();
  }

  // Format an hour (number) into HH:MM or return '-' for null/undefined
  formatHour(h: any): string {
    if (h === null || typeof h === 'undefined') return '-';
    const n = Number(h);
    if (!Number.isFinite(n)) return String(h);
    const hh = Math.max(0, Math.floor(n)) % 24;
    return (hh < 10 ? '0' + hh : '' + hh) + ':00';
  }

  // Fetch VVNs for the chosen date using the existing service
  fetchVvnsForDate() {
    if (!this.selectedDate) {
      this.notificationService.info('Select a date first');
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    this.vvnLoaded = false;

    // Convert YYYY-MM-DD to DD/MM/YYYY for backend
    const parts = this.selectedDate.split('-');
    let date = this.selectedDate;
    if (parts.length === 3) {
      const [year, month, day] = parts;
      date = `${day}/${month}/${year}`;
    }

    this.vvnService.getBySubmissionDateRange(date, date).subscribe({
      next: (vvns: VesselVisitNotificationDTO[]) => {
        this.vvnList = vvns || [];
        this.vvnKeys = [];
        for (let i = 0; i < this.vvnList.length; i++) {
          const vvn = this.vvnList[i];
          const key = vvn.vesselIMO && vvn.vesselIMO.trim().length > 0 ? vvn.vesselIMO! : (vvn.vesselVisitNotificationId && vvn.vesselVisitNotificationId.trim().length > 0 ? vvn.vesselVisitNotificationId! : `vvn-${i}`);
          this.vvnKeys.push(key);
          if (!this.schedules[key]) {
            this.schedules[key] = {
              vesselIMO: vvn.vesselIMO || key,
              requestedArrivalHour: null,
              latestDepartureHour: null,
              unloadHours: null,
              loadHours: null,
              configured: false
            };
          }
        }
        this.vvnLoaded = true;
        try { this.cd.detectChanges(); } catch {}
        // Do NOT emit notifications here (user requested no notifications when configuring vessels)
        // fetch approved docks for this date
        this.fetchApprovedDocksForDate(date);
      },
      error: (err: any) => {
        // Log full error for debugging but do not show a toast/notification
        console.error('Failed to load VVNs:', err);
        this.vvnLoaded = true;
        try { this.cd.detectChanges(); } catch {}
      }
    });
  }

  // Fetch docks approved for the submission date (grouped)
  async fetchApprovedDocksForDate(dateDdMmYyyy: string) {
    try {
      const resp: any = await firstValueFrom(this.vvnService.getApprovedBySubmissionDateRangeGroupedByDock(dateDdMmYyyy, dateDdMmYyyy));
      if (Array.isArray(resp)) {
        (this as any).approvedDocksOptions = resp.map((g: any) => ({ id: g.dockId ?? g.dock ?? '', name: g.dockName ?? g.dockLabel ?? (g.dockId ?? g.dock ?? '') }));
        if (this.filterDock && (this as any).approvedDocksOptions.find((o: any) => o.id === this.filterDock)) this.selectedApprovedDock = this.filterDock;
      }
    } catch (e) {
      // ignore for now
    }
  }

  // Toggle crane selection (multi-select)
  public isCraneSelected(id: string) {
    return Array.isArray(this.filterCranes) && this.filterCranes.indexOf(id) >= 0;
  }

  public toggleCrane(id: string) {
    if (!this.filterCranes) this.filterCranes = [];
    const idx = this.filterCranes.indexOf(id);
    if (idx >= 0) {
      // deselect
      this.filterCranes.splice(idx, 1);
      delete this.staffOptionsByCrane[id];
      delete this.staffLoadingByCrane[id];
      delete this.staffErrorByCrane[id];
      delete this.filterStaffByCrane[id];
    } else {
      this.filterCranes.push(id);
      // load staff for this crane
      this.filterStaffByCrane[id] = this.filterStaffByCrane[id] || [];
      this.loadStaffForCrane(id).catch(() => {});
    }
    this.onFiltersChange();
    try { this.cd.detectChanges(); } catch {}
  }

  // Staff selection helpers (per-crane)
  public isStaffSelected(craneId: string, staffId: string): boolean {
    return Array.isArray(this.filterStaffByCrane[craneId]) && this.filterStaffByCrane[craneId].indexOf(staffId) >= 0;
  }

  public toggleStaff(craneId: string, staffId: string) {
    if (!this.filterStaffByCrane[craneId]) this.filterStaffByCrane[craneId] = [];
    const idx = this.filterStaffByCrane[craneId].indexOf(staffId);
    if (idx >= 0) this.filterStaffByCrane[craneId].splice(idx, 1);
    else this.filterStaffByCrane[craneId].push(staffId);
    this.saveFormState();
    try { this.cd.detectChanges(); } catch {}
  }

  // Open per-IMO configuration modal
  public openConfigModal(key: string) {
    const existing = this.schedules[key] || {
      vesselIMO: key,
      requestedArrivalHour: null,
      latestDepartureHour: null,
      unloadHours: null,
      loadHours: null
    };
    this.editedSchedule = { ...existing };
    this.showConfigModalFor = key;
    this.modalSubmitted = false;
    try { this.cd.detectChanges(); } catch {}
  }

  public closeConfigModal() {
    this.showConfigModalFor = null;
    this.editedSchedule = {};
    try { this.cd.detectChanges(); } catch {}
  }

  // Helper that checks if a schedule object is fully configured (no dock here)
  public isScheduleComplete(s: {
    vesselIMO: string;
    requestedArrivalHour: number | null;
    latestDepartureHour: number | null;
    unloadHours: number | null;
    loadHours: number | null;
    configured?: boolean
  } | undefined): boolean {
    if (!s) return false;
    return (
      s.requestedArrivalHour != null &&
      s.latestDepartureHour != null &&
      s.unloadHours != null &&
      s.loadHours != null
    );
  }

  // Save from modal updated: remove preferredDockId handling
  public saveConfigFromModal() {
    if (!this.showConfigModalFor) return;
    this.modalSubmitted = true;
    const tempKey = this.showConfigModalFor;

    // if adding new, ensure vesselIMO provided
    const isNew = tempKey.startsWith('new-');
    if (isNew && (!this.editedSchedule.vesselIMO || this.editedSchedule.vesselIMO.trim().length === 0)) {
      this.notificationService.info('Please provide vessel IMO for the new schedule.');
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    // simple validation: ensure all fields present (without dock)
    const valid = (this.editedSchedule.requestedArrivalHour != null) &&
      (this.editedSchedule.latestDepartureHour != null) &&
      (this.editedSchedule.unloadHours != null) &&
      (this.editedSchedule.loadHours != null);

    if (!valid) {
      this.notificationService.info('Please fill all fields before saving.');
      try { this.cd.detectChanges(); } catch {}
      return; // do not close modal
    }

    const finalKey = isNew ? this.editedSchedule.vesselIMO!.trim() : tempKey;

    // If new, avoid duplicate
    if (isNew && this.vvnKeys.includes(finalKey)) {
      this.notificationService.info(`Schedule for '${finalKey}' already exists.`);
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    // assign (no preferredDockId)
    this.schedules[finalKey] = {
      vesselIMO: this.editedSchedule.vesselIMO || finalKey,
      requestedArrivalHour: this.editedSchedule.requestedArrivalHour ?? null,
      latestDepartureHour: this.editedSchedule.latestDepartureHour ?? null,
      unloadHours: this.editedSchedule.unloadHours ?? null,
      loadHours: this.editedSchedule.loadHours ?? null,
      configured: true
    };

    // if new, add to keys list
    if (isNew) {
      this.vvnKeys.push(finalKey);
    }

    this.closeConfigModal();
    this.saveFormState();
    try { this.cd.detectChanges(); } catch {}
  }

  // Utility: union of selected staff across cranes
  private getSelectedStaffUnion(): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const k of Object.keys(this.filterStaffByCrane || {})) {
      for (const s of (this.filterStaffByCrane[k] || [])) {
        if (!s) continue;
        if (!seen.has(s)) { seen.add(s); out.push(s); }
      }
    }
    return out;
  }

  private findAssignmentForIMO(assignments: any[] | undefined, imo: string): any | null {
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

  // Main run for multi-crane
  async run() {
    if (!this.selectedDate) { this.notificationService.info('Select a date'); return; }
    if (this.vvnKeys.length === 0) { this.notificationService.info('No vessels configured'); return; }
    if (this.configuredCount < this.vvnKeys.length) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.PLEASE_CONFIGURE')); return; }

    this.scheduleTable = [];
    this.totalDelay = null;
    try { if (this.hasLocalStorage()) localStorage.removeItem(this.formStateKey + '.table'); } catch {}
    try { this.cd.detectChanges(); } catch {}

    const staffUnion = this.getSelectedStaffUnion();
    let effectiveDock = this.filterDock ?? this.selectedApprovedDock ?? null;
    let effectiveCranes = Array.isArray(this.filterCranes) ? this.filterCranes.slice() : [];
    let effectiveStaff = Array.isArray(staffUnion) ? staffUnion.slice() : [];
    if (!effectiveDock) { this.notificationService.info('Select a dock'); return; }
    if (!effectiveCranes || effectiveCranes.length === 0) { this.notificationService.info('Select at least one crane'); return; }
    if (!effectiveStaff || effectiveStaff.length === 0) { this.notificationService.info('Select staff'); return; }

    const vesselsPayload = this.vvnKeys.map((k: string, idx: number) => {
      const s = this.schedules[k];
      return {
        vesselImo: s?.vesselIMO ?? k,
        unloadHours: Number(s?.unloadHours ?? 0),
        loadHours: Number(s?.loadHours ?? 0),
        assignedDockId: effectiveDock,
        assignedStaffIds: this.getSelectedStaffUnion(),
        assignedCraneIds: Array.isArray(this.filterCranes) ? this.filterCranes.slice() : [],
        expectedArrivalHour: Number(s?.requestedArrivalHour ?? 0),
        actualArrivalHour: Number(s?.requestedArrivalHour ?? 0),
        expectedDepartureHour: Number(s?.latestDepartureHour ?? 0),
        actualDepartureHour: Number(s?.latestDepartureHour ?? 0),
        delayHours: 0,
        sequenceOrder: idx + 1
      };
    });

    const payload: any = {
      vessels: vesselsPayload,
      craneCount: Array.isArray(this.filterCranes) ? this.filterCranes.length : 0,
      cranes: (Array.isArray(this.filterCranes) ? this.filterCranes : []).map((id: string) => ({ craneId: id, availableFromHour: 0, availableUntilHour: 23, maxConcurrentJobs: 1 })),
      availableStaffCount: this.getSelectedStaffUnion().length,
      maxHorizonHours: null
    };

    // basic validation
    if (!payload.craneCount || payload.craneCount <= 0) { this.notificationService.error('No cranes selected'); return; }
    if (!payload.availableStaffCount || payload.availableStaffCount <= 0) { this.notificationService.error('No staff selected'); return; }

    this.inProgress = true;
    const longTimer = window.setTimeout(() => { this.notificationService.info('Scheduling is taking longer than expected'); this.longRunningFlag = true; }, 3000);

    try {
      const respAny = await firstValueFrom(this.dockingService.runMultiCrane(payload, effectiveDock).pipe(rxTimeout(120000)));
      window.clearTimeout(longTimer);
      const resp = respAny || {};

      // Build schedule table from orderedSchedule + assignments
      const assignments = Array.isArray(resp.assignments) ? resp.assignments : [];
      const ordered = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule : [];

      const table: any[] = [];
      for (const s of ordered) {
        const vesselImo = String(s.vesselImo ?? s.vesselIMO ?? s.vesselImo ?? '');
        const asg = this.findAssignmentForIMO(assignments, vesselImo) || null;
        // Use assignedStaffIds from orderedSchedule when present (these are the IDs per API contract).
        // Fallback to assignments' assignedStaffIds, then to the union of selected staff.
        let staffIds: any[] = [];
        if (Array.isArray(s.assignedStaffIds) && s.assignedStaffIds.length > 0) staffIds = s.assignedStaffIds;
        else if (Array.isArray(asg?.assignedStaffIds) && asg.assignedStaffIds.length > 0) staffIds = asg.assignedStaffIds;
        else staffIds = this.getSelectedStaffUnion();
        const staffStr = Array.isArray(staffIds) ? staffIds.map(x => String(x)).join(', ') : '';

        const craneStr = (asg && (asg.craneId || asg.crane)) ? (asg.craneId ?? asg.crane) : (Array.isArray(s.assignedCraneIds) && s.assignedCraneIds.length > 0 ? s.assignedCraneIds[0] : (Array.isArray(effectiveCranes) ? effectiveCranes[0] : null));
        const delay = (typeof s.delayHours !== 'undefined' && s.delayHours !== null) ? Number(s.delayHours) : (asg && typeof asg.delayHours !== 'undefined' ? Number(asg.delayHours) : null);

        table.push({
          vesselIMO: vesselImo,
          requestedArrivalHour: s.expectedArrivalHour ?? s.requestedArrivalHour ?? null,
          latestDepartureHour: s.expectedDepartureHour ?? s.latestDepartureHour ?? null,
          actualArrivalHour: asg?.assignedStartHour ?? s.actualArrivalHour ?? null,
          estimatedDepartureHour: asg?.assignedEndHour ?? s.actualDepartureHour ?? null,
          unloadHours: s.unloadHours ?? null,
          loadHours: s.loadHours ?? null,
          delay,
          crane: craneStr,
          dock: s.assignedDockId ?? effectiveDock,
          staffIds: Array.isArray(staffIds) ? staffIds.map(x => String(x)) : [],
          staff: staffStr,
          sequenceOrder: s.sequenceOrder ?? null
        });
      }

      this.scheduleTable = table;
      this.totalDelay = resp.totalDelayHours ?? resp.totalDelay ?? table.reduce((acc, r) => acc + (Number(r.delay) || 0), 0);

      // crane summary
      if (Array.isArray(resp.craneUsages) && resp.craneUsages.length > 0) {
        this.craneSummary = resp.craneUsages.map((c: any) => {
          const up = (c.utilizationPercent ?? c.utilization ?? c.utilPercent ?? null);
          return { craneId: c.craneId ?? c.crane ?? 'Unknown', workedHours: Number(c.workedHours ?? c.worked ?? 0), utilizationPercent: up != null ? Number(up) : null };
        });
        this.totalCraneHours = this.craneSummary.reduce((acc, r) => acc + (Number(r.workedHours) || 0), 0);
      } else if (assignments.length > 0) {
        const map = new Map<string, number>();
        for (const a of assignments) {
          const cid = a.craneId ?? a.crane ?? 'Unknown';
          const worked = (typeof a.unloadStartHour !== 'undefined' && typeof a.unloadEndHour !== 'undefined') ? (Number(a.unloadEndHour) - Number(a.unloadStartHour)) : ((a.unloadHours ?? 0) + (a.loadHours ?? 0));
          map.set(cid, (map.get(cid) || 0) + Math.max(0, Number(worked) || 0));
        }
        this.craneSummary = Array.from(map.entries()).map(([k, v]) => ({ craneId: k, workedHours: v, utilizationPercent: null }));
        this.totalCraneHours = this.craneSummary.reduce((acc, r) => acc + (Number(r.workedHours) || 0), 0);
      } else {
        this.craneSummary = [];
        this.totalCraneHours = null;
      }

      this.saveFormTable();
      this.saveFormState();
      console.log('Scheduling completed.');
    } catch (err: any) {
      window.clearTimeout(longTimer);
      console.error('Run error', err);
      console.error('Scheduling request failed.');
    } finally {
      this.inProgress = false;
      this.longRunningFlag = false;
      this.runAttempted = true;
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // Clear output table but keep craneSummary until Clear All is pressed by user
  clearOutput() {
    this.scheduleTable = [];
    this.totalDelay = null;
    try {
      if (this.hasLocalStorage()) localStorage.removeItem(this.formStateKey + '.table');
    } catch (e) {
      // ignore storage failures
    }
    try { this.cd.detectChanges(); } catch {}
  }

  // Clear everything
  clearAll() {
    // Clear output and persisted table
    this.clearOutput();

    // Reset form state and UI selections
    this.schedules = {};
    this.editedSchedule = {};
    this.showConfigModalFor = null;
    this.modalSubmitted = false;

    // Clear date and VVNs
    this.selectedDate = null;
    this.vvnList = [];
    this.vvnKeys = [];
    this.vvnLoaded = false;

    // Clear dock/crane/staff filters and options
    this.selectedApprovedDock = null;
    this.filterDock = null;
    this.dockCranesOptions = [];
    this.filterCranes = [];
    this.filterStaffByCrane = {};
    this.staffOptionsByCrane = {};
    this.staffLoadingByCrane = {};
    this.staffErrorByCrane = {};

    // Clear summaries
    this.craneSummary = [];
    this.totalCraneHours = null;
    try {
      if (this.hasLocalStorage()) {
        localStorage.removeItem(this.formStateKey);
        localStorage.removeItem(this.formStateKey + '.table');
      }
    } catch (e) {
      // ignore
    }
    this.runAttempted = false;
    try { this.cd.detectChanges(); } catch {}
  }
}
