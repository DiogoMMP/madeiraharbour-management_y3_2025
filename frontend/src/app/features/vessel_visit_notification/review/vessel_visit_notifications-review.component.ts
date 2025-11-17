import { Component, OnDestroy, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO, SimpleDateDTO } from '../data/vessel_visit_notifications.model';
import { DocksService } from '../../docks/data/docks.service';
import { DockDTO } from '../../docks/data/docks.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { Subscription } from 'rxjs';

/**
 * Component for reviewing submitted Vessel Visit Notifications (VVNs).
 * Allows port authority officers to approve or reject VVNs.
 */
@Component({
  selector: 'app-vvn-review',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './vessel_visit_notifications-review.component.html',
  styleUrls: ['./vessel_visit_notifications-review.component.css']
})

/**
 * VesselVisitNotificationsReviewComponent class handles the review process of Vessel Visit Notifications (VVNs).
 */
export class VesselVisitNotificationsReviewComponent implements OnInit, OnDestroy {
  // explicitly type injected services to avoid template unknown errors
  /**
   * Translation service for handling multilingual support.
   */
  public t: TranslationService = inject(TranslationService);
  /**
   * Notification service for displaying messages to the user.
   * @private
   */
  private notifier: NotificationService = inject(NotificationService);

  /**
   * Subscription container for managing multiple subscriptions.
   * @private
   */
  private subs = new Subscription();

  /**
   * Loading state indicator.
   */
  loading = false;
  /**
   * Error message holder.
   */
  error: string | null = null;


  /**
   * List of submitted Vessel Visit Notifications (VVNs).
   */
  notifications: VesselVisitNotificationDTO[] = [];
  /**
   * Filtered list of VVNs based on search criteria. (send for submission)
   */
  filtered: VesselVisitNotificationDTO[] = [];

  /**
   * Currently selected VVN for viewing or action.
   */
  selectedItem: VesselVisitNotificationDTO | null = null;
  /**
   * Indicator for approve modal visibility.
   */
  approveModalOpen = false;
  /**
   * Indicator for reject modal visibility.
   */
  rejectModalOpen = false;

  /**
   * List of available docks for assignment upon approval.
   */
  docks: DockDTO[] = [];
  /**
   * Selected dock ID for approval.
   */
  selectedDockId = '';
  /**
   * Reason provided for approval.
   */
  approveReason = '';
  /**
   * Reason provided for rejection.
   */
  rejectReason = '';
  // officer id is now derived server-side from the HttpOnly cookie; no local state needed

  /**
   * Constructor for VesselVisitNotificationsReviewComponent.
   * @param vvnService The service for handling Vessel Visit Notifications.
   * @param docksService The service for handling dock data.
   * @param cdr ChangeDetectorRef for manual change detection.
   */
  constructor(
    private vvnService: VesselVisitNotificationsService,
    private docksService: DocksService,
    private cdr: ChangeDetectorRef
  ) {}

  /**
   * Initializes the component by loading translations, submitted VVNs, and docks.
   */
  ngOnInit(): void {
    void this.t.load(this.t.currentLang());
    this.loadSubmitted();
    this.loadDocks();
  }

  /**
   * Cleans up subscriptions when the component is destroyed.
   */
  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  /**
   * Loads submitted Vessel Visit Notifications (VVNs) from the service.
   * @private
   */
  private loadSubmitted(): void {
    this.loading = true;
    this.error = null;
    const s = this.vvnService.getByStatus('Submitted').subscribe({
      next: list => {
        // Only those explicitly in Submitted / Awaiting review
        this.notifications = (list || []).filter(n => (n.vvnStatus || '').toLowerCase() === 'submitted');
        this.filtered = [...this.notifications];
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Failed loading submitted VVNs', err);
        this.error = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load submitted notifications';
        this.loading = false;
        this.notifier.error(this.error);
        try { this.cdr.detectChanges(); } catch {}
      }
    });
    this.subs.add(s);
  }

