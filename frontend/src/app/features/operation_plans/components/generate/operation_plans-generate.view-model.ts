import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { VesselVisitNotificationDTO } from '../../../vessel_visit_notification/data/vessel_visit_notifications.model';

/**
 * Base ViewModel for Operation Plans generate screens.
 * Extracted from common patterns in vessel_scheduling components
 * (single-crane, multi-crane, adaptive, automatic).
 *
 * Holds state and helpers that are shared across all generate views.
 * Feature-specific VMs (single-crane, multi-crane, etc.) should extend this
 * and add their own extra state (e.g. staff, genetic params, multi-crane sets).
 */
@Injectable({ providedIn: 'root' })
export class OperationPlansGenerateViewModel {
  // --- Common selection state ---

  /** Currently selected date in the filter (ISO format: YYYY-MM-DD). */
  readonly selectedDate$ = new BehaviorSubject<string | null>(null);

  /** List of VVNs loaded for the selected date. */
  readonly vvnList$ = new BehaviorSubject<VesselVisitNotificationDTO[]>([]);

  /** Globally selected dock identifier used as filter and assignment target. */
  readonly filterDock$ = new BehaviorSubject<string | null>(null);

  /**
   * Scheduling configuration per vessel IMO (or other unique key).
   * This is the core per-vessel schedule model shared by all views.
   */
  readonly schedules$ = new BehaviorSubject<{
    [imo: string]: {
      vesselIMO: string;
      requestedArrivalHour: number | null;
      latestDepartureHour: number | null;
      unloadHours: number | null;
      loadHours: number | null;
      configured?: boolean;
      allowsLoad?: boolean;
      allowsUnload?: boolean;
    };
  }>({});

  /** Temporary model bound to the modal dialog when configuring a single schedule entry. */
  readonly editedSchedule$ = new BehaviorSubject<{
    vesselIMO?: string;
    requestedArrivalHour?: number | null;
    latestDepartureHour?: number | null;
    unloadHours?: number | null;
    loadHours?: number | null;
  }>({});

  /** Key of the schedule currently being edited in the modal; null when the modal is closed. */
  readonly showConfigModalFor$ = new BehaviorSubject<string | null>(null);

  /** Indicates whether the configuration modal form was submitted (for validation display). */
  readonly modalSubmitted$ = new BehaviorSubject<boolean>(false);

  /** Modal permissions: whether to allow editing load/unload fields (set when opening modal). */
  readonly modalAllowsLoad$ = new BehaviorSubject<boolean | undefined>(undefined);
  readonly modalAllowsUnload$ = new BehaviorSubject<boolean | undefined>(undefined);

  /** List of unique keys representing vessels to be scheduled (usually vessel IMO). */
  readonly vvnKeys$ = new BehaviorSubject<string[]>([]);

  // --- Common dock & crane options ---

  /** Docks approved for the selected date, exposed as options in the dock selector. */
  readonly approvedDocksLoading$ = new BehaviorSubject<boolean>(false);
  readonly approvedDocksError$ = new BehaviorSubject<string | null>(null);
  readonly approvedDocksOptions$ = new BehaviorSubject<{ id: string; name: string }[]>([]);
  readonly selectedApprovedDock$ = new BehaviorSubject<string | null>(null);

  /** Crane options associated with the currently selected dock. */
  readonly dockCranesLoading$ = new BehaviorSubject<boolean>(false);
  readonly dockCranesError$ = new BehaviorSubject<string | null>(null);
  readonly dockCranesOptions$ = new BehaviorSubject<{ id: string; desc: string }[]>([]);

  // --- Common scheduling result state ---

  /** Rows displayed in the resulting schedule table. */
  readonly scheduleTable$ = new BehaviorSubject<{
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
    delay?: number | null;
    sequenceOrder?: number | null;
  }[]>([]);

  /** Total delay over the schedule. */
  readonly totalDelay$ = new BehaviorSubject<number | null>(null);

  /** Per-crane utilization summary and total worked hours (for multi-crane style screens). */
  readonly craneSummary$ = new BehaviorSubject<{
    craneId: string;
    workedHours: number;
    utilizationPercent?: number | null;
  }[]>([]);
  readonly totalCraneHours$ = new BehaviorSubject<number | null>(null);

  // --- Common flags ---

  /** Flags used to drive conditional UI (e.g., spinners and messages). */
  readonly vvnLoaded$ = new BehaviorSubject<boolean>(false);
  readonly runAttempted$ = new BehaviorSubject<boolean>(false);
  readonly inProgress$ = new BehaviorSubject<boolean>(false);

  /** Last result message (success or error). */
  readonly lastResult$ = new BehaviorSubject<string | null>(null);

  // --- Common helpers ---

  /**
   * Format an hour value (0-23) as HH:00 or return '-' for null/undefined.
   */
  formatHour(h: any): string {
    if (h === null || typeof h === 'undefined') return '-';
    const n = Number(h);
    if (!Number.isFinite(n)) return String(h);
    const hh = Math.max(0, Math.floor(n)) % 24;
    return (hh < 10 ? '0' + hh : '' + hh) + ':00';
  }

  /**
   * Utility used in configuredCount and validators to check if a per-vessel schedule is complete.
   * Children may override this logic if they need different required fields.
   */
  isScheduleComplete(s: {
    requestedArrivalHour: number | null;
    latestDepartureHour: number | null;
    unloadHours: number | null;
    loadHours: number | null;
  } | undefined | null): boolean {
    if (!s) return false;
    return (
      s.requestedArrivalHour != null &&
      s.latestDepartureHour != null &&
      s.unloadHours != null &&
      s.loadHours != null
    );
  }
}
