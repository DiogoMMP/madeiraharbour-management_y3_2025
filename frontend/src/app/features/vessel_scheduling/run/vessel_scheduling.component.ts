import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../../vessel_visit_notification/data/vessel_visit_notifications.model';
import {TranslationService} from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { firstValueFrom, timeout as rxTimeout, catchError, of } from 'rxjs';


@Component({
  selector: 'app-vessel-scheduling',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './vessel_scheduling.component.html',
  styleUrls: ['./vessel_scheduling.component.css'],
  host: { class: 'page-vessel-scheduling' }
})
export class VesselSchedulingComponent implements OnInit {
  // translation helper used in template
  private tService = inject(TranslationService);
  t = this.tService;

  // VVN service
  private vvnService: VesselVisitNotificationsService = inject(VesselVisitNotificationsService);

  // inject new services
  private notificationService = inject(NotificationService);
  private dockingService = inject(VesselSchedulingService);
  // change detector to force update before showing blocking notifications
  private cd = inject(ChangeDetectorRef);

  // UI state
  selectedDate: string | null = null; // YYYY-MM-DD
  vvnList: VesselVisitNotificationDTO[] = [];
  lastResult: string | null = null;

  // Filters to be sent with run
  filterCrane: string | null = null;
  filterDock: string | null = null;
  filterStaff: string | null = null;

  // Per-IMO scheduling form model (removed preferredDockId - dock is global filter)
  schedules: { [imo: string]: {
    vesselIMO: string;
    requestedArrivalHour: number | null;
    latestDepartureHour: number | null;
    unloadHours: number | null;
    loadHours: number | null;
    configured?: boolean;
  }} = {};

  // editedSchedule type no longer has preferredDockId
  editedSchedule: { vesselIMO?: string; requestedArrivalHour?: number | null; latestDepartureHour?: number | null; unloadHours?: number | null; loadHours?: number | null } = {};

  // Modal state
  showConfigModalFor: string | null = null; // IMO currently being configured

  // Modal validation state
  modalSubmitted = false;

  // Keys aligned with vvnList to ensure uniqueness (use IMO if present, otherwise VVN id or index)
  vvnKeys: string[] = [];

  // persistent output storage keys
  private readonly storageKey = 'vesselSchedulingOutput';
  private readonly jobKey = 'vesselSchedulingJob';
  private readonly formStateKey = 'vesselSchedulingFormState';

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

  ngOnInit(): void {
    this.loadStoredOutput();
    this.loadFormState();

    // If a date was present in stored form state, refresh VVNs
    if (this.selectedDate) {
      this.fetchVvnsForDate();
    }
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
    this.clearOutput();
    this.clearFormState();
  }

  // We rely on the in-app NotificationService for user notifications (toasts) provided in the project.

  // Fetch VVNs for the chosen date using the existing service
  fetchVvnsForDate() {
    if (!this.selectedDate) {
      this.lastResult = 'Select a date first';
      return;
    }

    this.vvnLoaded = false;

    // Send date in DD/MM/YYYY format (as seen on Swagger) and use same value for start and end
    // to request VVNs for that day while keeping backend unchanged (it still expects start/end query params).
    const parts = this.selectedDate.split('-'); // selectedDate is YYYY-MM-DD
    let date = this.selectedDate;
    if (parts.length === 3) {
      const [year, month, day] = parts;
      date = `${day}/${month}/${year}`; // dd/MM/yyyy
    }

    this.vvnService.getBySubmissionDateRange(date, date).subscribe({
      next: (vvns: VesselVisitNotificationDTO[]) => {
        this.vvnList = vvns || [];
        this.vvnKeys = [];

        // initialize schedule objects for each VVN using a unique key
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
        this.lastResult = `Loaded ${this.vvnList.length} VVN(s)`;
      },
      error: (err: any) => {
        console.error(err);
        this.vvnLoaded = true;
        this.lastResult = 'Error loading VVNs';
      }
    });
  }

