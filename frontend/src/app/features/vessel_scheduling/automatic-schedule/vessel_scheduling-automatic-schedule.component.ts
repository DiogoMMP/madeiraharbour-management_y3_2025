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
  selector: 'app-vessel-scheduling-automatic-schedule',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './vessel_scheduling-automatic-schedule.component.html',
  styleUrls: ['./vessel_scheduling-automatic-schedule.component.css']
})
export class VesselSchedulingAutomaticScheduleComponent implements OnInit {
  // Translation service used to resolve UI labels and messages
  private tService = inject(TranslationService);
  t = this.tService;

  // Last message returned by the automatic scheduler (typically includes chosen algorithm)
  public lastRunMessage: string | null = null;
  // Normalized key of last selected algorithm (e.g., OTIMA | EVOLUTIVA | HEURISTICA)
  public lastRunAlgorithmKey: 'OTIMA' | 'EVOLUTIVA' | 'HEURISTICA' | null = null;
  // Stats of last run used for translated summary
  public lastRunStats: { vesselCount: number; scheduledVessels: number; unscheduledVessels: number } | null = null;
  // Human-readable translated summary of last automatic run (computed in TS for i18n)
  public lastRunSummaryTranslated: string | null = null;
  // Human-readable translated algorithm label (e.g., "Algoritmo escolhido: ...")
  public lastRunAlgorithmLabelTranslated: string | null = null;

  // Genetic algorithm configuration values for the multi-crane automatic scheduler
  populationSize: number | null = null;
  maxGenerations: number | null = null;
  timeLimitSeconds: number | null = null;

  // Service responsible for retrieving vessel visit notifications (VVNs)
  private vvnService: VesselVisitNotificationsService = inject(VesselVisitNotificationsService);

  // Application services used by this component (notifications, scheduling, docks, physical resources and staff)
  private notificationService = inject(NotificationService);
  private dockingService = inject(VesselSchedulingService);
  private docksService = inject(DocksService);
  private physicalResourcesService = inject(PhysicalResourcesService);
  private staffService = inject(StaffService);
  private cd = inject(ChangeDetectorRef);

  // Currently selected date in the filter (ISO format: YYYY-MM-DD)
  selectedDate: string | null = null;
  // List of VVNs loaded for the selected date
  vvnList: VesselVisitNotificationDTO[] = [];

  // Globally selected dock identifier used as filter and assignment target
  filterDock: string | null = null;

  // Scheduling configuration per vessel IMO (or other unique key)
  schedules: {
    [imo: string]: {
      vesselIMO: string;
      requestedArrivalHour: number | null;
      latestDepartureHour: number | null;
      unloadHours: number | null;
      loadHours: number | null;
      configured?: boolean;
      allowsLoad?: boolean;
      allowsUnload?: boolean;
    }
  } = {};

  // Temporary model bound to the modal dialog when configuring a single schedule entry
  editedSchedule: {
    vesselIMO?: string;
    requestedArrivalHour?: number | null;
    latestDepartureHour?: number | null;
    unloadHours?: number | null;
    loadHours?: number | null
  } = {};

  // Key of the schedule currently being edited in the modal; null when the modal is closed
  showConfigModalFor: string | null = null;

  // Indicates whether the configuration modal form was submitted at least once (for validation display)
  modalSubmitted = false;

  // Modal permissions: whether the modal should allow editing load/unload fields (set when opening modal)
  public modalAllowsLoad?: boolean;
  public modalAllowsUnload?: boolean;

  // List of unique keys representing vessels to be scheduled (usually vessel IMO)
  vvnKeys: string[] = [];

  // Selected cranes to be used by the scheduling algorithm
  public filterCranes: string[] = [];
  // For each crane, the list of selected staff member identifiers
  public filterStaffByCrane: { [craneId: string]: string[] } = {};
  // For each crane, the list of available staff options (id + display name)
  public staffOptionsByCrane: { [craneId: string]: { id: string; name?: string }[] } = {};
  // For each crane, whether staff is currently being loaded
  public staffLoadingByCrane: { [craneId: string]: boolean } = {};
  // For each crane, the last error message produced while loading staff
  public staffErrorByCrane: { [craneId: string]: string | null } = {};

  // Docks approved for the selected date, exposed as options in the dock selector
  approvedDocksLoading = false;
  approvedDocksError: string | null = null;
  approvedDocksOptions: { id: string; name: string }[] = [];
  selectedApprovedDock: string | null = null;

  // Crane options associated with the currently selected dock
  dockCranesLoading = false;
  dockCranesError: string | null = null;
  dockCranesOptions: { id: string; desc: string }[] = [];

  // Storage key used to persist the form state for this multi-crane view
  private readonly formStateKey = 'vesselSchedulingFormState.automaticSchedule';

