import { Component, ChangeDetectionStrategy, inject, OnInit, signal, computed, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';
import { StorageAreaUpdateDto } from '../data/storage_areas.model';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * Component for updating an existing storage area.
 */
@Component({
  selector: 'app-storage-areas-update',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ReactiveFormsModule],
  templateUrl: 'storage_areas-update.component.html',
  styleUrls: ['storage_areas-update.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page-storage-areas-update' }
})

/**
 * StorageAreasUpdateComponent allows users to update existing storage areas.
 */
export class StorageAreasUpdateComponent implements OnInit {
  /**
   * Injected dependencies
   * @private
   */
  private route = inject(ActivatedRoute);
  /**
   * Injected dependencies
   * @private
   */
  private router = inject(Router);
  /**
   * Injected dependencies
   * @private
   */
  private service = inject(StorageAreasService);
  /**
   * Injected dependencies
   * @private
   */
  private fb = inject(FormBuilder);
  /**
   * Injected dependencies
   */
  public t = inject(TranslationService);
  /**
   * Injected dependencies
   * @private
   */
  private notification = inject(NotificationService);
  /**
   * Injected dependencies
   * @private
   */
  private cdr = inject(ChangeDetectorRef);

  // local signals (matches docks pattern)
  itemsSignal = signal<any[]>([]);
  loadingSignal = signal(false);
  errorSignal = signal<string | null>(null);
  itemSignal = signal<any | null>(null);

  // computed id from route (query or param)
  id = computed(() => this.route.snapshot.paramMap.get('storageId') ?? this.route.snapshot.queryParamMap.get('storageId'));

  // cached list and types for selects
  allItems: any[] = [];
  uniqueTypes: string[] = [];

  /**
   * Form group for storage area update
   */
  form = this.fb.group({
    storageId: [''],
    storageType: ['', [Validators.required]],
    location: ['', [Validators.required]],
    ocuppancy: [{ value: 0, disabled: true }, [Validators.min(0)]],
    rows: [0, [Validators.required, Validators.min(0)]],
    bays: [0, [Validators.required, Validators.min(0)]],
    tiers: [0, [Validators.required, Validators.min(0)]],
    capacity: [{ value: 0, disabled: true }, [Validators.min(0)]],
  });

  // distances and containers management
  containers: string[] = [];
  distances: { dock: string; meters: number }[] = [];
  distanceDock = '';
  distanceMeters = 0;
  containerToAdd = '';

  // editable maps for inline editing
  distancesEditable: Partial<Record<string, number>> = {};
  containersEditable: Partial<Record<string, string>> = {};

  // edit state toggles
  editingDistance: Record<string, boolean> = {};
  editingContainer: Record<string, boolean> = {};

  // section-specific error banners
  public distanceError: string | null = null;
  public containerError: string | null = null;
  // per-row distance error (inline)
  public distanceRowError: Record<string, string> = {};

  // helper
  pleaseSelectMessage: string | null = null;
  public formSubmitted = false;

  // expose storageId to the template
  public get storageId() { return this.form.get('storageId')?.value; }

  /**
   * Determines if the form can be saved.
   */
  public canSave(): boolean {
    const id = this.form.get('storageId')?.value;
    return !!id && this.computeCapacity() > 0 && this.form.valid;
  }

  /**
   * Indicates if the form is currently being submitted.
   */
  public submitting(): boolean {
    return this.formSubmitted || this.loadingSignal();
  }

  /**
   * Constructor for StorageAreasUpdateComponent.
   */
  constructor() {
    void this.init();
  }

  /**
   * Initializes the component by loading necessary data.
   * @private
   */
  private async init() {
    const provided = this.id();
    // preload list and types
    await this.loadList();
    if (provided) {
      await this.loadItem(provided);
      this.pleaseSelectMessage = null;
      return;
    }
    this.pleaseSelectMessage = this.t.translate('STORAGE_AREAS.PLEASE_SELECT') || 'Please choose a storage id to update';
  }