  /**
   * Loads available docks from the service.
   * @private
   */
  private loadDocks(): void {
    const s = this.docksService.getAll().subscribe({
      next: list => { this.docks = list || []; try { this.cdr.detectChanges(); } catch {} },
      error: err => { console.error('Failed loading docks', err); this.docks = []; }
    });
    this.subs.add(s);
  }

  /**
   * Opens the detailed view for a selected Vessel Visit Notification (VVN).
   * @param item The selected VVN item to view.
   */
  openView(item: VesselVisitNotificationDTO) { this.selectedItem = item; }

  /**
   * Closes the detailed view of the selected Vessel Visit Notification (VVN).
   */
  closeView() { this.selectedItem = null; }

  /**
   * Opens the approval modal for a selected Vessel Visit Notification (VVN).
   * @param item The selected VVN item to approve.
   */
  openApprove(item: VesselVisitNotificationDTO) {
    this.selectedItem = item;
    this.selectedDockId = '';
    this.approveReason = '';
    this.approveModalOpen = true;
  }

  /**
   * Closes the approval modal.
   */
  cancelApprove() { this.approveModalOpen = false; this.selectedItem = null; }

  /**
   * Opens the rejection modal for a selected Vessel Visit Notification (VVN).
   * @param item The selected VVN item to reject.
   */
  openReject(item: VesselVisitNotificationDTO) {
    this.selectedItem = item;
    this.rejectReason = '';
    this.rejectModalOpen = true;
  }

  /**
   * Closes the rejection modal.
   */
  cancelReject() { this.rejectModalOpen = false; this.selectedItem = null; }

  /**
   * Confirms the approval of the selected Vessel Visit Notification (VVN).
   */
  confirmApprove() {
    if (!this.selectedItem) return;
    if (!this.selectedDockId) {
      this.notifier.error(this.t.translate('DOCKS.SELECT_REQUIRED') ?? 'Please select a dock.');
      return;
    }
    const vvnId = this.selectedItem.vesselVisitNotificationId || '';
    const rawReason = (this.approveReason || '');
    const sanitizedReason = rawReason.replace(/[\\/]/g, '-').replace(/\r?\n/g, ' ').trim();
    this.loading = true;
    const s = this.vvnService.approve(vvnId, this.selectedDockId, sanitizedReason || undefined).subscribe({
      next: _updated => {
        this.notifier.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.APPROVED') ?? 'Notification approved.');
        // update list: remove from submitted
        this.notifications = this.notifications.filter(n => n.vesselVisitNotificationId !== vvnId);
        this.filtered = this.filtered.filter(n => n.vesselVisitNotificationId !== vvnId);
        this.approveModalOpen = false;
        this.selectedItem = null;
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Approve failed', err);
        const msg = this.formatHttpError(err, 'Approve failed');
        this.notifier.error(msg);
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      }
    });
    this.subs.add(s);
  }

  /**
   * Confirms the rejection of the selected Vessel Visit Notification (VVN).
   */
  confirmReject() {
    if (!this.selectedItem) return;
    const vvnId = this.selectedItem.vesselVisitNotificationId || '';
    const rawReason = (this.rejectReason || '');
    const sanitizedReason = rawReason.replace(/[\\/]/g, '-').replace(/\r?\n/g, ' ').trim();
    const safeReason = sanitizedReason.length > 0 ? sanitizedReason : 'Disapproved!';
    this.loading = true;
    const s = this.vvnService.reject(vvnId, safeReason).subscribe({
      next: _updated => {
        this.notifier.success(this.t.translate('VESSEL_VISIT_NOTIFICATIONS.REJECTED') ?? 'Notification rejected.');
        // update list: remove from submitted
        this.notifications = this.notifications.filter(n => n.vesselVisitNotificationId !== vvnId);
        this.filtered = this.filtered.filter(n => n.vesselVisitNotificationId !== vvnId);
        this.rejectModalOpen = false;
        this.selectedItem = null;
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Reject failed', err);
        const msg = this.formatHttpError(err, 'Reject failed');
        this.notifier.error(msg);
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      }
    });
    this.subs.add(s);
  }

