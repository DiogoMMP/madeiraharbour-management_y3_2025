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

  ngOnInit(): void {
    // Initial load or any setup logic can go here
  }

  /**
   * Handlers used by ngModel inputs — keep behaviour similar to docks list (update subjects and search)
   */
  onStartDateChange(value: string | null): void {
    this.startDateFilter = value || null;
    this.vm.searchStartDate$.next(this.startDateFilter);
    this.vm.search();
  }

  onEndDateChange(value: string | null): void {
    this.endDateFilter = value || null;
    this.vm.searchEndDate$.next(this.endDateFilter);
    this.vm.search();
  }

  onVesselImoChange(value: string | null): void {
    const v = (value || '').trim() || null;
    this.vesselImoFilter = v;
    this.vm.searchVesselImo$.next(this.vesselImoFilter);
    this.vm.search();
  }

  /**
   * Clear search filters and results (used by the clear button)
   */
  clearFilters(): void {
    this.startDateFilter = null;
    this.endDateFilter = null;
    this.vesselImoFilter = null;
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
   * Navigate to plan details (if needed in future)
   */
  viewPlanDetails(planId: string): void {
    // TODO: Implement when detail view is needed
    console.log('View details for plan:', planId);
  }

  /**
   * Navigate to edit plan
   */
  editPlan(planId: string): void {
    console.log('Editing plan:', planId);
    this.router.navigate(['/operation-plans/edit', planId]);
  }

  /**
   * Export results to CSV (optional feature)
   */
  exportToCSV(): void {
    const plans = this.vm.filteredPlans$.getValue();
    if (plans.length === 0) {
      return;
    }

    // Create CSV content
    const headers = ['ID', 'Vessel IMO', 'Date', 'Start Time', 'End Time', 'Docks', 'Resources', 'Staff', 'Algorithm', 'Author'];
    const rows = plans.map(plan => [
      plan.id || 'N/A',
      plan.imo,
      this.vm.formatDate(plan.day),
      `${this.vm['getEarliestStartHour'](plan)}:00`,
      `${this.vm['getLatestEndHour'](plan)}:00`,
      this.vm.getDocksSummary(plan),
      this.vm.getResourcesSummary(plan),
      this.vm.getStaffSummary(plan),
      plan.algorithm,
      plan.author
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `operation-plans-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