  /**
   * Indicates if data is currently loading.
   */
  public loading(): boolean { return this.loadingSignal(); }

  /**
   * Retrieves the current error message, if any.
   */
  public error(): string | null { return this.errorSignal() ?? null; }

  /**
   * Computes the storage capacity based on rows, bays, and tiers.
   * @private
   */
  private computeCapacity(): number {
    const rows = Number(this.form.get('rows')?.value) || 0;
    const bays = Number(this.form.get('bays')?.value) || 0;
    const tiers = Number(this.form.get('tiers')?.value) || 0;
    const cap = rows * bays * tiers;
    return Number.isFinite(cap) ? cap : 0;
  }

  /**
   * Refreshes the capacity field based on current rows, bays, and tiers.
   */
  refreshCapacity() {
    const val = this.computeCapacity();
    this.form.get('capacity')?.setValue(val, { emitEvent: false });
  }

  /**
   * Lifecycle hook that is called after data-bound properties are initialized.
   */
  ngOnInit(): void {
    // recompute capacity when rows/bays/tiers change
    this.form.get('rows')!.valueChanges.subscribe(() => this.refreshCapacity());
    this.form.get('bays')!.valueChanges.subscribe(() => this.refreshCapacity());
    this.form.get('tiers')!.valueChanges.subscribe(() => this.refreshCapacity());

    // react to route param changes (e.g., navigating from list to update/:storageId)
    const pm: any = (this.route as any).paramMap;
    if (pm && typeof pm.subscribe === 'function') {
      pm.subscribe((map: any) => {
        const pid = (typeof map?.get === 'function' ? map.get('storageId') : null) ?? this.route.snapshot.queryParamMap.get('storageId');
        if (pid) {
          void this.loadItem(pid);
          this.pleaseSelectMessage = null;
          try { this.cdr.markForCheck(); } catch {}
        }
      });
    }
  }

  /**
   * Loads the list of storage areas.
   */
  async loadList(): Promise<void> {
    this.loadingSignal.set(true);
    try {
      // service.getAll() returns Observable -> use firstValueFrom
      const list = await firstValueFrom(this.service.getAll());
      const arr = Array.isArray(list) ? list : (list ? [list] : []);
      this.itemsSignal.set(arr);
      this.allItems = arr;
      this.uniqueTypes = Array.from(new Set((arr || []).map((s: any) => (s.storageType || '').toString()).filter((x: string) => !!x))).sort();
      this.errorSignal.set(null);
    } catch (err: any) {
      console.error('Failed to load storage areas', err);
      this.errorSignal.set(this.t.translate('ERRORS.FAILED_LOAD') || 'Failed to load storage areas');
    } finally {
      this.loadingSignal.set(false);
    }
  }

  /**
   * Applies the loaded storage area item to the form.
   * @param it The storage area item to apply.
   * @private
   */
  private applyItem(it: any) {
    if (!it) return;
    this.itemSignal.set(it);
    this.form.patchValue({
      storageId: it.storageId ?? it.StorageId ?? '',
      storageType: it.storageType ?? it.StorageType ?? '',
      location: it.location ?? it.Location ?? '',
      ocuppancy: 0,
      rows: it.rows ?? it.Rows ?? 0,
      bays: it.bays ?? it.Bays ?? 0,
      tiers: it.tiers ?? it.Tiers ?? 0,
    });
    try { this.form.get('ocuppancy')?.disable({ emitEvent: false }); } catch {}
    this.form.get('capacity')?.setValue(it.capacity ?? it.Capacity ?? this.computeCapacity());

    // Containers
    const containerSource: any = (it.containerId ?? it.ContainerId ?? []);
    this.containers = Array.isArray(containerSource) ? [...containerSource] : [];
    this.containersEditable = {};
    this.editingContainer = {};
    for (const c of this.containers) {
      this.containersEditable[c] = c;
      this.editingContainer[c] = false;
    }

    // Distances
    const distSource: any = (it.distances ?? it.Distances ?? {});
    this.distances = [];
    this.distancesEditable = {};
    this.editingDistance = {};
    // reset row errors on refresh (successful load implies current state is valid)
    this.distanceRowError = {};
    if (distSource && typeof distSource === 'object') {
      for (const [dock, meters] of Object.entries(distSource)) {
        const mNum = Number(meters);
        this.distances.push({ dock, meters: mNum });
        this.distancesEditable[dock] = mNum;
        this.editingDistance[dock] = false;
      }
    }
  }

