import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../services/staff/staff.service';
import { VvnsService } from '../services/missing-plans.service';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { OperationPlansService } from '../services/operation_plans.service';
import { mapToMultiCraneSchedulingPayloadDTO } from '../mappers/operation-plan-scheduling.mapper';

export interface IVVNDTO {
  vvnId: string;
  imo?: string;
  vesselIMO?: string;
  vesselName?: string;
  expectedArrivalDate?: any;
  expectedDepartureDate?: any;
  dateArrival?: any;
  dateDeparture?: any;
  status?: string;
  vvnStatus?: string;
  assignedDock?: string;
  reason?: string;
  cargoManifest?: any;
  [key: string]: any;
}

@Injectable({ providedIn: 'root' })
export class MissingPlansViewModel {
  // Services
  private vvnsService = inject(VvnsService);
  private vvnService = inject(VesselVisitNotificationsService);
  private docksService = inject(DocksService);
  private physicalResourcesService = inject(PhysicalResourcesService);
  private staffService = inject(StaffService);
  private operationPlansService = inject(OperationPlansService);
  private notificationService = inject(NotificationService);
  private t = inject(TranslationService);

  // --- State: Date Selection ---
  public readonly selectedDate$ = new BehaviorSubject<string | null>(null);

  // --- State: Dock Selection (following operation_plans pattern) ---
  public readonly filterDock$ = new BehaviorSubject<string | null>(null);
  public readonly selectedApprovedDock$ = new BehaviorSubject<string | null>(null);
  public readonly approvedDocksLoading$ = new BehaviorSubject<boolean>(false);
  public readonly approvedDocksError$ = new BehaviorSubject<string | null>(null);
  public readonly approvedDocksOptions$ = new BehaviorSubject<{ id: string; name: string }[]>([]);

  // --- State: Crane Selection ---
  public readonly selectedCranes$ = new BehaviorSubject<string[]>([]);

  public readonly craneOptions$ = new BehaviorSubject<{ id: string; desc?: string }[]>([]);
  public readonly cranesLoading$ = new BehaviorSubject<boolean>(false);
  public readonly cranesError$ = new BehaviorSubject<string | null>(null);

  // --- State: Staff Selection (per crane) ---
  public readonly selectedStaffByCrane$ = new BehaviorSubject<{ [craneId: string]: string[] }>({});
  public readonly filterStaffByCrane$ = new BehaviorSubject<{ [craneId: string]: string[] }>({});
  public readonly staffOptionsByCrane$ = new BehaviorSubject<{ [craneId: string]: { id: string; name?: string }[] }>({});
  public readonly staffLoading$ = new BehaviorSubject<boolean>(false);


  // --- State: VVNs Without Operation Plans ---
  public readonly allVvns$ = new BehaviorSubject<IVVNDTO[]>([]);
  public readonly filteredVvns$ = new BehaviorSubject<IVVNDTO[]>([]);
  public readonly vvnsLoading$ = new BehaviorSubject<boolean>(false);
  public readonly vvnsError$ = new BehaviorSubject<string | null>(null);

  // --- State: Regeneration ---
  public readonly regenerating$ = new BehaviorSubject<boolean>(false);
  public readonly regenerationError$ = new BehaviorSubject<string | null>(null);
  public readonly regenerationSuccess$ = new BehaviorSubject<string | null>(null);

  // --- State: View Details Dialog ---
  public readonly selectedItem$ = new BehaviorSubject<IVVNDTO | null>(null);

  // --- State: Per-VVN Configuration Modal (like automatic component) ---
  public readonly showConfigModalFor$ = new BehaviorSubject<string | null>(null);
  public readonly editedSchedule$ = new BehaviorSubject<any>({});
  public readonly modalSubmitted$ = new BehaviorSubject<boolean>(false);
  public readonly modalAllowsLoad$ = new BehaviorSubject<boolean>(true);
  public readonly modalAllowsUnload$ = new BehaviorSubject<boolean>(true);

  // --- Store configured schedules per IMO ---
  public readonly schedules$ = new BehaviorSubject<{ [imo: string]: any }>({});
  public readonly vvnKeys$ = new BehaviorSubject<string[]>([]);

