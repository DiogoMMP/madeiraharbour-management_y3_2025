import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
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

  public t = inject(TranslationService);

  loading = signal(true);
  errorMessage = signal<string | null>(null);
  allVves = signal<VesselVisitExecutionDTO[]>([]);
  completeConfirmVve = signal<VesselVisitExecutionDTO | null>(null);

  // Filters
  searchVveId = signal('');
  searchVesselImo = signal('');
  searchStatus = signal('');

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
  }
}

