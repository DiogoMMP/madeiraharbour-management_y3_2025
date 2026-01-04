import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

// Services & ViewModel
import { OperationPlansListViewModel } from './operation_plans-list.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';

/**
 * Component for listing and searching Operation Plans (US 4.1.3)
 *
 * Features:
 * - Search by date range (single day or period)
 * - Search by vessel IMO
 * - Combined search (date + IMO)
 * - Sortable table columns
 * - Displays plan summaries with key information
 */
@Component({
  selector: 'app-operation-plans-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './operation_plans-list.component.html',
  styleUrls: ['./operation_plans-list.component.css'],
  providers: [OperationPlansListViewModel]
})
export class OperationPlansListComponent implements OnInit {

  // Injections
  private router = inject(Router);

  public vm = inject(OperationPlansListViewModel);
  public t = inject(TranslationService);

  // Local filter state (used with ngModel)
  public startDateFilter: string | null = null;
  public endDateFilter: string | null = null;
  public vesselImoFilter: string | null = null;

  // Local UI state
  showAdvancedFilters = signal(false);

  // Sort UI state
  public sortField: string | null = null;

  // Debounce timer for search scheduling (prevents duplicate rapid searches / notifications)
  private searchDebounceTimer: any = null;
  private readonly SEARCH_DEBOUNCE_MS = 200;

  private scheduleSearch(): void {
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    this.searchDebounceTimer = setTimeout(() => {
      this.vm.search();
      this.searchDebounceTimer = null;
    }, this.SEARCH_DEBOUNCE_MS);
  }

  /**
   * Called when the sort selection changes from the template.
   * Uses the existing sortBy(field) on the view-model as requested.
   */
  onSortChange(field: string | null): void {
    this.sortField = field || null;
    if (this.sortField) this.vm.sortBy(this.sortField);
  }

  ngOnInit(): void {
    // Initial load or any setup logic can go here
  }

  /**
   * Handlers used by ngModel inputs — keep behaviour similar to docks list (update subjects and search)
   */
  onStartDateChange(value: Event | string | null): void {
    const v = typeof value === 'string' ? value : (value?.target as HTMLInputElement)?.value || null;
    this.startDateFilter = (v as string) || null;
    this.vm.searchStartDate$.next(this.startDateFilter);
    this.scheduleSearch();
  }

  onEndDateChange(value: Event | string | null): void {
    const v = typeof value === 'string' ? value : (value?.target as HTMLInputElement)?.value || null;
    this.endDateFilter = (v as string) || null;
    this.vm.searchEndDate$.next(this.endDateFilter);
    this.scheduleSearch();
  }

  onVesselImoChange(value: string | null): void {
    this.vesselImoFilter = (value || '').trim() || null;
    this.vm.searchVesselImo$.next(this.vesselImoFilter);
    this.scheduleSearch();
  }

  /**
   * Clear search filters and results (used by the clear button)
   */
  clearFilters(): void {
    this.startDateFilter = null;
    this.endDateFilter = null;
    this.vesselImoFilter = null;
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
      this.searchDebounceTimer = null;
    }
    this.vm.clearSearch();
  }

  /**
   * Toggle advanced filters visibility
   */
  toggleAdvancedFilters(): void {
    this.showAdvancedFilters.set(!this.showAdvancedFilters());
  }

  /**
   * Handle sort by column
   */
  onSort(field: string): void {
    this.vm.sortBy(field);
  }

  /**
   * Get sort indicator for a column
   */
  getSortIndicator(field: string): string {
    const currentField = this.vm.sortField$.getValue();
    const direction = this.vm.sortDirection$.getValue();

    if (currentField !== field) return '';
    return direction === 'asc' ? '▲' : '▼';
  }

  /**
   * Navigate to edit plan
   */
  editPlan(planId: string): void {
    console.log('Editing plan:', planId);
    this.router.navigate(['/operation-plans/edit', planId]);
  }
}
