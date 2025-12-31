import { Injectable, inject, signal, computed } from '@angular/core';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { ExecutedOperationDTO, IncidentCheckDTO, SaveOperationsDTO } from '../../dto/vessel_visit_execution.dto';
import { VesselVisitExecutionDTO } from '../../models/vessel_visit_execution.model';
import { forkJoin, catchError, of } from 'rxjs';
import { PhysicalResourcesService } from '../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../services/staff/staff.service';
import { DocksService } from '../../../docks/data/docks.service';

export interface ExtendedOperation extends ExecutedOperationDTO {
  isEditing?: boolean;
  hasConflict?: boolean;
  incidentRef?: string;
  uiClass?: string;
  // resourceType distinguishes whether the resource is a Crane or Staff (UI-level info)
  resourceType?: 'Crane' | 'Staff' | string;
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
  private notification = inject(NotificationService);
  private router = inject(Router);

  // State Signals
  vve = signal<VesselVisitExecutionDTO | null>(null);
  operations = signal<ExtendedOperation[]>([]);
  incidents = signal<IncidentCheckDTO[]>([]);
  // Operation plans that may match this VVE (for selection)
  plans = signal<any[]>([]);
  // Available cranes for current dock and staff list for selected crane/resource
  cranes = signal<any[]>([]);
  staffList = signal<any[]>([]);
  docks = signal<any[]>([]);
  isLoading = signal(false);

  // Persistence Key
  private get storageKey() { return `vve_ops_draft_${this.vve()?.vveId}`; }

  // Computed Conflicts & Impacts
  conflicts = computed(() => {
    const msgs: ConflictMessage[] = [];
    const ops = this.operations();
    const incs = this.incidents();

    // 1. Check Incidents
    incs.forEach(inc => {
      ops.forEach(op => {
        if (this.isOverlapping(op.startTime, op.endTime, inc.startTime, inc.endTime)) {
          if (inc.type === 'Critical') {
            msgs.push({ type: 'Critical', message: `CRITICAL INCIDENT: ${inc.description}. Operations Halted.`, source: 'Incident' });
          } else {
            msgs.push({ type: 'Warning', message: `${inc.type} Incident affecting operations: ${inc.description}`, source: 'Incident' });
          }
        }
      });
    });

    // 2. Check internal VVE conflicts (Resource overlap)
    for (let i = 0; i < ops.length; i++) {
      for (let j = i + 1; j < ops.length; j++) {
        const op1 = ops[i];
        const op2 = ops[j];
        if (op1.resourceName === op2.resourceName && this.isOverlapping(op1.startTime, op1.endTime, op2.startTime, op2.endTime)) {
          msgs.push({ type: 'Conflict', message: `Resource Conflict: ${op1.resourceName} double booked.`, source: 'Schedule' });
        }
      }
    }

    return msgs;
  });

  loadData(vveId: string) {
    this.isLoading.set(true);

    // Make incidents call resilient: if the incidents endpoint returns an error (e.g., 404 no active incidents),
    // treat incidents as an empty array to avoid redirecting the user away from the update page.
    forkJoin({
      vve: this.service.getVveById(vveId),
      incidents: this.service.getActiveIncidents().pipe(
        catchError(() => {
          // Log and continue with empty incident list
          this.notification.info('No active incidents found or incidents service unavailable.');
          return of([] as any[]);
        })
      )
    }).subscribe({
      next: ({ vve, incidents }) => {
        this.vve.set(vve);
        this.incidents.set(incidents || []);
        // load docks list for user selection
        this.loadDocks();

        // Try load from local storage first
        const savedDraft = localStorage.getItem(`vve_ops_draft_${vveId}`);
        if (savedDraft) {
          try {
            this.operations.set(JSON.parse(savedDraft));
            this.notification.info('Restored draft operations.');
          } catch {
            this.operations.set([]);
          }
        } else {
          // Initialize empty or fetch from backend if previously saved
          this.operations.set([]);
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
                      if (!filtered || filtered.length === 0) this.notification.info('No operation plans found for this VVE day.');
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
                  if (!filtered || filtered.length === 0) this.notification.info('No operation plans found for this VVE day.');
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
      },
      error: (err) => {
        // If fetching the VVE itself fails, surface the error but do not redirect immediately.
        console.error('Failed to load VVE context', err);
        const errMsg = (err && err.error && err.error.message) ? err.error.message : 'Failed to load VVE context. Check the VVE ID or backend availability.';
        this.notification.error(errMsg);
        this.vve.set(null);
        this.operations.set([]);
        this.incidents.set([]);
        this.plans.set([]);
        this.isLoading.set(false);
        // leave the user on the page so they can see the error and retry/save diagnostics
      }
    });
  }

  /**
   * Apply an operation plan (selected by the user) to the current VVE operations list.
   * If plan is null or 'custom', it clears operations so user can enter custom logs.
   */
  applyPlan(planIdOrCustom: string) {
    if (!planIdOrCustom || planIdOrCustom === 'custom') {
      this.operations.set([]);
      this.saveToLocal();
      this.recalculateImpacts();
      return;
    }

    const plan = this.plans().find(p => p.id === planIdOrCustom || p.planId === planIdOrCustom);
    if (!plan) {
      this.notification.error('Selected plan not found');
      return;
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

      return {
        id: `plan-${(plan as any).id || (plan as any).planId || (plan as any).domainId}-${idx}-${Date.now()}`,
        operationType: pOp.operationType || 'Operation',
        startTime: pOp.startTime || startIso,
        endTime: pOp.endTime || endIso,
        resourceName: resourceName,
        resourceId: resourceId,
        staffId: staffId,
        status: pOp.status || 'Pending',
        delayMinutes: pOp.delayMinutes || 0
      } as ExtendedOperation;
    });

    this.operations.set(mapped);
    this.saveToLocal();
    this.recalculateImpacts();
    this.notification.success('Operations loaded from selected plan');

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
    this.operations.update(ops => [...ops, { ...op, id: `new-${Date.now()}` }]);
    this.saveToLocal();
    this.recalculateImpacts();
  }

