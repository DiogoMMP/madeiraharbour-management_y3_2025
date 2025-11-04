import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation.service';

@Component({
  selector: 'app-physical-resources-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'physical_resources-list.component.html',
  styleUrls: ['physical_resources-list.component.css'],
  host: { class: 'page-physical-resources-list' }
})
export class PhysicalResourcesListComponent {
  private svc = inject(PhysicalResourcesService);
  t = inject(TranslationService);

  items = signal<PhysicalResourceDTO[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.svc.list();
      this.items.set(res);
      this.error.set(null);
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load physical resources');
    } finally {
      this.loading.set(false);
    }
  }

  isActive(it: PhysicalResourceDTO): boolean {
    return !it.PhysicalResourceStatus || it.PhysicalResourceStatus.toLowerCase() !== 'inactive';
  }

  async deactivate(id: string): Promise<void> {
    try {
      await this.svc.deactivate(id);
      await this.load();
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_DEACTIVATE') ?? 'Failed to deactivate');
    }
  }

  // New: activate a previously deactivated resource
  async activate(id: string): Promise<void> {
    try {
      await this.svc.activate(id);
      await this.load();
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_ACTIVATE') ?? 'Failed to activate');
    }
  }

}
