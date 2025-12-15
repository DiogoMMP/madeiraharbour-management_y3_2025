import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../../vessel_visit_notification/data/vessel_visit_notifications.model';
import {TranslationService} from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { firstValueFrom, timeout as rxTimeout, catchError, of } from 'rxjs';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../data/staff.service';


@Component({
  selector: 'app-vessel-scheduling-single-crane',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './vessel_scheduling-single-crane.component.html',
  styleUrls: ['./vessel_scheduling-single-crane.component.css'],
  host: { class: 'page-vessel-scheduling' }
})
export class VesselSchedulingSingleCraneComponent implements OnInit {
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
  lastResult: string | null = null;

  // Filters to be sent with run
  filterCrane: string | null = null;
  filterDock: string | null = null;
  // allow multiple staff selection
  filterStaff: string[] = [];

  // Per-IMO scheduling form model (removed preferredDockId - dock is global filter)
  schedules: { [imo: string]: {
    vesselIMO: string;
    requestedArrivalHour: number | null;
    latestDepartureHour: number | null;
    unloadHours: number | null;
    loadHours: number | null;
    configured?: boolean;
    allowsLoad?: boolean;
    allowsUnload?: boolean;
  }} = {};

  // editedSchedule type no longer has preferredDockId
  editedSchedule: { vesselIMO?: string; requestedArrivalHour?: number | null; latestDepartureHour?: number | null; unloadHours?: number | null; loadHours?: number | null } = {};

  // Modal state
  showConfigModalFor: string | null = null; // IMO currently being configured

  // Modal validation state
  modalSubmitted = false;

  // Modal permission flags used by the template
  public modalAllowsLoad?: boolean;
  public modalAllowsUnload?: boolean;

  // Keys aligned with vvnList to ensure uniqueness (use IMO if present, otherwise VVN id or index)
  vvnKeys: string[] = [];

  // Docks / Cranes / Staff options for the filters
  docksLoading = false;
  docksError: string | null = null;
  docksOptions: string[] = [];

  cranesLoading = false;
  cranesError: string | null = null;
  craneOptions: string[] = [];

  staffLoading = false;
  staffError: string | null = null;
  staffOptions: { id: string; name: string }[] = [];

  // Docks approved for selected date (from VesselVisitNotificationsService.getApprovedBySubmissionDateRangeGroupedByDock)
  approvedDocksLoading = false;
  approvedDocksError: string | null = null;
  approvedDocksOptions: { id: string; name: string }[] = [];
  selectedApprovedDock: string | null = null;

  // Crane options when a dock is selected
  dockCranesLoading = false;
  dockCranesError: string | null = null;
  dockCranesOptions: { id: string; desc: string }[] = []; // store id + description

   // persistent output storage keys (single-crane specific)
   private readonly storageKey = 'vesselSchedulingOutput.single';
   private readonly jobKey = 'vesselSchedulingJob.single';
   private readonly formStateKey = 'vesselSchedulingFormState.single';

  // in-progress flag
  inProgress = false;

