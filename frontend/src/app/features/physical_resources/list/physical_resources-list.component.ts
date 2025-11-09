import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';

@Component({
  selector: 'app-physical-resources-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: 'physical_resources-list.component.html',
  styleUrls: ['physical_resources-list.component.css'],
  host: { class: 'page-physical-resources-list' }
})
export class PhysicalResourcesListComponent {
  private svc = inject(PhysicalResourcesService);
  t = inject(TranslationService);
  private notifier = inject(NotificationService);

  items = signal<PhysicalResourceDTO[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  // selected item for the details popup
  selectedItem = signal<PhysicalResourceDTO | null>(null);

  // filter state (plain properties used with [(ngModel)])
  filterCode: string = '';
  filterDescription: string = '';
  filterType: string = '';
  filterStatus: string = '';
  typesOptions = signal<string[]>([]);

  constructor() {
    void this.load();
    void this.loadTypes();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.svc.list();
      this.items.set(res);
      this.error.set(null);
    } catch (err) {
      const msg = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load physical resources';
      this.error.set(msg);
      this.notifier.error(msg);
    } finally {
      this.loading.set(false);
    }
  }

  async loadTypes(): Promise<void> {
    try {
      const opts = await this.svc.getTypes();
      this.typesOptions.set(opts);
    } catch (e) {
      this.typesOptions.set(['FixedCrane','MobileCrane','Truck','Other']);
    }
  }

  async search(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.svc.search({
        code: this.filterCode || undefined,
        description: this.filterDescription || undefined,
        type: this.filterType || undefined,
        status: this.filterStatus || undefined
      });
      this.items.set(res);
      this.error.set(null);
    } catch (err) {
      const msg = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load physical resources';
      this.error.set(msg);
      this.notifier.error(msg);
    } finally {
      this.loading.set(false);
    }
  }

  clearFilters(): void {
    this.filterCode = '';
    this.filterDescription = '';
    this.filterType = '';
    this.filterStatus = '';
    void this.load();
  }

  // handlers used by template (kept for parity with docks-list pattern)
  onCodeInput(v: string): void { this.filterCode = v; }
  onDescriptionInput(v: string): void { this.filterDescription = v; }
  onTypeChange(v: string): void { this.filterType = v; }
  onStatusChange(v: string): void { this.filterStatus = v; }

  isActive(it: PhysicalResourceDTO): boolean {
    return !it.PhysicalResourceStatus || it.PhysicalResourceStatus.toLowerCase() !== 'inactive';
  }

  async deactivate(id: string): Promise<void> {
    try {
      await this.svc.deactivate(id);
      this.notifier.success(this.t.translate('PHYSICAL_RESOURCES.DEACTIVATED') ?? 'Physical resource deactivated');
      await this.load();
    } catch (err) {
      const msg = this.t.translate('ERRORS.FAILED_DEACTIVATE') ?? 'Failed to deactivate';
      this.error.set(msg);
      this.notifier.error(msg);
    }
  }

  // New: activate a previously deactivated resource
  async activate(id: string): Promise<void> {
    try {
      await this.svc.activate(id);
      this.notifier.success(this.t.translate('PHYSICAL_RESOURCES.ACTIVATED') ?? 'Physical resource activated');
      await this.load();
    } catch (err) {
      const msg = this.t.translate('ERRORS.FAILED_ACTIVATE') ?? 'Failed to activate';
      this.error.set(msg);
      this.notifier.error(msg);
    }
  }

  // Open a detail popup for the given resource. We fetch full details from the service
  async openView(idOrItem: string | PhysicalResourceDTO): Promise<void> {
    try {
      const id = typeof idOrItem === 'string' ? idOrItem : idOrItem.PhysicalResourceId;
      const full = await this.svc.get(id);
      this.selectedItem.set(full);
    } catch (err) {
      if (typeof idOrItem !== 'string') this.selectedItem.set(idOrItem as PhysicalResourceDTO);
      else {
        const msg = this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load resource';
        this.error.set(msg);
        this.notifier.error(msg);
      }
    }
  }

  closeView(): void {
    this.selectedItem.set(null);
  }
}