  // Indicates that a scheduling run is currently in progress
  inProgress = false;
  // Indicates that the current run has exceeded a small time threshold
  longRunningFlag = false;

  // Rows displayed in the resulting schedule table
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

  // Per-crane utilization summary and total worked hours
  craneSummary: { craneId: string; workedHours: number; utilizationPercent?: number | null }[] = [];
  totalCraneHours: number | null = null;

  // Flags used to drive conditional UI (e.g., spinners and messages)
  vvnLoaded = false;
  runAttempted = false;

  // Computed property indicating whether the minimum inputs are present to run scheduling
  public get isReadyToRun(): boolean {
    const staffUnion = this.getSelectedStaffUnion();
    return !!this.selectedDate && !!(this.selectedApprovedDock || this.filterDock) && Array.isArray(this.filterCranes) && this.filterCranes.length > 0 && Array.isArray(staffUnion) && staffUnion.length > 0 && Array.isArray(this.vvnKeys) && this.vvnKeys.length > 0;
  }

  // Count of schedules that are fully configured (used for UI hints)
  public get configuredCount(): number {
    if (!Array.isArray(this.vvnKeys) || this.vvnKeys.length === 0) return 0;
    let cnt = 0;
    for (const k of this.vvnKeys) {
      try {
        if (this.isScheduleComplete(this.schedules[k])) cnt++;
      } catch {
        // ignore evaluation errors while counting
      }
    }
    return cnt;
  }

  // Optional flag to suppress persisting form state during programmatic resets (currently unused)
  // private suppressSave = false;

  ngOnInit(): void {
    // Clear legacy storage keys if the migration logic indicates they should be removed
    try { this.clearLegacyStorageIfNeeded(); } catch {}
    // Restore previously saved table output and form state
    this.loadStoredOutput();
    this.loadFormState();

    // Load filter option lists for docks and cranes
    this.refreshDocks();
    this.refreshCranes();
    // Staff lists are loaded on demand after cranes are selected

    // If a date was restored from storage, fetch the VVNs for that date
    if (this.selectedDate) {
      this.fetchVvnsForDate();
    }

    // If dock/crane selections were restored, ensure dependent lists (cranes, staff) are loaded
    setTimeout(() => {
      if (this.selectedApprovedDock) {
        // Trigger loading of dock-specific crane options and refresh staff for any restored crane selections
        this.onApprovedDockSelected(this.selectedApprovedDock).then(() => {
          if (Array.isArray(this.filterCranes) && this.filterCranes.length > 0) {
            this.refreshStaff(this.filterCranes);
          }
        }).catch(() => {
        });
      }
    }, 0);
    // Force evaluation of computed property to avoid unused-property warnings
    void this.isReadyToRun;
  }

  // Check whether localStorage is available; safe for server-side rendering scenarios
  private hasLocalStorage(): boolean {
    try {
      return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
      return false;
    }
  }

  // Placeholder for legacy storage cleanup logic
  private clearLegacyStorageIfNeeded(): void {
    // no-op placeholder
  }

  // Persist the current form state (selected date, schedules and filters) to localStorage
  private saveFormState() {
    if (!this.hasLocalStorage()) return;
    const state = {
      selectedDate: this.selectedDate,
      schedules: this.schedules,
      filters: {
        dock: this.filterDock,
        cranes: this.filterCranes,
        staffByCrane: this.filterStaffByCrane
      },
      genetic: {
        populationSize: this.populationSize,
        maxGeneration: this.maxGenerations,
        timeLimitSeconds: this.timeLimitSeconds
      }
    };
    try { localStorage.setItem(this.formStateKey, JSON.stringify(state)); } catch { }
  }

  // Load persisted form state from localStorage and restore component fields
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
      this.filterCranes = Array.isArray(state.filters?.cranes)
        ? state.filters.cranes
        : (state.filters?.cranes ? [state.filters.cranes] : []);
      this.filterStaffByCrane = state.filters?.staffByCrane ?? {};
      this.vvnKeys = Object.keys(this.schedules || {});

