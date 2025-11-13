import { Component, OnInit, ChangeDetectorRef, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, of, combineLatest } from 'rxjs';
import { debounceTime, distinctUntilChanged, catchError, switchMap, startWith, map, tap } from 'rxjs/operators';
import { VesselsService } from '../data/vessels.service';
import { VesselDTO } from '../data/vessels.model';
import { TranslationService } from '../../../services/translation/translation.service';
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

  // Prevent filter pipeline from reacting to initial startWith emissions before data is loaded
  private _suppressFilterEmits = true;
  // When true, the reactive pipeline will not overwrite filteredVessels (used by applyFiltersNow)
  private _ignorePipelineEmits = false;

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
    // Set up reactive filters first, then load data so initial startWith emissions can be suppressed

    const filters$ = combineLatest([
      this.imoInput$.pipe(startWith(this.imoFilter), distinctUntilChanged()),
      this.nameInput$.pipe(startWith(this.nameFilter), distinctUntilChanged()),
      this.vesselTypeInput$.pipe(startWith(this.vesselTypeFilter), distinctUntilChanged()),
      this.operatorInput$.pipe(startWith(this.operatorFilter), distinctUntilChanged()),
      this.dockIdInput$.pipe(startWith(this.dockIdFilter), distinctUntilChanged())
    ]).pipe(
      // suppress initial emissions until load() has populated data
      // (prevents pipeline from running on empty this.vessels)
      // NB: filter import is available via rxjs/operators - reuse pattern from docks
      // We'll implement the filter inline using a tap that returns nothing; simpler: use switchMap guard
      // but to keep minimal changes, we add a guard by mapping first; however easiest is to add check inside switchMap
      switchMap(([imo, name, vesselType, operator, dockId]) => {
        // if load hasn't completed yet, don't run the pipeline logic; return current cached list
        if (this._suppressFilterEmits && (!this.vessels || this.vessels.length === 0)) {
          return of(this.filteredVessels || []);
        }
        imo = (imo || '').trim();
        name = (name || '').trim();

        // if both imo and name provided -> merge
        if (imo && name) {
          const localNameMatches = this.vessels.filter(v => (v.vesselName || '').toLowerCase().includes(name.toLowerCase()));
          const byImo$ = this.vesselsService.getByImo(imo).pipe(catchError(() => { return of(null); }));
          const byName$ = localNameMatches.length ? of(localNameMatches) : this.vesselsService.getByName(name).pipe(catchError(err => { if ((err as any)?.status === 404) return of([] as VesselDTO[]); return of(null); }));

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
          // try local first
          const local = this.vessels.find(v => String(v.imo) === String(imo));
          if (local) return of([local]);
          return this.vesselsService.getByImo(imo).pipe(
            map(r => r ? [r] : []),
            catchError(() => { return of([] as VesselDTO[]); })
          );
        }

        // only name
        if (name) {
          const localMatches = this.vessels.filter(v => (v.vesselName || '').toLowerCase().includes(name.toLowerCase()));
          if (localMatches.length) return of(localMatches);

          return this.vesselsService.getByName(name).pipe(
            map(res => Array.isArray(res) ? res : (res ? [res] : [])),
            catchError(() => { return of([] as VesselDTO[]); })
          );
        }

        // vesselType filter: prefer local cached filtering (same behavior as docks)
        if (vesselType) {
          const localMatches = this.vessels.filter(v => (v.vesselTypeName || '').toLowerCase() === vesselType.toLowerCase());
          if (localMatches.length) {
            return of(localMatches);
          }
          // fallback to backend when no local matches
          return this.vesselsService.getByType(vesselType).pipe(catchError(() => { return of([] as VesselDTO[]); }));
        }

        // operator filter: prefer local filtering first
        if (operator) {
          const localMatches = this.vessels.filter(v => (v.shippingAgentId || '').toLowerCase() === operator.toLowerCase());
          if (localMatches.length) return of(localMatches);
          return this.vesselsService.getByOperator(operator).pipe(
            map(r => Array.isArray(r) ? r : (r ? [r] : [])),
            catchError(() => { return of([] as VesselDTO[]); })
          );
        }

        // dockId filter
        if (dockId) {
          // filtering locally by dock id from cached list first
          const localRes = this.vessels.filter(v => (v.dockId || '').toLowerCase() === dockId.toLowerCase());
          if (localRes.length) return of(localRes);
          // if none locally, fallback to backend search by name/operator is not available for dock id -> return empty
          return of([] as VesselDTO[]);
        }

        return of(this.vessels || []);
      })
    );

    this.subs.add(filters$.subscribe({
      next: (res: VesselDTO | VesselDTO[] | null) => {
        // normalize to array
        if (!this._ignorePipelineEmits) {
          this.filteredVessels = Array.isArray(res) ? res : (res ? [res] : []);
        }
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: _err => { this.filteredVessels = []; this.loading = false; this.error = this.t.translate('ERRORS.FAILED_LOAD'); try { this.cdr.detectChanges(); } catch {} }
    }));

    // Load initial data AFTER subscription so early subject emissions are observed
    this.load();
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

        // Force the visible list to update immediately with the loaded vessels
        // (avoids waiting for user interaction or filter streams to emit)
        this.filteredVessels = Array.isArray(this.vessels) ? [...this.vessels] : [];
        try { this.cdr.detectChanges(); } catch {}

        this.imoInput$.next(this.imoFilter);
        this.nameInput$.next(this.nameFilter);
        this.vesselTypeInput$.next(this.vesselTypeFilter);
        this.operatorInput$.next(this.operatorFilter);
        this.dockIdInput$.next(this.dockIdFilter);

        // Allow the filters pipeline to run now and trigger an emission with latest values
        this._suppressFilterEmits = false;
        // re-emit once more to ensure pipeline consumes values after load
        this.imoInput$.next(this.imoFilter);

        this.loading = false; try { this.cdr.detectChanges(); } catch {}
      },
      error: _err => { this.loading = false; this.error = this.t.translate('ERRORS.FAILED_LOAD'); try { this.cdr.detectChanges(); } catch {} }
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

  /**
   * Test helper: apply current filters immediately (no debounce) and set filteredVessels.
   * This mirrors the logic in the reactive pipeline but runs synchronously to make tests deterministic.
   */
  applyFiltersNow(): void {
    // prevent pipeline from stomping our synchronous result
    this._ignorePipelineEmits = true;
    // ensure pipeline will resume after this synchronous work (use 0ms to schedule after current stack)
    setTimeout(() => { this._ignorePipelineEmits = false; }, 0);

    const imo = (this.imoFilter || '').trim();
    const name = (this.nameFilter || '').trim();
    const vesselType = (this.vesselTypeFilter || '').trim();
    const operator = (this.operatorFilter || '').trim();
    const dockId = (this.dockIdFilter || '').trim();

    // IMO + name: prefer local merge then fallback to backend
    if (imo && name) {
      const localNameMatches = this.vessels.filter(v => (v.vesselName || '').toLowerCase().includes(name.toLowerCase()));
      const localId = this.vessels.find(v => String(v.imo) === String(imo));
      if ((localId ? [localId] : []).length || localNameMatches.length) {
        const merged = [...(localId ? [localId] : [])];
        for (const nd of localNameMatches) if (!merged.find(m => m.imo === nd.imo)) merged.push(nd);
        this.filteredVessels = merged;
        return;
      }
      // fallback to backend (synchronous subscribe)
      // call both and merge
      this.vesselsService.getByImo(imo).pipe(catchError(() => of(null))).subscribe(i => {
        const byImo = i ? [i] : [];
        const nameObs = localNameMatches.length ? of(localNameMatches) : this.vesselsService.getByName(name).pipe(catchError(() => of(null)));
        nameObs.subscribe(nr => {
          const nameList = Array.isArray(nr) ? nr : (nr ? [nr] : []);
          const merged = [...byImo];
          for (const nd of nameList) if (!merged.find(m => m.imo === nd.imo)) merged.push(nd);
          this.filteredVessels = merged;
        });
      });
      return;
    }

    // IMO only: local first
    if (imo) {
      const local = this.vessels.find(v => String(v.imo) === String(imo));
      if (local) { this.filteredVessels = [local]; return; }
      this.vesselsService.getByImo(imo).pipe(catchError(() => of(null))).subscribe(r => this.filteredVessels = r ? [r] : []);
      return;
    }

    // Name only: local substring first
    if (name) {
      const localMatches = this.vessels.filter(v => (v.vesselName || '').toLowerCase().includes(name.toLowerCase()));
      if (localMatches.length) { this.filteredVessels = localMatches; return; }
      this.vesselsService.getByName(name).pipe(catchError(() => of([] as VesselDTO[]))).subscribe(r => this.filteredVessels = Array.isArray(r) ? r : (r ? [r] : []));
      return;
    }

    // Vessel type: prefer local then backend
    if (vesselType) {
      const localMatches = this.vessels.filter(v => (v.vesselTypeName || '').toLowerCase() === vesselType.toLowerCase());
      if (localMatches.length) { this.filteredVessels = localMatches; return; }
      this.vesselsService.getByType(vesselType).pipe(catchError(() => of([] as VesselDTO[]))).subscribe(r => this.filteredVessels = r || []);
      return;
    }

    // Operator: local then backend
    if (operator) {
      const localMatches = this.vessels.filter(v => (v.shippingAgentId || '').toLowerCase() === operator.toLowerCase());
      if (localMatches.length) { this.filteredVessels = localMatches; return; }
      this.vesselsService.getByOperator(operator).pipe(catchError(() => of([] as VesselDTO[]))).subscribe(r => this.filteredVessels = r || []);
      return;
    }

    // DockId: local first
    if (dockId) {
      const local = this.vessels.filter(v => (v.dockId || '').toLowerCase() === dockId.toLowerCase());
      if (local.length) { this.filteredVessels = local; return; }
      this.filteredVessels = [];
      return;
    }

    // No filters: return cached
    this.filteredVessels = Array.isArray(this.vessels) ? [...this.vessels] : [];
  }

}