  /**
   * Loads a specific storage area item by its ID.
   * @param id The ID of the storage area to load.
   */
  async loadItem(id: string): Promise<void> {
    this.loadingSignal.set(true);
    try {
      const it = await firstValueFrom(this.service.getByStorageId(id));
      if (!it) {
        this.pleaseSelectMessage = this.t.translate('STORAGE_AREAS.PLEASE_SELECT') || 'Please choose a storage id to update';
        return;
      }
      this.applyItem(it);
      this.errorSignal.set(null);
      this.distanceError = null;
      this.containerError = null;
      this.pleaseSelectMessage = null;
    } catch (err: any) {
      console.error('Failed to load storage area', err);
      this.errorSignal.set(this.t.translate('ERRORS.FAILED_LOAD') || 'Failed to load storage area');
    } finally {
      this.loadingSignal.set(false);
    }
  }

  /**
   * Submits the updated storage area data.
   */
  public async submit(): Promise<void> {
    // Use route param id when available as authoritative storageId to avoid changing primary key
    const id = this.id() ?? this.form.get('storageId')?.value;
    if (!id) return;

    this.form.markAllAsTouched();
    this.clearServerErrors();

    if (this.form.invalid) {
      const msg = this.t.translate('ERRORS.FILL_REQUIRED') || 'Please fill required fields';
      this.errorSignal.set(msg);
      try { this.notification.error(msg); } catch {}
      return;
    }

    const raw = this.form.getRawValue();
    const payload: StorageAreaUpdateDto = {
      storageId: id,
      storageType: (raw.storageType || '').toString(),
      ocuppancy: 0,
      capacity: this.computeCapacity(),
      location: (raw.location || '').toString(),
      rows: Number(raw.rows) || 0,
      bays: Number(raw.bays) || 0,
      tiers: Number(raw.tiers) || 0,
    };

    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    this.formSubmitted = true;
    try {
      // service.update returns Observable -> use firstValueFrom
      await firstValueFrom(this.service.update(id, payload));
      try { this.notification.success(this.t.translate('STORAGE_AREAS.UPDATED') || 'Storage area updated'); } catch {}
      await this.router.navigate(['/storage-areas/list']);
    } catch (err: any) {
      console.error('Failed to update storage area', err);
      this.handleServerError(err);
    } finally {
      this.loadingSignal.set(false);
    }
  }

  /**
   * Clears server-side errors from the form controls.
   * @private
   */
  private clearServerErrors() {
    Object.keys(this.form.controls).forEach(k => {
      const ctrl = this.form.get(k);
      if (!ctrl) return;
      const errs: any = { ...(ctrl.errors || {}) };
      if (errs && errs['server']) {
        delete errs['server'];
        const remaining = Object.keys(errs).length ? errs : null;
        ctrl.setErrors(remaining);
      }
    });
  }

  /**
   * Maps server field names to form control names.
   * @param field The server field name.
   * @private
   */
  private mapServerFieldToControl(field: string | undefined | null): string | null {
    if (!field) return null;
    const f = String(field).toLowerCase();
    if (f.includes('storageid') || f.includes('id')) return 'storageId';
    if (f.includes('storagetype') || f.includes('type')) return 'storageType';
    if (f.includes('occu') || f.includes('occup')) return 'ocuppancy';
    if (f.includes('capacity')) return 'capacity';
    if (f.includes('location')) return 'location';
    if (f.includes('rows')) return 'rows';
    if (f.includes('bays')) return 'bays';
    if (f.includes('tiers') || f.includes('levels')) return 'tiers';
    return null;
  }

