import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';
import { StorageAreaDto } from '../data/storage_areas.model';
import { combineLatest, forkJoin, of, Subject, Subscription, from } from 'rxjs';
import { TranslationService } from '../../../services/translation/translation.service';
import { catchError, distinctUntilChanged, map, startWith, switchMap, tap } from 'rxjs/operators';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * Component for listing and filtering storage areas.
 */
@Component({
  selector: 'app-storage-areas-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: 'storage_areas-list.component.html',
})

/**
 * StorageAreasListComponent class - displays and filters a list of storage areas.
 */
export class StorageAreasListComponent implements OnInit, OnDestroy {
  /**
   * List of all storage areas (cached).
   */
  storageAreas: StorageAreaDto[] = [];
  /**
   * List of storage areas after applying filters.
   */
  filteredStorageAreas: StorageAreaDto[] = [];
  /**
   * Loading state indicator.
   */
  loading = false;
  /**
   * Error message, if any.
   */
  error: string | null = null;

  /**
   * Current filter values.
   */
  storageIdFilter = '';
  /**
   * Type filter value.
   */
  typeFilter = '';
  /**
   * Location filter value.
   */
  locationFilter = '';
  /**
   *
   */
  uniqueTypes: string[] = [];
  /**
   * Unique locations for filter dropdown.
   */
  uniqueLocations: string[] = [];

  /**
   * Subjects for reactive filter inputs.
   */
  storageIdInput$ = new Subject<string>();
  typeInput$ = new Subject<string>();
  locationInput$ = new Subject<string>();

  /**
   * Subject to trigger refresh of the list.
   * @private
   */
  private refresh$ = new Subject<void>();

  /**
   *
   * @private
   */
  private subs = new Subscription();

  /**
   * Translation service injection.
   */
  public t = inject(TranslationService);

  /**
   * Router injection.
   * @private
   */
  private router = inject(Router);

  /**
   * Constructor.
   * @param service The storage areas service.
   * @param cdr Change detector reference.
   * @param notification Notification service.
   */
  constructor(private service: StorageAreasService, private cdr: ChangeDetectorRef, private notification: NotificationService) {}

  /**
   * OnInit lifecycle hook - sets up reactive filtering and loads initial data.
   */
  ngOnInit(): void {
    // ensure translations are loaded so placeholder text appears
    void this.t.load(this.t.currentLang()).then(() => { try { this.cdr.detectChanges(); } catch {} });

    // Load initial data
    this.load();

    // Reactive pipeline: combine latest values from inputs, switchMap to proper API call(s)
    const filters$ = combineLatest([
      this.storageIdInput$.pipe(startWith(this.storageIdFilter), distinctUntilChanged()),
      this.typeInput$.pipe(startWith(this.typeFilter), distinctUntilChanged()),
      this.locationInput$.pipe(startWith(this.locationFilter), distinctUntilChanged()),
      this.refresh$.pipe(startWith(void 0))
    ]).pipe(
      // removed debounce to make tests deterministic and immediate
      tap(() => { this.loading = true; this.error = null; try { this.cdr.detectChanges(); } catch {} }),
      switchMap(([storageId, type, location]) => {
        storageId = (storageId || '').trim();
        type = (type || '').trim();
        location = (location || '').trim();

        // If both storageId and location provided -> call both and merge
        if (storageId && location) {
          const localIdMatch = this.storageAreas.find(s => (s.storageId || '').toLowerCase() === storageId.toLowerCase());
          const byId$ = localIdMatch ? of(localIdMatch) : from(this.service.getByStorageId(storageId)).pipe(catchError(err => {
            console.error('getByStorageId error', err);
            this.showBackendError(err, 'ERRORS.FAILED_LOOKUP');
            return of(null);
          }));

          // substring/contains match for location
          const locLc = location.toLowerCase();
          const localLocationMatches = this.storageAreas.filter(s => (s.location || '').toLowerCase().includes(locLc));
          const byLocation$ = localLocationMatches.length ? of(localLocationMatches) : from(this.service.getByLocation(location)).pipe(catchError(err => {
            console.error('getByLocation error', err);
            this.showBackendError(err, 'ERRORS.FAILED_LOOKUP');
            return of(null);
          }));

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
            catchError(err => { console.error('Combined id/location lookup failed', err); this.showBackendError(err, 'ERRORS.FAILED_LOOKUP'); return of([] as StorageAreaDto[]); })
          );
        }

        // If only storageId provided -> lookup by storageId
        if (storageId) {
          return from(this.service.getByStorageId(storageId)).pipe(
            map(d => d ? [d] : []),
            catchError(err => { console.error('Filter by storageId failed', err); this.showBackendError(err, 'ERRORS.FAILED_LOOKUP'); return of([] as StorageAreaDto[]); })
          );
        }

        // If only location provided -> try local substring first then backend
        if (location) {
          const locLc = location.toLowerCase();
          const localMatches = this.storageAreas.filter(s => (s.location || '').toLowerCase().includes(locLc));
          if (localMatches.length) return of(localMatches);

          return from(this.service.getByLocation(location)).pipe(
            map(res => Array.isArray(res) ? res : (res ? [res] : [])),
            catchError(err => { console.error('Filter by location failed', err); this.showBackendError(err, 'ERRORS.FAILED_LOOKUP'); return of([] as StorageAreaDto[]); })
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
          this.error = this.t.translate('ERRORS.UNKNOWN_ERROR');
          try { this.notification.error(this.error || ''); } catch {}
          try { this.cdr.detectChanges(); } catch {}
        }
      })
    );
  }

