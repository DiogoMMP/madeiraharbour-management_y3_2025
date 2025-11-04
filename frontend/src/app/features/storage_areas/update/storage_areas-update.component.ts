import { Component, ChangeDetectionStrategy, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {ActivatedRoute, Router, RouterModule} from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';
import { StorageAreaUpdateDto } from '../data/storage_areas.model';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-storage-areas-update',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: 'storage_areas-update.component.html',
  styleUrls: ['storage_areas-update.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page-storage-areas-update' }
})
export class StorageAreasUpdateComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(StorageAreasService);

  // list of storage areas (signal from service)
  items = this.service.items;

  // currently selected storage area id (null = show selection list)
  selectedStorageId: string | null = null;

  storageId = '';
  ocuppancy = 0;
  storageType = '';
  capacity = 0;
  location = '';
  rows = 0;
  bays = 0;
  tiers = 0;
  // containers and distances for display
  containers: string[] = [];
  distances: { dock: string; meters: number }[] = [];

  // additional UI fields for distance and container operations
  distanceDock = '';
  distanceMeters = 0;
  containerToAdd = '';

  // which section is visible: 'main' | 'distance' | 'container'
  selectedSection: 'main' | 'distance' | 'container' = 'main';

  loading = this.service.loading;
  error = this.service.error;

  private computeCapacity(): number {
    const cap = Number(this.rows) * Number(this.bays) * Number(this.tiers);
    return Number.isFinite(cap) ? cap : 0;
  }

  // change refreshCapacity visibility to public so template can call it
  public refreshCapacity() {
    this.capacity = this.computeCapacity();
  }

  canSave(): boolean {
    // cannot edit storageId and capacity must be > 0
    return !!this.storageId && this.computeCapacity() > 0;
  }

  async ngOnInit(): Promise<void> {
    // Load list of storage areas for selection
    await this.service.getAll();

    // If a storageId was provided via route, open it directly
    const id = this.route.snapshot.paramMap.get('storageId');
    if (id) {
      await this.loadItem(id);
    }
    // also support query param when navigation from the list
    const qid = this.route.snapshot.queryParamMap.get('storageId');
    if (qid) {
      await this.loadItem(qid);
    }
  }

  // Load an item into the form fields and mark it selected
  async loadItem(id: string) {
    const item = await this.service.getByStorageId(id);
    if (!item) return;
    this.selectedStorageId = item.storageId;
    this.storageId = item.storageId;
    this.ocuppancy = item.ocuppancy;
    this.storageType = item.storageType;
    this.capacity = item.capacity;
    this.location = item.location;
    this.rows = item.rows;
    this.bays = item.bays;
    this.tiers = item.tiers;
    // populate containers and distances for the UI
    this.containers = item.containerId ?? [];
    this.distances = [];
    if (item.distances) {
      for (const [dock, meters] of Object.entries(item.distances)) {
        // ensure numeric meters
        this.distances.push({ dock, meters: Number(meters) });
      }
    }
    // reset UI-specific fields
    this.distanceDock = '';
    this.distanceMeters = 0;
    this.containerToAdd = '';
    this.selectedSection = 'main';
    this.refreshCapacity();
  }

  // invoked when the user picks an item in the list
  async choose(storageId: string) {
    await this.loadItem(storageId);
  }

  backToList() {
    this.selectedStorageId = null;
    this.error.set(null);
    // refresh list
    void this.service.getAll();
  }

  async onSubmit(event?: Event) {
    event?.preventDefault();
    if (!this.canSave()) {
      this.error.set('Cannot save: ensure capacity > 0');
      return;
    }
    // ensure capacity consistent
    this.capacity = this.computeCapacity();

    const dto: StorageAreaUpdateDto = {
      storageId: this.storageId,
      ocuppancy: this.ocuppancy,
      storageType: this.storageType,
      capacity: this.capacity,
      location: this.location,
      rows: this.rows,
      bays: this.bays,
      tiers: this.tiers
    };

    const ok = await this.service.update(this.storageId, dto);
    if (ok) {
      await this.router.navigate(['/storage-areas']);
    }
  }

  // call the service to set distance to a dock and refresh the item
  async onSetDistance() {
    if (!this.storageId) return;
    if (!this.distanceDock) {
      this.error.set('Dock name is required');
      return;
    }
    const res = await this.service.setDistance(this.storageId, this.distanceDock, this.distanceMeters);
    if (res) {
      // refresh local state
      const refreshed = await this.service.getByStorageId(this.storageId);
      if (refreshed) {
        this.rows = refreshed.rows;
        this.bays = refreshed.bays;
        this.tiers = refreshed.tiers;
        // update distances list
        this.containers = refreshed.containerId ?? [];
        this.distances = [];
        if (refreshed.distances) {
          for (const [dock, meters] of Object.entries(refreshed.distances)) {
            this.distances.push({ dock, meters: Number(meters) });
          }
        }
      }
      this.distanceDock = '';
      this.distanceMeters = 0;
      this.refreshCapacity();
    }
  }

  // call the service to add a container to this storage area and refresh
  async onAddContainer() {
    if (!this.storageId) return;
    if (!this.containerToAdd) {
      this.error.set('Container id is required');
      return;
    }
    const res = await this.service.addContainer(this.storageId, this.containerToAdd);
    if (res) {
      // refresh local state
      const refreshed = await this.service.getByStorageId(this.storageId);
      if (refreshed) {
        this.containers = refreshed.containerId ?? [];
        this.distances = [];
        if (refreshed.distances) {
          for (const [dock, meters] of Object.entries(refreshed.distances)) {
            this.distances.push({ dock, meters: Number(meters) });
          }
        }
      }
      this.containerToAdd = '';
    }
  }

  // remove a container via service and refresh UI
  async onRemoveContainer(containerId: string) {
    if (!this.storageId || !containerId) return;
    const ok = window.confirm(`Remove container '${containerId}' from storage area '${this.storageId}'?`);
    if (!ok) return;
    try {
      const res = await this.service.removeContainer(this.storageId, containerId);
      if (res) {
        // update local lists
        this.containers = res.containerId ?? [];
        this.distances = [];
        if (res.distances) {
          for (const [dock, meters] of Object.entries(res.distances)) {
            this.distances.push({ dock, meters: Number(meters) });
          }
        }
      }
    } catch (err: any) {
      this.error.set(err?.message ?? 'Failed to remove container');
    }
  }

  // remove a distance (dock) via service and refresh UI
  async onRemoveDistance(dockName: string) {
    if (!this.storageId || !dockName) return;
    const ok = window.confirm(`Remove distance to dock '${dockName}' from storage area '${this.storageId}'?`);
    if (!ok) return;
    try {
      const res = await this.service.removeDistance(this.storageId, dockName);
      if (res) {
        this.containers = res.containerId ?? [];
        this.distances = [];
        if (res.distances) {
          for (const [dock, meters] of Object.entries(res.distances)) {
            this.distances.push({ dock, meters: Number(meters) });
          }
        }
      }
    } catch (err: any) {
      this.error.set(err?.message ?? 'Failed to remove distance');
    }
  }

  select(section: 'main' | 'distance' | 'container') {
    this.selectedSection = section;
    // clear previous errors when switching
    this.error.set(null);
  }

}