  /**
   * Handles server errors by parsing and displaying them appropriately.
   * @param err The error object received from the server.
   * @private
   */
  private handleServerError(err: any) {
    // Revised: separate field errors from general errors; suppress global error for pure validation cases
    const fieldErrors: { field: string; msg: string }[] = [];
    const generalMessages: string[] = [];
    let statusCode: number | undefined;
    let statusText: string | undefined;
    const assignFieldError = (field: string, msg: string) => {
      const controlName = this.mapServerFieldToControl(field);
      if (controlName) {
        const ctrl = this.form.get(controlName);
        if (ctrl) {
          const prev = ctrl.errors || {};
            ctrl.setErrors({ ...prev, server: msg });
            ctrl.markAsTouched();
        }
      }
      fieldErrors.push({ field, msg });
    };
    const duplicateIdFromString = (body: string) => {
      const dupMatch = body.match(/StorageId\s*'([^']+)'/i);
      if (dupMatch) {
        const id = dupMatch[1];
        const tpl = this.t.translate('STORAGE_AREAS.STORAGE_ID_EXISTS');
        const friendly = tpl ? tpl.replace('{storageId}', id) : `StorageId '${id}' already exists`;
        assignFieldError('storageId', friendly);
        return true;
      }
      return false;
    };
    const parseBodyObject = (body: any) => {
      if (!body || typeof body !== 'object') return;
      const topMsg = body.Message || body.message || body.detail || body.title;
      if (topMsg) generalMessages.push(String(topMsg));
      if (body.errors && typeof body.errors === 'object') {
        for (const [field, val] of Object.entries(body.errors)) {
          if (Array.isArray(val)) {
            for (const v of val) assignFieldError(field, String(v));
          } else if (val) assignFieldError(field, String(val));
        }
      }
      if (Array.isArray(body.Errors)) {
        for (const v of body.Errors) {
          if (v && typeof v === 'object') {
            const f = (v as any).field || (v as any).Field;
            const m = (v as any).message || (v as any).Message || JSON.stringify(v);
            if (f) assignFieldError(String(f), String(m)); else generalMessages.push(String(m));
          } else {
            generalMessages.push(String(v));
          }
        }
      }
    };
    if (err instanceof HttpErrorResponse) {
      statusCode = err.status;
      statusText = err.statusText;
      const body = err.error;
      if (typeof body === 'string') {
        if (!duplicateIdFromString(body)) generalMessages.push(body);
      } else parseBodyObject(body);
    } else if (err && (err as any).status && (err as any).error) {
      statusCode = (err as any).status;
      statusText = (err as any).statusText;
      const body = (err as any).error;
      if (typeof body === 'string') {
        if (!duplicateIdFromString(body)) generalMessages.push(body);
      } else parseBodyObject(body);
    } else if (err && typeof err === 'object') {
      parseBodyObject(err);
    } else if (typeof err === 'string') generalMessages.push(err);
    const isValidationOnly = (statusCode === 400 || statusCode === 422) && fieldErrors.length > 0 && generalMessages.length === 0;
    if (isValidationOnly) {
      this.errorSignal.set(null);
      try { this.cdr.markForCheck(); } catch {}
      return;
    }
    const combined: string[] = [];
    if (typeof statusCode === 'number') combined.push(`HTTP ${statusCode} ${statusText || ''}`.trim());
    combined.push(...generalMessages);
    if (!generalMessages.length && fieldErrors.length) combined.push(...fieldErrors.map(fe => `${fe.field}: ${fe.msg}`));
    const finalMsg = combined.filter(Boolean).join(' - ') || this.t.translate('ERRORS.FAILED_UPDATE') || this.t.translate('ERRORS.FAILED_CREATE');
    this.errorSignal.set(finalMsg);
    try { this.notification.error(finalMsg); } catch {}
    try { this.cdr.markForCheck(); } catch {}
  }

  /**
   * Extracts a user-friendly error message from a server error object.
   * @param err The error object received from the server.
   * @private
   */
  private extractServerMessage(err: any): string {
    if (!err) return '';
    const parts: string[] = [];
    const push = (v: any) => { if (v !== undefined && v !== null && v !== '') parts.push(String(v)); };
    // Always include HTTP status line when available
    const status = (err as any)?.status;
    const statusText = (err as any)?.statusText;
    if (typeof status === 'number') push(`HTTP ${status} ${statusText || ''}`.trim());
    const getCode = (o: any) => (o?.code ?? o?.errorCode ?? o?.ErrorCode ?? o?.Code ?? o?.CODE ?? o?.error_code ?? o?.statusCode ?? o?.StatusCode);
    const getMsg = (o: any) => (o?.message ?? o?.Message ?? o?.errorMessage ?? o?.ErrorMessage ?? o?.detail ?? o?.title);
    const appendCodeAndMsg = (code: any, msg: any) => { if (code && msg) push(`[${code}] ${msg}`); else if (code) push(`[${code}]`); else if (msg) push(msg); };
    const handleValue = (val: any) => {
      if (val == null) return;
      if (typeof val === 'string') push(val);
      else if (Array.isArray(val)) val.forEach(handleValue);
      else if (typeof val === 'object') {
        const code = getCode(val); const msg = getMsg(val);
        if (code || msg) appendCodeAndMsg(code, msg); else push(JSON.stringify(val));
      }
    };
    if ((err as any)?.status !== undefined && (err as any)?.statusText !== undefined) {
      const body = (err as any)?.error; const wrapperCode = getCode(err); if (wrapperCode) appendCodeAndMsg(wrapperCode, getMsg(err));
      if (typeof body === 'string') push(body); else if (body && typeof body === 'object') {
        appendCodeAndMsg(getCode(body), getMsg(body));
        if ((body as any).errors && typeof (body as any).errors === 'object') {
          for (const [field, rawVal] of Object.entries((body as any).errors)) {
            if (Array.isArray(rawVal)) rawVal.forEach(rv => { if (rv && typeof rv === 'object' && getCode(rv)) appendCodeAndMsg(getCode(rv), getMsg(rv) || field); else appendCodeAndMsg(null, `${field}: ${rv}`); });
            else if (rawVal && typeof rawVal === 'object' && getCode(rawVal)) appendCodeAndMsg(getCode(rawVal), getMsg(rawVal) || field);
            else appendCodeAndMsg(null, `${field}: ${rawVal}`);
          }
        }
        if (Array.isArray((body as any).Errors)) (body as any).Errors.forEach(handleValue);
        ['detail','title','Message','message','error','errorDescription','errorMessage','ErrorMessage'].forEach(k => { if ((body as any)[k] && typeof (body as any)[k] === 'string') push((body as any)[k]); });
      }
    } else {
      const body = (err as any)?.error ?? err; const wrapperCode = getCode(err); if (wrapperCode) appendCodeAndMsg(wrapperCode, getMsg(err));
      if (typeof body === 'string') push(body); else if (body && typeof body === 'object') {
        appendCodeAndMsg(getCode(body), getMsg(body));
        if ((body as any).errors && typeof (body as any).errors === 'object') {
          for (const [field, rawVal] of Object.entries((body as any).errors)) {
            if (Array.isArray(rawVal)) rawVal.forEach(rv => { if (rv && typeof rv === 'object' && getCode(rv)) appendCodeAndMsg(getCode(rv), getMsg(rv) || field); else appendCodeAndMsg(null, `${field}: ${rv}`); });
            else if (rawVal && typeof rawVal === 'object' && getCode(rawVal)) appendCodeAndMsg(getCode(rawVal), getMsg(rawVal) || field);
            else appendCodeAndMsg(null, `${field}: ${rawVal}`);
          }
        }
        if (Array.isArray((body as any).Errors)) (body as any).Errors.forEach(handleValue);
        ['detail','title','Message','message','error','errorDescription','errorMessage','ErrorMessage'].forEach(k => { if ((body as any)[k] && typeof (body as any)[k] === 'string') push((body as any)[k]); });
      } else if ((err as any)?.message) push((err as any).message);
    }
    const seen = new Set<string>();
    return parts.filter(p => { if (seen.has(p)) return false; seen.add(p); return true; }).join(' - ');
  }

  /**
   * Handles the addition of a new distance entry.
   */
  public async onSetDistance() {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    this.distanceError = null;

    const dock = (this.distanceDock || '').trim();
    const meters = this.distanceMeters; // allow 0; backend validates other rules

    // Required: dock name must be provided (mirror register's required behavior)
    if (!dock) {
      this.distanceError = this.t.translate('COMMON.REQUIRED_FIELD') || 'This field is required';
      try { this.notification.error(this.distanceError); } catch {}
      try { this.cdr.markForCheck(); } catch {}
      return;
    }

    try {
      const updated = await firstValueFrom(this.service.setDistance(id, dock, meters));
      if (updated) {
        this.notification.success(this.t.translate('STORAGE_AREAS.DISTANCE_SET_OK') || 'Distance set successfully');
        await this.loadItem(id); // always reload to satisfy tests expecting getByStorageId
        this.distanceDock = '';
        this.distanceMeters = 0;
        this.distanceError = null;
        try { this.cdr.markForCheck(); } catch {}
      }
    } catch (err: any) {
      console.error('setDistance failed', err);
      this.distanceError = this.extractServerMessage(err);
      try { if (this.distanceError) this.notification.error(this.distanceError); } catch {}
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Handles the update of an existing distance entry.
   * @param dock The dock name for which the distance is being updated.
   */
  public async onUpdateDistance(dock: string) {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    this.distanceError = null;
    // clear any previous row error before attempting
    delete this.distanceRowError[dock];
    const meters = Number(this.distancesEditable?.[dock]);
    try {
      const updated = await firstValueFrom(this.service.setDistance(id, dock, meters));
      if (updated) {
        this.notification.success(this.t.translate('STORAGE_AREAS.DISTANCE_UPDATED_OK') || 'Distance updated successfully');
        await this.loadItem(id); // always reload to satisfy tests
      }
      try { this.cdr.markForCheck(); } catch {}
    } catch (err: any) {
      console.error('updateDistance failed', err);
      const msg = this.extractServerMessage(err);
      this.distanceRowError[dock] = msg;
      this.distanceError = msg; // also reflect in section to keep consistency
      try { if (msg) this.notification.error(msg); } catch {}
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Handles the addition of a new container ID.
   */
  public async onAddContainer() {
    const id = this.form.get('storageId')?.value;
    if (!id) return;

    this.containerError = null;

    if (!this.containerToAdd) {
      this.containerError = this.t.translate('COMMON.REQUIRED_FIELD') || 'Container id is required';
      try { this.notification.error(this.containerError); } catch {}
      try { this.cdr.markForCheck(); } catch {}
      return;
    }
    try {
      const updated = await firstValueFrom(this.service.addContainer(id, this.containerToAdd));
      if (updated) {
        this.notification.success(this.t.translate('STORAGE_AREAS.CONTAINER_ADDED_OK') || 'Container added successfully');
        await this.loadItem(id);
        this.containerToAdd = '';
        this.containerError = null;
        try { this.cdr.markForCheck(); } catch {}
      }
    } catch (err: any) {
      console.error('addContainer failed', err);
      this.containerError = this.extractServerMessage(err) || (this.t.translate('ERRORS.ADD_CONTAINER_FAILED') || 'Failed to add container');
      try { this.notification.error(this.containerError); } catch {}
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Handles the update of an existing container ID.
   * @param oldId The old container ID to be updated.
   */
  public async onUpdateContainer(oldId: string) {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    this.containerError = null;
    const newId = (this.containersEditable || {})[oldId];
    if (!newId || newId === oldId) return; // nothing to do
    try {
      await firstValueFrom(this.service.removeContainer(id, oldId));
      await firstValueFrom(this.service.addContainer(id, newId));
      this.notification.success(this.t.translate('STORAGE_AREAS.CONTAINER_UPDATED_OK') || 'Container updated successfully');
      await this.loadItem(id);
      try { this.cdr.markForCheck(); } catch {}
    } catch (err: any) {
      console.error('updateContainer failed', err);
      this.containerError = this.extractServerMessage(err) || (this.t.translate('ERRORS.ADD_CONTAINER_FAILED') || 'Failed to update container');
      try { this.notification.error(this.containerError); } catch {}
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Handles the removal of a container ID.
   * @param containerId
   */
  public async onRemoveContainer(containerId: string) {
    const id = this.form.get('storageId')?.value;
    if (!id || !containerId) return;
    const ok = window.confirm(this.t.translate('STORAGE_AREAS.CONFIRM_REMOVE_CONTAINER') || `Remove container '${containerId}' from storage area '${id}'?`);
    if (!ok) return;
    try {
      const updated = await firstValueFrom(this.service.removeContainer(id, containerId));
      if (updated) {
        this.notification.success(this.t.translate('STORAGE_AREAS.CONTAINER_REMOVED_OK') || 'Container removed successfully');
        await this.loadItem(id);
      }
      try { this.cdr.markForCheck(); } catch {}
    } catch (err: any) {
      console.error('removeContainer failed', err);
      this.containerError = this.extractServerMessage(err) || (this.t.translate('ERRORS.REMOVE_CONTAINER_FAILED') || 'Failed to remove container');
      try { this.notification.error(this.containerError); } catch {}
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Handles the removal of a distance entry.
   * @param dockName The dock name for which the distance is being removed.
   */
  public async onRemoveDistance(dockName: string) {
    const id = this.form.get('storageId')?.value;
    if (!id || !dockName) return;
    const ok = window.confirm(this.t.translate('STORAGE_AREAS.CONFIRM_REMOVE_DISTANCE') || `Remove distance to dock '${dockName}' from storage area '${id}'?`);
    if (!ok) return;
    try {
      const updated = await firstValueFrom(this.service.removeDistance(id, dockName));
      if (updated) {
        this.notification.success(this.t.translate('STORAGE_AREAS.DISTANCE_REMOVED_OK') || 'Distance removed successfully');
        await this.loadItem(id); // always reload to keep behavior consistent
      }
      // clear any row error for that dock
      delete this.distanceRowError[dockName];
      try { this.cdr.markForCheck(); } catch {}
    } catch (err: any) {
      console.error('removeDistance failed', err);
      const msg = this.extractServerMessage(err) || (this.t.translate('ERRORS.REMOVE_DISTANCE_FAILED') || 'Failed to remove distance');
      this.distanceRowError[dockName] = msg;
      this.distanceError = msg;
      try { this.notification.error(msg); } catch {}
      try { this.cdr.markForCheck(); } catch {}
    }
  }

  /**
   * Navigates back to the storage areas list.
   */
  public back() { void this.router.navigate(['/storage-areas/list']); }

  /**
   * Toggles the edit mode for a specific distance entry.
   * @param dock The dock name for which to toggle edit mode.
   */
  public toggleEditDistance(dock: string) {
    const curr = this.editingDistance[dock];
    this.editingDistance[dock] = !curr;
    if (!this.editingDistance[dock]) {
      // cancel -> reset field value from original distances array
      const found = this.distances.find(x => x.dock === dock);
      if (found) this.distancesEditable[dock] = found.meters;
    }
    try { this.cdr.markForCheck(); } catch {}
  }

  /**
   * Toggles the edit mode for a specific container entry.
   * @param oldId
   */
  public toggleEditContainer(oldId: string) {
    const curr = this.editingContainer[oldId];
    this.editingContainer[oldId] = !curr;
    if (!this.editingContainer[oldId]) {
      // cancel -> reset to original id
      this.containersEditable[oldId] = oldId;
    }
    try { this.cdr.markForCheck(); } catch {}
  }
}