  /**
   * OnDestroy lifecycle hook - cleans up subscriptions.
   */
  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  /**
   * Loads all storage areas from the backend.
   */
  load(): void {
    this.loading = true;
    this.error = null;
    this.service.getAll().subscribe({
      next: data => {
        this.storageAreas = data || [];
        this.uniqueTypes = Array.from(new Set(this.storageAreas.map(s => s.storageType).filter(x => !!x))).sort();
        this.uniqueLocations = Array.from(new Set(this.storageAreas.map(s => s.location || '').filter(l => !!l))).sort();

        // push current values to ensure UI input reflects internal state
        this.storageIdInput$.next(this.storageIdFilter);
        this.typeInput$.next(this.typeFilter);
        this.locationInput$.next(this.locationFilter);
        // Force recomputation even if filter values are unchanged
        this.refresh$.next();

        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Failed to load storage areas', err);
        this.loading = false;
        this.showBackendError(err, 'ERRORS.FAILED_LOAD');
        try { this.cdr.detectChanges(); } catch {}
      }
    });
  }

  /**
   * Handles input changes for storage ID filter.
   * @param value The new storage ID filter value.
   */
  onStorageIdInput(value: string) {
    try { console.debug('StorageAreasList.onStorageIdInput', value); } catch {}
    this.storageIdInput$.next(value);
  }

  /**
   * Handles type filter changes.
   * @param value The new type filter value.
   */
  onTypeChange(value: string) {
    try { console.debug('StorageAreasList.onTypeChange', value); } catch {}
    this.typeInput$.next(value);
  }

  /**
   * Handles location filter changes.
   * @param value The new location filter value.
   */
  onLocationChange(value: string) {
    try { console.debug('StorageAreasList.onLocationChange', value); } catch {}
    this.locationInput$.next(value);
  }

  /**
   * Clears all filters.
   */
  clearFilters() {
    this.storageIdFilter = '';
    this.typeFilter = '';
    this.locationFilter = '';
    this.storageIdInput$.next(this.storageIdFilter);
    this.typeInput$.next(this.typeFilter);
    this.locationInput$.next(this.locationFilter);
  }

  /**
   * Navigates to the update page for a specific storage area.
   * @param storageId The ID of the storage area to update.
   */
  public async goToUpdate(storageId: string) {
    try {
      console.debug('Navigating to update for', storageId);
      const url = `/storage-areas/update/${encodeURIComponent(String(storageId))}`;
      const ok = await this.router.navigateByUrl(url);
      if (!ok) {
        // navigation was cancelled/blocked (e.g., guard) — surface to user
        const msg = this.t.translate('ERRORS.NAVIGATION_BLOCKED') || 'Navigation blocked';
        console.warn('Navigation returned false', storageId);
        this.showBackendError({ message: msg }, 'ERRORS.NAVIGATION_FAILED');
      }
    } catch (e) {
      console.error('Navigation error to update storage-area', e);
      this.showBackendError(e, 'ERRORS.NAVIGATION_FAILED');
    } finally {
      try { this.cdr.detectChanges(); } catch {}
    }
  }

  /**
   * Displays backend error messages in a user-friendly way.
   * @param err The error object from the backend.
   * @param translationKey Optional translation key for a prefix message.
   * @private
   */
  private showBackendError(err: any, translationKey?: string) {
    const parts: string[] = [];

    const push = (msg?: any) => { if (msg) parts.push(String(msg)); };

    if (err instanceof HttpErrorResponse) {
      if (err.status) push(`HTTP ${err.status} ${err.statusText || ''}`.trim());
      const body = err.error;
      if (body) {
        if (typeof body === 'string') {
          push(body);
        } else if (Array.isArray(body)) {
          body.forEach(x => push(x));
        } else {
          if ((body as any).Errors && Array.isArray((body as any).Errors)) (body as any).Errors.forEach((x: any) => push(x));
          if ((body as any).errors && typeof (body as any).errors === 'object') {
            for (const [field, val] of Object.entries((body as any).errors)) {
              const msg = Array.isArray(val) ? val.join(' ') : String(val);
              push(`${field}: ${msg}`);
            }
          }
          if ((body as any).detail) push((body as any).detail);
          if ((body as any).title) push((body as any).title);
          if ((body as any).Message) push((body as any).Message);
        }
      } else {
        push((err as any).message || 'Unknown error');
      }
    } else if (err && (err as any).error) {
      const body = (err as any).error;
      if (typeof body === 'string') push(body);
      else if (Array.isArray(body)) body.forEach(x => push(x));
      else {
        if ((body as any).Errors && Array.isArray((body as any).Errors)) (body as any).Errors.forEach((x: any) => push(x));
        if ((body as any).errors && typeof (body as any).errors === 'object') {
          for (const [field, val] of Object.entries((body as any).errors)) {
            const msg = Array.isArray(val) ? val.join(' ') : String(val);
            push(`${field}: ${msg}`);
          }
        }
        if ((body as any).detail) push((body as any).detail);
        if ((body as any).title) push((body as any).title);
        if ((body as any).Message) push((body as any).Message);
      }
    } else if (err && (err as any).message) {
      push((err as any).message);
    } else {
      push(this.t.translate(translationKey || 'ERRORS.UNKNOWN_ERROR'));
    }

    const base = parts.filter(Boolean).join(' - ');
    const prefix = translationKey ? (this.t.translate(translationKey) || translationKey) : '';
    const final = [prefix, base].filter(Boolean).join(': ');

    this.error = final || this.t.translate('ERRORS.UNKNOWN_ERROR');
    try { this.notification.error(this.error || ''); } catch {}
    try { this.cdr.detectChanges(); } catch {}
  }
}
