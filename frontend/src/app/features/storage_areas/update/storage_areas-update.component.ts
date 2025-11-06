import { Component, ChangeDetectionStrategy, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';
import { StorageAreaUpdateDto } from '../data/storage_areas.model';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { TranslationService } from '../../../services/translation.service';
import { NotificationService } from '../../../services/notification.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-storage-areas-update',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, ReactiveFormsModule],
  templateUrl: 'storage_areas-update.component.html',
  styleUrls: ['storage_areas-update.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page-storage-areas-update' }
})
export class StorageAreasUpdateComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(StorageAreasService);
  private fb = inject(FormBuilder);
  public t = inject(TranslationService);
  private notification = inject(NotificationService);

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

  // reactive form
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

  // UI lists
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

  // helper
  pleaseSelectMessage: string | null = null;
  public formSubmitted = false;

  // expose storageId to the template
  public get storageId() { return this.form.get('storageId')?.value; }

  public canSave(): boolean {
    const id = this.form.get('storageId')?.value;
    return !!id && this.computeCapacity() > 0 && this.form.valid;
  }

  // keep parity with other components that expose "submitting()"
  public submitting(): boolean {
    return this.formSubmitted || this.loadingSignal();
  }

  constructor() {
    void this.init();
  }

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

  public loading(): boolean { return this.loadingSignal(); }
  public error(): string | null { return this.errorSignal() ?? null; }

  private computeCapacity(): number {
    const rows = Number(this.form.get('rows')?.value) || 0;
    const bays = Number(this.form.get('bays')?.value) || 0;
    const tiers = Number(this.form.get('tiers')?.value) || 0;
    const cap = rows * bays * tiers;
    return Number.isFinite(cap) ? cap : 0;
  }

  refreshCapacity() {
    const val = this.computeCapacity();
    this.form.get('capacity')?.setValue(val, { emitEvent: false });
  }

  ngOnInit(): void {
    // recompute capacity when rows/bays/tiers change
    this.form.get('rows')!.valueChanges.subscribe(() => this.refreshCapacity());
    this.form.get('bays')!.valueChanges.subscribe(() => this.refreshCapacity());
    this.form.get('tiers')!.valueChanges.subscribe(() => this.refreshCapacity());
  }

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

  async loadItem(id: string): Promise<void> {
    this.loadingSignal.set(true);
    try {
      // service.getByStorageId returns Observable -> use firstValueFrom
      const it = await firstValueFrom(this.service.getByStorageId(id));
      if (!it) {
        this.pleaseSelectMessage = this.t.translate('STORAGE_AREAS.PLEASE_SELECT') || 'Please choose a storage id to update';
        return;
      }
      this.itemSignal.set(it);
      this.form.patchValue({
        storageId: it.storageId ?? '',
        storageType: it.storageType ?? '',
        location: it.location ?? '',
        ocuppancy: 0,
        rows: it.rows ?? 0,
        bays: it.bays ?? 0,
        tiers: it.tiers ?? 0,
      });
      try { this.form.get('ocuppancy')?.disable({ emitEvent: false }); } catch {}
      this.form.get('capacity')?.setValue(it.capacity ?? this.computeCapacity());

      this.containers = it.containerId ?? [];
      // populate editable containers map
      this.containersEditable = {};
      this.editingContainer = {};
      for (const c of this.containers) {
        this.containersEditable[c] = c;
        this.editingContainer[c] = false;
      }

      this.distances = [];
      this.distancesEditable = {};
      this.editingDistance = {};
      if (it.distances) {
        for (const [dock, meters] of Object.entries(it.distances)) {
          const m = Number(meters);
          this.distances.push({ dock, meters: m });
          this.distancesEditable[dock] = m;
          this.editingDistance[dock] = false;
        }
      }

      this.errorSignal.set(null);
      this.pleaseSelectMessage = null;
    } catch (err: any) {
      console.error('Failed to load storage area', err);
      this.errorSignal.set(this.t.translate('ERRORS.FAILED_LOAD') || 'Failed to load storage area');
    } finally {
      this.loadingSignal.set(false);
    }
  }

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

  private handleServerError(err: any) {
    const messages: string[] = [];
    const body = err && err.error ? err.error : (err && err.message ? err.message : null);

    if (err && err.status !== undefined && err.status !== 400) {
      const statusLine = `HTTP ${err.status} ${err.statusText || ''}`.trim();
      if (statusLine) messages.push(statusLine);
    }

    if (typeof body === 'string') {
      messages.push(body);
    } else if (Array.isArray(body)) {
      messages.push(...body.map(String));
    } else if (body && typeof body === 'object') {
      if (body.Errors && Array.isArray(body.Errors)) messages.push(...body.Errors.map(String));
      if (body.errors && typeof body.errors === 'object') {
        for (const [field, val] of Object.entries(body.errors)) {
          const msg = Array.isArray(val) ? val.join(' ') : String(val);
          const controlName = this.mapServerFieldToControl(field);
          if (controlName) {
            const ctrl = this.form.get(controlName);
            if (ctrl) {
              const prev = ctrl.errors || {};
              ctrl.setErrors({ ...prev, server: msg });
            }
          } else {
            messages.push(`${field}: ${msg}`);
          }
        }
      }
    } else if (body) {
      messages.push(String(body));
    }

    const final = messages.filter(Boolean).join(' - ');
    if (final) {
      this.errorSignal.set(final);
      try { this.notification.error(final); } catch {}
    }
  }

  public async onSetDistance() {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    if (!this.distanceDock) {
      this.errorSignal.set(this.t.translate('COMMON.REQUIRED_FIELD') || 'Dock name is required');
      return;
    }
    try {
      const updated = await firstValueFrom(this.service.setDistance(id, this.distanceDock, this.distanceMeters));
      if (updated) {
        await this.loadItem(id);
        this.distanceDock = '';
        this.distanceMeters = 0;
      }
    } catch (err: any) {
      console.error('setDistance failed', err);
      this.handleServerError(err);
    }
  }

  public async onUpdateDistance(dock: string) {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    const meters = Number(this.distancesEditable?.[dock]) || 0;
    try {
      const updated = await firstValueFrom(this.service.setDistance(id, dock, meters));
      if (updated) await this.loadItem(id);
    } catch (err: any) {
      console.error('updateDistance failed', err);
      this.handleServerError(err);
    }
  }

  public async onAddContainer() {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    if (!this.containerToAdd) {
      this.errorSignal.set(this.t.translate('COMMON.REQUIRED_FIELD') || 'Container id is required');
      return;
    }
    try {
      const updated = await firstValueFrom(this.service.addContainer(id, this.containerToAdd));
      if (updated) {
        await this.loadItem(id);
        this.containerToAdd = '';
      }
    } catch (err: any) {
      console.error('addContainer failed', err);
      this.handleServerError(err);
    }
  }

  // Replace an existing container id with a new value (remove then add)
  public async onUpdateContainer(oldId: string) {
    const id = this.form.get('storageId')?.value;
    if (!id) return;
    const newId = (this.containersEditable || {})[oldId];
    if (!newId || newId === oldId) return; // nothing to do
    try {
      await firstValueFrom(this.service.removeContainer(id, oldId));
      await firstValueFrom(this.service.addContainer(id, newId));
      await this.loadItem(id);
    } catch (err: any) {
      console.error('updateContainer failed', err);
      this.handleServerError(err);
    }
  }

  public async onRemoveContainer(containerId: string) {
    const id = this.form.get('storageId')?.value;
    if (!id || !containerId) return;
    const ok = window.confirm(this.t.translate('STORAGE_AREAS.CONFIRM_REMOVE_CONTAINER') || `Remove container '${containerId}' from storage area '${id}'?`);
    if (!ok) return;
    try {
      const updated = await firstValueFrom(this.service.removeContainer(id, containerId));
      if (updated) await this.loadItem(id);
    } catch (err: any) {
      console.error('removeContainer failed', err);
      this.handleServerError(err);
    }
  }

  public async onRemoveDistance(dockName: string) {
    const id = this.form.get('storageId')?.value;
    if (!id || !dockName) return;
    const ok = window.confirm(this.t.translate('STORAGE_AREAS.CONFIRM_REMOVE_DISTANCE') || `Remove distance to dock '${dockName}' from storage area '${id}'?`);
    if (!ok) return;
    try {
      const updated = await firstValueFrom(this.service.removeDistance(id, dockName));
      if (updated) await this.loadItem(id);
    } catch (err: any) {
      console.error('removeDistance failed', err);
      this.handleServerError(err);
    }
  }

  public back() { void this.router.navigate(['/storage-areas/list']); }

  public toggleEditDistance(dock: string) {
    const curr = this.editingDistance[dock];
    this.editingDistance[dock] = !curr;
    if (!this.editingDistance[dock]) {
      // cancel -> reset field value from original distances array
      const found = this.distances.find(x => x.dock === dock);
      if (found) this.distancesEditable[dock] = found.meters;
    }
  }

  public toggleEditContainer(oldId: string) {
    const curr = this.editingContainer[oldId];
    this.editingContainer[oldId] = !curr;
    if (!this.editingContainer[oldId]) {
      // cancel -> reset to original id
      this.containersEditable[oldId] = oldId;
    }
  }

}