  updateOperation(id: string, updated: Partial<ExecutedOperationDTO>) {
    this.operations.update(ops => ops.map(op => op.id === id ? { ...op, ...updated } : op));
    this.saveToLocal();
    this.recalculateImpacts();
  }

  removeOperation(id: string) {
    this.operations.update(ops => ops.filter(op => op.id !== id));
    this.saveToLocal();
    this.recalculateImpacts();
  }

  save() {
    const vve = this.vve();
    if (!vve) return;

    this.isLoading.set(true);
    const payload: SaveOperationsDTO = {
      vveId: vve.vveId,
      operatorId: vve.userId || 'unknown',
      operations: this.operations()
    };

    this.service.updateExecutedOperations(vve.vveId, payload).subscribe({
      next: () => {
        this.notification.success('Operations execution saved successfully.');
        localStorage.removeItem(this.storageKey); // Clear draft
        this.router.navigate(['/vessel-visit-executions']);
      },
      error: () => {
        this.notification.error('Failed to save operations.');
        this.isLoading.set(false);
      }
    });
  }

  // --- Logic Engine ---

  private saveToLocal() {
    const vve = this.vve();
    if (vve) {
      localStorage.setItem(this.storageKey, JSON.stringify(this.operations()));
    }
  }

  private isOverlapping(start1: string, end1: string, start2: string, end2: string): boolean {
    return new Date(start1) < new Date(end2) && new Date(start2) < new Date(end1);
  }

  private recalculateImpacts() {
    const ops = this.operations();
    const incs = this.incidents();

    const updatedOps = ops.map(op => {
      let delay = 0;
      let status = op.status;
      let uiClass = '';

      // Check incidents affecting this op
      const affectingIncidents = incs.filter(i => this.isOverlapping(op.startTime, op.endTime, i.startTime, i.endTime));

      if (affectingIncidents.length > 0) {
        // Find worst case
        const isCritical = affectingIncidents.some(i => i.type === 'Critical');
        const isMajor = affectingIncidents.some(i => i.type === 'Major');

        if (isCritical) {
          status = 'Cancelled'; // Or Suspended
          delay = 9999; // Infinite
          uiClass = 'row-critical';

          // Check if delay > 1 day logic
          const duration = new Date(op.endTime).getTime() - new Date(op.startTime).getTime();
          if (duration > 86400000) {
            // Logic handled in UI to show cancel button
          }

        } else if (isMajor) {
          delay = 30;
          if (status !== 'Completed') status = 'Delayed';
          uiClass = 'row-major';
        } else {
          delay = 5;
          if (status !== 'Completed') status = 'Delayed';
          uiClass = 'row-minor';
        }
      }

      // Apply delay logic: Extend end time if delayed
      let realEndTime = new Date(op.endTime);
      if (delay > 0 && delay < 9999) {
        realEndTime = new Date(realEndTime.getTime() + delay * 60000);
      }

      return {
        ...op,
        endTime: realEndTime.toISOString(),
        delayMinutes: delay,
        status: status,
        uiClass: uiClass
      };
    });

    this.operations.set(updatedOps);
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
      if (!cranes || cranes.length === 0) this.notification.info('No cranes assigned to selected dock.');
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
        if (!filtered || filtered.length === 0) this.notification.info('No cranes found for selected dock (fallback).');
      } catch (e2) {
        console.error('Final fallback failed when loading cranes for dock', dockId, e2);
        this.cranes.set([]);
        this.notification.error('Failed to load cranes for selected dock.');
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
        this.staffList.set(s || []);
        if (!s || s.length === 0) {
          // fallback: check current plans for staff mapping
          const plan = (this.plans() && this.plans().length > 0) ? this.plans()[0] : null;
          if (plan && plan.staff) {
            const found = (plan.staff || []).filter((st: any) => st.assignedResourceId === resourceId);
            if (found && found.length > 0) {
              const mapped = found.map((st: any) => ({ staffId: st.staffId, name: st.staffId, assignedResourceId: st.assignedResourceId }));
              console.debug('Using plan.staff fallback', mapped);
              this.staffList.set(mapped);
              return;
            }
          }
          this.notification.info('No staff assigned to selected resource.');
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
              const mapped = found.map((st: any) => ({ staffId: st.staffId, name: st.staffId, assignedResourceId: st.assignedResourceId }));
              this.staffList.set(mapped);
              return;
            }
          }
          // final fallback: list all physical resources and try to read assignedStaffId
          this.physicalResources.list().then(all => {
            const foundRes = (all || []).find((r: any) => (r.PhysicalResourceId || r.Id || r.physicalResourceId) === resourceId);
            if (foundRes) {
              const foundAny = foundRes as any;
              const sid = foundAny.AssignedStaffId || foundAny.assignedStaffId || foundAny.AssignedStaff || foundAny.assignedStaff || null;
              if (sid) {
                this.staffList.set([{ staffId: sid, name: sid, assignedResourceId: resourceId }]);
                return;
              }
            }
            this.staffList.set([]);
            this.notification.error('Failed to load staff for selected resource.');
          }).catch((e2) => { console.error('Physical resources fallback failed', e2); this.staffList.set([]); this.notification.error('Failed to load staff for selected resource.'); });
        } catch (e2) {
          console.error('Final staff fallback failed', e2);
          this.staffList.set([]);
          this.notification.error('Failed to load staff for selected resource.');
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
          if (!d || d.length === 0) this.notification.info('No docks available.');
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
}

