import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AccessLogService } from '../data/access_log.service';
import { AccessLogItem, PagedResult } from '../data/access_log.model';
import { firstValueFrom } from 'rxjs';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';

/**
 * Admin Access Log List Component
 *
 * Displays a paginated list of access log entries for administrative review.
 */
@Component({
  selector: 'app-admin-access-log-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin-access-log-list.component.html',
  styleUrls: ['./admin-access-log-list.component.css'],
  host: { class: 'page-admin-access-log' }
})

/**
 * AdminAccessLogListComponent
 *
 * Component for displaying and managing a paginated list of access log entries in the admin interface.
 */
export class AdminAccessLogListComponent {
  private svc = inject(AccessLogService);
  t = inject(TranslationService);
  private notifier = inject(NotificationService);

  /**
   * Current page number signal
   */
  page = signal(1);

  /**
   * Number of items per page (now a signal so template and computed values react)
   */
  pageSize = signal(50);

  /**
   * Total number of access log entries signal
   */
  total = signal(0);

  /**
   * List of access log items signal
   */
  items = signal<AccessLogItem[]>([]);

  /**
   * Loading state signal
   */
  loading = signal(false);

  /**
   * Total number of pages computed signal
   */
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));

  /**
   * Constructor
   */
  constructor() {
    void this.reload();
  }

  /**
   * Reload the access log entries for the current page
   */
  async reload(): Promise<void> {
    this.loading.set(true);
    try {
      const res: PagedResult<AccessLogItem> = await firstValueFrom(this.svc.get(this.page(), this.pageSize()));
      this.total.set(res.total ?? 0);
      this.items.set(res.items ?? []);
    } catch (err: any) {
      let msg = this.t.translate('ERRORS.FAILED_LOAD') || 'Failed to load data';
      if (err?.status === 401) msg = 'Not authenticated (401)';
      else if (err?.status === 403) msg = 'Not authorized (403)';
      this.notifier.error(msg);
      this.items.set([]);
      this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Go to the next page of access log entries
   */
  next(): void {
    if (this.page() < this.totalPages()) {
      this.page.update(p => p + 1);
      void this.reload();
    }
  }

  /**
   * Go to the previous page of access log entries
   */
  prev(): void {
    if (this.page() > 1) {
      this.page.update(p => p - 1);
      void this.reload();
    }
  }

  /**
   * Handle page size change
   * @param v New page size
   */
  onPageSizeChange(v: number): void {
    this.pageSize.set(Number(v) || 50);
    this.page.set(1);
    void this.reload();
  }

  /**
   * Handle page size selection change event
   * @param event Event object
   */
  onPageSizeSelectChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    const raw = target ? target.value : '';
    this.onPageSizeChange(Number(raw));
  }

  /**
   * Format the timestamp of an access log item for display
   * @param it Access log item
   * @returns Formatted timestamp string
   */
  formatTime(it: AccessLogItem): string {
    const raw = it.timestamp;
    if (!raw) return '-';
    try {
      const d = new Date(raw);
      return isNaN(d.getTime()) ? raw : d.toLocaleString();
    } catch { return raw; }
  }

  /**
   * TrackBy function for access log items by index
   * @param index - Index of the item
   * @param _item - Access log item
   * @returns Index of the item
   */
  trackByIndex(index: number, _item: AccessLogItem): number {
    return index;
  }
}
