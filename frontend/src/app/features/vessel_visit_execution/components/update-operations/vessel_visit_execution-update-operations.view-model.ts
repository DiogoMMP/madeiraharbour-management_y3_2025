import { Injectable, inject, signal, computed } from '@angular/core';
import { OperationVVEStatus } from '../../models/vessel_visit_execution.model';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { ExecutedOperationDTO, IncidentCheckDTO, SaveOperationsDTO } from '../../dto/vessel_visit_execution.dto';
import { VesselVisitExecutionDTO } from '../../models/vessel_visit_execution.model';
import { forkJoin, catchError, of } from 'rxjs';
import { PhysicalResourcesService } from '../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../services/staff/staff.service';
import { DocksService } from '../../../docks/data/docks.service';
import { ComplementaryTaskService } from '../../../complementary_tasks/services/complementary-task.service';
import { ComplementaryTaskRecord, TaskExecutionMode, TaskStatus } from '../../../complementary_tasks/models/complementary-task.model';
import { TranslationService } from '../../../../services/translation/translation.service';

export interface ExtendedOperation extends ExecutedOperationDTO {
  isEditing?: boolean;
  hasConflict?: boolean;
  incidentRef?: string;
  uiClass?: string;
  // resourceType distinguishes whether the resource is a Crane or Staff (UI-level info)
  resourceType?: 'Crane' | 'Staff' | string;
  // Per-operation dock association (may be copied from operation plan or fall back to VVE dock)
  dockId?: string;
  // Computed actual times after applying incident delays
  actualStartTime?: string;
  actualEndTime?: string;
  // Preserve original planned times so recalc is idempotent
  plannedStartTime?: string;
  plannedEndTime?: string;
  // Detailed list of incidents that affected this operation (id/type/description)
  // effectStart/effectEnd = the actual overlap window between incident and operation
  affectedIncidents?: { id?: string; type?: string; description?: string; startTime?: string; endTime?: string; status?: string; effectStart?: string; effectEnd?: string; delayMinutes?: number }[];
  // Detailed list of complementary tasks that affected this operation
  affectedTasks?: { id?: string; type?: string; executionMode?: string; description?: string; startTime?: string; endTime?: string; status?: string; effectStart?: string; effectEnd?: string; delayMinutes?: number; blocksOperation?: boolean; staffConflict?: boolean }[];
  // Cross-VVE conflicts (operations from other VVEs using same dock/resource/staff)
  crossVveConflicts?: { vveId?: string; type?: string; description?: string; startTime?: string; endTime?: string; overlapMinutes?: number; delayMinutes?: number }[];
  hasCrossVveConflict?: boolean;
  // Suspension metadata for critical incidents
  isSuspended?: boolean;
  suspendedUntil?: string; // ISO time when suspension ends (if known)
  suspendedMinutes?: number; // approximate minutes remaining
  // Total impact minutes (actualEnd - plannedEnd), includes shifts + incident delays + task delays
  impactMinutes?: number | undefined;
}

export interface ConflictMessage {
  type: 'Warning' | 'Critical' | 'Conflict';
  message: string;
  source: string; // Incident or VVE
}

@Injectable()
export class VveUpdateOperationsViewModel {
  private service = inject(VesselVisitExecutionService);
  private physicalResources = inject(PhysicalResourcesService);
  private staffService = inject(StaffService);
  private docksService = inject(DocksService);
  private complementaryTaskService = inject(ComplementaryTaskService);
  private notification = inject(NotificationService);
  public t = inject(TranslationService);
  private router = inject(Router);

  // State Signals
  vve = signal<VesselVisitExecutionDTO | null>(null);
  operations = signal<ExtendedOperation[]>([]);
  incidents = signal<IncidentCheckDTO[]>([]);
  complementaryTasks = signal<ComplementaryTaskRecord[]>([]);
  // Other VVEs for cross-VVE conflict detection
  otherVves = signal<VesselVisitExecutionDTO[]>([]);
  // Indicates whether operations were restored from local draft
  restoredDraft = signal(false);
  // Operation plans that may match this VVE (for selection)
  plans = signal<any[]>([]);
  // Currently applied/selected plan id (null => custom)
  currentPlanId = signal<string | null>(null);
  // Available cranes for current dock and staff list for selected crane/resource
  cranes = signal<any[]>([]);
  staffList = signal<any[]>([]);
  docks = signal<any[]>([]);
  isLoading = signal(false);

  // Persistence Key
  private get storageKey() { return `vve_ops_draft_${this.vve()?.vveId}`; }

