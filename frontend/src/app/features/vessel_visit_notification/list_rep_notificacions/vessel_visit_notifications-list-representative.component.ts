import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, Subscription, combineLatest } from 'rxjs';
import { debounceTime, distinctUntilChanged, startWith, map, tap } from 'rxjs/operators';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../data/vessel_visit_notifications.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { AuthService } from '../../../services/auth/auth.service';

@Component({
  selector: 'app-vvn-list-representative',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './vessel_visit_notifications-list-representative.component.html'
})
export class VesselVisitNotificationsListRepresentativeComponent implements OnInit, OnDestroy {
  public t = inject(TranslationService);
  private notifier = inject(NotificationService);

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

  constructor(private svc: VesselVisitNotificationsService, private cdr: ChangeDetectorRef, private router: Router, private auth: AuthService) {}

  ngOnInit(): void {
    // ensure translations loaded
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    // do not read representative id from route; decide based on role
    this.loadForCurrentUser();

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

  private loadForCurrentUser(): void {
    this.loading = true;
    this.error = null;

    const role = this.auth.role;
    const current = this.auth.user();

    // Create a single observer with next and error handlers
    const observer = {
      next: (data: VesselVisitNotificationDTO[]) => {
        this.notifications = data || [];
        const asString = (v: string | null | undefined): v is string => typeof v === 'string' && v.length > 0;
        this.uniqueVessels = Array.from(new Set(this.notifications.map(n => n.vesselIMO).filter(asString))).sort();
        this.uniqueStatuses = Array.from(new Set(this.notifications.map(n => n.vvnStatus).filter(asString))).sort();
        this.vesselInput$.next(this.vesselFilter);
        this.statusInput$.next(this.statusFilter);
        this.dateRangeInput$.next((this.startDate || '') + '|' + (this.endDate || ''));
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: (err: any) => {
        console.error('Failed to load notifications list', err);
        let userMsg = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Falha ao carregar notificações.';
        const status = err && (err.status || err.statusCode);
        if (status === 404) userMsg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.NOT_FOUND') ?? 'Não encontrado.';
        else if (status === 400) userMsg = this.t.translate('ERRORS.INVALID_REQUEST') ?? 'Pedido inválido.';
        else if (status === 500) userMsg = this.t.translate('VESSEL_VISIT_NOTIFICATIONS.SERVER_ERROR_REP') ?? 'Erro no servidor ao carregar notificações.';
        else if (err && err.message) userMsg = String(err.message);
        this.error = userMsg;
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
        this.notifier.error(userMsg);
      }
    } as const;

    if (role === 'Admin') {
      this.svc.getAll().subscribe(observer);
      return;
    }

    const repId = current?.id || '';
    if (!repId) {
      this.error = 'Representative id missing';
      this.notifier.error(this.t.translate('ERRORS.MISSING_ID') ?? 'Representative id missing');
      this.loading = false;
      return;
    }

    this.svc.getByRepresentative(repId).subscribe(observer);
  }

  private handleListResponse() {
    // no longer used; kept for backward compatibility if referenced elsewhere
    return { next: (_data: VesselVisitNotificationDTO[]) => {} } as any;
  }

  private handleListError() {
    // no longer used; kept for backward compatibility if referenced elsewhere
    return { error: (_err: any) => {} } as any;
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

  // prefer showing officer name (portAuthorityOfficerName) then ID
  getPortOfficerDisplay(item?: VesselVisitNotificationDTO | null): string {
    if (!item) return '-';
    const name = (item as any).portAuthorityOfficerName;
    if (name && typeof name === 'string' && name.trim().length > 0) return name.trim();
    if (item.portAuthorityOfficerId) return String(item.portAuthorityOfficerId);
    return '-';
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

  // Render a human-friendly decision string: "Officer Name — timestamp — status — reason"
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

    // Format timestamp to local
    let time = extractedTs;
    try {
      const d = new Date(extractedTs);
      if (!isNaN(d.getTime())) time = d.toLocaleString();
    } catch { /* ignore */ }

    const parts: string[] = [];
    if (name) parts.push(name);
    if (time) parts.push(time);
    if (extractedStatus) parts.push(extractedStatus);
    if (extractedReason) parts.push(extractedReason);

    const friendly = parts.join(' — ');
    if (friendly && friendly.trim().length > 0) return friendly;

    // fallback: replace ID with name if available
    const idForReplace = extractedId || officerIdFromItem;
    const nameForReplace = officerNameFromItem || extractedName;
    if (idForReplace && nameForReplace) {
      try {
        const esc = idForReplace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return dec.replace(new RegExp(`\\b${esc}\\b`, 'g'), nameForReplace);
      } catch { /* ignore */ }
    }

    return dec;
  }
}