  // --- Algorithm Execution State ---
  public readonly inProgress$ = new BehaviorSubject<boolean>(false);
  public readonly runAttempted$ = new BehaviorSubject<boolean>(false);
  public readonly scheduleTable$ = new BehaviorSubject<any[]>([]);
  public readonly totalDelay$ = new BehaviorSubject<number | null>(null);
  public readonly craneSummary$ = new BehaviorSubject<any[]>([]);
  public readonly totalCraneHours$ = new BehaviorSubject<number | null>(null);
  public readonly lastRunAlgorithm$ = new BehaviorSubject<'bruteforce' | 'greedy' | 'genetic' | null>(null);
  public readonly longRunningFlag$ = new BehaviorSubject<boolean>(false);

  // --- Algorithm Response Display (like automatic) ---
  public readonly lastRunMessage$ = new BehaviorSubject<string | null>(null);
  public readonly lastRunAlgorithmKey$ = new BehaviorSubject<'OTIMA' | 'EVOLUTIVA' | 'HEURISTICA' | null>(null);
  public readonly lastRunStats$ = new BehaviorSubject<{ vesselCount: number; scheduledVessels: number; unscheduledVessels: number } | null>(null);
  public readonly lastRunSummaryTranslated$ = new BehaviorSubject<string | null>(null);
  public readonly lastRunAlgorithmLabelTranslated$ = new BehaviorSubject<string | null>(null);

  // --- Computed State ---
  public readonly isReadyToRegenerate$ = new BehaviorSubject<boolean>(false);

  // --- Initialization ---
  public init(): void {
    try {
      console.log('[MissingPlansViewModel] Initializing...');

      // Load all VVNs without operation plans initially
      this.loadAllVvnsWithoutPlans().catch(error => {
        console.error('[MissingPlansViewModel] Error loading VVNs:', error);
      });

      // Load available docks and cranes
      this.refreshDocks().catch(error => {
        console.error('[MissingPlansViewModel] Error loading docks:', error);
      });

      this.refreshCranes().catch(error => {
        console.error('[MissingPlansViewModel] Error loading cranes:', error);
      });

      // Subscribe to changes
      this.setupSubscriptions();

      console.log('[MissingPlansViewModel] Initialization complete');
    } catch (error) {
      console.error('[MissingPlansViewModel] Error during init:', error);
      this.vvnsError$.next('Failed to initialize missing plans view');
      this.notificationService.error('Failed to initialize missing plans view');
    }
  }

  private setupSubscriptions(): void {
    // When date changes, fetch approved docks and filter VVNs
    this.selectedDate$.subscribe(date => {
      if (date) {
        // Fetch approved docks for this date
        const parts = date.split('-');
        let dateForApi = date;
        if (parts.length === 3) {
          const [y, m, d] = parts;
          dateForApi = `${d}/${m}/${y}`;
        }
        this.fetchApprovedDocksForDate(dateForApi).catch(() => {});

        // Filter VVNs by date
        this.filterVvnsByDate(date);

        // Reset dock and dependent selections when date changes
        this.filterDock$.next(null);
        this.selectedApprovedDock$.next(null);
        this.selectedCranes$.next([]);
        this.selectedStaffByCrane$.next({});
      } else {
        // No date selected, show all VVNs
        this.filteredVvns$.next(this.allVvns$.value);
        this.approvedDocksOptions$.next([]);
      }
      this.updateReadyState();
    });

    // When dock changes, load cranes for that dock
    this.filterDock$.subscribe(dockId => {
      this.selectedApprovedDock$.next(dockId);
      if (dockId) {
        this.loadCranesForDock(dockId);
      } else {
        this.craneOptions$.next([]);
        this.selectedCranes$.next([]);
      }
      this.updateReadyState();
    });

    // When cranes change, load staff for those cranes
    this.selectedCranes$.subscribe(cranes => {
      if (cranes && cranes.length > 0) {
        this.loadStaffForCranes(cranes);
      } else {
        this.staffOptionsByCrane$.next({});
        this.selectedStaffByCrane$.next({});
      }
      this.updateReadyState();
    });

    // Update ready state when staff selection changes
    this.selectedStaffByCrane$.subscribe(() => {
      this.updateReadyState();
    });
  }