  // long request threshold (ms) to notify user that the run is taking long
  private longRequestMs = 3000;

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
    delay?: number | null }[] = [];
  totalDelay: number | null = null;

  // state flags
  vvnLoaded = false;
  runAttempted = false;

  // Indicates whether all required inputs are present to enable running scheduling
  public get isReadyToRun(): boolean {
    return !!this.selectedDate && !!(this.selectedApprovedDock || this.filterDock) && !!this.filterCrane && Array.isArray(this.filterStaff) && this.filterStaff.length > 0 && Array.isArray(this.vvnKeys) && this.vvnKeys.length > 0;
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
  private suppressSave = false;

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
          if (this.filterCrane) {
            this.onCraneSelected(this.filterCrane).catch(() => {});
          }
        }).catch(() => {});
      }
    }, 0);
  }

  // helper to check localStorage availability (SSR safe)
  private hasLocalStorage(): boolean {
    try {
      return typeof window !== 'undefined' && !!window.localStorage;
    } catch {
      return false;
    }
  }

  private loadStoredOutput() {
    if (!this.hasLocalStorage()) return;
    const stored = localStorage.getItem(this.storageKey);
    if (stored) this.lastResult = stored;
    const jobJson = localStorage.getItem(this.jobKey);
    if (jobJson) {
      try {
        const job = JSON.parse(jobJson);
        if (job && job.status === 'running') {
          this.inProgress = true;
          this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SCHEDULING_JOB_RUNNING') );
        }
      } catch {
        // ignore
      }
    }
    // Restore previously saved table and totalDelay if present (persist until user clears)
    try {
      const tableJson = localStorage.getItem(this.formStateKey + '.table');
      if (tableJson) {
        const parsed = JSON.parse(tableJson);
        if (parsed && Array.isArray(parsed.table)) {
          this.scheduleTable = parsed.table;
          this.totalDelay = (typeof parsed.totalDelay !== 'undefined') ? parsed.totalDelay : this.totalDelay;
        }
      }
    } catch (e) {
      // ignore malformed stored table
    }
  }

  private saveOutput(result: string) {
    this.lastResult = result;
    if (this.hasLocalStorage()) {
      localStorage.setItem(this.storageKey, result);
      try { localStorage.setItem(this.formStateKey + '.table', JSON.stringify({ table: this.scheduleTable, totalDelay: this.totalDelay })); } catch {}
    }
    // clear job
    if (this.hasLocalStorage()) localStorage.removeItem(this.jobKey);
    this.inProgress = false;
  }

  clearOutput() {
    this.lastResult = null;
    this.scheduleTable = [];
    this.totalDelay = null;
    if (this.hasLocalStorage()) {
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(this.jobKey);
      localStorage.removeItem(this.formStateKey + '.table');
    }
    this.inProgress = false;
  }

  // Clear everything (output + saved form state)
  clearAll() {
    // prevent auto-saving while we clear
    this.suppressSave = true;

    // clear persisted storage
    this.clearOutput();
    this.clearFormState();

    // reset in-memory UI state so values disappear immediately
    this.selectedDate = null;
    this.vvnList = [];
    this.vvnKeys = [];
    this.schedules = {};
    this.editedSchedule = {};
    this.selectedApprovedDock = null;
    this.filterDock = null;
    this.filterCrane = null;
    this.filterStaff = [];
    this.dockCranesOptions = [];
    this.staffOptions = [];
    this.scheduleTable = [];
    this.totalDelay = null;
    this.lastResult = null;
    this.vvnLoaded = false;
    this.runAttempted = false;
    this.inProgress = false;

    // allow normal saving after a tick
    setTimeout(() => { this.suppressSave = false; }, 0);
  }

  // Normalize schedules for saving: ensure numeric fields are numbers or null
  private normalizeSchedulesForSave(): any {
    const out: any = {};
    for (const k of Object.keys(this.schedules || {})) {
      const s = this.schedules[k];
      out[k] = {
        vesselIMO: s.vesselIMO ?? k,
        requestedArrivalHour: (s.requestedArrivalHour !== null && s.requestedArrivalHour !== undefined) ? Number(s.requestedArrivalHour) : null,
        latestDepartureHour: (s.latestDepartureHour !== null && s.latestDepartureHour !== undefined) ? Number(s.latestDepartureHour) : null,
        unloadHours: (s.unloadHours !== null && s.unloadHours !== undefined) ? Number(s.unloadHours) : null,
        loadHours: (s.loadHours !== null && s.loadHours !== undefined) ? Number(s.loadHours) : null,
        configured: !!s.configured
      };
    }
    return out;
  }

  // Save current form state (schedules + filters) to localStorage
  private saveFormState() {
    if (this.suppressSave) return;
    if (this.hasLocalStorage()) {
      const state = {
        selectedDate: this.selectedDate,
        schedules: this.normalizeSchedulesForSave(),
        filters: {
          crane: this.filterCrane,
          dock: this.filterDock,
          staff: this.filterStaff // array
        }
      };
      localStorage.setItem(this.formStateKey, JSON.stringify(state));
    }
  }

  // Load form state (schedules + filters) from localStorage
  private loadFormState() {
    if (this.hasLocalStorage()) {
      const json = localStorage.getItem(this.formStateKey);
      if (json) {
        try {
          const state = JSON.parse(json);
          this.selectedDate = state.selectedDate || null;

          // normalize loaded schedules: coerce numeric fields to numbers
          const loadedSchedules: any = state.schedules || {};
          this.schedules = {};
          for (const k of Object.keys(loadedSchedules)) {
            const s = loadedSchedules[k];
            this.schedules[k] = {
              vesselIMO: s.vesselIMO ?? k,
              requestedArrivalHour: (s.requestedArrivalHour !== null && s.requestedArrivalHour !== undefined) ? Number(s.requestedArrivalHour) : null,
              latestDepartureHour: (s.latestDepartureHour !== null && s.latestDepartureHour !== undefined) ? Number(s.latestDepartureHour) : null,
              unloadHours: (s.unloadHours !== null && s.unloadHours !== undefined) ? Number(s.unloadHours) : null,
              loadHours: (s.loadHours !== null && s.loadHours !== undefined) ? Number(s.loadHours) : null,
              configured: !!s.configured
            };
          }

          this.filterCrane = state.filters?.crane || null;
          this.filterDock = state.filters?.dock || null;
          // restore the UI-selected dock so the select shows the saved choice
          this.selectedApprovedDock = this.filterDock || null;
          // support both legacy single-string and new array form
          const staff = state.filters?.staff;
          if (!staff) this.filterStaff = [];
          else if (Array.isArray(staff)) this.filterStaff = staff;
          else this.filterStaff = [String(staff)];

          // repopulate vvnKeys based on loaded schedules
          this.vvnKeys = Object.keys(this.schedules);
        } catch (e) {
          console.error('Failed to load form state:', e);
        }
      }
    }
  }

  // Clear saved form state from localStorage
  private clearFormState() {
    if (this.hasLocalStorage()) {
      localStorage.removeItem(this.formStateKey);
    }
  }

  // called when filters change to persist them
  onFiltersChange() {
    this.saveFormState();
  }

  // Refresh docks list
  async refreshDocks() {
    this.docksLoading = true;
    this.docksError = null;
    try {
      const d = await firstValueFrom(this.docksService.getAll().pipe(catchError((err: any) => { throw err; })));
      this.docksOptions = (d || []).map(x => x.dockId || x.dockName || '').filter(s => !!s);
    } catch (e: any) {
      console.error('Failed to load docks', e);
      if (e && (e as any).status === 401) this.docksError = this.t.translate('COMMON.NOT_AUTHORIZED') ;
      else this.docksError = this.t.translate('COMMON.LOAD_FAILED');
    } finally { this.docksLoading = false; try { this.cd.detectChanges(); } catch {} }
  }

  // Refresh crane resources (physical resources of type crane)
  async refreshCranes() {
    this.cranesLoading = true;
    this.cranesError = null;
    try {
      const list = await this.physicalResourcesService.list();
      // pick resources whose type contains 'crane' (case-insensitive)
      this.craneOptions = (list || []).filter(r => (r.PhysicalResourceType || '').toLowerCase().includes('crane')).map(r => r.Description || r.PhysicalResourceId || '').filter(s => !!s);
    } catch (e: any) {
      console.error('Failed to load cranes', e);
      if (e && (e as any).status === 401) this.cranesError = this.t.translate('COMMON.NOT_AUTHORIZED');
      else this.cranesError = this.t.translate('COMMON.LOAD_FAILED');
    } finally { this.cranesLoading = false; try { this.cd.detectChanges(); } catch {} }
  }

  // Refresh staff (users) - updated to accept an optional physicalResourceId
  async refreshStaff(physicalResourceId?: string | null) {
    const physId = physicalResourceId ?? this.filterCrane ?? null;
    if (!physId) {
      this.staffOptions = [];
      try { this.cd.detectChanges(); } catch {}
      return;
    }
    this.staffLoading = true;
    this.staffError = null;
    try {
      const users = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(physId).pipe(catchError(err => { throw err; })));
      this.staffOptions = (users || []).map((u: any) => ({
        id: (u.staffMemberId ?? u.StaffMemberId ?? u.userId ?? u.id ?? ''),
        name: (u.staffMemberName ?? u.StaffMemberName ?? u.name ?? u.email ?? (u.staffMemberId ?? u.StaffMemberId ?? ''))
      }));
    } catch (e) {
      console.error('Failed to load staff', e);
      if (e && (e as any).status === 401) this.staffError = this.t.translate('COMMON.NOT_AUTHORIZED') || 'Not authorized';
      else this.staffError = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load staff';
    } finally { this.staffLoading = false; try { this.cd.detectChanges(); } catch {} }
  }

  // Called when date input changes
  onDateChange(val: string | null) {
    this.selectedDate = val;
    if (this.selectedDate) this.fetchVvnsForDate();
    this.saveFormState();
    try { this.cd.detectChanges(); } catch {}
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
      // Use translated notification instead of raw lastResult text
      const msg = this.t.translate('VESSEL_SCHEDULING.SELECT_DATE_FIRST') || this.t.translate('VESSEL_SCHEDULING.SELECT_DATE');
      this.lastResult = msg;
      this.notificationService.info(msg);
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
            // determine allowed operations from the VVN cargo manifest
            const allowsLoad = !!(vvn.cargoManifest && (vvn.cargoManifest as any).loading);
            const allowsUnload = !!(vvn.cargoManifest && (vvn.cargoManifest as any).unloading);
            this.schedules[key] = {
              vesselIMO: vvn.vesselIMO || key,
              requestedArrivalHour: null,
              latestDepartureHour: null,
              unloadHours: null,
              loadHours: null,
              configured: false,
              allowsLoad: allowsLoad,
              allowsUnload: allowsUnload
            } as any;
          }
        }
        this.vvnLoaded = true;
        this.lastResult = this.t.translate('VESSEL_SCHEDULING.VVNS_LOADED') || `Loaded ${this.vvnList.length} VVN(s)`;
        try { this.cd.detectChanges(); } catch {}
        // Notify user if not all loaded VVNs are configured yet (friendly, not UI)
        if (Array.isArray(this.vvnKeys) && this.vvnKeys.length > 0) {
          const configured = this.configuredCount;
          if (configured < this.vvnKeys.length) {
            this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.PLEASE_CONFIGURE'));
          }
        }
         // fetch approved docks for this date
         this.fetchApprovedDocksForDate(date);
      },
      error: (err: any) => {
        console.error(err);
        this.vvnLoaded = true;
        const msg = this.t.translate('ERRORS.FAILED_LOAD') || 'Error loading VVNs';
        this.lastResult = msg;
        this.notificationService.error(msg);
        try { this.cd.detectChanges(); } catch {}
      }
    });
  }

  // Fetch docks approved for the submission date (grouped)
  async fetchApprovedDocksForDate(dateDdMmYyyy: string) {
    this.approvedDocksLoading = true;
    this.approvedDocksError = null;
    this.approvedDocksOptions = [];
    // NOTE: Do not clear selectedApprovedDock here — user selections should persist unless they click Clear All
    try {
      const resp: any = await firstValueFrom(this.vvnService.getApprovedBySubmissionDateRangeGroupedByDock(dateDdMmYyyy, dateDdMmYyyy));
      if (Array.isArray(resp)) {
        this.approvedDocksOptions = resp.map((g: any) => ({ id: g.dockId ?? g.dock ?? g.dockID ?? '', name: g.dockName ?? g.dockLabel ?? (g.dockId ?? g.dock ?? '') }));
      }
      // If we have a saved filterDock and it's present in the newly fetched options, ensure the UI selection reflects it
      if (this.filterDock && this.approvedDocksOptions.find(o => o.id === this.filterDock)) {
        this.selectedApprovedDock = this.filterDock;
      }
    } catch (e) {
      console.error('Failed fetching approved docks', e);
      this.approvedDocksError = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load approved docks';
    } finally {
      this.approvedDocksLoading = false;
      try { this.cd.detectChanges(); } catch {}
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
      this.filterCrane = null;
      this.staffOptions = [];
    }
    if (dockId) {
      this.dockCranesLoading = true;
      this.dockCranesError = null;
      try {
        // PhysicalResourcesService.getCranesByAssignedDock returns a Promise, await it directly
        const list: any = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
        this.dockCranesOptions = (list || []).map((r: any) => ({ id: r.PhysicalResourceId ?? r.PhysicalResourceId ?? '', desc: r.Description ?? r.PhysicalResourceId ?? '' })).filter((x: any) => !!x.id);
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
      this.staffOptions = [];
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // When a crane is selected, load staff
  async onCraneSelected(craneId: string | null) {
    this.filterCrane = craneId;
    this.onFiltersChange();
    this.staffOptions = [];
    if (craneId) {
      this.staffLoading = true;
      this.staffError = null;
      try {
        const users: any = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(craneId).pipe(catchError(err => { throw err; })));
        this.staffOptions = (users || []).map((u: any) => ({ id: (u.staffMemberId ?? u.StaffMemberId ?? u.userId ?? u.id ?? ''), name: (u.staffMemberName ?? u.StaffMemberName ?? u.name ?? u.email ?? (u.staffMemberId ?? u.StaffMemberId ?? '')) }));
      } catch (e: any) {
        console.error('Failed to load staff for physical resource', e);
        if (e && (e as any).status === 401) this.staffError = this.t.translate('COMMON.NOT_AUTHORIZED') || 'Not authorized';
        else this.staffError = this.t.translate('COMMON.LOAD_FAILED') || 'Failed to load staff';
      } finally {
        this.staffLoading = false;
        try { this.cd.detectChanges(); } catch {}
      }
    } else {
      this.staffOptions = [];
      try { this.cd.detectChanges(); } catch {}
    }
  }

  // Run scheduling (greedy)
  async runScheduling() {
    if (!this.selectedDate) {
      const msg = this.t.translate('VESSEL_SCHEDULING.SELECT_DATE_FIRST') || this.t.translate('VESSEL_SCHEDULING.SELECT_DATE');
      this.lastResult = msg;
      this.notificationService.info(msg);
      return;
    }

    // Ensure all VVNs are configured before running
    if (Array.isArray(this.vvnKeys) && this.vvnKeys.length > 0) {
      if (this.configuredCount < this.vvnKeys.length) {
        const msg = this.t.translate('VESSEL_SCHEDULING.PLEASE_CONFIGURE');
        this.notificationService.info(msg);
        return; // abort run
      }
    }

     // NOTE: do not clear persisted output/table here - keep previous results visible until user clears them
     const items = this.vvnKeys.map((k: string) => {
       const s = this.schedules[k];
       return {
         vesselIMO: s?.vesselIMO ?? k,
         requestedArrivalHour: (s && s.requestedArrivalHour != null) ? Number(s.requestedArrivalHour) : null,
         latestDepartureHour: (s && s.latestDepartureHour != null) ? Number(s.latestDepartureHour) : null,
         unloadHours: (s && s.unloadHours != null) ? Number(s.unloadHours) : null,
         loadHours: (s && s.loadHours != null) ? Number(s.loadHours) : null,
         preferredDockId: this.filterDock || null
       };
     });

    if (items.length === 0) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_VESSELS_CONFIGURED'));
      return;
    }

    this.runAttempted = true;
    if (this.hasLocalStorage()) localStorage.setItem(this.jobKey, JSON.stringify({ startedAt: new Date().toISOString(), status: 'running' }));
    this.inProgress = true;

    const longTimer = window.setTimeout(() => {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.TAKE_LONGER'));
    }, this.longRequestMs || 3000);

    try {
      const schedulesPayload: any[] = [];
      for (let idx = 0; idx < items.length; idx++) {
        const i = items[idx];
        schedulesPayload.push({
          vesselImo: i.vesselIMO,
          unloadHours: i.unloadHours ?? null,
          loadHours: i.loadHours ?? null,
          assignedDockId: this.filterDock ?? i.preferredDockId ?? null,
          assignedStaffIds: (this.filterStaff && this.filterStaff.length > 0) ? this.filterStaff : [],
          assignedCraneIds: (this.filterCrane ? [this.filterCrane] : []),
          expectedArrivalHour: i.requestedArrivalHour ?? null,
          actualArrivalHour: i.requestedArrivalHour ?? null,
          expectedDepartureHour: i.latestDepartureHour ?? null,
          actualDepartureHour: i.latestDepartureHour ?? null,
          // 'delay' is not present on the temporary item; send 0 as fallback
          delayHours: 0,
          sequenceOrder: idx
        });
      }

      const obs = this.dockingService.run(schedulesPayload, this.filterDock, this.filterStaff, this.filterCrane ? [this.filterCrane] : []).pipe(
        rxTimeout(120000),
        catchError((err: any) => {
          const reason = err && err.message ? err.message : null;
          return of({ error: true, reason });
        })
      );
      const runResp: any = await firstValueFrom(obs);

      window.clearTimeout(longTimer);

      if (runResp && runResp.error) {
        const reason = runResp.reason || '';
        const base = this.t.translate('VESSEL_SCHEDULING.SCHEDULING_FAILED') || 'Failed to run fast scheduling.';
        const msg = reason ? `${base}: ${reason}` : base;
        this.lastResult = msg;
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
          const respText = JSON.stringify(resp, null, 2);
          this.lastResult = `Scheduling finished but no sequenceTriplets found in response. Full response:\n${respText}`;
          this.saveOutput(this.lastResult);
          this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_SCHEDULE_DATA') || 'Scheduling finished but no schedule data returned. Check output.');
          this.scheduleTable = [];
          this.totalDelay = this.extractTotalDelay(resp);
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

            const rowCrane = (scheduleSrc?.assignedCraneIds && scheduleSrc.assignedCraneIds.length > 0) ? String(scheduleSrc.assignedCraneIds[0]) : (this.filterCrane || null);
            const rowDock = scheduleSrc?.assignedDockId ?? this.filterDock ?? null;
            const rowStaff = (scheduleSrc?.assignedStaffIds && scheduleSrc.assignedStaffIds.length > 0) ? scheduleSrc.assignedStaffIds.join(', ') : ((this.filterStaff && this.filterStaff.length > 0) ? this.filterStaff.join(', ') : null);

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
          this.scheduleTable = table;

          this.totalDelay = this.extractTotalDelay(resp);

          const resultText = `Scheduling finished for date=${this.selectedDate}.\nResult:\n${JSON.stringify(resp, null, 2)}`;
          this.saveOutput(resultText);
          this.saveFormState();
          try { this.cd.detectChanges(); } catch {}
          this.notificationService.success(`${this.t.translate('VESSEL_SCHEDULING.RUN_SCHEDULING') || 'Run scheduling'} — ${this.t.translate('VESSEL_SCHEDULING.SCHEDULING_COMPLETED')}`);
        }
      }
    } catch (ex: any) {
      window.clearTimeout(longTimer);
      console.error(ex);
      const msg = `${this.t.translate('VESSEL_SCHEDULING.SCHEDULING_ERROR')}: ${ex?.message || ex}`;
      this.lastResult = msg;
      this.notificationService.error(msg);
      this.saveOutput(msg);
    } finally {
      if (this.hasLocalStorage()) localStorage.removeItem(this.jobKey);
      this.inProgress = false;
    }
  }

  // Run bruteforce scheduling
  async runSchedulingBruteforce() {
    if (!this.selectedDate) {
      this.lastResult = 'Select a date first';
      return;
    }

    // Ensure all VVNs are configured before running brute-force
    if (Array.isArray(this.vvnKeys) && this.vvnKeys.length > 0) {
      if (this.configuredCount < this.vvnKeys.length) {
        const msg = this.t.translate('VESSEL_SCHEDULING.PLEASE_CONFIGURE') || `${this.configuredCount} / ${this.vvnKeys.length} configured. Please configure remaining vessels.`;
        this.notificationService.info(msg);
        return; // abort run
      }
    }

     // do not clear persisted output/table here - keep previous results visible until user clears them
     const items = this.vvnKeys.map((k: string) => {
       const s = this.schedules[k];
       return {
         vesselIMO: s?.vesselIMO ?? k,
         requestedArrivalHour: (s && s.requestedArrivalHour != null) ? Number(s.requestedArrivalHour) : null,
         latestDepartureHour: (s && s.latestDepartureHour != null) ? Number(s.latestDepartureHour) : null,
         unloadHours: (s && s.unloadHours != null) ? Number(s.unloadHours) : null,
         loadHours: (s && s.loadHours != null) ? Number(s.loadHours) : null,
         preferredDockId: this.filterDock || null
       };
     });

    if (items.length === 0) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_VESSELS_TO_COMPUTE') || 'No vessels to send to compute');
      return;
    }

    this.clearOutput();
    if (this.hasLocalStorage()) localStorage.setItem(this.jobKey, JSON.stringify({ startedAt: new Date().toISOString(), status: 'running' }));
    this.inProgress = true;

    const longTimer = window.setTimeout(() => {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_TAKE_LONGER') || 'Brute-force scheduling is taking longer than expected.');
    }, this.longRequestMs || 3000);

    try {
      const schedulesPayload: any[] = [];
      for (let idx = 0; idx < items.length; idx++) {
        const i = items[idx];
        schedulesPayload.push({
          vesselImo: i.vesselIMO,
          unloadHours: i.unloadHours ?? null,
          loadHours: i.loadHours ?? null,
          assignedDockId: this.filterDock ?? i.preferredDockId ?? null,
          assignedStaffIds: (this.filterStaff && this.filterStaff.length > 0) ? this.filterStaff : [],
          assignedCraneIds: (this.filterCrane ? [this.filterCrane] : []),
          expectedArrivalHour: i.requestedArrivalHour ?? null,
          actualArrivalHour: i.requestedArrivalHour ?? null,
          expectedDepartureHour: i.latestDepartureHour ?? null,
          actualDepartureHour: i.latestDepartureHour ?? null,
          // 'delay' is not present on the temporary item; send 0 as fallback
          delayHours: 0,
          sequenceOrder: idx
        });
      }

      // include original HTTP status in the error object so we can show user-friendly messages
      const obs2 = this.dockingService.runBruteforce(schedulesPayload, this.filterDock, this.filterStaff, this.filterCrane ? [this.filterCrane] : []).pipe(
        rxTimeout(120000),
        catchError((err: any) => {
          const reason = err && err.message ? err.message : (err && err.error ? JSON.stringify(err.error) : 'Run failed');
          const status = err && (err.status || err.statusCode) ? (err.status || err.statusCode) : null;
          return of({ error: true, reason, status });
        })
      );
      const response: any = await firstValueFrom(obs2);

      window.clearTimeout(longTimer);
      if (response && response.error) {
        // If server returned 400 Bad Request, show a friendly notification instead of raw HTTP dump
        const status = response.status ?? null;
        if (status === 400) {
          const friendly = this.t.translate('PLEASE_CONFIGURE');
          this.lastResult = friendly;
          this.notificationService.info(friendly);
          this.saveOutput(friendly);
        } else {
          const reason = response.reason || '';
          const msg = this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_FAILED') + (reason ? (': ' + reason) : '');
          this.lastResult = msg;
          this.notificationService.error(msg);
          this.saveOutput(msg);
        }
      } else {
        const resp: any = response;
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
          const respText = JSON.stringify(resp, null, 2);
          this.lastResult = `Bruteforce scheduling finished but no sequenceTriplets found in response. Full response:\n${respText}`;
          this.saveOutput(this.lastResult);
          this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_SCHEDULE_DATA') || 'Bruteforce scheduling finished but no schedule data returned. Check output.');
          this.scheduleTable = [];
          this.totalDelay = this.extractTotalDelay(resp);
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

            const rowCrane = (scheduleSrc?.assignedCraneIds && scheduleSrc.assignedCraneIds.length > 0) ? String(scheduleSrc.assignedCraneIds[0]) : (this.filterCrane || null);
            const rowDock = scheduleSrc?.assignedDockId ?? this.filterDock ?? null;
            const rowStaff = (scheduleSrc?.assignedStaffIds && scheduleSrc.assignedStaffIds.length > 0) ? scheduleSrc.assignedStaffIds.join(', ') : ((this.filterStaff && this.filterStaff.length > 0) ? this.filterStaff.join(', ') : null);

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
          this.scheduleTable = table;

          this.totalDelay = this.extractTotalDelay(resp);

          const resultText = `Bruteforce scheduling finished for date=${this.selectedDate}.\nResult:\n${JSON.stringify(resp, null, 2)}`;
          this.saveOutput(resultText);
          this.saveFormState();
          try { this.cd.detectChanges(); } catch {}
          this.notificationService.success(`${this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_COMPLETED')}`);
        }
      }
    } catch (ex: any) {
      window.clearTimeout(longTimer);
      console.error(ex);
      // Friendly handling for HTTP 400 thrown as exception
      if (ex && (ex.status === 400 || ex.statusCode === 400)) {
        const friendly = this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_BAD_REQUEST') || 'Invalid request when running optimal scheduling. Please ensure all vessels are configured and resources (dock, crane, staff) are correctly selected.';
        this.lastResult = friendly;
        this.notificationService.info(friendly);
        this.saveOutput(friendly);
      } else {
        const msg = `${this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_FAILED')}: ${ex?.message || ex}`;
        this.lastResult = msg;
        this.notificationService.error(msg);
        this.saveOutput(msg);
      }
     } finally {
       if (this.hasLocalStorage()) localStorage.removeItem(this.jobKey);
       this.inProgress = false;
     }
  }

  // Helper to convert a value to number or null (preserve 0)
  private toNumberOrNull(v: any): number | null {
    if (v === null || typeof v === 'undefined') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  // Extract sequenceTriplets from various possible response shapes
  private extractSequence(resp: any): any[] {
    if (resp && Array.isArray(resp.sequenceTriplets)) return resp.sequenceTriplets;
    if (resp && Array.isArray(resp.Triplets)) return resp.Triplets;
    if (resp && Array.isArray(resp.triplets)) return resp.triplets;
    return [];
  }

  // Extract total delay from response (fallback to sum of individual delays if present)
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

  // Staff helpers (multi-select)
  public isStaffSelected(id: string) { return this.filterStaff && this.filterStaff.indexOf(id) >= 0; }
  public toggleStaff(id: string, _ev?: any) {
    if (!this.filterStaff) this.filterStaff = [];
    const idx = this.filterStaff.indexOf(id);
    if (idx >= 0) this.filterStaff.splice(idx, 1);
    else this.filterStaff.push(id);
    // persist
    this.onFiltersChange();
    try { this.cd.detectChanges(); } catch {}
  }

  // Open per-IMO configuration modal
  public openConfigModal(key: string) {
    const existing = this.schedules[key] || { vesselIMO: key, requestedArrivalHour: null, latestDepartureHour: null, unloadHours: null, loadHours: null } as any;
    this.editedSchedule = { ...existing };
    // determine modal-permitted fields: for new entries allow both, otherwise use the schedule's allows flags
    if (key.startsWith('new-')) {
      (this as any).modalAllowsLoad = true;
      (this as any).modalAllowsUnload = true;
    } else {
      (this as any).modalAllowsLoad = !!existing.allowsLoad;
      (this as any).modalAllowsUnload = !!existing.allowsUnload;
    }
    // If a field is not allowed, ensure it's set to 0 so the backend receives 0 and the input appears shaded/disabled
    if (!(this as any).modalAllowsUnload) {
      this.editedSchedule.unloadHours = 0;
    }
    if (!(this as any).modalAllowsLoad) {
      this.editedSchedule.loadHours = 0;
    }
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
  public isScheduleComplete(s: { vesselIMO: string; requestedArrivalHour: number | null; latestDepartureHour: number | null; unloadHours: number | null; loadHours: number | null; configured?: boolean; allowsLoad?: boolean; allowsUnload?: boolean } | undefined): boolean {
    if (!s) return false;
    // if configured flag is present and true, trust it
    if (s.configured) return true;
    const needsUnload = (typeof s.allowsUnload === 'undefined') ? true : s.allowsUnload;
    const needsLoad = (typeof s.allowsLoad === 'undefined') ? true : s.allowsLoad;
    return (
      s.requestedArrivalHour != null &&
      s.latestDepartureHour != null &&
      (!needsUnload || s.unloadHours != null) &&
      (!needsLoad || s.loadHours != null)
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
      this.lastResult = 'Please provide vessel IMO for the new schedule.';
      try { this.cd.detectChanges(); } catch {}
      return;
    }

    // determine required fields depending on allowed operations
    const needsUnload = ((isNew) ? true : (this.schedules[tempKey]?.allowsUnload ?? true));
    const needsLoad = ((isNew) ? true : (this.schedules[tempKey]?.allowsLoad ?? true));

    // simple validation: ensure all required fields present (without dock)
    const valid = (this.editedSchedule.requestedArrivalHour != null) &&
      (this.editedSchedule.latestDepartureHour != null) &&
      (!needsUnload || this.editedSchedule.unloadHours != null) &&
      (!needsLoad || this.editedSchedule.loadHours != null);

    if (!valid) {
      this.lastResult = 'Please fill all fields before saving.';
      try { this.cd.detectChanges(); } catch {}
      return; // do not close modal
    }

    const finalKey = isNew ? this.editedSchedule.vesselIMO!.trim() : tempKey;

    // If new, avoid duplicate
    if (isNew && this.vvnKeys.includes(finalKey)) {
      this.lastResult = `Schedule for '${finalKey}' already exists.`;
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
      configured: true,
      // preserve allows flags for existing entries; for new entries allow both
      allowsLoad: isNew ? true : (this.schedules[tempKey]?.allowsLoad ?? true),
      allowsUnload: isNew ? true : (this.schedules[tempKey]?.allowsUnload ?? true)
    } as any;

    // if new, add to keys list
    if (isNew) {
      this.vvnKeys.push(finalKey);
    }

    this.lastResult = `Configured schedule for ${finalKey}`;
    this.closeConfigModal();
    this.saveFormState();
    try { this.cd.detectChanges(); } catch {}
  }

  // Clear legacy/local storage keys once (per-component) to avoid sharing tables between components.
  // This removes any currently stored data (user accepted losing it now); it sets a marker so cleanup
  // runs only once and future saved data remains untouched.
  private clearLegacyStorageIfNeeded() {
    if (!this.hasLocalStorage()) return;
    const marker = this.formStateKey + '.initDone';
    try {
      if (localStorage.getItem(marker)) return;
      const legacyKeys = [
        'vesselSchedulingFormState', 'vesselSchedulingFormState.table',
        'vesselSchedulingOutput', 'vesselSchedulingJob',
        'vesselSchedulingFormState.single', 'vesselSchedulingFormState.multicrane',
        'vesselSchedulingOutput.single', 'vesselSchedulingJob.single',
        'vesselSchedulingOutput.multicrane', 'vesselSchedulingJob.multicrane'
      ];
      legacyKeys.push(this.formStateKey, this.formStateKey + '.table', this.storageKey, this.jobKey);
      for (const k of legacyKeys) {
        try { localStorage.removeItem(k); } catch { }
      }
      try { localStorage.setItem(marker, '1'); } catch {}
    } catch {
      // ignore
    }
  }

}