  openConfigModal(key: string) {
    const existing = this.schedules[key] || { vesselIMO: key, requestedArrivalHour: null, latestDepartureHour: null, unloadHours: null, loadHours: null };
    this.editedSchedule = { ...existing };
    this.showConfigModalFor = key;
    this.modalSubmitted = false;
  }

  closeConfigModal() {
    this.showConfigModalFor = null;
    this.editedSchedule = {};
  }

  // Helper that checks if a schedule object is fully configured (no dock here)
  isScheduleComplete(s: { vesselIMO: string; requestedArrivalHour: number | null; latestDepartureHour: number | null; unloadHours: number | null; loadHours: number | null; configured?: boolean } | undefined): boolean {
    if (!s) return false;
    return (
      s.requestedArrivalHour != null &&
      s.latestDepartureHour != null &&
      s.unloadHours != null &&
      s.loadHours != null
    );
  }

  // Save from modal updated: remove preferredDockId handling
  saveConfigFromModal() {
    if (!this.showConfigModalFor) return;
    this.modalSubmitted = true;
    const tempKey = this.showConfigModalFor;

    // if adding new, ensure vesselIMO provided
    const isNew = tempKey.startsWith('new-');
    if (isNew && (!this.editedSchedule.vesselIMO || this.editedSchedule.vesselIMO.trim().length === 0)) {
      this.lastResult = 'Please provide vessel IMO for the new schedule.';
      return;
    }

    // simple validation: ensure all fields present (without dock)
    const valid = (this.editedSchedule.requestedArrivalHour != null) &&
      (this.editedSchedule.latestDepartureHour != null) &&
      (this.editedSchedule.unloadHours != null) &&
      (this.editedSchedule.loadHours != null);

    if (!valid) {
      this.lastResult = 'Please fill all fields before saving.';
      return; // do not close modal
    }

    const finalKey = isNew ? this.editedSchedule.vesselIMO!.trim() : tempKey;

    // If new, avoid duplicate
    if (isNew && this.vvnKeys.includes(finalKey)) {
      this.lastResult = `Schedule for '${finalKey}' already exists.`;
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

    this.lastResult = `Configured schedule for ${finalKey}`;
    this.closeConfigModal();
    this.saveFormState();
  }

  // Run scheduling: assemble payload with filters and schedules and send to controller
  async runScheduling() {
    if (!this.selectedDate) {
      this.lastResult = 'Select a date first';
      return;
    }

    // Clear previous output immediately
    this.clearOutput();

    // Build per-vessel payloads
    const items = this.vvnKeys.map((k: string) => {
      const s = this.schedules[k];
      return {
        vesselIMO: s?.vesselIMO ?? k,
        requestedArrivalHour: s?.requestedArrivalHour ?? 0,
        latestDepartureHour: s?.latestDepartureHour ?? 0,
        unloadHours: s?.unloadHours ?? 0,
        loadHours: s?.loadHours ?? 0,
        preferredDockId: this.filterDock || null
      };
    });

    if (items.length === 0) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_VESSELS_TO_COMPUTE') || 'No vessels to send to compute');
      return;
    }

    // mark that a run was attempted so NO_RESULTS will show if empty
    this.runAttempted = true;
    // persist job marker
    const job = { startedAt: new Date().toISOString(), status: 'running' };
    if (this.hasLocalStorage()) localStorage.setItem(this.jobKey, JSON.stringify(job));
    this.inProgress = true;

    // start a timer to notify the user if request takes long
    const longTimer = window.setTimeout(() => {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.SCHEDULING_TAKING_LONG') || 'Scheduling is taking longer than expected. You will be notified when it finishes.');
    }, this.longRequestMs);

    try {
      // Call compute for each vessel (sequentially to avoid overwhelming backend)
      for (const it of items) {
        try {
          await firstValueFrom(this.dockingService.compute(it).pipe(
            rxTimeout(120000),
            catchError(err => of({ error: true, reason: err?.message || 'Compute failed' }))
          ));
          // result intentionally not stored individually; backend aggregates facts server-side
        } catch (err) {
          // log failure and continue
          console.warn('Compute failed for', it.vesselIMO, err);
        }
      }

      // After all computes, call the run endpoint to get the consolidated schedule
      const runResp = await firstValueFrom(this.dockingService.run().pipe(
        rxTimeout(120000),
        catchError(err => of({ error: true, reason: err?.message || 'Run failed' }))
      ));

      window.clearTimeout(longTimer);

      if (runResp && (runResp as any).error) {
        const reason = (runResp as any).reason || '';
        const msg = this.t.translate('VESSEL_SCHEDULING.SCHEDULING_RUN_FAILED') + (reason ? (': ' + reason) : '');
        this.lastResult = msg;
        this.notificationService.error(msg);
        this.saveOutput(msg);
      } else {
        const resp: any = runResp;

        const seq = this.extractSequence(resp);
        // Extract schedules list (input DTOs) returned by backend if present
        const schedulesArr = resp.schedules || resp.Schedules || resp.SchedulesList || resp.SchedulesArr || resp.SCHEDULES || null;
        const schedulesMap = new Map<string, any>();
        if (Array.isArray(schedulesArr)) {
          for (const s of schedulesArr) {
            const key = (s.vesselIMO ?? s.vesselImo ?? s.VesselIMO ?? s.VesselImo ?? '').toString();
            if (key) schedulesMap.set(key.toLowerCase(), s);
          }
        }

        if (!seq || !Array.isArray(seq) || seq.length === 0) {
          const respText = JSON.stringify(resp, null, 2);
          this.lastResult = `Scheduling finished but no sequenceTriplets found in response. Full response:\n${respText}`;
          this.saveOutput(this.lastResult);
          this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_SCHEDULE_DATA') || 'Scheduling finished but no schedule data returned. Check output.');
          this.scheduleTable = [];
          this.totalDelay = this.extractTotalDelay(resp);
        } else {
          this.scheduleTable = seq.map((it: any) => {
            const vesselIMO = (it.vesselImo ?? it.vesselIMO ?? it.VesselImo ?? it.VesselIMO ?? '').toString();
            let scheduleSrc = schedulesMap.get(vesselIMO.toLowerCase());
            // fallback: linear search if not found (tolerate different casing/formatting)
            if (!scheduleSrc && Array.isArray(schedulesArr)) {
              scheduleSrc = schedulesArr.find((s: any) => {
                const sKey = (s.vesselIMO ?? s.vesselImo ?? s.VesselIMO ?? s.VesselImo ?? '').toString();
                return sKey && sKey.toString().trim().toLowerCase() === vesselIMO.toString().trim().toLowerCase();
              });
            }

            const requestedArrival = scheduleSrc?.requestedArrivalHour ?? scheduleSrc?.requestedArrival ?? scheduleSrc?.RequestedArrivalHour ?? null;
            const latestDeparture = scheduleSrc?.latestDepartureHour ?? scheduleSrc?.latestDeparture ?? scheduleSrc?.LatestDepartureHour ?? null;

            const inUnload = (typeof it.inUnload !== 'undefined') ? it.inUnload : (it.InUnload ?? it.in_unload ?? null);
            // estimatedDeparture may be present on triplet or inferred from schedule/EndLoad
            const estimatedDeparture = (typeof it.estimatedDeparture !== 'undefined') ? it.estimatedDeparture : (it.EstimatedDeparture ?? it.estimated_departure ?? it.endLoad ?? it.EndLoad ?? scheduleSrc?.latestDepartureHour ?? scheduleSrc?.latestDeparture ?? null);

            // Coerce to numbers where possible
            const raNum = (requestedArrival !== null && requestedArrival !== undefined) ? Number(requestedArrival) : null;
            const ldNum = (latestDeparture !== null && latestDeparture !== undefined) ? Number(latestDeparture) : null;
            const actualNum = (inUnload !== null && inUnload !== undefined) ? Number(inUnload) : (raNum);
            const estNum = (estimatedDeparture !== null && estimatedDeparture !== undefined) ? Number(estimatedDeparture) : (ldNum);
            const unloadNum = this.toNumberOrNull(it.unloadHours ?? it.unload_hours ?? it.UnloadHours ?? scheduleSrc?.unloadHours ?? scheduleSrc?.UnloadHours ?? null);
            const loadNum = this.toNumberOrNull(it.loadHours ?? it.load_hours ?? it.LoadHours ?? scheduleSrc?.loadHours ?? scheduleSrc?.LoadHours ?? null);

            return {
              vesselIMO: vesselIMO,
              requestedArrivalHour: raNum,
              latestDepartureHour: ldNum,
              actualArrivalHour: actualNum,
              estimatedDepartureHour: estNum,
              unloadHours: unloadNum,
              loadHours: loadNum,
              delay: this.toNumberOrNull(it.delay ?? it.delayInMinutes ?? it.delay_in_minutes ?? it.delayInMinutesTotal ?? null),
              crane: this.filterCrane || null,
              dock: this.filterDock || null,
              staff: this.filterStaff || null
            };
          });

           this.totalDelay = this.extractTotalDelay(resp);

           const resultText = `Scheduling finished for date=${this.selectedDate}.\nResult:\n${JSON.stringify(resp, null, 2)}`;
           this.saveOutput(resultText);
           this.saveFormState();
           // ensure UI updates (table shown) before showing a potentially blocking notification
           try { this.cd.detectChanges(); } catch {}
           const runLabel = this.t.translate('VESSEL_SCHEDULING.RUN_SCHEDULING') || 'Run scheduling';
           this.notificationService.success(`${runLabel} — ${this.t.translate('VESSEL_SCHEDULING.SCHEDULING_FINISHED')}`);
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

  // Run brute-force scheduling endpoint
  async runSchedulingBruteforce() {
    this.runAttempted = true;
    // Build per-vessel payloads
    const items = this.vvnKeys.map((k: string) => {
      const s = this.schedules[k];
      return {
        vesselIMO: s?.vesselIMO ?? k,
        requestedArrivalHour: s?.requestedArrivalHour ?? 0,
        latestDepartureHour: s?.latestDepartureHour ?? 0,
        unloadHours: s?.unloadHours ?? 0,
        loadHours: s?.loadHours ?? 0,
        preferredDockId: this.filterDock || null
      };
    });

    if (items.length === 0) {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_VESSELS_TO_COMPUTE') || 'No vessels to send to compute');
      return;
    }

    // Clear previous output immediately
    this.clearOutput();
    const job = { startedAt: new Date().toISOString(), status: 'running' };
    if (this.hasLocalStorage()) localStorage.setItem(this.jobKey, JSON.stringify(job));
    this.inProgress = true;

    const longTimer = window.setTimeout(() => {
      this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_TAKING_LONG') || 'Brute-force scheduling is taking longer than expected.');
    }, this.longRequestMs);

    try {
      // send compute for each vessel
      for (const it of items) {
        try {
          await firstValueFrom(this.dockingService.compute(it).pipe(
            rxTimeout(120000),
            catchError(err => of({ error: true, reason: err?.message || 'Compute failed' }))
          ));
        } catch (e) {
          // ignore single failures but log
          console.warn('Compute failed for', it.vesselIMO, e);
        }
      }

      // then call bruteforce run
      const response = await firstValueFrom(this.dockingService.runBruteforce().pipe(
        rxTimeout(120000),
        catchError(err => of({ error: true, reason: err?.message || 'Run failed' }))
      ));

      window.clearTimeout(longTimer);
      if (response && (response as any).error) {
        const reason = (response as any).reason || '';
        const msg = this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_RUN_FAILED') + (reason ? (': ' + reason) : '');
        this.lastResult = msg;
        this.notificationService.error(msg);
        this.saveOutput(msg);
      } else {
        const resp: any = response;
        const seq = this.extractSequence(resp);
        // Build schedules map for bruteforce response as well
        const schedulesArr = resp.schedules || resp.Schedules || resp.SchedulesList || resp.SchedulesArr || resp.SCHEDULES || null;
        const schedulesMap = new Map<string, any>();
        if (Array.isArray(schedulesArr)) {
          for (const s of schedulesArr) {
            const key = (s.vesselIMO ?? s.vesselImo ?? s.VesselIMO ?? s.VesselImo ?? '').toString();
            if (key) schedulesMap.set(key.toLowerCase(), s);
          }
        }

        if (!seq || !Array.isArray(seq) || seq.length === 0) {
          const respText = JSON.stringify(resp, null, 2);
          this.lastResult = `Bruteforce scheduling finished but no sequenceTriplets found in response. Full response:\n${respText}`;
          this.saveOutput(this.lastResult);
          this.notificationService.info(this.t.translate('VESSEL_SCHEDULING.NO_SCHEDULE_DATA') || 'Bruteforce scheduling finished but no schedule data returned. Check output.');
          this.scheduleTable = [];
          this.totalDelay = this.extractTotalDelay(resp);
        } else {
          this.scheduleTable = seq.map((it: any) => {
            const vesselIMO = (it.vesselImo ?? it.vesselIMO ?? it.VesselImo ?? it.VesselIMO ?? '').toString();
            let scheduleSrc = schedulesMap.get(vesselIMO.toLowerCase());
            // fallback: linear search if not found (tolerate different casing/formatting)
            if (!scheduleSrc && Array.isArray(schedulesArr)) {
              scheduleSrc = schedulesArr.find((s: any) => {
                const sKey = (s.vesselIMO ?? s.vesselImo ?? s.VesselIMO ?? s.VesselImo ?? '').toString();
                return sKey && sKey.toString().trim().toLowerCase() === vesselIMO.toString().trim().toLowerCase();
              });
            }

            const requestedArrival = scheduleSrc?.requestedArrivalHour ?? scheduleSrc?.requestedArrival ?? scheduleSrc?.RequestedArrivalHour ?? null;
            const latestDeparture = scheduleSrc?.latestDepartureHour ?? scheduleSrc?.latestDeparture ?? scheduleSrc?.LatestDepartureHour ?? null;

            const inUnload = (typeof it.inUnload !== 'undefined') ? it.inUnload : (it.InUnload ?? it.in_unload ?? null);
            // estimatedDeparture may be present on triplet or inferred from schedule/EndLoad
            const estimatedDeparture = (typeof it.estimatedDeparture !== 'undefined') ? it.estimatedDeparture : (it.EstimatedDeparture ?? it.estimated_departure ?? it.endLoad ?? it.EndLoad ?? scheduleSrc?.latestDepartureHour ?? scheduleSrc?.latestDeparture ?? null);

            // Coerce to numbers where possible
            const raNum = (requestedArrival !== null && requestedArrival !== undefined) ? Number(requestedArrival) : null;
            const ldNum = (latestDeparture !== null && latestDeparture !== undefined) ? Number(latestDeparture) : null;
            const actualNum = (inUnload !== null && inUnload !== undefined) ? Number(inUnload) : (raNum);
            const estNum = (estimatedDeparture !== null && estimatedDeparture !== undefined) ? Number(estimatedDeparture) : (ldNum);
            const unloadNum = this.toNumberOrNull(it.unloadHours ?? it.unload_hours ?? it.UnloadHours ?? scheduleSrc?.unloadHours ?? scheduleSrc?.UnloadHours ?? null);
            const loadNum = this.toNumberOrNull(it.loadHours ?? it.load_hours ?? it.LoadHours ?? scheduleSrc?.loadHours ?? scheduleSrc?.LoadHours ?? null);

            return {
              vesselIMO: vesselIMO,
              requestedArrivalHour: raNum,
              latestDepartureHour: ldNum,
              actualArrivalHour: actualNum,
              estimatedDepartureHour: estNum,
              unloadHours: unloadNum,
              loadHours: loadNum,
              delay: this.toNumberOrNull(it.delay ?? it.delayInMinutes ?? it.delay_in_minutes ?? it.delayInMinutesTotal ?? null),
              crane: this.filterCrane || null,
              dock: this.filterDock || null,
              staff: this.filterStaff || null
            };
          });

           this.totalDelay = this.extractTotalDelay(resp);

           const resultText = `Bruteforce scheduling finished for date=${this.selectedDate}.\nResult:\n${JSON.stringify(resp, null, 2)}`;
           this.saveOutput(resultText);
           this.saveFormState();
           try { this.cd.detectChanges(); } catch {}
           const bfLabel = this.t.translate('VESSEL_SCHEDULING.RUN_BRUTEFORCE') || 'Run brute-force';
           this.notificationService.success(`${bfLabel} — ${this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_FINISHED')}`);
         }
       }
     } catch (ex: any) {
      window.clearTimeout(longTimer);
      console.error(ex);
      const msg = `${this.t.translate('VESSEL_SCHEDULING.BRUTEFORCE_ERROR')}: ${ex?.message || ex}`;
      this.lastResult = msg;
      this.notificationService.error(msg);
      this.saveOutput(msg);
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
    if (resp && Array.isArray(resp.sequenceTriplets)) {
      return resp.sequenceTriplets;
    } else if (resp && Array.isArray(resp.Triplets)) {
      return resp.Triplets;
    } else if (resp && Array.isArray(resp.triplets)) {
      return resp.triplets;
    } else {
      return [];
    }
  }

  // Extract total delay from response (fallback to sum of individual delays if present)
  private extractTotalDelay(resp: any): number | null {
    if (resp && typeof resp.totalDelay === 'number') {
      return resp.totalDelay;
    } else if (Array.isArray(resp.sequenceTriplets)) {
      // sum individual delays as fallback
      return resp.sequenceTriplets.reduce((sum: number, t: any) => {
        const d = t.delayInMinutes || t.delayInMinutesTotal || 0;
        return sum + (typeof d === 'number' ? d : 0);
      }, 0);
    } else {
      return null;
    }
  }

  // Save current form state (schedules + filters) to localStorage
  private saveFormState() {
    if (this.hasLocalStorage()) {
      const state = {
        selectedDate: this.selectedDate,
        schedules: this.schedules,
        filters: {
          crane: this.filterCrane,
          dock: this.filterDock,
          staff: this.filterStaff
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
          this.schedules = state.schedules || {};
          this.filterCrane = state.filters.crane || null;
          this.filterDock = state.filters.dock || null;
          this.filterStaff = state.filters.staff || null;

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

  // called when date input changes
  onDateChange(value: string | null) {
    this.selectedDate = value;
    // persist selection immediately
    this.saveFormState();
    if (this.selectedDate) {
      // fetch VVNs for the selected date
      this.fetchVvnsForDate();
    }
  }

  // Helper to safely format hour-like values for display (ensure exists for template)
  formatHour(val: any): string {
    if (val === null || typeof val === 'undefined') return '-';
    if (typeof val === 'number') {
      if (Number.isInteger(val)) return val.toString().padStart(2, '0') + ':00';
      return val.toString();
    }
    if (Array.isArray(val)) {
      const parts = val.map((p: any) => String(p).replace(/=/g, '').trim());
      if (parts.length >= 2) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
      return parts.join(':');
    }
    if (typeof val === 'string') {
      let s = val.replace(/=/g, '').trim();
      s = s.replace(/^(\d{1,2})\s+(\d{1,2})$/, (_m, h, m) => `${h.padStart(2, '0')}:${m.padStart(2, '0')}`);
      return s;
    }
    return String(val);
  }
}
