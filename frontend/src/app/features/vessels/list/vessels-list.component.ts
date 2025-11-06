import { Component, OnInit, ChangeDetectorRef, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, of, combineLatest } from 'rxjs';
import { debounceTime, distinctUntilChanged, catchError, switchMap, startWith, map, tap } from 'rxjs/operators';
import { VesselsService } from '../data/vessels.service';
import { VesselDTO } from '../data/vessels.model';
import { TranslationService } from '../../../services/translation.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-vessels-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './vessels-list.component.html',
  styleUrls: ['./vessels-list.component.css']
})
export class VesselsListComponent implements OnInit, OnDestroy {
  vessels: VesselDTO[] = [];
  filteredVessels: VesselDTO[] = [];
  loading = false;
  error: string | null = null;

  // filter fields
  imoFilter = '';
  nameFilter = '';
  vesselTypeFilter = '';
  operatorFilter = '';
  dockIdFilter = '';

  uniqueVesselTypes: string[] = [];
  uniqueOperators: string[] = [];
  uniqueDockIds: string[] = [];

  private imoInput$ = new Subject<string>();
  private nameInput$ = new Subject<string>();
  private vesselTypeInput$ = new Subject<string>();
  private operatorInput$ = new Subject<string>();
  private dockIdInput$ = new Subject<string>();

  private subs = new Subscription();
  public t = inject(TranslationService);

  constructor(private vesselsService: VesselsService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });
    this.load();

    const filters$ = combineLatest([
      this.imoInput$.pipe(startWith(this.imoFilter), distinctUntilChanged()),
      this.nameInput$.pipe(startWith(this.nameFilter), distinctUntilChanged()),
      this.vesselTypeInput$.pipe(startWith(this.vesselTypeFilter), distinctUntilChanged()),
      this.operatorInput$.pipe(startWith(this.operatorFilter), distinctUntilChanged()),
      this.dockIdInput$.pipe(startWith(this.dockIdFilter), distinctUntilChanged())
    ]).pipe(
      debounceTime(200),
      tap(() => { this.loading = true; this.error = null; try { this.cdr.detectChanges(); } catch {} }),
      switchMap(([imo, name, vesselType, operator, dockId]) => {
        imo = (imo || '').trim();
        name = (name || '').trim();

        // if both imo and name provided -> merge
        if (imo && name) {
          const localNameMatches = this.vessels.filter(v => (v.vesselName || '').toLowerCase().includes(name.toLowerCase()));
          const byImo$ = this.vesselsService.getByImo(imo).pipe(catchError(err => { console.error('getByImo error', err); return of(null); }));
          const byName$ = localNameMatches.length ? of(localNameMatches) : this.vesselsService.getByName(name).pipe(catchError(err => { if (err?.status === 404) return of([] as VesselDTO[]); console.error('getByName error', err); return of(null); }));

          return byImo$.pipe(
            map(i => i ? [i] : []),
            switchMap(imoArr => byName$.pipe(map(nameArr => {
              const nameList = Array.isArray(nameArr) ? nameArr : (nameArr ? [nameArr] : []);
              const merged = [...imoArr];
              for (const nd of nameList) if (!merged.find(m => m.imo === nd.imo)) merged.push(nd);
              return merged;
            }))));
        }

        // only imo
        if (imo) {
          return this.vesselsService.getByImo(imo).pipe(
            map(r => r ? [r] : []),
            catchError(err => { if (err?.status === 404) return of([] as VesselDTO[]); console.error('Filter by imo failed', err); return of([] as VesselDTO[]); })
          );
        }

        // only name
        if (name) {
          const localMatches = this.vessels.filter(v => (v.vesselName || '').toLowerCase().includes(name.toLowerCase()));
          if (localMatches.length) return of(localMatches);

          return this.vesselsService.getByName(name).pipe(
            map(res => Array.isArray(res) ? res : (res ? [res] : [])),
            catchError(err => { if (err?.status === 404) return of([] as VesselDTO[]); console.error('Filter by name failed', err); return of([] as VesselDTO[]); })
          );
        }

        // vesselType filter
        if (vesselType) {
          return this.vesselsService.getByType(vesselType).pipe(catchError(err => { console.error('Filter by type failed', err); return of([] as VesselDTO[]); }));
        }

        // operator filter
        if (operator) {
          return this.vesselsService.getByOperator(operator).pipe(
            map(r => Array.isArray(r) ? r : (r ? [r] : [])),
            catchError(err => { console.error('Filter by operator failed', err); return of([] as VesselDTO[]); })
          );
        }

        // dockId filter
        if (dockId) {
          // filtering locally by dock id from cached list
          const res = this.vessels.filter(v => (v.dockId || '').toLowerCase() === dockId.toLowerCase());
          return of(res);
        }

        return of(this.vessels || []);
      })
    );

    this.subs.add(filters$.subscribe({
      next: (res: VesselDTO | VesselDTO[] | null) => {
        // normalize to array
        this.filteredVessels = Array.isArray(res) ? res : (res ? [res] : []);
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => { console.error('Filters stream error', err); this.filteredVessels = []; this.loading = false; try { this.cdr.detectChanges(); } catch {} }
    }));
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); }

  load(): void {
    this.loading = true; this.error = null;
    this.vesselsService.getAll().subscribe({
      next: data => {
        this.vessels = data || [];
        this.uniqueVesselTypes = Array.from(new Set(this.vessels.map(v => v.vesselTypeName || ''))).filter(x => !!x).sort();
        this.uniqueOperators = Array.from(new Set(this.vessels.map(v => v.shippingAgentId || ''))).filter(x => !!x).sort();
        this.uniqueDockIds = Array.from(new Set(this.vessels.map(v => v.dockId || ''))).filter(x => !!x).sort();

        this.imoInput$.next(this.imoFilter);
        this.nameInput$.next(this.nameFilter);
        this.vesselTypeInput$.next(this.vesselTypeFilter);
        this.operatorInput$.next(this.operatorFilter);
        this.dockIdInput$.next(this.dockIdFilter);

        this.loading = false; try { this.cdr.detectChanges(); } catch {}
      },
      error: err => { console.error('Failed to load vessels', err); this.loading = false; try { this.cdr.detectChanges(); } catch {} }
    });
  }

  onImoInput(value: string) { this.imoInput$.next(value); }
  onNameInput(value: string) { this.nameInput$.next(value); }
  onVesselTypeChange(value: string) { this.vesselTypeInput$.next(value); }
  onOperatorChange(value: string) { this.operatorInput$.next(value); }
  onDockIdChange(value: string) { this.dockIdInput$.next(value); }

  clearFilters() {
    this.imoFilter = ''; this.nameFilter = ''; this.vesselTypeFilter = ''; this.operatorFilter = ''; this.dockIdFilter = '';
    this.imoInput$.next(this.imoFilter); this.nameInput$.next(this.nameFilter); this.vesselTypeInput$.next(this.vesselTypeFilter);
    this.operatorInput$.next(this.operatorFilter); this.dockIdInput$.next(this.dockIdFilter);
  }
}
