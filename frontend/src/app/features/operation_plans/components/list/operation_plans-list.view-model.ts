import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// Services
import { OperationPlansService } from '../../services/operation_plans.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';

// Models & DTOs
import { IOperationPlanDTO, IDateDTO } from '../../dto/operation-plan.dto';

/**
 * ViewModel for listing and searching Operation Plans (US 4.1.3)
 * Manages state and business logic for the operation plans list view
 */
@Injectable()
export class OperationPlansListViewModel {

  // --- INJECTIONS ---
  protected opService: OperationPlansService = inject(OperationPlansService);
  protected notification: NotificationService = inject(NotificationService);
  protected tService: TranslationService = inject(TranslationService);

  constructor() {}

  // --- STATE: Search Criteria ---
  searchStartDate$ = new BehaviorSubject<string | null>(null);
  searchEndDate$ = new BehaviorSubject<string | null>(null);
  searchVesselImo$ = new BehaviorSubject<string | null>(null);

  // --- STATE: Results ---
  readonly operationPlans$ = new BehaviorSubject<IOperationPlanDTO[]>([]);
  readonly filteredPlans$ = new BehaviorSubject<IOperationPlanDTO[]>([]);

  // --- STATE: UI Flags ---
  readonly loading$ = new BehaviorSubject<boolean>(false);
  readonly error$ = new BehaviorSubject<string | null>(null);
  readonly hasSearched$ = new BehaviorSubject<boolean>(false);

  // --- STATE: Sorting ---
  sortField$ = new BehaviorSubject<string | null>(null);
  sortDirection$ = new BehaviorSubject<'asc' | 'desc'>('asc');

  // =================================================================================================
  //  LOGIC: SEARCH
  // =================================================================================================

  /**
   * Search operation plans based on criteria
   * Supports: date range only, vessel IMO only, or both
   */
  search(): void {
    const startDate = this.searchStartDate$.getValue();
    const endDate = this.searchEndDate$.getValue();
    const vesselImo = this.searchVesselImo$.getValue();

    this.loading$.next(true);
    this.error$.next(null);
    this.hasSearched$.next(true);

    let searchObservable: Observable<IOperationPlanDTO[]>;

    // Determine which endpoint to call based on provided criteria
    if (vesselImo && startDate) {
      // Both vessel and date range
      searchObservable = this.opService.getOperationPlansByVesselImoAndDateRange(
        vesselImo,
        startDate,
        endDate || undefined
      );
    } else if (vesselImo) {
      // Vessel IMO only
      searchObservable = this.opService.getOperationPlansByVesselImo(vesselImo);
    } else if (startDate) {
      // Date range only
      searchObservable = this.opService.getOperationPlansByDateRange(startDate, endDate || undefined);
    } else {
      // No criteria - get all
      searchObservable = this.opService.getAllOperationPlans();
    }

    searchObservable.subscribe({
      next: (plans) => {
        this.operationPlans$.next(plans);
        this.filteredPlans$.next(plans);
        this.loading$.next(false);

        if (plans.length === 0) {
          this.notification.info(this.tService.translate('OPERATION_PLANS.NO_PLANS_FOUND'));
        } else {
          this.notification.success(
            this.tService.translate('OPERATION_PLANS.PLANS_LOADED')
              ?.replace('{count}', String(plans.length))
          );
        }
      },
      error: (err) => {
        console.error('Failed to search operation plans', err);
        const errorMsg = err?.error?.message || err?.message || this.tService.translate('OPERATION_PLANS.SEARCH_ERROR');
        this.error$.next(errorMsg);
        this.loading$.next(false);
        this.notification.error(errorMsg);
      }
    });
  }

  /**
   * Clear search and results
   */
  clearSearch(): void {
    this.searchStartDate$.next(null);
    this.searchEndDate$.next(null);
    this.searchVesselImo$.next(null);
    this.operationPlans$.next([]);
    this.filteredPlans$.next([]);
    this.hasSearched$.next(false);
    this.error$.next(null);
    this.sortField$.next(null);
    this.sortDirection$.next('asc');
  }