  // Safe localStorage helpers (guard for SSR / environments without window.localStorage)
  private safeGetItem(key: string): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  private safeSetItem(key: string, value: string): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, value);
    } catch (e) {
      // ignore storage errors
    }
  }

  private safeRemoveItem(key: string): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.removeItem(key);
    } catch (e) {
      // ignore
    }
  }

  // Computed Conflicts & Impacts
  conflicts = computed(() => {
    const msgs: ConflictMessage[] = [];
    const ops = this.operations();
    const incs = this.incidents();

    // 1. Check Incidents affecting operations
    incs.forEach(inc => {
      const iid = this.getIncidentId(inc) || 'unknown-id';
      const ist = this.getIncidentStatus(inc) || 'Active';
      ops.forEach(op => {
        // Check both planned and actual times for overlaps
        const opStart = op.actualStartTime ?? op.plannedStartTime ?? op.startTime;
        const opEnd = op.actualEndTime ?? op.plannedEndTime ?? op.endTime;
        if (this.isOverlapping(opStart, opEnd, inc.startTime, inc.endTime)) {
          const sev = inc.type || this.getIncidentSeverityFromInc(inc) || 'Incident';
          const baseMsg = `${sev.toString().toUpperCase()} INCIDENT (${iid} - ${ist}): ${inc.description}`;
          if (sev.toString().toLowerCase() === 'critical') {
            msgs.push({ type: 'Critical', message: baseMsg + '. Operations Halted.', source: 'Incident' });
          } else {
            msgs.push({ type: 'Warning', message: baseMsg, source: 'Incident' });
          }
        }
      });
    });

    // 2. Check internal VVE conflicts (resource or staff id overlap) - only unresolved ones
    // Use ACTUAL times after recalculation to avoid false positives after scheduling propagation
    for (let i = 0; i < ops.length; i++) {
      for (let j = i + 1; j < ops.length; j++) {
        const op1 = ops[i];
        const op2 = ops[j];
        // Compare by resourceId (crane) and staffId only (IDs requested)
        const sameResource = op1.resourceId && op2.resourceId && (op1.resourceId === op2.resourceId);
        const sameStaff = op1.staffId && op2.staffId && (op1.staffId === op2.staffId);
        if (!(sameResource || sameStaff)) continue;
        // compute overlap window using ACTUAL times (after recalculation) if available
        try {
          const s1 = op1.actualStartTime ?? op1.plannedStartTime ?? op1.startTime ?? null;
          const e1 = op1.actualEndTime ?? op1.plannedEndTime ?? op1.endTime ?? null;
          const s2 = op2.actualStartTime ?? op2.plannedStartTime ?? op2.startTime ?? null;
          const e2 = op2.actualEndTime ?? op2.plannedEndTime ?? op2.endTime ?? null;
          const s1ms = s1 ? new Date(s1).getTime() : -8640000000000000;
          const e1ms = e1 ? new Date(e1).getTime() : 8640000000000000;
          const s2ms = s2 ? new Date(s2).getTime() : -8640000000000000;
          const e2ms = e2 ? new Date(e2).getTime() : 8640000000000000;
          const overlapStart = Math.max(s1ms, s2ms);
          const overlapEnd = Math.min(e1ms, e2ms);
          const overlapMs = overlapEnd - overlapStart;
          // Only report conflict if there's a real overlap (> 0 ms)
          if (overlapMs <= 0) continue;
          const overlapMin = Math.ceil(overlapMs / 60000);
          const who = sameResource ? (op1.resourceId) : (op1.staffId);
          const kind = sameResource ? 'Resource' : 'Staff';
          const msg = `${kind} Conflict: ${who} double booked between operations ${op1.id || 'id?'} and ${op2.id || 'id?'} - overlap ${overlapMin}m (${new Date(overlapStart).toISOString()} - ${new Date(overlapEnd).toISOString()})`;
          msgs.push({ type: 'Conflict', message: msg, source: 'Schedule' });
        } catch (e) {
          const who = sameResource ? (op1.resourceId) : (op1.staffId);
          const kind = sameResource ? 'Resource' : 'Staff';
          msgs.push({ type: 'Conflict', message: `${kind} Conflict: ${who} double booked (operations ${op1.id || 'id?'} & ${op2.id || 'id?'})`, source: 'Schedule' });
        }
      }
    }

    // 3. Check cross-VVE conflicts (operations from other VVEs using same dock, resource, or staff)
    const otherVves = this.otherVves();
    const currentVveId = this.vve()?.vveId;

    otherVves.forEach(otherVve => {
      if (otherVve.vveId === currentVveId) return;
      if (!otherVve.operations || !Array.isArray(otherVve.operations)) return;

      otherVve.operations.forEach((otherOp: any) => {
        const otherStart = otherOp.startISO ? new Date(otherOp.startISO).getTime() : null;
        const otherEnd = otherOp.endISO ? new Date(otherOp.endISO).getTime() : null;
        if (!otherStart || !otherEnd) return;

        ops.forEach(op => {
          const opStart = op.actualStartTime ?? op.plannedStartTime ?? op.startTime;
          const opEnd = op.actualEndTime ?? op.plannedEndTime ?? op.endTime;

          if (!opStart || !opEnd) return;

          const opStartMs = new Date(opStart).getTime();
          const opEndMs = new Date(opEnd).getTime();

          // Check if time windows overlap
          if (opStartMs >= otherEnd || otherStart >= opEndMs) return; // No overlap

          const overlapStart = Math.max(opStartMs, otherStart);
          const overlapEnd = Math.min(opEndMs, otherEnd);
          const overlapMin = Math.ceil((overlapEnd - overlapStart) / 60000);

          // Check for dock conflict
          const sameDock = op.dockId && otherOp.dockId && op.dockId === otherOp.dockId;
          // Check for resource conflict
          const sameResource = op.resourceId && otherOp.assignedResourceId && op.resourceId === otherOp.assignedResourceId;
          // Check for staff conflict
          const sameStaff = op.staffId && otherOp.assignedStaffId && op.staffId === otherOp.assignedStaffId;

          if (sameDock || sameResource || sameStaff) {
            const conflictTypes: string[] = [];
            if (sameDock) conflictTypes.push(`Dock ${op.dockId}`);
            if (sameResource) conflictTypes.push(`Resource ${op.resourceId}`);
            if (sameStaff) conflictTypes.push(`Staff ${op.staffId}`);

            const msg = `CROSS-VVE CONFLICT with ${otherVve.vveId}: ${conflictTypes.join(', ')} - overlap ${overlapMin}m (${new Date(overlapStart).toLocaleTimeString()} - ${new Date(overlapEnd).toLocaleTimeString()})`;
            msgs.push({ type: 'Critical', message: msg, source: 'Cross-VVE' });
          }
        });
      });
    });

    // 4. Show resolved resource/staff conflicts from affectedIncidents (informational)
    ops.forEach(op => {
      if (op.affectedIncidents) {
        op.affectedIncidents.forEach(ai => {
          if (ai.type === 'Conflict' && ai.status === 'Resolved') {
            msgs.push({
              type: 'Warning',
              message: `${ai.description || 'Resource/Staff conflict'} (${ai.startTime ? 'from ' + new Date(ai.startTime).toLocaleTimeString() : ''} ${ai.endTime ? 'to ' + new Date(ai.endTime).toLocaleTimeString() : ''})`,
              source: 'Schedule'
            });
          }
        });
      }
    });

    // 5. Check Complementary Tasks affecting operations
    // Only consider completed tasks (those with end time) for conflict detection
    const tasks = this.complementaryTasks();
    tasks.forEach(task => {
      // Skip tasks without end time (only completed tasks should be shown)
      if (!task.endTime || task.status === TaskStatus.Cancelled) return;

      const taskId = task.taskRecordId || 'unknown-task';
      const isBlocking = task.executionMode === TaskExecutionMode.Blocking || task.blocksCargoOperations;
      const isParallel = task.executionMode === TaskExecutionMode.Parallel && !task.blocksCargoOperations;

      ops.forEach(op => {
        const opStart = op.actualStartTime ?? op.plannedStartTime ?? op.startTime;
        const opEnd = op.actualEndTime ?? op.plannedEndTime ?? op.endTime;

        if (this.isOverlapping(opStart, opEnd, task.startTime, task.endTime)) {
          if (isBlocking) {
            // Blocking tasks halt all operations during their window
            const baseMsg = `BLOCKING TASK (${taskId}): ${task.notes || 'Complementary task completed'}`;
            msgs.push({ type: 'Warning', message: baseMsg + '. Operations were delayed.', source: 'Task' });
          } else if (isParallel) {
            // Parallel tasks only cause issues if staff overlap
            const taskStaff = task.assignedStaff || [];
            const opStaff = op.staffId;

            // Check for staff conflict - compare normalized strings
            const normalizedOpStaff = opStaff ? String(opStaff).trim().toLowerCase() : '';
            const normalizedTaskStaff = taskStaff.map((s: string) => String(s).trim().toLowerCase());
            const hasStaffOverlap = normalizedOpStaff && normalizedTaskStaff.some((ts: string) =>
              ts === normalizedOpStaff || ts.includes(normalizedOpStaff) || normalizedOpStaff.includes(ts)
            );

            if (hasStaffOverlap) {
              const baseMsg = `STAFF CONFLICT - TASK (${taskId}): Staff ${opStaff} was assigned to both operation and parallel task`;
              msgs.push({ type: 'Warning', message: baseMsg + '. Operation was delayed.', source: 'Task' });
            }
          }
        }
      });
    });

    // 5. Show task-related conflicts from affectedTasks
    ops.forEach(op => {
      if (op.affectedTasks) {
        op.affectedTasks.forEach(at => {
          if (at.blocksOperation) {
            msgs.push({
              type: 'Warning',
              message: `${at.description || 'Complementary task conflict'} (${at.startTime ? 'from ' + new Date(at.startTime).toLocaleTimeString() : ''} ${at.endTime ? 'to ' + new Date(at.endTime).toLocaleTimeString() : 'ongoing'})`,
              source: 'Task'
            });
          }
        });
      }
    });

    return msgs;
  });

  loadData(vveId: string) {
    this.isLoading.set(true);
    this.restoredDraft.set(false);
    // Reset complementary tasks
    this.complementaryTasks.set([]);

    return new Promise<void>((resolve) => {
      // Make incidents call resilient: if the incidents endpoint returns an error (e.g., 404 no active incidents),
      // treat incidents as an empty array to avoid redirecting the user away from the update page.
      forkJoin({
        vve: this.service.getVveById(vveId),
        incidents: this.service.getActiveIncidents().pipe(
          catchError((err) => {
            // Log and continue with empty incident list
            console.debug('No active incidents found or incidents service unavailable:', err);
            return of([] as any[]);
          })
        )
      }).subscribe({
        next: ({ vve, incidents }) => {
          this.vve.set(vve);
          this.incidents.set(incidents || []);
          // load docks list for user selection
          this.loadDocks();

          // Load complementary tasks separately (non-blocking)
          this.loadComplementaryTasks(vveId);

          // Load other VVEs for cross-VVE conflict detection (non-blocking)
          this.loadOtherVves(vveId);

          // Try load from local storage first
          // Try load legacy single-draft from local storage first (backwards compatibility)
          const legacyDraft = this.safeGetItem(`vve_ops_draft_${vveId}`);
          if (legacyDraft) {
            try {
              this.operations.set(JSON.parse(legacyDraft));
              this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.RESTORED_LEGACY_DRAFT'));
              this.restoredDraft.set(true);
            } catch {
              this.operations.set([]);
              this.restoredDraft.set(false);
            }
          } else if (vve && vve.operations && Array.isArray(vve.operations) && vve.operations.length > 0) {
            // Load existing operations from VVE (database) - this is the "custom" state
            const mapped: ExtendedOperation[] = vve.operations.map((op: any, idx: number) => {
              const startTime = op.startISO ? new Date(op.startISO).toISOString() : (op.startTime || vve.arrivalTime);
              const endTime = op.endISO ? new Date(op.endISO).toISOString() : (op.endTime || new Date(new Date(startTime).getTime() + 60*60*1000).toISOString());

              return {
                id: `vve-op-${idx}-${Date.now()}`,
                operationType: op.operationType || 'Operation',
                startTime: startTime,
                endTime: endTime,
                plannedStartTime: startTime,
                plannedEndTime: endTime,
                resourceName: op.assignedResourceId || 'Resource',
                resourceId: op.assignedResourceId,
                staffId: op.assignedStaffId,
                dockId: op.dockId || vve.dockId,
                status: op.status || OperationVVEStatus.Started,
                delayMinutes: 0
              } as ExtendedOperation;
            });

            this.operations.set(mapped);
            this.currentPlanId.set(null); // Set to custom since these are existing operations
            this.restoredDraft.set(false);
            this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.RESTORED_CUSTOM_OPERATIONS'));
          } else {
            // Initialize empty by default; per-plan or custom drafts are restored when a plan is applied
            this.operations.set([]);
            this.restoredDraft.set(false);
          }

          // after vve loaded, fetch matching plans using vessel IMO and arrivalTime
          this.recalculateImpacts();
          if (vve && vve.vesselIMO) {
            // convert arrivalTime to two date-only YYYY-MM-DD candidates: local and UTC to handle timezone mismatches
            let localDay: string | undefined = undefined;
            let utcDay: string | undefined = undefined;
            if (vve.arrivalTime) {
              try {
                const dt = new Date(vve.arrivalTime);
                // local
                const lyyyy = dt.getFullYear();
                const lmm = String(dt.getMonth() + 1).padStart(2, '0');
                const ldd = String(dt.getDate()).padStart(2, '0');
                localDay = `${lyyyy}-${lmm}-${ldd}`;
                // utc
                const uyyyy = dt.getUTCFullYear();
                const umm = String(dt.getUTCMonth() + 1).padStart(2, '0');
                const udd = String(dt.getUTCDate()).padStart(2, '0');
                utcDay = `${uyyyy}-${umm}-${udd}`;
              } catch {
                localDay = undefined;
                utcDay = undefined;
              }
            }

            console.debug('Requesting operation plans for IMO', vve.vesselIMO, 'candidates', { localDay, utcDay });
            const chosenDay = localDay || utcDay;

            const tryDateEndpoint = (dateCandidate?: string, onDone?: (pls:any[])=>void) => {
              if (!dateCandidate) { onDone && onDone([]); return; }
              this.service.getMatchingPlan(vve.vesselIMO, dateCandidate).pipe(
                catchError((err) => {
                  console.error('Failed to fetch matching plans for date', dateCandidate, err);
                  return of([]);
                })
              ).subscribe(pls => onDone && onDone(pls || []));
            };

            // Try localDay first, then utcDay, then fallback to fetching all
            tryDateEndpoint(localDay, (plsLocal) => {
              if (plsLocal && plsLocal.length > 0) {
                this.plans.set(plsLocal);
                // auto-apply single plan if appropriate
                if (plsLocal.length === 1 && (!this.operations() || this.operations().length === 0)) {
                  const pid = (plsLocal[0] as any).id || (plsLocal[0] as any).planId || (plsLocal[0] as any).domainId;
                  if (pid) setTimeout(() => this.applyPlan(pid), 50);
                }
              } else if (utcDay && utcDay !== localDay) {
                tryDateEndpoint(utcDay, (plsUtc) => {
                  if (plsUtc && plsUtc.length > 0) {
                    this.plans.set(plsUtc);
                    if (plsUtc.length === 1 && (!this.operations() || this.operations().length === 0)) {
                      const pid = (plsUtc[0] as any).id || (plsUtc[0] as any).planId || (plsUtc[0] as any).domainId;
                      if (pid) setTimeout(() => this.applyPlan(pid), 50);
                    }
                  } else {
                    // fallback to fetching all and filtering by either day
                    console.debug('No plans from date endpoints; fetching all plans for fallback filter');
                    this.service.getAllOperationPlans().pipe(
                      catchError((err2) => { console.error('Failed to fetch all plans for fallback', err2); return of([]); })
                    ).subscribe(all => {
                      try {
                        const filtered = (all || []).filter((pl: any) => {
                          const sameImo = (pl.imo || pl.vvn || pl.vesselImo || '').toString() === vve.vesselIMO?.toString();
                          if (!sameImo) return false;
                          if (!pl.day) return false;
                          const dayStr = `${pl.day.year?.toString().padStart(4,'0')}-${String(pl.day.month).padStart(2,'0')}-${String(pl.day.day).padStart(2,'0')}`;
                          return dayStr === localDay || dayStr === utcDay;
                        });
                        console.debug('Plans filtered from all:', filtered);
                        this.plans.set(filtered || []);
                        if ((filtered || []).length === 1 && (!this.operations() || this.operations().length === 0)) {
                          const single = filtered[0];
                          const pid = (single as any).id || (single as any).planId || (single as any).domainId;
                          if (pid) {
                            console.debug('Auto-applying single filtered plan', pid);
                            setTimeout(() => this.applyPlan(pid), 50);
                          }
                        }
                        if (!filtered || filtered.length === 0) this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_OPERATION_PLANS_FOR_VVE_DAY'));
                      } catch (e) { console.error('Error filtering all plans fallback', e); this.plans.set([]); }
                    });
                  }
                });
              } else {
                // fallback to fetching all and filtering
                console.debug('No plans from date endpoint; fetching all plans for fallback filter');
                this.service.getAllOperationPlans().pipe(
                  catchError((err2) => { console.error('Failed to fetch all plans for fallback', err2); return of([]); })
                ).subscribe(all => {
                  try {
                    const filtered = (all || []).filter((pl: any) => {
                      const sameImo = (pl.imo || pl.vvn || pl.vesselImo || '').toString() === vve.vesselIMO?.toString();
                      if (!sameImo) return false;
                      if (!pl.day) return false;
                      const dayStr = `${pl.day.year?.toString().padStart(4,'0')}-${String(pl.day.month).padStart(2,'0')}-${String(pl.day.day).padStart(2,'0')}`;
                      return dayStr === localDay || dayStr === utcDay;
                    });
                    console.debug('Plans filtered from all:', filtered);
                    this.plans.set(filtered || []);
                    if ((filtered || []).length === 1 && (!this.operations() || this.operations().length === 0)) {
                      const single = filtered[0];
                      const pid = (single as any).id || (single as any).planId || (single as any).domainId;
                      if (pid) {
                        console.debug('Auto-applying single filtered plan', pid);
                        setTimeout(() => this.applyPlan(pid), 50);
                      }
                    }
                    if (!filtered || filtered.length === 0) this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_OPERATION_PLANS_FOR_VVE_DAY'));
                  } catch (e) { console.error('Error filtering all plans fallback', e); this.plans.set([]); }
                });
              }
            });

            // Load incidents for the whole day (include concluded)
            if (chosenDay) {
              try {
                // build local start and end ISO for the chosen day in local timezone
                const [y, m, d] = (chosenDay as string).split('-').map((s: string) => Number(s));
                const start = new Date(y, m - 1, d, 0, 0, 0).toISOString();
                const end = new Date(y, m - 1, d, 23, 59, 59).toISOString();
                console.debug('Requesting incidents for day range', start, end);
                this.service.getIncidentsByDateRange(start, end).pipe(
                  catchError((err) => {
                    console.error('Failed to fetch incidents for date range', err);
                    return of([] as any[]);
                  })
                ).subscribe((incs) => {
                  console.debug('Incidents for day loaded:', incs);
                  // Set incidents including concluded so they affect operations
                  this.incidents.set(incs || []);
                  // Recalculate impacts since incidents influence delays/status
                  this.recalculateImpacts();
                });
              } catch (e) {
                console.warn('Failed to create incident date-range', e);
              }
            }

            // load cranes for assigned dock if present
            if (vve.dockId) {
              this.loadCranesForDock(vve.dockId).catch(()=>{});
            }
          }
          this.isLoading.set(false);
          resolve();
        },
        error: (err) => {
          // If fetching the VVE itself fails, surface the error but do not redirect immediately.
          console.error('Failed to load VVE context', err);
          const errMsg = (err && err.error && err.error.message) ? err.error.message : 'Failed to load VVE context. Check the VVE ID or backend availability.';
          const tmpl = this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.SAVE_FAILED') || '';
          const translatedErrMsg = tmpl ? tmpl.replace('{{details}}', errMsg).replace('{details}', errMsg) : errMsg;
          this.notification.error(translatedErrMsg);
          this.vve.set(null);
          this.operations.set([]);
          this.incidents.set([]);
          this.complementaryTasks.set([]);
          this.plans.set([]);
          this.isLoading.set(false);
          // leave the user on the page so they can see the error and retry/save diagnostics
          resolve();
        }
      });
    });
  }

  /**
   * Load other VVEs for cross-VVE conflict detection (non-blocking)
   */
  private loadOtherVves(currentVveId: string): void {
    this.service.getAllVves().pipe(
      catchError((err) => {
        console.debug('Could not load other VVEs for conflict detection:', err);
        return of({ data: [] } as any);
      })
    ).subscribe({
      next: (response) => {
        // Handle both array response and wrapped response { data: [...] }
        const allVves = Array.isArray(response) ? response : (response?.data || []);
        // Filter out the current VVE and only keep InProgress VVEs with operations
        const others = allVves.filter((v: VesselVisitExecutionDTO) =>
          v.vveId !== currentVveId &&
          v.status === 'InProgress' &&
          v.operations &&
          Array.isArray(v.operations) &&
          v.operations.length > 0
        );
        this.otherVves.set(others);
        // Recalculate impacts to include cross-VVE conflicts
        this.recalculateImpacts();
      },
      error: (err) => {
        console.error('Failed to load other VVEs:', err);
        this.otherVves.set([]);
      }
    });
  }

  /**
   * Load complementary tasks for the VVE (separate, non-blocking call)
   */
  private loadComplementaryTasks(vveId: string): void {
    this.complementaryTaskService.getTasksByVVE(vveId).pipe(
      catchError((err) => {
        console.debug('No complementary tasks found or service unavailable:', err);
        return of([] as any[]);
      })
    ).subscribe({
      next: (tasks) => {
        // Handle both array response and wrapped response { data: [...] }
        const taskArray = Array.isArray(tasks) ? tasks : (tasks?.data || tasks?.tasks || []);
        this.complementaryTasks.set(taskArray || []);
        // Recalculate impacts now that tasks are loaded
        this.recalculateImpacts();
      },
      error: (err) => {
        console.error('Failed to load complementary tasks:', err);
        this.complementaryTasks.set([]);
      }
    });
  }

  /**
   * Apply an operation plan (selected by the user) to the current VVE operations list.
   * If plan is null or 'custom', it loads the existing operations from the VVE (database).
   */
  applyPlan(planIdOrCustom: string) {
    // Save current operations to their appropriate key before switching
    // This ensures we don't lose operations when switching between plans
    const currentOps = this.operations();
    if (currentOps && currentOps.length > 0) {
      const currentPlan = this.currentPlanId();
      if (currentPlan) {
        // Save to plan-specific key
        this.safeSetItem(`${this.storageKey}.plan.${currentPlan}`, JSON.stringify(currentOps));
      } else {
        // Save to custom key
        this.safeSetItem(`${this.storageKey}.custom`, JSON.stringify(currentOps));
      }
    }

    // Normalize plan id and set currentPlanId
    if (!planIdOrCustom || planIdOrCustom === 'custom') {
      this.currentPlanId.set(null);

      // Try to restore custom draft if present
      const key = `${this.storageKey}.custom`;
      const saved = this.safeGetItem(key);
      if (saved) {
        try {
          const parsedOps = JSON.parse(saved);
          if (parsedOps && parsedOps.length > 0) {
            this.operations.set(parsedOps);
            this.restoredDraft.set(true);
            this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.RESTORED_CUSTOM_OPERATIONS'));
            this.recalculateImpacts();
            return;
          }
        } catch { /* fallthrough */ }
      }

      // Load existing operations from VVE (database)
      const vve = this.vve();
      if (vve && vve.operations && Array.isArray(vve.operations) && vve.operations.length > 0) {
        const mapped: ExtendedOperation[] = vve.operations.map((op: any, idx: number) => {
          // Map VVE operation to ExtendedOperation format
          const startTime = op.startISO ? new Date(op.startISO).toISOString() : (op.startTime || vve.arrivalTime);
          const endTime = op.endISO ? new Date(op.endISO).toISOString() : (op.endTime || new Date(new Date(startTime).getTime() + 60*60*1000).toISOString());

          return {
            id: `vve-op-${idx}-${Date.now()}`,
            operationType: op.operationType || 'Operation',
            startTime: startTime,
            endTime: endTime,
            plannedStartTime: startTime,
            plannedEndTime: endTime,
            resourceName: op.assignedResourceId || 'Resource',
            resourceId: op.assignedResourceId,
            staffId: op.assignedStaffId,
            dockId: op.dockId || vve.dockId,
            status: op.status || OperationVVEStatus.Started,
            delayMinutes: 0
          } as ExtendedOperation;
        });

        this.operations.set(mapped);
        this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.RESTORED_CUSTOM_OPERATIONS'));
        this.saveToLocal();
        this.recalculateImpacts();
        return;
      }

      // No existing operations - start with empty
      this.operations.set([]);
      this.saveToLocal();
      this.recalculateImpacts();
      return;
    }

    const plan = this.plans().find(p => p.id === planIdOrCustom || p.planId === planIdOrCustom || p.domainId === planIdOrCustom);
    if (!plan) {
      this.notification.error(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.SELECTED_PLAN_NOT_FOUND'));
      return;
    }

    // Set current plan id so persistence uses plan-scoped key
    const pid = (planIdOrCustom as string);
    this.currentPlanId.set(pid);

    // Try to restore a saved draft for this specific plan
    const planKey = `${this.storageKey}.plan.${pid}`;
    const savedForPlan = this.safeGetItem(planKey);
    if (savedForPlan) {
      try {
        this.operations.set(JSON.parse(savedForPlan));
        this.restoredDraft.set(true);
        this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.RESTORED_DRAFT_FOR_PLAN'));
        this.recalculateImpacts();
        return;
      } catch { /* fall through to map plan */ }
    }

    // Map plan operations into ExtendedOperation shape; set defaults for missing fields
    const vve = this.vve();
    const opsArray = (plan.operations || []);
    const mapped: ExtendedOperation[] = opsArray.map((pOp: any, idx: number) => {
      // compute start/end based on plan.day and timeWindow if available
      let startIso = vve?.arrivalTime ?? new Date().toISOString();
      let endIso = new Date(new Date(startIso).getTime() + 60 * 60 * 1000).toISOString();
      if (plan.day && pOp.timeWindow) {
        try {
          const y = Number(plan.day.year);
          const m = Number(plan.day.month) - 1;
          const d = Number(plan.day.day);
          const sh = Number(pOp.timeWindow.startHour || 0);
          const eh = Number(pOp.timeWindow.endHour || (sh + 1));
          const sdt = new Date(y, m, d, sh, 0, 0);
          const edt = new Date(y, m, d, eh, 0, 0);
          startIso = sdt.toISOString();
          endIso = edt.toISOString();
        } catch {
          // fallback to existing behaviour
        }
      }

      // Normalize resource/staff fields: plans use assignedResourceId/assignedStaffId in seed
      const resourceId = pOp.assignedResourceId || pOp.assignedResource || pOp.resourceId || pOp.craneId || undefined;
      const staffId = pOp.assignedStaffId || pOp.assignedStaff || pOp.staffId || undefined;
      const resourceName = pOp.resourceName || resourceId || 'Resource';

      // Determine dockId fallback chain: explicit pOp.dockId, legacy pOp.dock, plan-level docks, or VVE dock
      const determinedDockId = pOp.dockId || pOp.dock || ((plan.docks && plan.docks[0] && (plan.docks[0].dockId || plan.docks[0].dock))) || vve?.dockId || undefined;

      return {
        id: `plan-${(plan as any).id || (plan as any).planId || (plan as any).domainId}-${idx}-${Date.now()}`,
        operationType: pOp.operationType || 'Operation',
        startTime: pOp.startTime || startIso,
        endTime: pOp.endTime || endIso,
        plannedStartTime: pOp.startTime || startIso,
        plannedEndTime: pOp.endTime || endIso,
        resourceName: resourceName,
        resourceId: resourceId,
        staffId: staffId,
        dockId: determinedDockId,
        // Default to Started when plan doesn't provide a status
        status: pOp.status || OperationVVEStatus.Started,
        delayMinutes: pOp.delayMinutes || 0
      } as ExtendedOperation;
    });

    this.operations.set(mapped);
    // Persist the plan baseline if no draft exists for this plan (so user has a base to edit)
    const existing = this.safeGetItem(`${this.storageKey}.plan.${this.currentPlanId()}`);
    if (!existing) this.saveToLocal();
    this.saveToLocal();
    this.recalculateImpacts();
    this.notification.success(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.OPERATIONS_LOADED_FROM_PLAN'));

    // If plan contains staff/resources metadata, prefill cranes & staff lists
    try {
      const planStaff = (plan.staff || []) as any[];
      const planResources = (plan.resources || []) as any[];
      if (planResources && planResources.length > 0) {
        // populate cranes from plan resources (map to PhysicalResource shape)
        const mappedCranes = planResources.map(r => ({ PhysicalResourceId: r.resourceId, Id: r.resourceId, AssignedDockId: r.dockId, AssignedDockName: r.dockId }));
        this.cranes.set(mappedCranes || []);
      }
      if (planStaff && planStaff.length > 0) {
        const mappedStaff = planStaff.map(s => ({ staffId: s.staffId, name: s.staffId, assignedResourceId: s.assignedResourceId }));
        this.staffList.set(mappedStaff || []);
      }
    } catch (e) {
      console.warn('Failed to extract staff/resources from plan for UI', e);
    }
  }

  // --- Actions ---

  addOperation(op: ExecutedOperationDTO) {
    // Ensure a new operation inherits the VVE's dock if not provided explicitly
    const vve = this.vve();
    const withDock: ExecutedOperationDTO = { ...op, dockId: op.dockId ?? vve?.dockId };
    const nowId = `new-${Date.now()}`;
    // Normalize times and ensure end >= start
    let plannedStart = withDock.startTime || new Date().toISOString();
    let plannedEnd = withDock.endTime || new Date(new Date(plannedStart).getTime() + 60 * 60 * 1000).toISOString();
    try {
      const s = new Date(plannedStart);
      let e = new Date(plannedEnd);
      if (isNaN(s.getTime())) plannedStart = new Date().toISOString();
      if (isNaN(e.getTime())) plannedEnd = new Date(new Date(plannedStart).getTime() + 60 * 60 * 1000).toISOString();
      e = new Date(plannedEnd);
      if (e.getTime() < s.getTime()) {
        // make end = start + 1h
        plannedEnd = new Date(s.getTime() + 60 * 60 * 1000).toISOString();
      }
    } catch (e) { /* ignore - fallback defaults already set */ }

    const newOp: ExtendedOperation = { ...withDock as any, id: nowId, plannedStartTime: plannedStart, plannedEndTime: plannedEnd, startTime: plannedStart, endTime: plannedEnd } as ExtendedOperation;
    // Insert and sort operations by startTime so UI order reflects schedule
    this.operations.update(ops => {
      return [...ops, newOp].sort((a,b) => new Date(a.startTime || a.plannedStartTime || a.endTime).getTime() - new Date(b.startTime || b.plannedStartTime || b.endTime).getTime());
    });
    this.saveToLocal();
    this.recalculateImpacts();
  }

  updateOperation(id: string, updated: Partial<ExecutedOperationDTO>) {
    this.operations.update(ops => ops.map(op => {
      if (op.id !== id) return op;
      // Merge without accidentally removing existing dockId when update doesn't include it
      const newDock = (updated as any).dockId !== undefined ? (updated as any).dockId : op.dockId;
      let plannedStart = (updated as any).startTime ?? op.plannedStartTime ?? op.startTime;
      let plannedEnd = (updated as any).endTime ?? op.plannedEndTime ?? op.endTime;
      try {
        const s = new Date(plannedStart);
        let e = new Date(plannedEnd);
        if (isNaN(s.getTime())) plannedStart = op.plannedStartTime || op.startTime || new Date().toISOString();
        if (isNaN(e.getTime())) plannedEnd = new Date(new Date(plannedStart).getTime() + 60 * 60 * 1000).toISOString();
        e = new Date(plannedEnd);
        if (e.getTime() < s.getTime()) {
          plannedEnd = new Date(s.getTime() + 60 * 60 * 1000).toISOString();
        }
      } catch {
        // keep what we have
      }

      return { ...op, ...updated, dockId: newDock, plannedStartTime: plannedStart, plannedEndTime: plannedEnd, startTime: plannedStart, endTime: plannedEnd } as ExtendedOperation;
    }));
    // After update, re-sort operations in case the start time changed and reorder caused conflicts
    this.operations.update(ops => [...ops].sort((a,b) => new Date(a.startTime || a.plannedStartTime || a.endTime).getTime() - new Date(b.startTime || b.plannedStartTime || b.endTime).getTime()));
    this.saveToLocal();
    this.recalculateImpacts();
  }

  removeOperation(id: string) {
    this.operations.update(ops => ops.filter(op => op.id !== id));
    this.saveToLocal();
    this.recalculateImpacts();
  }

  save(notes?: string) {
    const vve = this.vve();
    if (!vve) return;

    this.isLoading.set(true);

    // Transform operations to match backend expected format
    const transformedOperations = this.operations().map(op => ({
      imo: vve.vesselIMO,
      operationType: op.operationType,
      dockId: op.dockId || vve.dockId,
      startISO: op.actualStartTime || op.startTime,
      endISO: op.actualEndTime || op.endTime,
      assignedResourceId: op.resourceId,
      assignedStaffId: op.staffId,
      status: op.status,
      delayMinutes: op.delayMinutes || 0
    }));

    const payload: SaveOperationsDTO = {
      vveId: vve.vveId,
      operatorId: vve.userId || 'unknown',
      operations: transformedOperations as any,
      notes: notes
    };

    this.service.updateExecutedOperations(vve.vveId, payload).subscribe({
      next: () => {
        this.notification.success(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.SAVE_SUCCESS'));
        // Clear drafts related to this VVE (custom + current plan)
        try { this.safeRemoveItem(this.storageKey); } catch {}
        try { this.safeRemoveItem(this.storageKey + '.custom'); } catch {}
        try { if (this.currentPlanId()) this.safeRemoveItem(`${this.storageKey}.plan.${this.currentPlanId()}`); } catch {}
        this.isLoading.set(false);
        this.router.navigate(['/vessel-visit-executions']);
      },
      error: (err) => {
        console.error('Failed to save operations:', err);
        const details = (err?.error?.message || err?.message || 'Unknown error');
        const tmplSave = this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.SAVE_FAILED') || '';
        const finalMsg = tmplSave ? tmplSave.replace('{{details}}', details).replace('{details}', details) : ('Failed to save operations: ' + details);
        this.notification.error(finalMsg);
        this.isLoading.set(false);
      }
    });
  }

  // --- Logic Engine ---

  private saveToLocal() {
    const vve = this.vve();
    if (vve) {
      // Save drafts per-plan or as custom when no plan is selected
      const planId = this.currentPlanId();
      if (planId) {
        this.safeSetItem(`${this.storageKey}.plan.${planId}`, JSON.stringify(this.operations()));
      } else {
        this.safeSetItem(this.storageKey + '.custom', JSON.stringify(this.operations()));
      }
    }
  }

  private isOverlapping(start1?: string, end1?: string, start2?: string, end2?: string): boolean {
    // Treat missing or invalid start as very early and missing end as ongoing (far future)
    const toDateOrMin = (s?: string) => {
      try {
        if (!s) return new Date(-8640000000000000); // very early
        const d = new Date(s);
        return isNaN(d.getTime()) ? new Date(-8640000000000000) : d;
      } catch {
        return new Date(-8640000000000000);
      }
    };
    const toDateOrMax = (s?: string) => {
      try {
        if (!s) return new Date(8640000000000000); // far future (ongoing)
        const d = new Date(s);
        return isNaN(d.getTime()) ? new Date(8640000000000000) : d;
      } catch {
        return new Date(8640000000000000);
      }
    };

    const aStart = toDateOrMin(start1);
    const aEnd = toDateOrMax(end1);
    const bStart = toDateOrMin(start2);
    const bEnd = toDateOrMax(end2);

    return aStart < bEnd && bStart < aEnd;
  }

  private recalculateImpacts() {
    const ops = this.operations();
    const incs = this.incidents();
    const tasks = this.complementaryTasks();

    // Helper function to find incidents affecting a given time window
    const findAffectingIncidents = (startMs: number, endMs: number) => {
      return incs.filter(i => {
        try {
          const incStart = i.startTime ? new Date(i.startTime).getTime() : -8640000000000000;
          const incEnd = i.endTime ? new Date(i.endTime).getTime() : 8640000000000000;
          return startMs < incEnd && incStart < endMs;
        } catch {
          return false;
        }
      });
    };

    // Helper function to find complementary tasks affecting a given time window
    // Only consider completed tasks (those with an end time) for impact calculation
    const findAffectingTasks = (startMs: number, endMs: number) => {
      return tasks.filter(t => {
        try {
          // Only consider completed tasks that have an end time
          // Cancelled tasks are excluded, ongoing tasks without end time are excluded
          if (t.status === TaskStatus.Cancelled) return false;
          if (!t.endTime) return false;

          const taskStart = t.startTime ? new Date(t.startTime).getTime() : -8640000000000000;
          const taskEnd = new Date(t.endTime).getTime();
          return startMs < taskEnd && taskStart < endMs;
        } catch {
          return false;
        }
      });
    };

    // Helper function to find cross-VVE conflicts for an operation
    const otherVves = this.otherVves();
    const currentVveId = this.vve()?.vveId;
    const findCrossVveConflicts = (opStartMs: number, opEndMs: number, opDockId?: string, opResourceId?: string, opStaffId?: string) => {
      const conflicts: { vveId: string; type: string; description: string; startTime: string; endTime: string; overlapMinutes: number }[] = [];

      otherVves.forEach(otherVve => {
        // Extra safety check: skip if this is somehow the current VVE
        if (otherVve.vveId === currentVveId) return;
        if (!otherVve.operations || !Array.isArray(otherVve.operations)) return;

        otherVve.operations.forEach((otherOp: any) => {
          const otherStart = otherOp.startISO ? new Date(otherOp.startISO).getTime() : null;
          const otherEnd = otherOp.endISO ? new Date(otherOp.endISO).getTime() : null;
          if (!otherStart || !otherEnd) return;

          // Check if time windows overlap
          if (opStartMs >= otherEnd || otherStart >= opEndMs) return;

          const overlapStart = Math.max(opStartMs, otherStart);
          const overlapEnd = Math.min(opEndMs, otherEnd);
          const overlapMin = Math.ceil((overlapEnd - overlapStart) / 60000);

          // Check for conflicts
          const sameDock = opDockId && otherOp.dockId && opDockId === otherOp.dockId;
          const sameResource = opResourceId && otherOp.assignedResourceId && opResourceId === otherOp.assignedResourceId;
          const sameStaff = opStaffId && otherOp.assignedStaffId && opStaffId === otherOp.assignedStaffId;

          if (sameDock || sameResource || sameStaff) {
            const conflictTypes: string[] = [];
            if (sameDock) conflictTypes.push(`Dock ${opDockId}`);
            if (sameResource) conflictTypes.push(`Resource ${opResourceId}`);
            if (sameStaff) conflictTypes.push(`Staff ${opStaffId}`);

            conflicts.push({
              vveId: otherVve.vveId,
              type: 'Cross-VVE',
              description: `Conflict with VVE ${otherVve.vveId}: ${sameDock ? `Dock ${opDockId}` : ''}${sameResource ? `, Resource ${opResourceId}` : ''}${sameStaff ? `, Staff ${opStaffId}` : ''}`,
              startTime: new Date(otherStart).toISOString(),
              endTime: new Date(otherEnd).toISOString(),
              overlapMinutes: overlapMin
            });
          }
        });
      });

      return conflicts;
    };

    const updatedOps = ops.map(op => {

      let status = op.status;
      let uiClass = '';
      let hasConflict = false;
      let hasCrossVveConflict = false;
      let incidentRef: string | undefined = undefined;
      const affected: { id?: string; type?: string; description?: string; startTime?: string; endTime?: string; status?: string; effectStart?: string; effectEnd?: string; delayMinutes?: number }[] = [];
      const affectedTasks: { id?: string; type?: string; executionMode?: string; description?: string; startTime?: string; endTime?: string; status?: string; effectStart?: string; effectEnd?: string; delayMinutes?: number; blocksOperation?: boolean; staffConflict?: boolean }[] = [];
      const crossVveConflicts: { vveId?: string; type?: string; description?: string; startTime?: string; endTime?: string; overlapMinutes?: number }[] = [];
      const processedIncidentIds = new Set<string>();
      const processedTaskIds = new Set<string>();

      // Get planned times
      const plannedStartStr = op.plannedStartTime || op.startTime;
      const plannedEndStr = op.plannedEndTime || op.endTime;
      const plannedStartMs = plannedStartStr ? new Date(plannedStartStr).getTime() : -8640000000000000;
      const plannedEndMs = plannedEndStr ? new Date(plannedEndStr).getTime() : 8640000000000000;
      let durationMs = plannedEndMs - plannedStartMs;
      if (isNaN(durationMs) || durationMs <= 0) durationMs = 60 * 60 * 1000; // default 1h

      // Current actual window starts from planned times
      let currentActualStartMs = plannedStartMs;
      let hasCritical = false;
      let hasOngoingCritical = false;
      let ongoingCriticalIncident: any = null;

      // Task tracking (only for completed tasks)
      let hasBlockingTask = false;
      let hasStaffConflictTask = false;

      // Track total delay added (from severity caps)
      let totalDelayMs = 0;

      // Cascading incident check: loop until no new incidents affect the current actual window
      let maxIterations = 10; // prevent infinite loops
      let foundNewIncident = true;
      while (foundNewIncident && maxIterations > 0) {
        foundNewIncident = false;
        maxIterations--;

        // Recompute current actual end based on start + duration + accumulated delay
        let currentActualEndMs = currentActualStartMs + durationMs + totalDelayMs;

        const affectingIncidents = findAffectingIncidents(currentActualStartMs, currentActualEndMs);

        for (const i of affectingIncidents) {
          const iid = this.getIncidentId(i) || '';
          if (processedIncidentIds.has(iid)) continue; // already processed
          processedIncidentIds.add(iid);
          foundNewIncident = true;

          const ist = this.getIncidentStatus(i) || 'Active';
          const itype = (i.type || this.getIncidentSeverityFromInc(i) || 'Minor');
          const incStartMs = i.startTime ? new Date(i.startTime).getTime() : -8640000000000000;
          const incEndMs = i.endTime ? new Date(i.endTime).getTime() : 8640000000000000;

          // Compute where the incident starts affecting the operation
          const effectStart = Math.max(incStartMs, currentActualStartMs);

          // For resolved incidents: the effect ends at incident end time
          // For ongoing incidents: effect is ongoing (will be shown in UI)
          const isOngoing = !i.endTime;

          const severity = (itype || '').toString().toLowerCase();

          // Check if this is an ongoing critical
          if (severity === 'critical') {
            hasCritical = true;
            if (isOngoing) {
              hasOngoingCritical = true;
              ongoingCriticalIncident = i;
            }
          }

          // Calculate the delay this incident adds
          // Rules differ based on whether incident is ongoing or resolved:
          // - Ongoing Minor/Major: fixed delay (5/30 min), effect shows from start to delayed op end
          // - Resolved Minor/Major: delay based on incident duration, capped
          // - Critical (ongoing): operation suspended
          // - Critical (resolved): full duration from effect start to incident end
          let incidentDelayMin = 0;
          let effectEndMs: number;

          if (severity === 'critical') {
            if (isOngoing) {
              // Ongoing critical - operation should be suspended, no delay calculated yet
              incidentDelayMin = 0;
              effectEndMs = 0; // Will mark as ongoing in UI
            } else {
              // Ended critical - delay = time from effect start to incident end
              const delayMs = Math.max(0, incEndMs - effectStart);
              incidentDelayMin = Math.ceil(delayMs / 60000);
              totalDelayMs += incidentDelayMin * 60000;
              effectEndMs = incEndMs;
            }
          } else if (severity === 'major') {
            if (isOngoing) {
              // Ongoing Major: always adds exactly 30 minutes
              incidentDelayMin = 30;
              // Calculate the delayed operation end to show full effect window
              const delayedOpEndMs = currentActualStartMs + durationMs + totalDelayMs + incidentDelayMin * 60000;
              effectEndMs = delayedOpEndMs;
            } else {
              // Resolved Major: delay = time from effect start to incident end, capped at 30 min
              const delayMs = Math.max(0, incEndMs - effectStart);
              incidentDelayMin = Math.min(Math.ceil(delayMs / 60000), 30);
              effectEndMs = incEndMs; // Show full incident period
            }
            totalDelayMs += incidentDelayMin * 60000;
          } else {
            if (isOngoing) {
              // Ongoing Minor: always adds exactly 5 minutes
              incidentDelayMin = 5;
              // Calculate the delayed operation end to show full effect window
              const delayedOpEndMs = currentActualStartMs + durationMs + totalDelayMs + incidentDelayMin * 60000;
              effectEndMs = delayedOpEndMs;
            } else {
              // Resolved Minor: delay = time from effect start to incident end, capped at 5 min
              const delayMs = Math.max(0, incEndMs - effectStart);
              incidentDelayMin = Math.min(Math.ceil(delayMs / 60000), 5);
              effectEndMs = incEndMs; // Show full incident period
            }
            totalDelayMs += incidentDelayMin * 60000;
          }

          // Add to affected list with effect window
          // For ongoing critical, effectEnd is 0 to indicate suspension
          const showEffectEnd = (severity === 'critical' && isOngoing) ? undefined : new Date(effectEndMs).toISOString();

          affected.push({
            id: iid,
            type: itype,
            description: i.description,
            startTime: i.startTime,
            endTime: i.endTime,
            status: ist,
            effectStart: new Date(effectStart).toISOString(),
            effectEnd: showEffectEnd,
            delayMinutes: incidentDelayMin
          });
        }
      }

      // Final actual end time
      const currentActualEndMs = currentActualStartMs + durationMs + totalDelayMs;

      hasConflict = affected.length > 0;

      // Build incidentRef string
      if (affected.length > 0) {
        incidentRef = affected.map(a => `${a.id || 'id?'}(${a.type || 'Minor'}${a.endTime ? '' : ', ongoing'})`).join('; ');
      }

      // Process completed complementary tasks affecting this operation
      // Blocking tasks: completely halt the operation until task ends (like critical incidents)
      // Parallel tasks: only halt if staff is shared between operation and task
      let taskDelayMs = 0;
      let taskMaxIterations = 10;
      let foundNewTask = true;

      while (foundNewTask && taskMaxIterations > 0) {
        foundNewTask = false;
        taskMaxIterations--;

        // Recompute current window including task delays
        const currentEndWithTasksMs = currentActualStartMs + durationMs + totalDelayMs + taskDelayMs;
        const affectingTasks = findAffectingTasks(currentActualStartMs, currentEndWithTasksMs);

        for (const task of affectingTasks) {
          const taskId = task.taskRecordId || '';
          if (processedTaskIds.has(taskId)) continue;
          processedTaskIds.add(taskId);
          foundNewTask = true;

          const taskStartMs = task.startTime ? new Date(task.startTime).getTime() : -8640000000000000;
          // Task must have end time (filtered by findAffectingTasks)
          const taskEndMs = new Date(task.endTime!).getTime();
          const isBlocking = task.executionMode === TaskExecutionMode.Blocking || task.blocksCargoOperations;
          const isParallel = task.executionMode === TaskExecutionMode.Parallel && !task.blocksCargoOperations;

          // Compute where the task starts affecting the operation
          const effectStart = Math.max(taskStartMs, currentActualStartMs);

          let taskDelayMin = 0;
          let effectEndMs: number = taskEndMs;
          let blocksOperation = false;
          let staffConflict = false;

          if (isBlocking) {
            // Blocking task: halts operation completely until task ends
            hasBlockingTask = true;
            blocksOperation = true;

            // Task has ended - delay = time from effect start to task end
            const delayMs = Math.max(0, taskEndMs - effectStart);
            taskDelayMin = Math.ceil(delayMs / 60000);
            taskDelayMs += taskDelayMin * 60000;
            effectEndMs = taskEndMs;
          } else if (isParallel) {
            // Parallel task: only affects operation if staff overlaps
            // task.assignedStaff is an array of staff IDs assigned to this task
            const taskStaff: string[] = Array.isArray(task.assignedStaff) ? task.assignedStaff : [];
            const opStaff = op.staffId;

            // Check for staff conflict - the operation's staff must be one of the task's assigned staff
            const normalizedOpStaff = opStaff ? String(opStaff).trim().toLowerCase() : '';
            const normalizedTaskStaff = taskStaff.map((s: any) => String(s || '').trim().toLowerCase()).filter(Boolean);

            // Check if the operation's staff member is in the task's assigned staff list
            const hasStaffOverlap = normalizedOpStaff !== '' && normalizedTaskStaff.length > 0 &&
              normalizedTaskStaff.some((ts: string) =>
                ts === normalizedOpStaff ||
                ts.includes(normalizedOpStaff) ||
                normalizedOpStaff.includes(ts)
              );

            if (hasStaffOverlap) {
              // Staff conflict - operation was blocked until task ended
              staffConflict = true;
              hasStaffConflictTask = true;
              blocksOperation = true;

              const delayMs = Math.max(0, taskEndMs - effectStart);
              taskDelayMin = Math.ceil(delayMs / 60000);
              taskDelayMs += taskDelayMin * 60000;
              effectEndMs = taskEndMs;
            } else {
              // No staff conflict - parallel task runs without affecting operation
              effectEndMs = taskEndMs;
              taskDelayMin = 0;
            }
          } else {
            // Unknown mode - treat as parallel without conflict
            effectEndMs = taskEndMs;
            taskDelayMin = 0;
          }

          // Add to affected tasks list
          affectedTasks.push({
            id: taskId,
            type: task.executionMode || 'Parallel',
            executionMode: task.executionMode,
            description: task.notes || `Task ${task.taskCategoryId}`,
            startTime: task.startTime,
            endTime: task.endTime,
            status: task.status,
            effectStart: new Date(effectStart).toISOString(),
            effectEnd: new Date(effectEndMs).toISOString(),
            delayMinutes: taskDelayMin,
            blocksOperation: blocksOperation,
            staffConflict: staffConflict
          });
        }
      }

      // Update total delay with task delays
      totalDelayMs += taskDelayMs;

      // Update hasConflict if tasks affect the operation
      if (affectedTasks.some(t => t.blocksOperation)) {
        hasConflict = true;
      }

      // Determine status and UI class based on severity
      const isMajor = affected.some(a => (a.type || '').toString().toLowerCase() === 'major');

      if (hasOngoingCritical) {
        status = OperationVVEStatus.Canceled;
        uiClass = 'row-critical';
        // Compute suspension metadata
        const criticalIncs = affected.filter(a => (a.type || '').toString().toLowerCase() === 'critical');
        const endTimesMs: number[] = [];
        criticalIncs.forEach(ci => { try { if (ci.endTime) { const t = new Date(ci.endTime).getTime(); if (!isNaN(t)) endTimesMs.push(t); } } catch {} });

        let suspendedUntil: string | undefined;
        let suspendedMinutes: number | undefined;
        if (endTimesMs.length > 0) {
          const latestMs = Math.max(...endTimesMs);
          const remainingMs = Math.max(0, latestMs - Date.now());
          suspendedUntil = new Date(latestMs).toISOString();
          suspendedMinutes = Math.ceil(remainingMs / 60000);
        }

        return {
          ...op,
          plannedStartTime: plannedStartStr,
          plannedEndTime: plannedEndStr,
          actualStartTime: plannedStartStr,
          actualEndTime: plannedEndStr,
          startTime: plannedStartStr,
          endTime: plannedEndStr,
          delayMinutes: 0,
          impactMinutes: 0,
          status: status,
          uiClass: uiClass,
          hasConflict: hasConflict,
          incidentRef: incidentRef,
          affectedIncidents: affected,
          affectedTasks: affectedTasks,
          isSuspended: true,
          suspendedUntil: suspendedUntil,
          suspendedMinutes: suspendedMinutes
        } as ExtendedOperation;
      } else if (hasCritical) {
        if (status !== 'Completed') status = 'Delayed';
        uiClass = 'row-critical';
      } else if (hasBlockingTask) {
        // Blocking task that has ended - operation was delayed
        if (status !== 'Completed') status = 'Delayed';
        uiClass = 'row-critical';
      } else if (isMajor) {
        if (status !== 'Completed') status = 'Delayed';
        uiClass = 'row-major';
      } else if (affected.length > 0 || affectedTasks.some(t => t.blocksOperation)) {
        if (status !== 'Completed') status = 'Delayed';
        uiClass = 'row-minor';
      }

      // Check for cross-VVE conflicts BEFORE computing final times
      // Cross-VVE conflicts cause the operation to be delayed until after the conflicting operation ends
      let crossVveDelayMs = 0;
      const crossVveConflictsFound = findCrossVveConflicts(
        currentActualStartMs,
        currentActualStartMs + durationMs + totalDelayMs, // totalDelayMs already includes taskDelayMs
        op.dockId,
        op.resourceId,
        op.staffId
      );

      if (crossVveConflictsFound.length > 0) {
        hasCrossVveConflict = true;
        hasConflict = true;

        // Find the latest end time of all conflicting operations
        // Our operation must start after all conflicts end
        let latestConflictEnd = currentActualStartMs;
        crossVveConflictsFound.forEach(c => {
          if (c.endTime) {
            const conflictEndMs = new Date(c.endTime).getTime();
            if (conflictEndMs > latestConflictEnd) {
              latestConflictEnd = conflictEndMs;
            }
          }
        });

        // Calculate delay needed to wait for conflicts to clear
        if (latestConflictEnd > currentActualStartMs) {
          crossVveDelayMs = latestConflictEnd - currentActualStartMs;
          // Update each conflict with its delay contribution
          crossVveConflictsFound.forEach(c => {
            (c as any).delayMinutes = c.overlapMinutes;
          });
        }
      }

      crossVveConflicts.push(...crossVveConflictsFound);

      // Final actual times including cross-VVE delays
      // Note: totalDelayMs already includes incident delays AND task delays (added on line 1265)
      const finalActualStartMs = currentActualStartMs;
      const finalActualEndMs = currentActualStartMs + durationMs + totalDelayMs + crossVveDelayMs;
      const finalTotalDelayMin = Math.max(0, Math.ceil((finalActualEndMs - plannedEndMs) / 60000));

      // Compute impact minutes (difference between actual end and planned end)
      const impactMinutes = Math.max(0, Math.ceil((finalActualEndMs - plannedEndMs) / 60000));

      // Set status based on conflicts
      if (hasCrossVveConflict) {
        if (status !== 'Completed') status = 'Delayed';
        if (!uiClass) uiClass = 'row-critical';
      }

      return {
        ...op,
        plannedStartTime: plannedStartStr,
        plannedEndTime: plannedEndStr,
        actualStartTime: new Date(finalActualStartMs).toISOString(),
        actualEndTime: new Date(finalActualEndMs).toISOString(),
        startTime: plannedStartStr,
        endTime: plannedEndStr,
        delayMinutes: finalTotalDelayMin,
        impactMinutes: impactMinutes,
        status: status,
        uiClass: uiClass,
        hasConflict: hasConflict,
        hasCrossVveConflict: hasCrossVveConflict,
        incidentRef: incidentRef,
        affectedIncidents: affected,
        affectedTasks: affectedTasks,
        crossVveConflicts: crossVveConflicts,
        isSuspended: false
      } as ExtendedOperation;
    });

    // First pass sets incident-based actual times and delayMinutes.
    // Second pass: propagate resource/staff conflicts by shifting actual starts when previous operations occupy the same resource/staff.
    const idToOp: Record<string, ExtendedOperation> = {};
    updatedOps.forEach(o => { if (o.id) idToOp[o.id] = { ...o }; });

    const applyConflictPass = (groupBy: 'resourceId' | 'staffId') => {
      // Build groups by id
      const groups: Record<string, ExtendedOperation[]> = {};
      Object.values(idToOp).forEach(o => {
        const key = (o as any)[groupBy];
        if (!key) return;
        if (!groups[key]) groups[key] = [];
        groups[key].push(o);
      });

      Object.keys(groups).forEach(k => {
        const list = groups[k]
          .map(o => ({ o, start: o.actualStartTime ? new Date(o.actualStartTime).getTime() : (o.plannedStartTime ? new Date(o.plannedStartTime).getTime() : new Date(o.startTime || '').getTime()),
                         end: o.actualEndTime ? new Date(o.actualEndTime).getTime() : (o.plannedEndTime ? new Date(o.plannedEndTime).getTime() : new Date(o.endTime || '').getTime()) }))
          .sort((a,b) => a.start - b.start);

        let maxEnd = -8640000000000000;
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const op = item.o;
          const plannedStart = op.plannedStartTime ? new Date(op.plannedStartTime).getTime() : (op.startTime ? new Date(op.startTime).getTime() : item.start);
          const plannedEnd = op.plannedEndTime ? new Date(op.plannedEndTime).getTime() : (op.endTime ? new Date(op.endTime).getTime() : item.end);
          const durationMs = Math.max(0, plannedEnd - plannedStart) || 60 * 60 * 1000;

          const curActualStart = op.actualStartTime ? new Date(op.actualStartTime).getTime() : plannedStart;
          const curActualEnd = op.actualEndTime ? new Date(op.actualEndTime).getTime() : (curActualStart + durationMs + (op.delayMinutes || 0) * 60000);

          // If previous maxEnd pushes this operation start
          if (maxEnd > curActualStart) {
            const shiftMs = Math.max(0, maxEnd - curActualStart);
            const shiftMin = Math.ceil(shiftMs / 60000);
            // Keep delayMinutes as the incident-induced extension only. Do not add the start shift to delayMinutes
            const incidentDelayMinutes = op.delayMinutes || 0;
            // compute new actualStart (move to maxEnd)
            const newActualStartMs = curActualStart + shiftMs; // effectively maxEnd
            // compute new actualEnd = newActualStart + duration + incidentDelay
            const finalActualEndMs = newActualStartMs + durationMs + (incidentDelayMinutes || 0) * 60000;

            // create synthetic conflict entry describing the wait caused by previous booking
            const conflictId = `conflict-${groupBy}-${k}-${op.id}-${Date.now()}`;
            const conflictDesc = `${groupBy === 'resourceId' ? 'Resource' : 'Staff'} ${k} double booked; operation delayed by ${shiftMin}m start shift`;
            const conflictEntry = {
              id: conflictId,
              type: 'Conflict',
              description: conflictDesc,
              startTime: new Date(curActualStart).toISOString(),
              endTime: new Date(newActualStartMs).toISOString(),
              status: 'Resolved',
              effectStart: new Date(curActualStart).toISOString(),
              effectEnd: new Date(newActualStartMs).toISOString(),
              delayMinutes: shiftMin
            };
            op.affectedIncidents = op.affectedIncidents || [];
            op.affectedIncidents.push(conflictEntry as any);
            // set status to Delayed unless Completed
            if (op.status !== OperationVVEStatus.Completed) op.status = OperationVVEStatus.Delayed;
            // set actual start and end without altering incident-based delayMinutes
            op.actualStartTime = new Date(newActualStartMs).toISOString();
            op.actualEndTime = new Date(finalActualEndMs).toISOString();

            // Recompute impactMinutes to include this shift
            const diffMin = Math.ceil((finalActualEndMs - plannedEnd) / 60000);
            op.impactMinutes = diffMin > 0 ? diffMin : 0;
            op.hasConflict = true;
          }

           // update maxEnd to be the latest actual end among processed ones
           const updatedEnd = op.actualEndTime ? new Date(op.actualEndTime).getTime() : curActualEnd;
           if (updatedEnd > maxEnd) maxEnd = updatedEnd;
         }
       });
     };

    // Apply resource conflicts first, then staff conflicts (staff conflicts may shift further)
    applyConflictPass('resourceId');
    applyConflictPass('staffId');

    // After conflict propagation, compute impactMinutes per operation (actualEnd - plannedEnd) so UI can show total added time
    Object.keys(idToOp).forEach(k => {
      try {
        const o = idToOp[k];
        const plannedEndMs = (o.plannedEndTime ? new Date(o.plannedEndTime).getTime() : (o.endTime ? new Date(o.endTime).getTime() : NaN));
        const actualEndMs = (o.actualEndTime ? new Date(o.actualEndTime).getTime() : NaN);
        if (!isNaN(plannedEndMs) && !isNaN(actualEndMs)) {
          const diffMin = Math.ceil((actualEndMs - plannedEndMs) / 60000);
          o.impactMinutes = diffMin > 0 ? diffMin : 0;
        } else {
          // if actual end is not available (ongoing/suspended), leave undefined so UI can render appropriately
          o.impactMinutes = undefined;
        }
      } catch (e) { /* ignore per-op compute errors */ }
    });

    // Third pass: After resource conflicts shifted operations, check if new actual windows overlap with additional incidents
    // This handles cascading where a resource conflict pushes an operation into a new incident

    Object.keys(idToOp).forEach(opId => {
      const o = idToOp[opId];
      if (!o.actualStartTime || !o.actualEndTime) return;

      const actualStartMs = new Date(o.actualStartTime).getTime();
      const actualEndMs = new Date(o.actualEndTime).getTime();
      const plannedEndMs = o.plannedEndTime ? new Date(o.plannedEndTime).getTime() : (o.endTime ? new Date(o.endTime).getTime() : actualEndMs);
      const durationMs = o.plannedEndTime && o.plannedStartTime
        ? new Date(o.plannedEndTime).getTime() - new Date(o.plannedStartTime).getTime()
        : 60 * 60 * 1000;

      // Get already processed incident IDs from affectedIncidents
      const alreadyProcessed = new Set<string>();
      (o.affectedIncidents || []).forEach(ai => {
        if (ai.id && ai.type !== 'Conflict') alreadyProcessed.add(ai.id);
      });

      // Find incidents that overlap with the CURRENT actual window
      let currentStartMs = actualStartMs;
      let additionalDelayMs = 0;
      let foundNew = true;
      let iterations = 5;

      while (foundNew && iterations > 0) {
        foundNew = false;
        iterations--;

        const currentEndMs = currentStartMs + durationMs + additionalDelayMs;

        for (const inc of incs) {
          const iid = this.getIncidentId(inc) || '';
          if (!iid || alreadyProcessed.has(iid)) continue;

          const incStartMs = inc.startTime ? new Date(inc.startTime).getTime() : -8640000000000000;
          const incEndMs = inc.endTime ? new Date(inc.endTime).getTime() : 8640000000000000;

          // Check overlap
          if (!(currentStartMs < incEndMs && incStartMs < currentEndMs)) continue;

          alreadyProcessed.add(iid);
          foundNew = true;

          const effectStart = Math.max(incStartMs, currentStartMs);
          const itype = (inc.type || this.getIncidentSeverityFromInc(inc) || 'Minor').toString().toLowerCase();
          const isOngoing = !inc.endTime;
          let delayMin = 0;
          let effectEndMs: number;

          if (itype === 'critical') {
            if (isOngoing) {
              delayMin = 0;
              effectEndMs = currentEndMs;
            } else {
              const delayMs = Math.max(0, incEndMs - effectStart);
              delayMin = Math.ceil(delayMs / 60000);
              effectEndMs = incEndMs;
            }
          } else if (itype === 'major') {
            if (isOngoing) {
              delayMin = 30;
              effectEndMs = effectStart + 30 * 60000;
            } else {
              const delayMs = Math.max(0, incEndMs - effectStart);
              delayMin = Math.min(Math.ceil(delayMs / 60000), 30);
              effectEndMs = incEndMs;
            }
          } else {
            if (isOngoing) {
              delayMin = 5;
              effectEndMs = effectStart + 5 * 60000;
            } else {
              const delayMs = Math.max(0, incEndMs - effectStart);
              delayMin = Math.min(Math.ceil(delayMs / 60000), 5);
              effectEndMs = incEndMs;
            }
          }

          if (delayMin > 0) {
            additionalDelayMs += delayMin * 60000;

            // Add to affected list
            o.affectedIncidents = o.affectedIncidents || [];
            o.affectedIncidents.push({
              id: iid,
              type: inc.type || this.getIncidentSeverityFromInc(inc) || 'Minor',
              description: inc.description,
              startTime: inc.startTime,
              endTime: inc.endTime,
              status: this.getIncidentStatus(inc) || 'Active',
              effectStart: new Date(effectStart).toISOString(),
              effectEnd: new Date(effectEndMs).toISOString(),
              delayMinutes: delayMin
            });

            o.hasConflict = true;
            if (o.status !== OperationVVEStatus.Completed) o.status = OperationVVEStatus.Delayed;
          }
        }
      }

      // Update actual end time and impact if additional delays were found
      if (additionalDelayMs > 0) {
        const newActualEndMs = actualEndMs + additionalDelayMs;
        o.actualEndTime = new Date(newActualEndMs).toISOString();
        o.impactMinutes = Math.max(0, Math.ceil((newActualEndMs - plannedEndMs) / 60000));
        o.delayMinutes = (o.delayMinutes || 0) + Math.ceil(additionalDelayMs / 60000);
      }
    });

    // Build final operations array preserving original order
    const finalOps = ops.map(orig => idToOp[orig.id || ''] || orig);
    this.operations.set(finalOps);
  }

  // Helper: extract a stable id from an incident object
  getIncidentId(inc: any): string | undefined {
    if (!inc) return undefined;
    return inc.id || inc.incidentId || inc.domainId || inc.reference || inc.ref || inc._id || inc.uid;
  }

  // Helper: extract incident status (if available)
  getIncidentStatus(inc: any): string | undefined {
    if (!inc) return undefined;
    return inc.status || inc.state || inc.incidentStatus || inc.statusType;
  }


  async loadCranesForDock(dockId: string) {
    console.debug('Loading cranes for dock', dockId);
    try {
      let cranes = await this.physicalResources.getCranesByAssignedDock(dockId);
      console.debug('Cranes endpoint returned:', cranes);
      // Fallback: if endpoint returned empty, try listing all resources and filter by assigned dock
      if (!cranes || cranes.length === 0) {
        try {
          const all = await this.physicalResources.list();
          cranes = (all || []).filter((r: any) => {
            const assigned = (r.AssignedDockName || r.AssignedDockId || r.assignedDockName || r.AssignedDock || '');
            const dockMatch = String(dockId);
            return assigned && String(assigned).toLowerCase().includes(dockMatch.toLowerCase());
          });
          console.debug('Fallback filtered cranes from full list:', cranes);
        } catch (e) {
          console.warn('Fallback listing physical resources failed', e);
        }
      }

      this.cranes.set(cranes || []);
      if (!cranes || cranes.length === 0) this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_CRANES_ASSIGNED_TO_DOCK'));
    } catch (e) {
      console.error('Failed to load cranes for dock', dockId, e);
      // Final fallback: try listing and filtering
      try {
        const all = await this.physicalResources.list();
        const filtered = (all || []).filter((r: any) => {
          const assigned = (r.AssignedDockName || r.AssignedDockId || r.assignedDockName || r.AssignedDock || '');
          const dockMatch = String(dockId);
          return assigned && String(assigned).toLowerCase().includes(dockMatch.toLowerCase());
        });
        this.cranes.set(filtered || []);
        if (!filtered || filtered.length === 0) this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_CRANES_FOUND_FOR_DOCK_FALLBACK'));
      } catch (e2) {
        console.error('Final fallback failed when loading cranes for dock', dockId, e2);
        this.cranes.set([]);
        this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_CRANES_FOUND_FOR_DOCK_FALLBACK'));
      }
    }
  }

  loadStaffForResource(resourceId?: string) {
    if (!resourceId) {
      this.staffList.set([]);
      return;
    }
    console.debug('Loading staff for resource', resourceId);
    this.staffService.getStaffAssignedToPhysicalResource(resourceId).subscribe({
      next: (s) => {
        console.debug('Staff loaded for resource', resourceId, s);
        try {
          // Normalize different possible server shapes into { staffId, name, assignedResourceId }
          const mapped = (s || []).map((u: any) => {
            const id = u.staffMemberId ?? u.StaffMemberId ?? u.staffId ?? u.StaffId ?? u.userId ?? u.id ?? u._id ?? '';
            const name = u.staffMemberName ?? u.StaffMemberName ?? u.name ?? u.displayName ?? u.email ?? id;
            return { staffId: id, name: name, assignedResourceId: u.assignedResourceId ?? u.assignedTo ?? u.assignedResourceId ?? resourceId };
          });

          this.staffList.set(mapped || []);

          if (!mapped || mapped.length === 0) {
            // fallback: check current plans for staff mapping
            const plan = (this.plans() && this.plans().length > 0) ? this.plans()[0] : null;
            if (plan && plan.staff) {
              const found = (plan.staff || []).filter((st: any) => st.assignedResourceId === resourceId);
              if (found && found.length > 0) {
                const mappedFromPlan = found.map((st: any) => ({ staffId: st.staffId ?? st.StaffId ?? st.id, name: st.name ?? st.staffId ?? st.StaffId, assignedResourceId: st.assignedResourceId }));
                console.debug('Using plan.staff fallback', mappedFromPlan);
                this.staffList.set(mappedFromPlan);
                return;
              }
            }

            this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_STAFF_ASSIGNED_TO_RESOURCE'));
          }
        } catch (e) {
          console.error('Error normalizing staff response', e);
          this.staffList.set([]);
          this.notification.error(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.FAILED_PROCESS_STAFF_RESPONSE'));
        }
      },
      error: (e) => {
        console.error('Failed to load staff for resource', resourceId, e);
        // fallback: try to read staff from current operation plans or physical resource metadata
        try {
          const plan = (this.plans() && this.plans().length > 0) ? this.plans()[0] : null;
          if (plan && plan.staff) {
            const found = (plan.staff || []).filter((st: any) => st.assignedResourceId === resourceId);
            if (found && found.length > 0) {
              const mapped = found.map((st: any) => ({ staffId: st.staffId ?? st.StaffId ?? st.id, name: st.name ?? st.staffId ?? st.StaffId, assignedResourceId: st.assignedResourceId }));
              this.staffList.set(mapped);
              return;
            }
          }
          // final fallback: list all physical resources and try to read assignedStaffId
          this.physicalResources.list().then(all => {
            const foundRes = (all || []).find((r: any) => (r.PhysicalResourceId || r.Id || r.physicalResourceId) === resourceId);
            if (foundRes) {
              const foundAny = foundRes as any;
              const sid = foundAny.AssignedStaffId ?? foundAny.assignedStaffId ?? foundAny.AssignedStaff ?? foundAny.assignedStaff ?? null;
              const sname = foundAny.AssignedStaffName ?? foundAny.assignedStaffName ?? null;
              if (sid) {
                this.staffList.set([{ staffId: sid, name: sname ?? sid, assignedResourceId: resourceId }]);
                return;
              }
            }
            this.staffList.set([]);
            this.notification.error(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.FAILED_LOAD_STAFF_FOR_RESOURCE'));
          }).catch((e2) => { console.error('Physical resources fallback failed', e2); this.staffList.set([]); this.notification.error(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.FAILED_LOAD_STAFF_FOR_RESOURCE')); });
        } catch (e2) {
          console.error('Final staff fallback failed', e2);
          this.staffList.set([]);
          this.notification.error(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.FAILED_LOAD_STAFF_FOR_RESOURCE'));
        }
      }
    });
  }

  loadDocks() {
    // Fetch all docks for user to choose from when assigning cranes/staff
    try {
      console.debug('Loading docks list');
      this.docksService.getAll().subscribe({
        next: (d) => {
          console.debug('Docks loaded:', d);
          this.docks.set(d || []);
          if (!d || d.length === 0) this.notification.info(this.t.translate('VVE.UPDATE_OPERATIONS.NOTIFICATIONS.NO_DOCKS_AVAILABLE'));
          // If VVE already has a dock assigned, ensure cranes for that dock are loaded now that docks have been fetched
          const currentVve = this.vve();
          if (currentVve && currentVve.dockId) {
            this.loadCranesForDock(currentVve.dockId).catch(() => {});
          }
        },
        error: (e) => { console.error('Failed to load docks', e); this.docks.set([]); this.notification.error('Failed to load docks.'); }
      });
    } catch (e) {
      console.error('Failed to load docks', e);
      this.docks.set([]);
    }
  }

  // Helper used by templates: resolve a human-friendly dock label from dockId
  getDockLabel(dockId?: string): string {
    if (!dockId) return '-';
    const found = (this.docks() || []).find((d: any) => (d.dockId || d.id || d.DockId) === dockId || d.name === dockId);
    if (found) return found.name || found.dockId || found.DockId || dockId;
    return dockId;
  }


  // Derive severity for an incident object (used by the active incidents panel)
  getIncidentSeverityFromInc(inc: IncidentCheckDTO | any): string | undefined {
    if (!inc) return undefined;
    // Accept multiple property names: type or severity
    const t = (inc.type || inc.severity || inc.severityLevel || inc.severityType) as string | undefined;
    if (t) return t;
    // Fallback: try to parse a description prefix like "Critical: ..."
    if (typeof inc.description === 'string') {
      const m = inc.description.match(/^(Critical|Major|Minor)\b/i);
      if (m) return m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase();
    }
    return undefined;
  }
}
