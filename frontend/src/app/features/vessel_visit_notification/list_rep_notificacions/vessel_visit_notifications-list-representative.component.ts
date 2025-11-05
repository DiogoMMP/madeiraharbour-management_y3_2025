import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, Subscription, combineLatest } from 'rxjs';
import { debounceTime, distinctUntilChanged, startWith, map, tap } from 'rxjs/operators';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { VesselVisitNotificationDTO } from '../data/vessel_visit_notifications.model';
import { TranslationService } from '../../../services/translation.service';

@Component({
  selector: 'app-vvn-list-representative',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './vessel_visit_notifications-list-representative.component.html'
})
export class VesselVisitNotificationsListRepresentativeComponent implements OnInit, OnDestroy {
  public t = inject(TranslationService);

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

  constructor(private route: ActivatedRoute, private svc: VesselVisitNotificationsService, private cdr: ChangeDetectorRef) {}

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

    this.subs.add(filters$.subscribe({
      next: list => { this.filtered = list || []; this.loading = false; try { this.cdr.detectChanges(); } catch {} },
      error: err => { console.error('Filter stream error', err); this.filtered = []; this.loading = false; try { this.cdr.detectChanges(); } catch {} }
    }));
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  loadForRepresentative(): void {
    if (!this.representativeId) {
      this.error = 'Representative id missing';
      return;
    }
    this.loading = true;
    this.error = null;

    this.svc.getByRepresentative(this.representativeId).subscribe({
      next: data => {
        this.notifications = data || [];
        this.uniqueVessels = Array.from(new Set(this.notifications.map(n => n.vesselIMO).filter(v => !!v))).sort();
        this.uniqueStatuses = Array.from(new Set(this.notifications.map(n => n.vvnStatus).filter(s => !!s))).sort();

        // trigger filters pipeline with current values
        this.vesselInput$.next(this.vesselFilter);
        this.statusInput$.next(this.statusFilter);
        this.dateRangeInput$.next((this.startDate || '') + '|' + (this.endDate || ''));

        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Failed to load notifications for representative', err);
        this.error = err?.message || 'Failed to load notifications';
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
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

  formatDate(value?: string): string {
    if (!value) return '-';
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return value;
      return d.toLocaleString();
    } catch {
      return value;
    }
  }
}