  private updateReadyState(): void {
    const hasDate = !!this.selectedDate$.value;
    const hasDock = !!(this.filterDock$.value || this.selectedApprovedDock$.value);
    const hasCranes = this.selectedCranes$.value.length > 0;

    // Check if all cranes have at least one staff member selected
    const cranes = this.selectedCranes$.value;
    const staffByCrane = this.selectedStaffByCrane$.value;
    const hasStaffForAllCranes = cranes.every(craneId =>
      staffByCrane[craneId] && staffByCrane[craneId].length > 0
    );

    const ready = hasDate && hasDock && hasCranes && hasStaffForAllCranes;
    this.isReadyToRegenerate$.next(ready);
  }

  // --- Data Loading Methods ---

  /**
   * Fetch approved docks for the selected date.
   * This follows the exact pattern from operation_plans-generate.
   */
  public async fetchApprovedDocksForDate(dateDdMmYyyy: string): Promise<void> {
    // Normalize date if needed (YYYY-MM-DD -> DD/MM/YYYY)
    if (dateDdMmYyyy.includes('-')) {
      const parts = dateDdMmYyyy.split('-');
      if (parts.length === 3) dateDdMmYyyy = `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    this.approvedDocksLoading$.next(true);
    this.approvedDocksError$.next(null);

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
      console.error('Failed to fetch approved docks for date', e);
      this.approvedDocksError$.next(this.t.translate('COMMON.LOAD_FAILED'));
      this.approvedDocksOptions$.next([]);
    } finally {
      this.approvedDocksLoading$.next(false);
    }
  }

  /**
   * Warm up docks cache.
   * This follows the exact pattern from operation_plans-generate.
   */
  public async refreshDocks(): Promise<void> {
    try {
      // Fetch docks to warm cache / ensure service is reachable. The approved docks options are driven
      // by fetchApprovedDocksForDate, so we simply await the call here.
      await firstValueFrom(this.docksService.getAll());
    } catch {}
  }

  private async loadAllVvnsWithoutPlans(): Promise<void> {
    this.vvnsLoading$.next(true);
    this.vvnsError$.next(null);

    try {
      console.log('[MissingPlans] Loading VVNs without operation plans...');

      // Get VVN IDs without operation plans
      let response: any;
      try {
        response = await firstValueFrom(this.vvnsService.getVVNsWithoutOperationPlan());
        console.log('[MissingPlans] Response from getVVNsWithoutOperationPlan:', response);
      } catch (err: any) {
        console.error('[MissingPlans] HTTP Error calling getVVNsWithoutOperationPlan:', err);
        console.error('[MissingPlans] Error details:', {
          status: err.status,
          statusText: err.statusText,
          error: err.error,
          message: err.message,
          url: err.url
        });
        throw new Error(`Failed to get VVNs without plans: ${err.status} ${err.statusText} - ${err.error?.error || err.message}`);
      }

      const vvnIds: string[] = response?.vvnIds || [];
      console.log('[MissingPlans] VVN IDs without plans:', vvnIds.length, vvnIds);

      if (vvnIds.length === 0) {
        console.log('[MissingPlans] No VVNs without operation plans found');
        this.allVvns$.next([]);
        this.filteredVvns$.next([]);
        this.vvnsLoading$.next(false);
        this.notificationService.info(
          this.t.translate('OPERATION_PLANS.NO_VVNS_WITHOUT_PLANS') ||
          'All VVNs have operation plans'
        );
        return;
      }

      // Get full VVN details
      console.log('[MissingPlans] Fetching full VVN details...');
      let allVvnsResponse: any[];
      try {
        allVvnsResponse = await firstValueFrom(this.vvnsService.getAllVVNs());
        console.log('[MissingPlans] All VVNs received:', allVvnsResponse.length, allVvnsResponse);
      } catch (err: any) {
        console.error('[MissingPlans] HTTP Error calling getAllVVNs:', err);
        console.error('[MissingPlans] Error details:', {
          status: err.status,
          statusText: err.statusText,
          error: err.error,
          message: err.message,
          url: err.url
        });
        throw new Error(`Failed to get all VVNs: ${err.status} ${err.statusText} - ${err.error?.error || err.message}`);
      }

      // Normalize VVN data to ensure consistent structure
      const allVvns = allVvnsResponse.map((vvn: any) => ({
        vvnId: vvn.vvnId || vvn.vesselVisitNotificationId || '',
        imo: vvn.imo || vvn.vesselIMO || '',
        vesselIMO: vvn.vesselIMO || vvn.imo || '',
        vesselName: vvn.vesselName || `Vessel ${vvn.imo || vvn.vesselIMO || 'Unknown'}`,
        expectedArrivalDate: vvn.expectedArrivalDate || vvn.dateArrival,
        expectedDepartureDate: vvn.expectedDepartureDate || vvn.dateDeparture,
        dateArrival: vvn.dateArrival || vvn.expectedArrivalDate,
        dateDeparture: vvn.dateDeparture || vvn.expectedDepartureDate,
        status: vvn.status || vvn.vvnStatus || '',
        vvnStatus: vvn.vvnStatus || vvn.status || '',
        assignedDock: vvn.assignedDock || null,
        reason: vvn.reason || null,
        cargoManifest: vvn.cargoManifest || null,
        ...vvn // Keep all other properties
      }));

      console.log('[MissingPlans] Normalized VVNs:', allVvns);

      // Filter to only VVNs without plans
      const vvnsWithoutPlans = allVvns.filter((vvn: any) => {
        const hasMatch = vvnIds.includes(vvn.vvnId);
        if (hasMatch) {
          console.log('[MissingPlans] ✓ Matched VVN:', vvn.vvnId, vvn);
        }
        return hasMatch;
      });

      console.log('[MissingPlans] Filtered VVNs without plans:', vvnsWithoutPlans.length, vvnsWithoutPlans);

      this.allVvns$.next(vvnsWithoutPlans);
      this.filteredVvns$.next(vvnsWithoutPlans);
      this.vvnsLoading$.next(false);

      if (vvnsWithoutPlans.length > 0) {
        this.notificationService.success(
          `Loaded ${vvnsWithoutPlans.length} VVN${vvnsWithoutPlans.length !== 1 ? 's' : ''} without operation plans`
        );
      }
    } catch (error: any) {
      console.error('[MissingPlans] Error loading VVNs without plans:', error);
      const errorMsg = error?.message || error?.error?.error || 'Failed to load VVNs without operation plans';
      this.vvnsError$.next(errorMsg);
      this.vvnsLoading$.next(false);
      this.notificationService.error(errorMsg);
    }
  }

  private filterVvnsByDate(dateString: string): void {
    const allVvns = this.allVvns$.value;

    // Parse date (YYYY-MM-DD)
    const parts = dateString.split('-');
    if (parts.length !== 3) {
      this.filteredVvns$.next(allVvns);
      return;
    }

    const [year, month, day] = parts.map(Number);

    const filtered = allVvns.filter(vvn => {
      const arrivalDate = vvn.expectedArrivalDate || vvn.dateArrival;
      if (!arrivalDate) return false;

      // Handle different date formats
      let vvnDay: number, vvnMonth: number, vvnYear: number;

      if (arrivalDate.day !== undefined) {
        vvnDay = arrivalDate.day;
        vvnMonth = arrivalDate.month;
        vvnYear = arrivalDate.year;
      } else if (arrivalDate.date) {
        const d = new Date(arrivalDate.date);
        vvnDay = d.getDate();
        vvnMonth = d.getMonth() + 1;
        vvnYear = d.getFullYear();
      } else {
        return false;
      }

      return vvnDay === day && vvnMonth === month && vvnYear === year;
    });

    this.filteredVvns$.next(filtered);
  }

  public async refreshCranes(): Promise<void> {
    try {
      // Warm crane/resource cache; actual dock-specific cranes are fetched in loadCranesForDock.
      await this.physicalResourcesService.list();
    } catch {}
  }

  private async loadCranesForDock(dockId: string): Promise<void> {
    this.cranesLoading$.next(true);
    this.cranesError$.next(null);

    // Clear previous crane selections when dock changes
    this.craneOptions$.next([]);
    this.selectedCranes$.next([]);

    if (!dockId) {
      this.cranesLoading$.next(false);
      return;
    }

    try {
      const cranes = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
      const options = (cranes || []).map(crane => ({
        id: crane.PhysicalResourceId || '',
        desc: crane.Description || crane.PhysicalResourceId || ''
      })).filter((x: any) => !!x.id);
      this.craneOptions$.next(options);
    } catch (error: any) {
      console.error('Failed to load cranes for dock', dockId, error);
      this.cranesError$.next(this.t.translate('COMMON.LOAD_FAILED'));
    } finally {
      this.cranesLoading$.next(false);
    }
  }

  public async loadStaffForCrane(craneId: string): Promise<void> {
    if (!craneId) return;

    this.staffLoading$.next(true);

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
        const currentStaff = this.selectedStaffByCrane$.value[craneId] || [];
        if (currentStaff.length === 0) {
          const newMap = { ...this.selectedStaffByCrane$.value, [craneId]: [only] };
          this.selectedStaffByCrane$.next(newMap);
        }
      }
    } catch (e: any) {
      console.error('Failed to load staff for crane', craneId, e);
      const msg = (e && e.status === 401) ? this.t.translate('COMMON.NOT_AUTHORIZED') : this.t.translate('COMMON.LOAD_FAILED');
      this.notificationService.error(msg);
    } finally {
      this.staffLoading$.next(false);
    }
  }

  public refreshStaff(cranes?: string[] | null): void {
    const ids = Array.isArray(cranes) ? cranes : this.selectedCranes$.value;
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
      if (!ids.includes(k)) {
        delete currentOptions[k];
        changed = true;
      }
    }
    if (changed) {
      this.staffOptionsByCrane$.next(currentOptions);
    }

    // Also cleanup selected staff
    const currentStaff = { ...this.selectedStaffByCrane$.value };
    let staffChanged = false;
    for (const k of Object.keys(currentStaff)) {
      if (!ids.includes(k)) {
        delete currentStaff[k];
        staffChanged = true;
      }
    }
    if (staffChanged) {
      this.selectedStaffByCrane$.next(currentStaff);
    }
  }

  private async loadStaffForCranes(craneIds: string[]): Promise<void> {
    this.refreshStaff(craneIds);
  }

  // --- User Actions ---

  public setDate(date: string | null): void {
    this.selectedDate$.next(date);
  }

  public onDockSelected(dockId: string | null): void {
    this.filterDock$.next(dockId);
    this.selectedApprovedDock$.next(dockId);
  }

  public isCraneSelected(craneId: string): boolean {
    return this.selectedCranes$.value.includes(craneId);
  }

  public toggleCrane(craneId: string, checked: boolean): void {
    const current = this.selectedCranes$.value;
    if (checked) {
      if (!current.includes(craneId)) {
        this.selectedCranes$.next([...current, craneId]);
      }
    } else {
      this.selectedCranes$.next(current.filter(id => id !== craneId));
      // Also remove staff selection for this crane
      const staffByCrane = { ...this.selectedStaffByCrane$.value };
      delete staffByCrane[craneId];
      this.selectedStaffByCrane$.next(staffByCrane);
    }
  }

  public isStaffSelected(craneId: string, staffId: string): boolean {
    const staffByCrane = this.selectedStaffByCrane$.value;
    return staffByCrane[craneId]?.includes(staffId) || false;
  }

  public toggleStaff(craneId: string, staffId: string, checked: boolean): void {
    const staffByCrane = { ...this.selectedStaffByCrane$.value };

    if (!staffByCrane[craneId]) {
      staffByCrane[craneId] = [];
    }

    if (checked) {
      if (!staffByCrane[craneId].includes(staffId)) {
        staffByCrane[craneId] = [...staffByCrane[craneId], staffId];
      }
    } else {
      staffByCrane[craneId] = staffByCrane[craneId].filter(id => id !== staffId);
    }

    this.selectedStaffByCrane$.next(staffByCrane);
    this.filterStaffByCrane$.next(staffByCrane); // Sync with filter observable
  }


  public async fetchVvnsForDate(): Promise<void> {
    const date = this.selectedDate$.value;
    if (date) {
      this.filterVvnsByDate(date);
    }
  }

  // --- Regenerate Plans ---

  public async regeneratePlans(): Promise<void> {
    this.regenerating$.next(true);
    this.regenerationError$.next(null);
    this.regenerationSuccess$.next(null);

    try {
      const date = this.selectedDate$.value;
      if (!date) {
        throw new Error('No date selected');
      }

      const parts = date.split('-');
      const [year, month, day] = parts.map(Number);

      const dockId = this.filterDock$.value || this.selectedApprovedDock$.value;
      const algorithm = 'auto'; // Always use automatic algorithm

      // Build payload
      const payload = {
        day: day,
        month: month,
        year: year,
        author: 'logistics-operator', // TODO: get from auth service
        algorithm: algorithm,
        dockId: dockId
      };

      const response: any = await firstValueFrom(this.vvnsService.regeneratePlansForDay(payload));

      this.regenerationSuccess$.next(
        this.t.translate('OPERATION_PLANS.REGENERATION_SUCCESS') ||
        `Successfully regenerated ${response?.regeneratedPlans?.length || 0} operation plans`
      );

      this.notificationService.success(this.regenerationSuccess$.value || 'Plans regenerated successfully');

      // Reload VVNs without plans
      await this.loadAllVvnsWithoutPlans();

      this.regenerating$.next(false);
    } catch (error: any) {
      console.error('Failed to regenerate plans', error);
      this.regenerationError$.next(error.error?.error || 'Failed to regenerate operation plans');
      this.notificationService.error(this.regenerationError$.value || 'Failed to regenerate plans');
      this.regenerating$.next(false);
    }
  }

  // --- View Details ---

  public openView(item: IVVNDTO): void {
    this.selectedItem$.next(item);
  }

  public closeView(): void {
    this.selectedItem$.next(null);
  }

  // --- Per-VVN Configuration Modal (like automatic component) ---

  public openConfigModal(item: IVVNDTO): void {
    const imo = item.imo || item.vesselIMO;
    if (!imo) {
      console.warn('[MissingPlansVM] Cannot open config modal: VVN has no IMO', item);
      return;
    }

    const schedules = this.schedules$.value;
    const existing = schedules[imo] || {
      vesselIMO: imo,
      requestedArrivalHour: 0, // Default arrival at start of day
      latestDepartureHour: 23, // Default departure at end of day
      unloadHours: null,
      loadHours: null
    };

    // Prepare edited model
    const editedCopy: any = { ...existing };

    // Determine if load/unload are allowed based on cargo manifest
    const cargoManifest = (item as any).cargoManifest;
    const allowsLoad = cargoManifest?.loading === true;
    const allowsUnload = cargoManifest?.unloading === true;

    this.modalAllowsLoad$.next(allowsLoad);
    this.modalAllowsUnload$.next(allowsUnload);

    // If load/unload are not allowed, set to 0
    if (!allowsUnload) editedCopy.unloadHours = 0;
    if (!allowsLoad) editedCopy.loadHours = 0;

    // Auto-calculate hours from container count if not already set
    if (cargoManifest) {
      const containerCount = cargoManifest.containers?.length || 0;
      if (editedCopy.unloadHours == null && allowsUnload) {
        editedCopy.unloadHours = containerCount > 0 ? Math.max(1, containerCount) : 1;
      }
      if (editedCopy.loadHours == null && allowsLoad) {
        editedCopy.loadHours = containerCount > 0 ? Math.max(1, containerCount) : 1;
      }
    }

    this.editedSchedule$.next(editedCopy);
    this.showConfigModalFor$.next(imo);
    this.modalSubmitted$.next(false);
  }

  public closeConfigModal(): void {
    this.showConfigModalFor$.next(null);
    this.editedSchedule$.next({});
    this.modalSubmitted$.next(false);
  }

  public saveConfigFromModal(): void {
    const imo = this.showConfigModalFor$.value;
    if (!imo) return;

    this.modalSubmitted$.next(true);
    const edited = this.editedSchedule$.value;

    // Validate required fields
    const needsUnload = this.modalAllowsUnload$.value;
    const needsLoad = this.modalAllowsLoad$.value;

    const valid = edited.requestedArrivalHour != null &&
      edited.latestDepartureHour != null &&
      (!needsUnload || edited.unloadHours != null) &&
      (!needsLoad || edited.loadHours != null);

    if (!valid) {
      console.warn('[MissingPlansVM] Validation failed: missing required fields');
      return;
    }

    // Save configuration
    const schedules = { ...this.schedules$.value };
    schedules[imo] = {
      vesselIMO: imo,
      requestedArrivalHour: edited.requestedArrivalHour ?? 0,
      latestDepartureHour: edited.latestDepartureHour ?? 23,
      unloadHours: !needsUnload ? 0 : (edited.unloadHours ?? 0),
      loadHours: !needsLoad ? 0 : (edited.loadHours ?? 0),
      configured: true,
      allowsLoad: needsLoad,
      allowsUnload: needsUnload
    };

    this.schedules$.next(schedules);

    // Update vvnKeys list
    const keys = Object.keys(schedules);
    this.vvnKeys$.next(keys);

    console.log('[MissingPlansVM] Saved configuration for IMO:', imo, schedules[imo]);

    this.closeConfigModal();
  }

  public isScheduleComplete(schedule: any): boolean {
    return schedule?.configured === true;
  }

  // --- Run Automatic Algorithm ---

  private normalizeAlgorithmKey(raw: any): 'OTIMA' | 'EVOLUTIVA' | 'HEURISTICA' | null {
    if (!raw) return null;
    const s = String(raw).toUpperCase();
    if (s.includes('OTIMA') || s.includes('ÓTIMA') || s.includes('OPTIMA')) return 'OTIMA';
    if (s.includes('EVOLUTIVA')) return 'EVOLUTIVA';
    if (s.includes('HEURISTICA') || s.includes('HEURÍSTICA')) return 'HEURISTICA';
    return null;
  }

  private extractAlgorithmFromMessage(message: string | null | undefined): string | null {
    if (!message) return null;
    const m = message.match(/Algorithm:\s*([^.]+)\./i);
    if (m && m[1]) return m[1].trim();
    if (message.toUpperCase().includes('OTIMA')) return 'OTIMA (Algoritmo Forca Bruta)';
    if (message.toUpperCase().includes('EVOLUTIVA')) return 'EVOLUTIVA (Algoritmo Genetico)';
    if (message.toUpperCase().includes('HEURISTICA')) return 'HEURISTICA (Algoritmo Greedy)';
    return null;
  }

  public async runAutomatic(): Promise<void> {
    console.log('[MissingPlansVM] runAutomatic called');

    // Validations
    if (!this.selectedDate$.value) {
      console.warn('[MissingPlansVM] No date selected');
      return;
    }

    const configuredVvns = this.vvnKeys$.value;
    if (configuredVvns.length === 0) {
      console.warn('[MissingPlansVM] No VVNs configured');
      return;
    }

    const effectiveDock = this.filterDock$.value || this.selectedApprovedDock$.value;
    const effectiveCranes = [...this.selectedCranes$.value];
    const staffUnion = this.getSelectedStaffUnion();

    if (!effectiveDock) {
      console.warn('[MissingPlansVM] No dock selected');
      return;
    }

    if (effectiveCranes.length === 0) {
      console.warn('[MissingPlansVM] No cranes selected');
      return;
    }

    if (staffUnion.length === 0) {
      console.warn('[MissingPlansVM] No staff selected');
      return;
    }

    console.log('[MissingPlansVM] Starting automatic algorithm execution', {
      dock: effectiveDock,
      cranes: effectiveCranes,
      staff: staffUnion,
      vvns: configuredVvns
    });

    // Clear previous results
    this.scheduleTable$.next([]);
    this.totalDelay$.next(null);
    this.craneSummary$.next([]);
    this.totalCraneHours$.next(null);
    this.runAttempted$.next(true);
    this.inProgress$.next(true);

    // Build payload using mapper (includes all required fields)
    const payload = mapToMultiCraneSchedulingPayloadDTO(
      this.schedules$.value,
      this.vvnKeys$.value,
      effectiveDock,
      effectiveCranes,
      staffUnion
    );

    console.log('[MissingPlansVM] Payload:', payload);
    console.log('[MissingPlansVM] Using automatic algorithm');

    const longTimer = setTimeout(() => {
      this.longRunningFlag$.next(true);
      console.log('[MissingPlansVM] Algorithm taking longer than expected...');
    }, 3000);

    try {
      // Call automatic algorithm
      const obs = this.operationPlansService.runMultiCraneAuto(
        payload,
        effectiveDock,
        20, // popSize
        100, // maxGen
        5 // timeLimit
      );

      const response: any = await firstValueFrom(obs);
      const resp = response || {};
      clearTimeout(longTimer);

      console.log('[MissingPlansVM] Algorithm response:', resp);

      // Extract message and algorithm info
      this.lastRunMessage$.next(resp.message ?? null);
      const rawAlgo = resp.selectedAlgorithm ?? this.extractAlgorithmFromMessage(resp.message);
      const algoKey = this.normalizeAlgorithmKey(rawAlgo);
      this.lastRunAlgorithmKey$.next(algoKey);

      // Calculate stats
      const vesselCount = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule.length : configuredVvns.length;
      const scheduledVessels = Array.isArray(resp.orderedSchedule) ? resp.orderedSchedule.length : (resp.assignments?.length || 0);
      const unscheduledVessels = Math.max(0, vesselCount - scheduledVessels);
      this.lastRunStats$.next({ vesselCount, scheduledVessels, unscheduledVessels });

      // Build translated summary
      if (algoKey) {
        const tKey = 'OPERATION_PLANS.AUTOMATIC_ALGO_' + algoKey;
        const algoName = this.t.translate(tKey);
        this.lastRunAlgorithmLabelTranslated$.next(
          this.t.translate('OPERATION_PLANS.AUTOMATIC_SELECTED_ALGORITHM_LABEL').replace('{{algorithm}}', algoName)
        );

        let summary = this.t.translate('OPERATION_PLANS.AUTOMATIC_RUN_SUMMARY');
        summary = summary.replace('{{algorithm}}', algoName);
        summary = summary.replace('{{vesselCount}}', String(vesselCount));
        summary = summary.replace('{{scheduledVessels}}', String(scheduledVessels));
        summary = summary.replace('{{unscheduledVessels}}', String(unscheduledVessels));
        this.lastRunSummaryTranslated$.next(summary);
      } else {
        this.lastRunAlgorithmLabelTranslated$.next(null);
        this.lastRunSummaryTranslated$.next(null);
      }

      // Map automatic's algo key to base lastRunAlgorithm$ values
      try {
        let baseAlgo: 'bruteforce' | 'greedy' | 'genetic' | null = null;
        if (algoKey === 'OTIMA') baseAlgo = 'bruteforce';
        else if (algoKey === 'EVOLUTIVA') baseAlgo = 'genetic';
        else if (algoKey === 'HEURISTICA') baseAlgo = 'greedy';
        this.lastRunAlgorithm$.next(baseAlgo);
      } catch (e) {}

      // Process results
      if (resp.orderedSchedule && Array.isArray(resp.orderedSchedule)) {
        this.scheduleTable$.next(resp.orderedSchedule);
        console.log('[MissingPlansVM] Schedule table updated with', resp.orderedSchedule.length, 'entries');
      }

      if (resp.totalDelayHours != null) {
        this.totalDelay$.next(resp.totalDelayHours);
      }

      if (resp.craneUsages && Array.isArray(resp.craneUsages)) {
        this.craneSummary$.next(resp.craneUsages);
      }

      if (resp.totalCraneWorkedHours != null) {
        this.totalCraneHours$.next(resp.totalCraneWorkedHours);
      }

      console.log('[MissingPlansVM] Algorithm execution completed successfully');

    } catch (error) {
      clearTimeout(longTimer);
      console.error('[MissingPlansVM] Algorithm execution failed:', error);
    } finally {
      this.inProgress$.next(false);
      this.longRunningFlag$.next(false);
    }
  }

  private getSelectedStaffUnion(): string[] {
    const staffByCrane = this.filterStaffByCrane$.value;
    const allStaff = new Set<string>();
    Object.values(staffByCrane).forEach(list => {
      if (Array.isArray(list)) {
        list.forEach(s => allStaff.add(s));
      }
    });
    return Array.from(allStaff);
  }

  public formatHour(hour: number | null | undefined): string {
    if (hour == null) return '-';
    return `${hour}h`;
  }

  public clearAll(): void {
    this.scheduleTable$.next([]);
    this.totalDelay$.next(null);
    this.craneSummary$.next([]);
    this.totalCraneHours$.next(null);
    this.runAttempted$.next(false);
    this.lastRunMessage$.next(null);
    this.lastRunAlgorithmKey$.next(null);
    this.lastRunStats$.next(null);
    this.lastRunSummaryTranslated$.next(null);
    this.lastRunAlgorithmLabelTranslated$.next(null);
    this.lastRunAlgorithm$.next(null);
    console.log('[MissingPlansVM] All results cleared');
  }

  // --- Utility Methods ---

  public displayDate(d?: any): string {
    if (!d) return '-';

    if (d.day !== undefined && d.month !== undefined && d.year !== undefined) {
      return `${d.day}/${d.month}/${d.year}`;
    }

    if (d.date) {
      try {
        const date = new Date(d.date);
        return date.toLocaleDateString();
      } catch {
        return d.date;
      }
    }

    try {
      const date = new Date(d);
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString();
      }
    } catch {}

    return '-';
  }
}

