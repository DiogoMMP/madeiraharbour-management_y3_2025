import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../services/staff/staff.service';
import { VvnsService } from '../services/missing-plans.service';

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
  private docksService = inject(DocksService);
  private physicalResourcesService = inject(PhysicalResourcesService);
  private staffService = inject(StaffService);
  private notificationService = inject(NotificationService);
  private t = inject(TranslationService);

  // --- State: Date Selection ---
  public readonly selectedDate$ = new BehaviorSubject<string | null>(null);

  // --- State: Dock Selection ---
  public readonly selectedDock$ = new BehaviorSubject<string | null>(null);
  public readonly dockOptions$ = new BehaviorSubject<{ id: string; name?: string }[]>([]);
  public readonly docksLoading$ = new BehaviorSubject<boolean>(false);
  public readonly docksError$ = new BehaviorSubject<string | null>(null);

  // --- State: Crane Selection ---
  public readonly selectedCranes$ = new BehaviorSubject<string[]>([]);
  public readonly craneOptions$ = new BehaviorSubject<{ id: string; desc?: string }[]>([]);
  public readonly cranesLoading$ = new BehaviorSubject<boolean>(false);
  public readonly cranesError$ = new BehaviorSubject<string | null>(null);

  // --- State: Staff Selection (per crane) ---
  public readonly selectedStaffByCrane$ = new BehaviorSubject<{ [craneId: string]: string[] }>({});
  public readonly staffOptionsByCrane$ = new BehaviorSubject<{ [craneId: string]: { id: string; name?: string }[] }>({});
  public readonly staffLoading$ = new BehaviorSubject<boolean>(false);

  // --- State: Algorithm Selection ---
  public readonly selectedAlgorithm$ = new BehaviorSubject<string>('auto');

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

      // Load available docks
      this.loadDocks().catch(error => {
        console.error('[MissingPlansViewModel] Error loading docks:', error);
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
    // When date changes, filter VVNs and reset selections
    this.selectedDate$.subscribe(date => {
      if (date) {
        this.filterVvnsByDate(date);
        // Reset dock and dependent selections when date changes
        this.selectedDock$.next(null);
        this.selectedCranes$.next([]);
        this.selectedStaffByCrane$.next({});
      } else {
        // No date selected, show all VVNs
        this.filteredVvns$.next(this.allVvns$.value);
      }
      this.updateReadyState();
    });

    // When dock changes, load cranes for that dock
    this.selectedDock$.subscribe(dockId => {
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

    // Update ready state when algorithm changes
    this.selectedAlgorithm$.subscribe(() => {
      this.updateReadyState();
    });

    // Update ready state when staff selection changes
    this.selectedStaffByCrane$.subscribe(() => {
      this.updateReadyState();
    });
  }

  private updateReadyState(): void {
    const hasDate = !!this.selectedDate$.value;
    const hasDock = !!this.selectedDock$.value;
    const hasCranes = this.selectedCranes$.value.length > 0;
    const hasAlgorithm = !!this.selectedAlgorithm$.value;

    // Check if all cranes have at least one staff member selected
    const cranes = this.selectedCranes$.value;
    const staffByCrane = this.selectedStaffByCrane$.value;
    const hasStaffForAllCranes = cranes.every(craneId =>
      staffByCrane[craneId] && staffByCrane[craneId].length > 0
    );

    const ready = hasDate && hasDock && hasCranes && hasStaffForAllCranes && hasAlgorithm;
    this.isReadyToRegenerate$.next(ready);
  }

  // --- Data Loading Methods ---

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

  private async loadDocks(): Promise<void> {
    this.docksLoading$.next(true);
    this.docksError$.next(null);

    try {
      const docks = await firstValueFrom(this.docksService.getAll());
      const options = (docks || []).map(dock => ({
        id: dock.dockId || '',
        name: dock.dockName || dock.dockId || ''
      }));
      this.dockOptions$.next(options);
      this.docksLoading$.next(false);
    } catch (error: any) {
      console.error('Failed to load docks', error);
      this.docksError$.next('Failed to load docks');
      this.docksLoading$.next(false);
    }
  }

  private async loadCranesForDock(dockId: string): Promise<void> {
    this.cranesLoading$.next(true);
    this.cranesError$.next(null);

    try {
      const cranes = await this.physicalResourcesService.getCranesByAssignedDock(dockId);
      const options = (cranes || []).map(crane => ({
        id: crane.PhysicalResourceId || '',
        desc: crane.Description || crane.PhysicalResourceId || ''
      }));
      this.craneOptions$.next(options);
      this.cranesLoading$.next(false);
    } catch (error: any) {
      console.error('Failed to load cranes', error);
      this.cranesError$.next('Failed to load cranes for dock');
      this.cranesLoading$.next(false);
    }
  }

  private async loadStaffForCranes(craneIds: string[]): Promise<void> {
    this.staffLoading$.next(true);

    const staffMap: { [craneId: string]: { id: string; name?: string }[] } = {};

    try {
      for (const craneId of craneIds) {
        try {
          const staff = await firstValueFrom(this.staffService.getStaffAssignedToPhysicalResource(craneId));
          staffMap[craneId] = (staff || []).map((s: any) => ({
            id: s.id || s.staffId || '',
            name: s.name || s.fullName || s.id || s.staffId || ''
          }));
        } catch (error) {
          console.error(`Failed to load staff for crane ${craneId}`, error);
          staffMap[craneId] = [];
        }
      }

      this.staffOptionsByCrane$.next(staffMap);
      this.staffLoading$.next(false);
    } catch (error) {
      console.error('Failed to load staff', error);
      this.staffLoading$.next(false);
    }
  }

  // --- User Actions ---

  public setDate(date: string | null): void {
    this.selectedDate$.next(date);
  }

  public onDockSelected(dockId: string | null): void {
    this.selectedDock$.next(dockId);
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
  }

  public setAlgorithm(algorithm: string): void {
    this.selectedAlgorithm$.next(algorithm);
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

      const dockId = this.selectedDock$.value;
      const algorithm = this.selectedAlgorithm$.value;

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

