import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, Subscription, combineLatest } from 'rxjs';
import { debounceTime, distinctUntilChanged, startWith, map, tap } from 'rxjs/operators';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../data/vessel_visit_notifications.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';

@Component({
  selector: 'app-vvn-list-representative',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './vessel_visit_notifications-list-representative.component.html'
})
export class VesselVisitNotificationsListRepresentativeComponent implements OnInit, OnDestroy {
  public t = inject(TranslationService);
  private notifier = inject(NotificationService);

  representativeId = '';
  notifications: VesselVisitNotificationDTO[] = [];
  filtered: VesselVisitNotificationDTO[] = [];
  loading = false;
  error: string | null = null;

  // filters
  vesselFilter = '';
  statusFilter = '';
  startDate = '';
  endDate = '';

  uniqueVessels: string[] = [];
  uniqueStatuses: string[] = [];

  private vesselInput$ = new Subject<string>();
  private statusInput$ = new Subject<string>();
  private dateRangeInput$ = new Subject<string>();

  private subs = new Subscription();
  selectedItem: VesselVisitNotificationDTO | null = null;

  constructor(private route: ActivatedRoute, private svc: VesselVisitNotificationsService, private cdr: ChangeDetectorRef, private router: Router) {}

  ngOnInit(): void {
    // ensure translations loaded
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    // read route param (representative id)
    this.representativeId = this.route.snapshot.paramMap.get('id') || '';

    this.loadForRepresentative();

    const filters$ = combineLatest([
      this.vesselInput$.pipe(startWith(this.vesselFilter), distinctUntilChanged()),
      this.statusInput$.pipe(startWith(this.statusFilter), distinctUntilChanged()),
      this.dateRangeInput$.pipe(startWith(this.startDate + '|' + this.endDate))
    ]).pipe(
      debounceTime(200),
      tap(() => { this.loading = true; try { this.cdr.detectChanges(); } catch {} }),
      map(([vessel, status, dateRange]) => {
        vessel = (vessel || '').trim();
        status = (status || '').trim();
        const [start, end] = (dateRange || '|').split('|');

        let res = [...(this.notifications || [])];

        if (vessel) {
          res = res.filter(r => (r.vesselIMO || '').toLowerCase().includes(vessel.toLowerCase()));
        }

        if (status) {
          res = res.filter(r => (r.vvnStatus || '').toLowerCase() === status.toLowerCase());
        }

        if (start) {
          const s = new Date(start);
          res = res.filter(r => { const d = r.dateArrival?.date ? new Date(r.dateArrival.date) : null; return d ? d >= s : false; });
        }

        if (end) {
          const e = new Date(end);
          res = res.filter(r => { const d = r.dateArrival?.date ? new Date(r.dateArrival.date) : null; return d ? d <= e : false; });
        }

        return res;
      }),
      tap(() => { try { this.cdr.detectChanges(); } catch {} })
    );

    // replace subscription to filters$ with a clearer formatted block
    this.subs.add(
      filters$.subscribe({
        next: list => {
          this.filtered = list || [];
          this.loading = false;
          try { this.cdr.detectChanges(); } catch (e) { /* ignore */ }
        },
        error: err => {
          console.error('Filter stream error', err);
          this.filtered = [];
          this.loading = false;
          try { this.cdr.detectChanges(); } catch (e) { /* ignore */ }
          const msg = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to filter notifications';
          this.error = msg;
          this.notifier.error(msg);
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  loadForRepresentative(): void {
    if (!this.representativeId) {
      this.error = 'Representative id missing';
      this.notifier.error(this.t.translate('ERRORS.MISSING_ID') ?? 'Representative id missing');
      return;
    }
    this.loading = true;
    this.error = null;

    this.svc.getByRepresentative(this.representativeId).subscribe({
      next: data => {
        // keep all notifications — the UI will show Edit only for specific statuses
        this.notifications = data || [];
        // filter non-empty strings with a type guard so TypeScript knows these are string[]
        const asString = (v: string | null | undefined): v is string => typeof v === 'string' && v.length > 0;
        this.uniqueVessels = Array.from(new Set(this.notifications.map(n => n.vesselIMO).filter(asString))).sort();
        // compute all unique statuses from the loaded notifications
        this.uniqueStatuses = Array.from(new Set(this.notifications.map(n => n.vvnStatus).filter(asString))).sort();

         // trigger filters pipeline with current values
         this.vesselInput$.next(this.vesselFilter);
         this.statusInput$.next(this.statusFilter);
         this.dateRangeInput$.next((this.startDate || '') + '|' + (this.endDate || ''));

         this.loading = false;
         try { this.cdr.detectChanges(); } catch {}

         // show success notification
         const msg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.LOADED') ?? `${this.notifications.length} notifications loaded`;
         this.notifier.success(msg);
       },
      error: err => {
        // Log technical details for troubleshooting
        console.error('Failed to load notifications for representative', err);

        // Build a user-friendly message based on HTTP status when available
        let userMsg = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Falha ao carregar notificações.';
        const status = err && (err.status || err.statusCode);

        if (status === 404) {
          userMsg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.NOT_FOUND') ?? 'Representante não encontrado. Verifique o ID fornecido.';
        } else if (status === 400) {
          userMsg = this.t.translate('ERRORS.INVALID_REQUEST') ?? 'Pedido inválido. Verifique os parâmetros e tente novamente.';
        } else if (status === 500) {
          // Friendly message for internal server error when an invalid representative id triggers a server failure
          userMsg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.SERVER_ERROR_REP') ?? 'O servidor encontrou um erro ao procurar o representante. Verifique o ID e tente novamente. Se o problema persistir, contacte o suporte.';
        } else if (err && err.message) {
          // fallback to error message if present
          userMsg = String(err.message);
        }

        // Set inline error and show notification with user-friendly message
        this.error = userMsg;
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}

        // Show only the friendly message to the user; keep technical details in console
        this.notifier.error(userMsg);
      }
    });
  }

  onVesselInput(v: string) { this.vesselInput$.next(v); }
  onStatusChange(s: string) { this.statusInput$.next(s); }
  onStartDateChange(d: string) { this.startDate = d; this.dateRangeInput$.next(this.startDate + '|' + this.endDate); }
  onEndDateChange(d: string) { this.endDate = d; this.dateRangeInput$.next(this.startDate + '|' + this.endDate); }

  clearFilters() {
    this.vesselFilter = '';
    this.statusFilter = '';
    this.startDate = '';
    this.endDate = '';
    this.vesselInput$.next(this.vesselFilter);
    this.statusInput$.next(this.statusFilter);
    this.dateRangeInput$.next(this.startDate + '|' + this.endDate);
  }

  openView(item: VesselVisitNotificationDTO) { this.selectedItem = item; }
  closeView() { this.selectedItem = null; }

  // prefer showing the officer ID first (if present), then the officer name (if object), then the raw string or '-'
  getPortOfficerDisplay(item?: VesselVisitNotificationDTO | null): string {
    if (!item) return '-';
    if (item.portAuthorityOfficerId) return String(item.portAuthorityOfficerId);
    // access via any to avoid strict typing issues when DTO does not declare portAuthorityOfficer
    const officer: any = (item as any).portAuthorityOfficer;
    if (!officer) return '-';
    if (typeof officer === 'string') return officer;
    if (officer.name) return officer.name;
    try { return JSON.stringify(officer); } catch { return '-'; }
  }

  // Format Bay / Row / Tier like review component
  formatBayRowTier(bay?: number | null, row?: number | null, tier?: number | null): string {
    const vals: (number | string | null | undefined)[] = [bay, row, tier];
    return vals.map(v => (v === null || v === undefined ? '-' : v)).join(' / ');
  }

  // Display a date from either a SimpleDateDTO or an ISO-like string
  displayDate(d?: any | null): string {
    if (!d) return '-';
    const anyD: any = d as any;
    if (anyD && typeof anyD.date === 'string' && anyD.date) {
      return this.formatDate(anyD.date);
    }
    const day = (anyD?.day ?? null);
    const month = (anyD?.month ?? null);
    const year = (anyD?.year ?? null);
    if (typeof day === 'number' && typeof month === 'number' && typeof year === 'number' && day && month && year) {
      const jsDate = new Date(Date.UTC(year, month - 1, day));
      return jsDate.toLocaleDateString();
    }
    return '-';
  }

  // Map cargo type codes/names to friendly labels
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

  // navigate to the update page for a VVN, with defensive checks
  goToUpdate(item: VesselVisitNotificationDTO | null | undefined): void {
    const id = item?.vesselVisitNotificationId;
    if (!id) {
      const msg = this.t.translate('ERRORS.MISSING_ID') ?? 'Missing ID';
      this.notifier.error(msg);
      return;
    }
    // use router.navigate to ensure proper encoding
    void this.router.navigate(['/vessel-visit-notifications', 'update', id]);
  }

  formatDate(value?: unknown | null): string {
    if (value === null || value === undefined || value === '') return '-';
    try {
      const s = String(value);
      const d = new Date(s);
      if (isNaN(d.getTime())) return s;
      return d.toLocaleString();
    } catch {
      return String(value);
    }
  }
}