  /**
   * Formats Bay/Row/Tier values into a standardized string representation.
   * @param bay The bay number. Represents the bay position of a container on a vessel.
   * @param row The row number. Represents the row position of a container on a vessel.
   * @param tier The tier number. Represents the tier position of a container on a vessel.
   */
  formatBayRowTier(bay?: number | null, row?: number | null, tier?: number | null): string {
    const vals: (number | string | null | undefined)[] = [bay, row, tier];
    return vals.map(v => (v === null || v === undefined ? '-' : v)).join(' / ');
  }

  /**
   * Displays a date from either a provided ISO-like string or a DateDTO (day/month/year).
   * @param d The date to display, either as a string or a SimpleDateDTO object.
   */
  displayDate(d?: SimpleDateDTO | null): string {
    if (!d) return '-';
    const anyD: any = d as any;
    if (anyD && typeof anyD.date === 'string' && anyD.date) {
      return this.formatDate(anyD.date);
    }
    const day = (anyD?.day ?? null);
    const month = (anyD?.month ?? null);
    const year = (anyD?.year ?? null);
    if (typeof day === 'number' && typeof month === 'number' && typeof year === 'number' && day && month && year) {
      // Use UTC to avoid timezone shifts when formatting
      const jsDate = new Date(Date.UTC(year, month - 1, day));
      // Format explicitly as day-month-year (DD/MM/YYYY)
      return this.formatToDMY(jsDate);
    }
    return '-';
  }

  /**
   * Formats a date value into a localized string representation.
   * @param value The date value to format, which can be of any type.
   */
  formatDate(value?: unknown | null): string {
    if (value === null || value === undefined || value === '') return '-';
    try {
      const s = String(value);
      const d = new Date(s);
      if (isNaN(d.getTime())) return s;
      // Return only the date portion formatted as DD/MM/YYYY
      return this.formatToDMY(d);
    } catch {
      return String(value);
    }
  }

  /**
   * Helper to format a Date object as DD/MM/YYYY (day-month-year) consistently.
   * @param date Date instance to format
   */
  private formatToDMY(date: Date): string {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = String(date.getFullYear());
    return `${dd}/${mm}/${yyyy}`;
  }

  /**
   * Indicates whether any modal (view, approve, reject) is currently open.
   */
  get isModalOpen(): boolean {
    return !!(this.selectedItem || this.approveModalOpen || this.rejectModalOpen);
  }

  /**
   * Converts cargo type codes to human-readable labels.
   * @param raw The raw cargo type code or label.
   */
  cargoTypeLabel(raw: string | null | undefined): string {
    if (!raw) return '-';
    const map: Record<string,string> = {
      '1': this.t.translate('CONTAINER.TYPE_REGULAR') || 'Regular',
      'Regular': this.t.translate('CONTAINER.TYPE_REGULAR') || 'Regular',
      '2': this.t.translate('CONTAINER.TYPE_HAZARDOUS') || 'Hazardous',
      'Hazardous': this.t.translate('CONTAINER.TYPE_HAZARDOUS') || 'Hazardous',
      'Dangerous': this.t.translate('CONTAINER.TYPE_HAZARDOUS') || 'Hazardous',
      '3': this.t.translate('CONTAINER.TYPE_REFRIGERATED') || 'Refrigerated',
      'Refrigerated': this.t.translate('CONTAINER.TYPE_REFRIGERATED') || 'Refrigerated',
      '4': this.t.translate('CONTAINER.TYPE_OVERSIZED') || 'Oversized',
      'Oversized': this.t.translate('CONTAINER.TYPE_OVERSIZED') || 'Oversized'
    };
    return map[raw] ?? raw;
  }

