import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';
import { StorageAreaDto } from '../data/storage_areas.model';
import { combineLatest, forkJoin, of, Subject, Subscription, from } from 'rxjs';
import { TranslationService } from '../../../services/translation.service';
import { catchError, debounceTime, distinctUntilChanged, map, startWith, switchMap, tap } from 'rxjs/operators';

@Component({
  selector: 'app-storage-areas-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: 'storage_areas-list.component.html',
})
export class StorageAreasListComponent implements OnInit, OnDestroy {
  storageAreas: StorageAreaDto[] = [];
  filteredStorageAreas: StorageAreaDto[] = [];
  loading = false;
  error: string | null = null;

  // filter fields (bound to template)
  storageIdFilter = '';
  typeFilter = '';
  locationFilter = '';

  uniqueTypes: string[] = [];
  uniqueLocations: string[] = [];

  // reactive Subjects for inputs (public so template can call next)
  storageIdInput$ = new Subject<string>();
  typeInput$ = new Subject<string>();
  locationInput$ = new Subject<string>();

  private subs = new Subscription();

  // translation service (used in template)
  public t = inject(TranslationService);
  private service = inject(StorageAreasService);
  private cdr = inject(ChangeDetectorRef);

  constructor() {}

  ngOnInit(): void {
    // ensure translations are loaded so placeholder text appears
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    // Load initial data
    this.load();

    // Reactive pipeline: combine latest values from inputs, debounce and switchMap to proper API call(s)
    const filters$ = combineLatest([
      this.storageIdInput$.pipe(startWith(this.storageIdFilter), distinctUntilChanged()),
      this.typeInput$.pipe(startWith(this.typeFilter), distinctUntilChanged()),
      this.locationInput$.pipe(startWith(this.locationFilter), distinctUntilChanged())
    ]).pipe(
      // small debounce to group typing
      debounceTime(250),
      tap(() => { this.loading = true; this.error = null; try { this.cdr.detectChanges(); } catch {} }),
      switchMap(([storageId, type, location]) => {
        storageId = (storageId || '').trim();
        type = (type || '').trim();
        location = (location || '').trim();

        // If both storageId and location provided -> call both and merge
        if (storageId && location) {
          const localIdMatch = this.storageAreas.find(s => (s.storageId || '').toLowerCase() === storageId.toLowerCase());
          const byId$ = localIdMatch ? of(localIdMatch) : from(this.service.getByStorageId(storageId)).pipe(catchError(err => { console.error('getByStorageId error', err); return of(null); }));

          const localLocationMatches = this.storageAreas.filter(s => (s.location || '').toLowerCase() === location.toLowerCase());
          const byLocation$ = localLocationMatches.length ? of(localLocationMatches) : from(this.service.getByLocation(location)).pipe(catchError(err => { console.error('getByLocation error', err); return of(null); }));

          return forkJoin([byId$, byLocation$]).pipe(
            map(([idRes, locRes]) => {
              const idArr = idRes ? (Array.isArray(idRes) ? idRes : [idRes]) : [];
              const locArr = Array.isArray(locRes) ? locRes : (locRes ? [locRes] : []);
              const merged: StorageAreaDto[] = [...idArr];
              for (const sa of locArr) {
                if (!merged.find(m => m.storageId === sa.storageId)) merged.push(sa);
              }
              return merged;
            }),
            catchError(err => { console.error('Combined id/location lookup failed', err); return of([] as StorageAreaDto[]); })
          );
        }

        // If only storageId provided -> lookup by storageId
        if (storageId) {
          return from(this.service.getByStorageId(storageId)).pipe(
            map(d => d ? [d] : []),
            catchError(err => { console.error('Filter by storageId failed', err); return of([] as StorageAreaDto[]); })
          );
        }

        // If only location provided -> try local first then backend
        if (location) {
          const localMatches = this.storageAreas.filter(s => (s.location || '').toLowerCase() === location.toLowerCase());
          if (localMatches.length) return of(localMatches);

          return from(this.service.getByLocation(location)).pipe(
            map(res => Array.isArray(res) ? res : (res ? [res] : [])),
            catchError(err => { console.error('Filter by location failed', err); return of([] as StorageAreaDto[]); })
          );
        }

        // If type selected -> filter cached list (no backend by type endpoint)
        if (type) {
          const res = (this.storageAreas || []).filter(s => (s.storageType || '').toLowerCase() === type.toLowerCase());
          return of(res);
        }

        // No filters -> return cached list
        return of(this.storageAreas || []);
      })
    );

    this.subs.add(
      filters$.subscribe({
        next: results => {
          this.filteredStorageAreas = results || [];
          this.loading = false;
          try { this.cdr.detectChanges(); } catch {}
        },
        error: err => {
          console.error('Filters stream error', err);
          this.filteredStorageAreas = [];
          this.loading = false;
          this.error = err?.message ?? 'Unknown error';
          try { this.cdr.detectChanges(); } catch {}
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    from(this.service.getAll()).subscribe({
      next: data => {
        this.storageAreas = data || [];
        this.uniqueTypes = Array.from(new Set(this.storageAreas.map(s => s.storageType).filter(x => !!x))).sort();
        this.uniqueLocations = Array.from(new Set(this.storageAreas.map(s => s.location || '').filter(l => !!l))).sort();

        // push current values into subjects so the reactive pipeline picks them up
        this.storageIdInput$.next(this.storageIdFilter);
        this.typeInput$.next(this.typeFilter);
        this.locationInput$.next(this.locationFilter);

        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Failed to load storage areas', err);
        this.loading = false;
        this.error = err?.message ?? 'Failed to load storage areas';
        try { this.cdr.detectChanges(); } catch {}
      }
    });
  }

  onStorageIdInput(value: string) {
    try { console.debug('StorageAreasList.onStorageIdInput', value); } catch {}
    this.storageIdInput$.next(value);
  }

  onTypeChange(value: string) {
    try { console.debug('StorageAreasList.onTypeChange', value); } catch {}
    this.typeInput$.next(value);
  }

  onLocationChange(value: string) {
    try { console.debug('StorageAreasList.onLocationChange', value); } catch {}
    this.locationInput$.next(value);
  }

  clearFilters() {
    this.storageIdFilter = '';
    this.typeFilter = '';
    this.locationFilter = '';
    this.storageIdInput$.next(this.storageIdFilter);
    this.typeInput$.next(this.typeFilter);
    this.locationInput$.next(this.locationFilter);
  }
}
