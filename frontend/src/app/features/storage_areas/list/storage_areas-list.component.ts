import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { StorageAreasService } from '../data/storage_areas.service';

@Component({
  selector: 'app-storage-areas-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: 'storage_areas-list.component.html',
  styleUrls: ['storage_areas-list.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page-storage-areas-list' }
})
export class StorageAreasListComponent {
  private service = inject(StorageAreasService);

  items = this.service.items;
  loading = this.service.loading;
  error = this.service.error;

  // UI filter state
  filterType: 'all' | 'storageId' | 'location' = 'all';
  filterValue = '';

  // Called from template when user clicks Search
  async search(): Promise<void> {
    // For 'all' we ignore filterValue
    await this.service.search(this.filterType, this.filterValue?.trim());
  }
}
