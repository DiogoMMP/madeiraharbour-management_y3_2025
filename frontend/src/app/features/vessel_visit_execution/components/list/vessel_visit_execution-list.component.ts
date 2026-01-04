import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { VesselVisitExecutionDTO } from '../../models/vessel_visit_execution.model';

/**
 * Component for listing all Vessel Visit Executions (VVE)
 */
@Component({
  selector: 'app-vve-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './vessel_visit_execution-list.component.html',
  styleUrls: ['./vessel_visit_execution-list.component.css']
})
export class VesselVisitExecutionListComponent implements OnInit {
  private vveService = inject(VesselVisitExecutionService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);

  public t = inject(TranslationService);

  loading = signal(true);
  errorMessage = signal<string | null>(null);
  allVves = signal<VesselVisitExecutionDTO[]>([]);
  completeConfirmVve = signal<VesselVisitExecutionDTO | null>(null);

  // Filters
  searchVveId = signal('');
  searchVesselImo = signal('');
  searchStatus = signal('');
  startDate = signal('');
  endDate = signal('');

  // Filtered VVEs based on search criteria
  filteredVves = computed(() => {
    let vves = this.allVves();

    const vveId = this.searchVveId().toLowerCase().trim();
    if (vveId) {
      vves = vves.filter(v => v.vveId.toLowerCase().includes(vveId));
    }

    const vesselImo = this.searchVesselImo().toLowerCase().trim();
    if (vesselImo) {
      vves = vves.filter(v => v.vesselIMO.toLowerCase().includes(vesselImo));
    }

    const status = this.searchStatus().toLowerCase().trim();
    if (status) {
      vves = vves.filter(v => v.status.toLowerCase() === status);
    }

    return vves;
  });

  ngOnInit(): void {
    this.loadVves();
  }

  /**
   * Load all VVEs
   */
  loadVves(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.vveService.getAllVves().subscribe({
      next: (response: any) => {
        this.allVves.set(response.data);
        this.loading.set(false);
      },
      error: (err: any) => {
        console.error('Failed to load VVEs', err);
        this.errorMessage.set(this.t.translate('VVE.ERROR_LOAD_VVES'));
        this.loading.set(false);
      }
    });
  }

  /**
   * Filter VVEs by date range
   */
  filterByDateRange(): void {
    const start = this.startDate();
    const end = this.endDate();

    if (!start || !end) {
      this.notificationService.error(this.t.translate('VVE.SELECT_BOTH_DATES'));
      return;
    }

    // Convert to ISO format for backend
    const startISO = new Date(start).toISOString();
    const endISO = new Date(end).toISOString();

    this.loading.set(true);
    this.errorMessage.set(null);

    this.vveService.getVvesByDateRange(startISO, endISO).subscribe({
      next: (response: any) => {
        this.allVves.set(response.data);
        this.loading.set(false);
        this.notificationService.success(
          this.t.translate('VVE.FILTERED_RESULTS').replace('{count}', response.count)
        );
      },
      error: (err: any) => {
        console.error('Failed to filter VVEs by date range', err);
        this.errorMessage.set(this.t.translate('VVE.ERROR_FILTER_DATE_RANGE'));
        this.loading.set(false);
      }
    });
  }

  /**
   * Complete a VVE
   */
  completeVve(vve: VesselVisitExecutionDTO): void {
    if (vve.status === 'Completed') {
      this.notificationService.info(this.t.translate('VVE.ALREADY_COMPLETED'));
      return;
    }

    this.completeConfirmVve.set(vve);
  }

  confirmComplete(): void {
    const vve = this.completeConfirmVve();
    if (!vve) return;

    this.loading.set(true);

    this.vveService.completeVve(vve.vveId).subscribe({
      next: () => {
        this.notificationService.success(
          this.t.translate('VVE.COMPLETED').replace('{id}', vve.vveId)
        );
        this.completeConfirmVve.set(null);
        this.loadVves(); // Reload the list
      },
      error: (err: any) => {
        console.error('Failed to complete VVE', err);
        const errorMsg = err.error?.error || err.error?.message || err.message;
        this.notificationService.error(
          this.t.translate('VVE.FAILED_COMPLETE') + (errorMsg ? ': ' + errorMsg : '')
        );
        this.loading.set(false);
      }
    });
  }

  cancelComplete(): void {
    this.completeConfirmVve.set(null);
  }

  /**
   * Get status badge class
   */
  getStatusClass(status: string): string {
    switch (status.toLowerCase()) {
      case 'inprogress':
        return 'status-in-progress';
      case 'completed':
        return 'status-completed';
      case 'cancelled':
        return 'status-cancelled';
      default:
        return 'status-unknown';
    }
  }

  /**
   * Format date-time for display
   */
  formatDateTime(isoString: string): string {
    if (!isoString) return 'N/A';
    try {
      const date = new Date(isoString);
      return date.toLocaleString();
    } catch {
      return isoString;
    }
  }

  /**
   * Clear all filters
   */
  clearFilters(): void {
    this.searchVveId.set('');
    this.searchVesselImo.set('');
    this.searchStatus.set('');
    this.startDate.set('');
    this.endDate.set('');
    this.loadVves(); // Reload all VVEs
  }

  // Navigate helper to go to update operations page
  navigateToUpdateOperations(vveId: string) {
    if (!vveId) return;
    console.debug('Attempting navigation to update-operations for VVE:', vveId);
    // First try the normal navigate with array (respects Router config)
    this.router.navigate(['/vessel-visit-executions', 'update-operations', vveId]).then(success => {
      if (!success) {
        // Fallback: try navigateByUrl with encoded id
        console.warn('Router.navigate returned false; falling back to navigateByUrl');
        this.router.navigateByUrl(`/vessel-visit-executions/update-operations/${encodeURIComponent(vveId)}`).catch(err => {
          console.error('Fallback navigateByUrl failed', err);
          this.notificationService.error(this.t.translate('ERRORS.NAVIGATION_FAILED') || 'Navigation failed.');
        });
      }
    }).catch(err => {
      console.error('Router.navigate threw error, trying fallback', err);
      this.router.navigateByUrl(`/vessel-visit-executions/update-operations/${encodeURIComponent(vveId)}`).catch(err2 => {
        console.error('Fallback navigateByUrl failed', err2);
        // Final hard fallback: force a full page load to the target URL. This bypasses Angular router and helps
        // determine whether the route/route chunk or guards are at fault.
        try {
          const target = `/vessel-visit-executions/update-operations/${encodeURIComponent(vveId)}`;
          console.warn('Forcing full-page navigation to', target);
          window.location.href = target;
        } catch (err3) {
          console.error('Hard navigation fallback failed', err3);
          this.notificationService.error(this.t.translate('ERRORS.NAVIGATION_FAILED') || 'Navigation failed.');
        }
      });
    });
  }
}