  // =================================================================================================
  //  LOGIC: SORTING
  // =================================================================================================

  /**
   * Sort the current list by a given field
   * @param field - The field to sort by (e.g., 'startTime', 'vesselImo', 'dock')
   */
  sortBy(field: string): void {
    const currentField = this.sortField$.getValue();
    const currentDirection = this.sortDirection$.getValue();

    // Toggle direction if clicking the same field
    let newDirection: 'asc' | 'desc' = 'asc';
    if (currentField === field) {
      newDirection = currentDirection === 'asc' ? 'desc' : 'asc';
    }

    this.sortField$.next(field);
    this.sortDirection$.next(newDirection);

    const plans = [...this.filteredPlans$.getValue()];

    plans.sort((a, b) => {
      let valueA: any;
      let valueB: any;

      switch (field) {
        case 'vesselImo':
          valueA = a.imo;
          valueB = b.imo;
          break;
        case 'date':
          valueA = this.dateToComparable(a.day);
          valueB = this.dateToComparable(b.day);
          break;
        case 'startTime':
          valueA = this.getEarliestStartHour(a);
          valueB = this.getEarliestStartHour(b);
          break;
        case 'endTime':
          valueA = this.getLatestEndHour(a);
          valueB = this.getLatestEndHour(b);
          break;
        case 'dock':
          valueA = this.getPrimaryDock(a);
          valueB = this.getPrimaryDock(b);
          break;
        case 'algorithm':
          valueA = a.algorithm;
          valueB = b.algorithm;
          break;
        case 'author':
          valueA = a.author;
          valueB = b.author;
          break;
        default:
          return 0;
      }

      if (valueA < valueB) return newDirection === 'asc' ? -1 : 1;
      if (valueA > valueB) return newDirection === 'asc' ? 1 : -1;
      return 0;
    });

    this.filteredPlans$.next(plans);
  }

  // =================================================================================================
  //  HELPER METHODS
  // =================================================================================================

  /**
   * Convert IDateDTO to comparable number (YYYYMMDD)
   */
  private dateToComparable(date: IDateDTO): number {
    return date.year * 10000 + date.month * 100 + date.day;
  }

  /**
   * Get the earliest start hour from operations
   */
  private getEarliestStartHour(plan: IOperationPlanDTO): number {
    if (!plan.operations || plan.operations.length === 0) return 0;
    return Math.min(...plan.operations.map(op => op.timeWindow.startHour));
  }

  /**
   * Get the latest end hour from operations
   */
  private getLatestEndHour(plan: IOperationPlanDTO): number {
    if (!plan.operations || plan.operations.length === 0) return 0;
    return Math.max(...plan.operations.map(op => op.timeWindow.endHour));
  }

  /**
   * Get primary dock (first dock in the list)
   */
  private getPrimaryDock(plan: IOperationPlanDTO): string {
    if (!plan.docks || plan.docks.length === 0) return '';
    return plan.docks[0].dockId;
  }

  /**
   * Format IDateDTO to string (YYYY-MM-DD)
   */
  formatDate(date: IDateDTO): string {
    if (!date) return 'N/A';
    const month = String(date.month).padStart(2, '0');
    const day = String(date.day).padStart(2, '0');
    return `${date.year}-${month}-${day}`;
  }

  /**
   * Get resources summary (comma-separated resource IDs)
   */
  getResourcesSummary(plan: IOperationPlanDTO): string {
    if (!plan.resources || plan.resources.length === 0) return 'N/A';
    return plan.resources.map(r => r.resourceId).join(', ');
  }

  /**
   * Get staff summary (comma-separated staff IDs)
   */
  getStaffSummary(plan: IOperationPlanDTO): string {
    if (!plan.staff || plan.staff.length === 0) return 'N/A';
    return plan.staff.map(s => s.staffId).join(', ');
  }

  /**
   * Get docks summary (comma-separated dock IDs)
   */
  getDocksSummary(plan: IOperationPlanDTO): string {
    if (!plan.docks || plan.docks.length === 0) return 'N/A';
    return plan.docks.map(d => d.dockId).join(', ');
  }
}