  /**
   * Formats HTTP error responses into user-friendly messages.
   * @param err The error object received from an HTTP request.
   * @param fallback The fallback message to use if no specific details are found.
   * @private
   */
  private formatHttpError(err: any, fallback: string): string {
    const messages: string[] = [];
    try {
      if (err && typeof err === 'object') {
        const status = err.status;
        const statusText = err.statusText || '';
        if (status) messages.push(`HTTP ${status} ${statusText}`.trim());
        const body = err.error;
        if (body) {
          if (typeof body === 'string') {
            messages.push(body);
          } else if (Array.isArray(body)) {
            messages.push(...body.map((x: any) => String(x)));
          } else if (typeof body === 'object') {
            const b: any = body;
            if (Array.isArray(b.errorMessages)) messages.push(...b.errorMessages.map((x: any) => String(x)));
            if (Array.isArray(b.Errors)) messages.push(...b.Errors.map((x: any) => String(x)));
            if (b.errors && typeof b.errors === 'object') {
              for (const [field, val] of Object.entries(b.errors)) {
                const msg = Array.isArray(val) ? (val as any).join(' ') : String(val);
                messages.push(`${field}: ${msg}`);
              }
            }
            if (b.detail) messages.push(String(b.detail));
            if (b.title) messages.push(String(b.title));
            if (b.Message) messages.push(String(b.Message));
            if (b.message && typeof b.message === 'string') messages.push(b.message);
          }
        } else if (err.message) {
          messages.push(String(err.message));
        }
      }
    } catch {
      // ignore
    }
    if (messages.length === 0) messages.push(fallback);
    // Deduplicate and join like register (use ' - ')
    const uniq = Array.from(new Set(messages.filter(Boolean).map(m => String(m).trim())));
    return uniq.join(' - ');
  }

  /**
   * Prefer showing officer name first (if present), then id
   */
  getPortOfficerDisplay(item?: VesselVisitNotificationDTO | null): string {
    if (!item) return '-';
    const name = (item as any).portAuthorityOfficerName;
    if (name && typeof name === 'string' && name.trim().length > 0) return name.trim();
    if (item.portAuthorityOfficerId) return String(item.portAuthorityOfficerId);
    return '-';
  }

  /**
   * User-friendly decisions: "Officer Name — timestamp — status — reason"
   */
  formatDecision(dec: string, item: VesselVisitNotificationDTO | null): string {
    if (!dec) return '-';
    const officerNameFromItem = ((item as any)?.portAuthorityOfficerName ?? '').toString().trim();
    const officerIdFromItem = (item?.portAuthorityOfficerId ?? '').toString().trim();

    const idMatch = /OfficerId:\s*([^,]+)/i.exec(dec);
    const tsMatch = /Timestamp:\s*([^,]+)/i.exec(dec);
    const statusMatch = /Status:\s*([^,]+)/i.exec(dec);
    const reasonMatch = /Reason:\s*(.*?)(?:\s*\(Officer:.*\))?$/i.exec(dec);
    const nameMatch = /\(Officer:\s*([^)]+)\)/i.exec(dec);

    const extractedId = (idMatch?.[1] || '').trim();
    const extractedTs = (tsMatch?.[1] || '').trim();
    const extractedStatus = (statusMatch?.[1] || '').trim();
    const extractedReason = (reasonMatch?.[1] || '').trim();
    const extractedName = (nameMatch?.[1] || '').trim();

    const name = officerNameFromItem || extractedName || officerIdFromItem || extractedId || this.t.translate('VESSEL_VISIT_NOTIFICATIONS.OFFICER') || 'Officer';

    let time = extractedTs;
    try { const d = new Date(extractedTs); if (!isNaN(d.getTime())) time = this.formatToDMY(d); } catch {}

    const parts: string[] = [];
    if (name) parts.push(name);
    if (time) parts.push(time);
    if (extractedStatus) parts.push(extractedStatus);
    if (extractedReason) parts.push(extractedReason);
    const friendly = parts.join(' — ');
    if (friendly && friendly.trim().length > 0) return friendly;

    const idForReplace = extractedId || officerIdFromItem;
    const nameForReplace = officerNameFromItem || extractedName;
    if (idForReplace && nameForReplace) {
      try {
        const esc = idForReplace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return dec.replace(new RegExp(`\\b${esc}\\b`, 'g'), nameForReplace);
      } catch {}
    }
    return dec;
  }
}
