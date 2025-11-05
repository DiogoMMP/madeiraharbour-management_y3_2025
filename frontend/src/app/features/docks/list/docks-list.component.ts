import { Component, OnInit, ChangeDetectorRef, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, forkJoin, of, combineLatest } from 'rxjs';
import { debounceTime, distinctUntilChanged, catchError, switchMap, startWith, map, tap } from 'rxjs/operators';
import { DocksService } from '../data/docks.service';
import { DockDTO } from '../data/docks.model';
import { TranslationService } from '../../../services/translation.service';
import {RouterLink} from '@angular/router';

/**
 * Component for displaying and filtering a list of docks.
 */
@Component({
  selector: 'app-docks-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './docks-list.component.html'
})

/**
 * DocksListComponent class handles displaying and filtering docks.
 */
export class DocksListComponent implements OnInit, OnDestroy {
  docks: DockDTO[] = [];
  filteredDocks: DockDTO[] = [];
  loading = false;
  error: string | null = null;

  // filter fields (bound to template)
  nameFilter = '';
  idFilter = '';
  vesselTypeFilter = '';
  locationFilter = '';

  uniqueVesselTypes: string[] = [];
  uniqueLocations: string[] = [];

  // reactive Subjects for inputs
  private nameInput$ = new Subject<string>();
  private idInput$ = new Subject<string>();
  private vesselTypeInput$ = new Subject<string>();
  private locationInput$ = new Subject<string>();

  private subs = new Subscription();

  // translation service (used in template)
  public t = inject(TranslationService);

  constructor(private docksService: DocksService, private cdr: ChangeDetectorRef) {}

  /**
   * OnInit lifecycle hook to load docks on component initialization and wire reactive filters.
   */
  ngOnInit(): void {
    // ensure translations are loaded so placeholder text appears
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    // Load initial data
    this.load();

    // Reactive pipeline: combine latest values from inputs, debounce and switchMap to proper API call(s)
    const filters$ = combineLatest([
      this.nameInput$.pipe(startWith(this.nameFilter), distinctUntilChanged()),
      this.idInput$.pipe(startWith(this.idFilter), distinctUntilChanged()),
      this.vesselTypeInput$.pipe(startWith(this.vesselTypeFilter), distinctUntilChanged()),
      this.locationInput$.pipe(startWith(this.locationFilter), distinctUntilChanged())
    ]).pipe(
      // small debounce to group typing
      debounceTime(250),
      tap(() => { this.loading = true; this.error = null; try { this.cdr.detectChanges(); } catch {} }),
      switchMap(([name, id, vesselType, location]) => {
        name = (name || '').trim();
        id = (id || '').trim();

        // If both id and name provided -> call both and merge
        if (id && name) {
          const localNameMatches = this.docks.filter(d => (d.dockName || '').toLowerCase().includes(name.toLowerCase()));
          const byId$ = this.docksService.getById(id).pipe(catchError(err => {
            console.error('getById error', err);
            return of(null);
          }));

          const byName$ = localNameMatches.length
            ? of(localNameMatches)
            : this.docksService.getByName(name).pipe(catchError(err => {
                // no UI debug here; log and fallback
                if (err?.status === 404) return of([] as DockDTO[]);
                console.error('getByName error', err);
                return of(null);
              }));

          return forkJoin([byId$, byName$]).pipe(
            tap(([idDock, nameDock]) => { try { console.debug('DocksList.forkJoin raw', { idDock, nameDock }); } catch {} }),
            map(([idDock, nameDock]) => {
              // normalize both results to arrays and merge without duplicates (inline)
              const idArr: DockDTO[] = idDock ? (Array.isArray(idDock) ? idDock : [idDock]) : [];
              const nameArr: DockDTO[] = Array.isArray(nameDock) ? nameDock : (nameDock ? [nameDock] : []);
              const merged: DockDTO[] = [...idArr];
              for (const nd of nameArr) {
                if (!merged.find(m => m.dockId === nd.dockId)) merged.push(nd);
              }
              return merged;
            }),
            catchError(err => {
              console.error('Combined id/name lookup failed', err);
              return of([] as DockDTO[]);
            })
          );
        }

        // If only id provided -> lookup by id
        if (id) {
          return this.docksService.getById(id).pipe(
            tap(res => { try { console.debug('DocksList.getById raw', res); } catch {} }),
            map(d => d ? [d] : []),
            catchError(err => {
              if (err?.status === 404) return of([] as DockDTO[]);
              console.error('Filter by id failed', err);
              return of([] as DockDTO[]);
            })
          );
        }

        // If only name provided -> try local substring search first, then backend
        if (name) {
          const localMatches = this.docks.filter(d => (d.dockName || '').toLowerCase().includes(name.toLowerCase()));
          if (localMatches.length) {
            try { console.debug('DocksList.name -> using local matches', localMatches); } catch {}
            return of(localMatches);
          }

          return this.docksService.getByName(name).pipe(
            tap(res => { try { console.debug('DocksList.getByName raw', res); } catch {} }),
            map(res => Array.isArray(res) ? res : (res ? [res] : [])),
            catchError(err => {
              // no UI debug here; log and fallback
              if (err?.status === 404) return of([] as DockDTO[]);
              console.error('Filter by name failed', err);
              return of([] as DockDTO[]);
            })
          );
        }

        // If vesselType selected -> call getByVesselType and optionally filter by location
        if (vesselType) {
          return this.docksService.getByVesselType(vesselType).pipe(
            map(list => {
              let res = list || [];
              if (location) {
                res = res.filter(d => (d.location ?? '').toLowerCase() === (location || '').toLowerCase());
              }
              return res;
            }),
            catchError(err => { console.error('Filter by vessel type failed', err); return of([] as DockDTO[]); })
          );
        }

        // If location selected (and no vesselType)
        if (location) {
          return this.docksService.getByLocation(location).pipe(
            catchError(err => { console.error('Filter by location failed', err); return of([] as DockDTO[]); })
          );
        }

        // No filters -> return cached list
        return of(this.docks || []);
      })
    );

    this.subs.add(
      filters$.subscribe({
        next: results => {
          this.filteredDocks = results || [];
          this.loading = false;
          try { this.cdr.detectChanges(); } catch { }
        },
        error: err => {
          console.error('Filters stream error', err);
          this.filteredDocks = [];
          this.loading = false;
          try { this.cdr.detectChanges(); } catch { }
        }
      })
    );
  }

