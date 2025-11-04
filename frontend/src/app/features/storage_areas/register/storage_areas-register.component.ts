import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {Router, RouterModule, Routes} from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';
import { StorageAreaCreateDto } from '../data/storage_areas.model';
import {AuthComponent} from '../../auth/auth.component';

@Component({
  selector: 'app-storage-areas-register',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: 'storage_areas-register.component.html',
  styleUrls: ['storage_areas-register.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page-storage-areas-register' }
})
export class StorageAreasRegisterComponent {
  private service = inject(StorageAreasService);
  private router = inject(Router);

  // form fields
  storageId = '';
  ocuppancy = 0;
  storageType: 'Yard' | 'Warehouse' = 'Yard';
  // capacity will be computed from rows*bays*tiers and shown read-only
  capacity = 0;
  location = '';
  rows = 0;
  bays = 0;
  tiers = 0;

  // allow typing/selecting a dock name for the register form
  // (dock selection currently not used)

  error = this.service.error;

  // computed convenience getter
  private computeCapacity(): number {
    const cap = Number(this.rows) * Number(this.bays) * Number(this.tiers);
    return Number.isFinite(cap) ? cap : 0;
  }

  // call whenever rows/bays/tiers change to keep capacity up to date
  private refreshCapacity() {
    this.capacity = this.computeCapacity();
  }

  // validation: storageId required, capacity > 0
  canSubmit(): boolean {
    return !!this.storageId && this.computeCapacity() > 0;
  }

  // update helpers bound to input events to keep reactive behavior without using ngModel on all fields
  onRowsChange(v: string) { this.rows = +v; this.refreshCapacity(); }
  onBaysChange(v: string) { this.bays = +v; this.refreshCapacity(); }
  onTiersChange(v: string) { this.tiers = +v; this.refreshCapacity(); }

  async onSubmit(event?: Event) {
    event?.preventDefault();
    if (!this.canSubmit()) {
      this.error.set('Please fill required fields and ensure capacity > 0');
      return;
    }

    // ensure capacity is consistent
    this.capacity = this.computeCapacity();

    const dto: StorageAreaCreateDto = {
      storageId: this.storageId,
      ocuppancy: this.ocuppancy,
      storageType: this.storageType,
      capacity: this.capacity,
      location: this.location,
      rows: this.rows,
      bays: this.bays,
      tiers: this.tiers
    };

    const created = await this.service.create(dto);
    if (created) {
      // navigate back to list
      await this.router.navigate(['storage-areas']);
    }
  }
}