      // Restore genetic algorithm configuration (fallback to null if not present)
      this.populationSize = state.genetic?.populationSize ?? null;
      this.maxGenerations = state.genetic?.maxGeneration ?? null;
      this.timeLimitSeconds = state.genetic?.timeLimitSeconds ?? null;
    } catch (ex) {
      console.warn('Failed to load saved form state', ex);
    }
  }

  // Persist the last generated schedule table along with summaries to localStorage
  private saveFormTable() {
    if (!this.hasLocalStorage()) return;
    try {
      localStorage.setItem(
        this.formStateKey + '.table',
        JSON.stringify({
          table: this.scheduleTable,
          totalDelay: this.totalDelay,
          craneSummary: this.craneSummary,
          totalCraneHours: this.totalCraneHours,
          // also persist last translated run summary so it survives closing/reopening
          lastRunSummaryTranslated: this.lastRunSummaryTranslated
        })
      );
    } catch { }
  }

  // Load persisted schedule table and summaries from localStorage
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
      // restore last translated run summary if present so it is kept between sessions
      this.lastRunSummaryTranslated = parsed.lastRunSummaryTranslated ?? null;
    } catch { }
  }

  // Fetch all docks for populating the dock filter options
  async refreshDocks() {
    try {
      const d: any = await firstValueFrom(this.docksService.getAll().pipe(catchError(err => { throw err; })));
      // Convert API dock objects into simple id/name option objects expected by the template
      (this as any).approvedDocksOptions = (d || []).map((x: any) => ({ id: x.dockId || x.dock || '', name: x.dockName || x.dockLabel || x.dock || '' }));
    } catch (e) {
      // Silent failure; UI will show fallback
    }
  }

  // Fetch physical resources and extract crane entries for selection
  async refreshCranes() {
    try {
      const list: any = await this.physicalResourcesService.list();
      this.dockCranesOptions = (list || []).filter((r: any) => (r.PhysicalResourceType || '').toLowerCase().includes('crane')).map((r: any) => ({ id: r.PhysicalResourceId || '', desc: r.Description || r.PhysicalResourceId || '' }));
    } catch (e) {
      // Silent failure; UI will show fallback
    }
  }

  // Apply selected approved dock and load cranes assigned to that dock
  async onApprovedDockSelected(dockId: string | null) {
    const prevDock = this.filterDock;
    this.selectedApprovedDock = dockId;
    this.filterDock = dockId;
    this.onFiltersChange();

    this.dockCranesOptions = [];

    // Reset selections when dock changes to avoid inconsistent state
    if (prevDock !== dockId) {
      this.filterCranes = [];
      this.staffOptionsByCrane = {};
      this.filterStaffByCrane = {};
      // Ensure the UI knows the checkboxes should disappear/reset immediately
      try { this.cd.detectChanges(); } catch {}
    }

    if (dockId) {
      this.dockCranesLoading = true;
      this.dockCranesError = null;
      try { this.cd.detectChanges(); } catch {}

      try {
        // Fetch cranes assigned to the selected dock
        const list: any = await this.physicalResourcesService.getCranesByAssignedDock(dockId);

        this.dockCranesOptions = (list || []).map((r: any) => ({
          id: r.PhysicalResourceId ?? '',
          desc: r.Description ?? r.PhysicalResourceId ?? ''
        })).filter((x: any) => !!x.id);

        // Success: Force change detection so the checkboxes appear immediately
        try { this.cd.detectChanges(); } catch {}

      } catch (e: any) {
        console.error('Failed to load cranes for dock', e);
        this.dockCranesError = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load cranes';
      } finally {
        this.dockCranesLoading = false;
        // Final UI sync to hide loading spinner
        try { this.cd.detectChanges(); } catch {}
      }
    } else {
      this.dockCranesOptions = [];
      this.staffOptionsByCrane = {};
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // Fetch staff assigned to a specific crane and store the results for per-crane selection
  public async loadStaffForCrane(craneId: string) {
    if (!craneId) return;
    this.staffLoadingByCrane[craneId] = true;
    this.staffErrorByCrane[craneId] = null;
    try {
      const users: any = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(craneId).pipe(catchError(err => { throw err; })));
      this.staffOptionsByCrane[craneId] = (users || []).map((u: any) => ({ id: (u.staffMemberId ?? u.StaffMemberId ?? u.userId ?? u.id ?? ''), name: (u.staffMemberName ?? u.StaffMemberName ?? u.name ?? u.email ?? (u.staffMemberId ?? u.StaffMemberId ?? '')) }));

      // If there's exactly one staff member for this crane, auto-select them (makes the UI ready-to-run without extra clicks)
      if (Array.isArray(this.staffOptionsByCrane[craneId]) && this.staffOptionsByCrane[craneId].length === 1) {
        const only = this.staffOptionsByCrane[craneId][0].id;
        if (!Array.isArray(this.filterStaffByCrane[craneId]) || this.filterStaffByCrane[craneId].length === 0) {
          this.filterStaffByCrane[craneId] = [only];
          this.saveFormState();
        }
      }

    } catch (e: any) {
      console.error('Failed to load staff for crane', craneId, e);
      if (e && (e as any).status === 401) this.staffErrorByCrane[craneId] = this.t.translate('COMMON.NOT_AUTHORIZED') || 'Not authorized';
      else this.staffErrorByCrane[craneId] = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load staff';
    } finally {
      this.staffLoadingByCrane[craneId] = false;
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // Persist filters when they change
  onFiltersChange() { this.saveFormState(); }

  // Ensure staff options exist for each selected crane and trigger loading where necessary
  public refreshStaff(cranes?: string[] | null) {
    const ids = Array.isArray(cranes) ? cranes : this.filterCranes;
    for (const id of ids || []) {
      // Initialize per-crane containers before invoking the loader
      if (!this.staffOptionsByCrane[id]) this.staffOptionsByCrane[id] = [];
      if (typeof this.staffLoadingByCrane[id] === 'undefined') this.staffLoadingByCrane[id] = false;
      if (typeof this.staffErrorByCrane[id] === 'undefined') this.staffErrorByCrane[id] = null;
      // Trigger asynchronous loading of staff
      this.loadStaffForCrane(id).catch(() => {});
    }
    // Remove staff option entries for cranes that are no longer selected
    for (const k of Object.keys(this.staffOptionsByCrane)) if (!ids || !ids.includes(k)) delete this.staffOptionsByCrane[k];
    this.saveFormState();
  }

  // Toggle crane selection and manage related per-crane state and loading
  public toggleCrane(id: string, ev?: Event) {
    if (!this.filterCranes) this.filterCranes = [];

    // 1. Determine if the crane was checked or unchecked
    const checkbox = ev?.target as HTMLInputElement;
    const isChecked = checkbox ? checkbox.checked : !this.filterCranes.includes(id);

    if (isChecked) {
      // Add to the list if not already present
      if (!this.filterCranes.includes(id)) {
        this.filterCranes.push(id);
      }

      // 2. IMPORTANT: Initialize the staff array as empty to prevent UI errors
      if (!this.staffOptionsByCrane[id]) {
        this.staffOptionsByCrane[id] = [];
      }

      // 3. Load staff immediately and force update when done
      this.loadStaffForCrane(id).then(() => {
        try { this.cd.detectChanges(); } catch {}
      });

    } else {
      // Remove from the list
      const idx = this.filterCranes.indexOf(id);
      if (idx >= 0) this.filterCranes.splice(idx, 1);

      // Clear data to free memory
      delete this.staffOptionsByCrane[id];
      delete this.staffLoadingByCrane[id];
      delete this.staffErrorByCrane[id];
      delete this.filterStaffByCrane[id];
    }

    this.onFiltersChange();

    // 4. Force immediate update to reflect checkbox state and show loader if applicable
    try { this.cd.detectChanges(); } catch {}
  }

  // Check whether a particular staff member is selected for a given crane
  public isStaffSelected(craneId: string, staffId: string): boolean {
    return Array.isArray(this.filterStaffByCrane[craneId]) && this.filterStaffByCrane[craneId].indexOf(staffId) >= 0;
  }

  // Toggle a staff member selection for a crane and persist the change
  public toggleStaff(craneId: string, staffId: string, ev?: Event) {
    if (!this.filterStaffByCrane[craneId]) this.filterStaffByCrane[craneId] = [];
    const checked = ev ? ((ev.target as HTMLInputElement).checked) : (this.filterStaffByCrane[craneId].indexOf(staffId) < 0);
    if (checked) {
      if (!this.filterStaffByCrane[craneId].includes(staffId)) this.filterStaffByCrane[craneId].push(staffId);
    } else {
      const idx = this.filterStaffByCrane[craneId].indexOf(staffId);
      if (idx >= 0) this.filterStaffByCrane[craneId].splice(idx, 1);
    }
    this.saveFormState();
    try { this.cd.detectChanges(); } catch {}
  }

  // Open the schedule configuration modal for a given schedule key and populate the editor model
  public openConfigModal(key: string) {
    const existing = this.schedules[key] || {
      vesselIMO: key,
      requestedArrivalHour: null,
      latestDepartureHour: null,
      unloadHours: null,
      loadHours: null
    } as any;
    this.editedSchedule = { ...existing };
    // modal flags: for new allow both; otherwise follow existing allows flags
    if (key.startsWith('new-')) {
      (this as any).modalAllowsLoad = true;
      (this as any).modalAllowsUnload = true;
    } else {
      (this as any).modalAllowsLoad = !!existing.allowsLoad;
      (this as any).modalAllowsUnload = !!existing.allowsUnload;
    }
    // If modal disallows a field, prefill with 0 so backend receives 0 and the input will be shown disabled
    if (!(this as any).modalAllowsUnload) this.editedSchedule.unloadHours = 0;
    if (!(this as any).modalAllowsLoad) this.editedSchedule.loadHours = 0;
    this.showConfigModalFor = key;
    this.modalSubmitted = false;
    try { this.cd.detectChanges(); } catch {}
  }

  // Close the configuration modal and clear the editor model
  public closeConfigModal() {
    this.showConfigModalFor = null;
    this.editedSchedule = {};
    try { this.cd.detectChanges(); } catch {}
  }

  // Return true when required numeric fields are present for the given schedule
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

  // Validate and save the edited schedule from the modal into the schedules map
  public saveConfigFromModal() {
    if (!this.showConfigModalFor) return;
    this.modalSubmitted = true;
    const tempKey = this.showConfigModalFor;

    const isNew = tempKey.startsWith('new-');
    if (isNew && (!this.editedSchedule.vesselIMO || this.editedSchedule.vesselIMO.trim().length === 0)) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.PLEASE_PROVIDE_VESSEL_IMO'));
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    const needsUnload = ((isNew) ? true : (this.schedules[tempKey]?.allowsUnload ?? true));
    const needsLoad = ((isNew) ? true : (this.schedules[tempKey]?.allowsLoad ?? true));

    const valid = (this.editedSchedule.requestedArrivalHour != null) &&
      (this.editedSchedule.latestDepartureHour != null) &&
      (!needsUnload || this.editedSchedule.unloadHours != null) &&
      (!needsLoad || this.editedSchedule.loadHours != null);

    if (!valid) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.PLEASE_FILL_ALL_FIELDS_BEFORE_SAVING'));
      try { this.cd.detectChanges(); } catch {}
      return; // keep modal open for correction
    }

    const finalKey = isNew ? this.editedSchedule.vesselIMO!.trim() : tempKey;

    if (isNew && this.vvnKeys.includes(finalKey)) {
      const msg = this.t.translate('VESSEL_SCHEDULING.SCHEDULE_ALREADY_EXISTS').replace('{vessel}', finalKey);
      this.notificationService.info(msg);
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    this.schedules[finalKey] = {
      vesselIMO: this.editedSchedule.vesselIMO || finalKey,
      requestedArrivalHour: this.editedSchedule.requestedArrivalHour ?? null,
      latestDepartureHour: this.editedSchedule.latestDepartureHour ?? null,
      unloadHours: this.editedSchedule.unloadHours ?? null,
      loadHours: this.editedSchedule.loadHours ?? null,
      configured: true,
      // preserve allows flags from existing or default to true for new
      allowsLoad: isNew ? true : (this.schedules[tempKey]?.allowsLoad ?? true),
      allowsUnload: isNew ? true : (this.schedules[tempKey]?.allowsUnload ?? true)
    } as any;

    if (isNew) this.vvnKeys.push(finalKey);
    this.closeConfigModal();
    try { this.cd.detectChanges(); } catch {}
  }

  // Return a deduplicated array of all selected staff ids across cranes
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

  // Format an hour (number) into HH:00 or return '-' for null/undefined
  formatHour(h: any): string {
    if (h === null || typeof h === 'undefined') return '-';
    const n = Number(h);
    if (!Number.isFinite(n)) return String(h);
    const hh = Math.max(0, Math.floor(n)) % 24;
    return (hh < 10 ? '0' + hh : '' + hh) + ':00';
  }

  // Find an assignment object that matches the provided IMO using normalization strategies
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

  // Normalize algorithm string from backend into a canonical key
  private normalizeAlgorithmKey(raw: any): 'OTIMA' | 'EVOLUTIVA' | 'HEURISTICA' | null {
    if (!raw) return null;
    const s = String(raw).toUpperCase();
    if (s.includes('OTIMA') || s.includes('ÓTIMA') || s.includes('OPTIMA')) return 'OTIMA';
    if (s.includes('EVOLUTIVA')) return 'EVOLUTIVA';
    if (s.includes('HEURISTICA') || s.includes('HEURÍSTICA')) return 'HEURISTICA';
    return null;
  }

  // Try to extract algorithm name from message text when structured field is missing
  private extractAlgorithmFromMessage(message: string | null | undefined): string | null {
    if (!message) return null;
    const m = message.match(/Algorithm:\s*([^.]+)\./i);
    if (m && m[1]) return m[1].trim();
    if (message.toUpperCase().includes('OTIMA')) return 'OTIMA (Algoritmo Forca Bruta)';
    if (message.toUpperCase().includes('EVOLUTIVA')) return 'EVOLUTIVA (Algoritmo Genetico)';
    if (message.toUpperCase().includes('HEURISTICA')) return 'HEURISTICA (Algoritmo Greedy)';
    return null;
  }

  // Prepare request payload and call the multi-crane scheduling API, then map the response to UI models
  // This adaptive scheduler always uses the genetic multi-crane algorithm.
  async run() {
    if (!this.selectedDate) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SELECT_DATE')); return; }
    if (this.vvnKeys.length === 0) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_VESSELS_CONFIGURED')); return; }
    if (this.configuredCount < this.vvnKeys.length) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.PLEASE_CONFIGURE')); return; }

    this.scheduleTable = [];
    this.totalDelay = null;
    this.runAttempted = true;
    try { if (this.hasLocalStorage()) localStorage.removeItem(this.formStateKey + '.table'); } catch {}
    try { this.cd.detectChanges(); } catch {}

    const staffUnion = this.getSelectedStaffUnion();
    const effectiveDock = this.filterDock ?? this.selectedApprovedDock ?? null;
    const effectiveCranes = Array.isArray(this.filterCranes) ? this.filterCranes.slice() : [];
    const effectiveStaff = Array.isArray(staffUnion) ? staffUnion.slice() : [];
    if (!effectiveDock) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SELECT_DOCK')); return; }
    if (!effectiveCranes || effectiveCranes.length === 0) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SELECT_AT_LEAST_ONE_CRANE')); return; }
    if (!effectiveStaff || effectiveStaff.length === 0) { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SELECT_STAFF')); return; }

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

    if (!payload.craneCount || payload.craneCount <= 0) {
      this.notificationService.error(this.t.translate('VESSEL_SCHEDULING.SELECT_AT_LEAST_ONE_CRANE'));
      return;
    }
    if (!payload.availableStaffCount || payload.availableStaffCount <= 0) {
      this.notificationService.error(this.t.translate('VESSEL_SCHEDULING.SELECT_STAFF'));
      return;
    }

    this.inProgress = true;
    const longTimer = window.setTimeout(() => { this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SCHEDULING_TAKING_LONGER')); this.longRunningFlag = true; }, 3000);

    try {
      // Call automatic multi-crane API, passing GA parameters when defined
      const respAny = await firstValueFrom(
        this.dockingService.runMultiCraneAuto(
          payload,
          effectiveDock,
          this.populationSize ?? undefined,
          this.maxGenerations ?? undefined,
          this.timeLimitSeconds ?? undefined
        ).pipe(rxTimeout(120000))
      );

      window.clearTimeout(longTimer);
      const resp = respAny || {};

      // Store backend message so UI can show which algorithm ran
      this.lastRunMessage = resp.message ?? null;
      // Derive algorithm key from structured field or fallback to parsing the message
      const rawAlgo = resp.selectedAlgorithm ?? this.extractAlgorithmFromMessage(this.lastRunMessage);
      this.lastRunAlgorithmKey = this.normalizeAlgorithmKey(rawAlgo);
      // Derive stats for summary either from response or from table once built
      const vesselCount = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule.length : this.vvnKeys.length;
      const scheduledVessels = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule.length : this.scheduleTable.length;
      const unscheduledVessels = Math.max(0, vesselCount - scheduledVessels);
      this.lastRunStats = { vesselCount, scheduledVessels, unscheduledVessels };

      // Build translated algorithm label and summary strings (no dynamic keys passed to translate)
      if (this.lastRunAlgorithmKey) {
        const algoKey = 'VESSEL_SCHEDULING.AUTOMATIC_ALGO_' + this.lastRunAlgorithmKey;
        const algoName = this.t.translate(algoKey);
        this.lastRunAlgorithmLabelTranslated = this.t.translate('VESSEL_SCHEDULING.AUTOMATIC_SELECTED_ALGORITHM_LABEL')
          .replace('{{algorithm}}', algoName);

        if (this.lastRunStats) {
          let summary = this.t.translate('VESSEL_SCHEDULING.AUTOMATIC_RUN_SUMMARY');
          summary = summary.replace('{{algorithm}}', algoName);
          summary = summary.replace('{{vesselCount}}', String(this.lastRunStats.vesselCount));
          summary = summary.replace('{{scheduledVessels}}', String(this.lastRunStats.scheduledVessels));
          summary = summary.replace('{{unscheduledVessels}}', String(this.lastRunStats.unscheduledVessels));
          this.lastRunSummaryTranslated = summary;
        } else {
          this.lastRunSummaryTranslated = null;
        }
      } else {
        this.lastRunAlgorithmLabelTranslated = null;
        this.lastRunSummaryTranslated = null;
      }

      // Combine ordered schedule and assignment entries to create table rows for display
      const assignments = Array.isArray(resp.assignments) ? resp.assignments : [];
      const ordered = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule : [];

      const table: any[] = [];
      // Build a reverse lookup from craneId to selected staff IDs for that crane
      const staffByCrane: { [craneId: string]: string[] } = {};
      for (const craneId of Object.keys(this.filterStaffByCrane || {})) {
        const ids = this.filterStaffByCrane[craneId] || [];
        staffByCrane[craneId] = Array.isArray(ids) ? ids.map(x => String(x)) : [];
      }

      for (const s of ordered) {
        const vesselImo = String(s.vesselImo ?? s.vesselIMO ?? s.vesselImo ?? '');
        const asg = this.findAssignmentForIMO(assignments, vesselImo) || null;

        // Determine which crane(s) were effectively used for this vessel
        const craneIdFromAssignment = asg && (asg.craneId || asg.crane) ? (asg.craneId ?? asg.crane) : null;
        const craneIdsFromSchedule = Array.isArray(s.assignedCraneIds) ? s.assignedCraneIds : [];
        const effectiveCraneIds: string[] = [];
        if (craneIdFromAssignment) {
          effectiveCraneIds.push(String(craneIdFromAssignment));
        } else if (craneIdsFromSchedule.length > 0) {
          effectiveCraneIds.push(...craneIdsFromSchedule.map((id: any) => String(id)));
        } else if (Array.isArray(effectiveCranes) && effectiveCranes.length > 0) {
          effectiveCraneIds.push(String(effectiveCranes[0]));
        }

        // Collect only the staff IDs assigned to the crane(s) used by this vessel
        const staffIdsSet = new Set<string>();
        for (const cid of effectiveCraneIds) {
          const craneStaff = staffByCrane[cid] || [];
          for (const sid of craneStaff) {
            if (!sid) continue;
            staffIdsSet.add(String(sid));
          }
        }
        const staffIds: string[] = Array.from(staffIdsSet);
        const staffStr = staffIds.join(', ');

        const craneStr = effectiveCraneIds.length > 0
          ? effectiveCraneIds[0]
          : (Array.isArray(effectiveCranes) && effectiveCranes.length > 0 ? effectiveCranes[0] : null);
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
          staffIds,
          staff: staffStr,
          sequenceOrder: s.sequenceOrder ?? null
        });
      }

      this.scheduleTable = table;
      this.totalDelay = resp.totalDelayHours ?? resp.totalDelay ?? table.reduce((acc, r) => acc + (Number(r.delay) || 0), 0);

      // Build crane summary either from explicit craneUsages or derive from assignments
      if (Array.isArray(resp.craneUsages) && resp.craneUsages.length > 0) {
        this.craneSummary = resp.craneUsages.map((c: any) => {
          const up = (c.utilizationPercent ?? c.utilization ?? c.utilPercent ?? null);
          return {
            craneId: c.craneId ?? c.crane ?? 'Unknown',
            workedHours: Number(c.workedHours ?? c.worked ?? 0),
            utilizationPercent: up != null ? Number(up) : null
          };
        });
        this.totalCraneHours = this.craneSummary.reduce((acc, r) => acc + (Number(r.workedHours) || 0), 0);
      } else if (assignments.length > 0) {
        const map = new Map<string, number>();
        for (const a of assignments) {
          const cid = a.craneId ?? a.crane ?? 'Unknown';
          // Try to compute worked hours from assignment hours; fall back to unload+load
          const worked = (typeof a.assignedStartHour !== 'undefined' && typeof a.assignedEndHour !== 'undefined')
            ? (Number(a.assignedEndHour) - Number(a.assignedStartHour))
            : ((a.unloadHours ?? 0) + (a.loadHours ?? 0));
          map.set(cid, (map.get(cid) || 0) + Math.max(0, Number(worked) || 0));
        }
        this.craneSummary = Array.from(map.entries()).map(([k, v]) => ({ craneId: k, workedHours: v, utilizationPercent: null }));
        this.totalCraneHours = this.craneSummary.reduce((acc, r) => acc + (Number(r.workedHours) || 0), 0);
      } else {
        this.craneSummary = [];
        this.totalCraneHours = null;
      }

      this.runAttempted = true;
      try { this.cd.detectChanges(); } catch {}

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

  // Clear the schedule table and its persisted representation while retaining other summaries
  clearOutput() {
    // Clear only the output artifacts (table and summaries) but keep filters and configuration
    this.scheduleTable = [];
    this.totalDelay = null;
    this.craneSummary = [];
    this.totalCraneHours = null;
    this.lastRunMessage = null;
    this.lastRunSummaryTranslated = null;
    try { if (this.hasLocalStorage()) localStorage.removeItem(this.formStateKey + '.table'); } catch { }
  }

  // Reset all form state, selections and persisted data
  clearAll() {
    // Clear output first (tables, summaries, last messages)
    this.clearOutput();

    // Clear all configuration and filters
    this.schedules = {};
    this.editedSchedule = {};
    this.showConfigModalFor = null;
    this.modalSubmitted = false;
    this.selectedDate = null;
    this.vvnList = [];
    this.vvnKeys = [];
    this.vvnLoaded = false;
    this.selectedApprovedDock = null;
    this.filterDock = null;
    this.dockCranesOptions = [];
    this.filterCranes = [];
    this.filterStaffByCrane = {};
    this.staffOptionsByCrane = {};
    this.staffLoadingByCrane = {};
    this.staffErrorByCrane = {};

    this.populationSize = null;
    this.maxGenerations = null;
    this.timeLimitSeconds = null;

    this.runAttempted = false;

    // Drop persisted form state and stored output from localStorage
    if (this.hasLocalStorage()) {
      try {
        localStorage.removeItem(this.formStateKey);
        localStorage.removeItem(this.formStateKey + '.table');
      } catch { }
    }
  }

  // Retrieve docks that are approved for the given submission date and map them to option objects
  async fetchApprovedDocksForDate(dateDdMmYyyy: string) {
    try {
      const resp: any = await firstValueFrom(this.vvnService.getApprovedBySubmissionDateRangeGroupedByDock(dateDdMmYyyy, dateDdMmYyyy));
      if (Array.isArray(resp)) {
        (this as any).approvedDocksOptions = resp.map((g: any) => ({
          id: g.dockId ?? g.dock ?? '',
          name: g.dockName ?? g.dockLabel ?? (g.dockId ?? g.dock ?? '')
        }));
        // Restore previous dock selection if still valid
        if (this.filterDock && (this as any).approvedDocksOptions.find((o: any) => o.id === this.filterDock)) {
          this.selectedApprovedDock = this.filterDock;
        }
      } else {
        (this as any).approvedDocksOptions = [];
      }
    } catch (e) {
      (this as any).approvedDocksOptions = [];
    } finally {
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // Fetch vessel visit notifications for the selected date and prepare schedule models
  fetchVvnsForDate() {
    if (!this.selectedDate) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SELECT_DATE_FIRST'));
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    this.vvnLoaded = false;

    // Convert ISO date (YYYY-MM-DD) to backend expected format (DD/MM/YYYY)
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
          const key = vvn.vesselIMO && vvn.vesselIMO.trim().length > 0
            ? vvn.vesselIMO!
            : (vvn.vesselVisitNotificationId && vvn.vesselVisitNotificationId.trim().length > 0
              ? vvn.vesselVisitNotificationId!
              : `vvn-${i}`);
          this.vvnKeys.push(key);
          if (!this.schedules[key]) {
            const allowsLoad = !!(vvn.cargoManifest && (vvn.cargoManifest as any).loading);
            const allowsUnload = !!(vvn.cargoManifest && (vvn.cargoManifest as any).unloading);
            this.schedules[key] = {
              vesselIMO: vvn.vesselIMO || key,
              requestedArrivalHour: null,
              latestDepartureHour: null,
              unloadHours: null,
              loadHours: null,
              configured: false,
              // @ts-ignore allow extending shape for runtime flags
              allowsLoad: allowsLoad,
              // @ts-ignore
              allowsUnload: allowsUnload
            } as any;
          }
        }
        this.vvnLoaded = true;
        try { this.cd.detectChanges(); } catch {}
        // Fetch approved docks for the selected date to populate dock options
        this.fetchApprovedDocksForDate(date).catch(() => {});
      },
      error: (err: any) => {
        console.error('Failed to load VVNs:', err);
        this.vvnLoaded = true;
        try { this.cd.detectChanges(); } catch {}
      }
    });
  }

  // Aggregate loading state across all cranes to drive the global staff loading indicator in the template
  public get staffLoading(): boolean {
    return Object.values(this.staffLoadingByCrane || {}).some(v => v) || false;
  }

  // Aggregate the first non-empty staff loading error across cranes for display in the template
  public get staffError(): string | null {
    const arr = Object.values(this.staffErrorByCrane || {}).filter(x => !!x);
    return arr.length > 0 ? String(arr[0]) : null;
  }

  // Handle changes to the date picker: persist the value and trigger loading of VVNs and approved docks
  onDateChange(val: string | null) {
    this.selectedDate = val;
    this.saveFormState();
    if (!this.selectedDate) return;

    const parts = this.selectedDate.split('-');
    let date = this.selectedDate;
    if (parts.length === 3) {
      const [year, month, day] = parts;
      date = `${day}/${month}/${year}`;
    }

    this.fetchApprovedDocksForDate(date).catch(() => {});
    this.fetchVvnsForDate();
  }

  // Determine whether a crane identifier is currently contained in the selected crane list
  public isCraneSelected(id: string): boolean {
    return Array.isArray(this.filterCranes) && this.filterCranes.indexOf(id) >= 0;
  }
}