  /**
   * OnDestroy lifecycle hook to clean up subscriptions.
   */
  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  /**
   * Loads the list of docks from the service.
   */
  load(): void {
    this.loading = true;
    this.error = null;
    this.docksService.getAll().subscribe({
      next: data => {
        this.docks = data || [];
        // populate unique filters
        this.uniqueVesselTypes = Array.from(new Set(this.docks.flatMap(d => d.vesselTypes))).sort();
        this.uniqueLocations = Array.from(new Set(this.docks.map(d => d.location || '').filter(l => !!l))).sort();

        // push current values into subjects so the reactive pipeline picks them up
        this.nameInput$.next(this.nameFilter);
        this.idInput$.next(this.idFilter);
        this.vesselTypeInput$.next(this.vesselTypeFilter);
        this.locationInput$.next(this.locationFilter);

        this.loading = false;
        try { this.cdr.detectChanges(); } catch { }
      },
      error: err => {
        console.error('Failed to load docks', err);
        this.loading = false;
        try { this.cdr.detectChanges(); } catch { }
      }
    });
  }

  /**
   * Handles input changes for the name filter.
   * @param value - The new value for the name filter.
   */
  onNameInput(value: string) {
     // keep for template binding convenience (still used), push to reactive stream
     try { console.debug('DocksList.onNameInput', value); } catch {}
    this.nameInput$.next(value);
  }

  /**
   * Handles input changes for the ID filter.
    * @param value - The new value for the ID filter.
   */
  onIdInput(value: string) {
    try {
      console.debug('DocksList.onIdInput', value);
    } catch {}
    this.idInput$.next(value);
  }

  /**
   * Handles changes for the vessel type filter.
   * @param value - The new value for the vessel type filter.
   */
  onVesselTypeChange(value: string) {
    try {
      console.debug('DocksList.onVesselTypeChange', value);
    } catch {}

    this.vesselTypeInput$.next(value);
  }

  /**
   * Handles changes for the location filter.
   * @param value - The new value for the location filter.
   */
  onLocationChange(value: string) {
    try {
      console.debug('DocksList.onLocationChange', value);
    } catch {}
    this.locationInput$.next(value);
  }

  /**
   * Clears the filters applied to the docks list.
   */
  clearFilters() {
    this.nameFilter = '';
    this.vesselTypeFilter = '';
    this.locationFilter = '';
    this.idFilter = '';

    // push cleared values so pipeline updates
    this.nameInput$.next(this.nameFilter);
    this.idInput$.next(this.idFilter);
    this.vesselTypeInput$.next(this.vesselTypeFilter);
    this.locationInput$.next(this.locationFilter);
  }
}
