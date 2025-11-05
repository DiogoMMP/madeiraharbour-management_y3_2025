import { Component, ChangeDetectionStrategy, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation.service';

@Component({
  selector: 'app-physical-resources-deactivate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'physical_resources-deactivate.component.html',
  styleUrls: ['physical_resources-deactivate.component.css'],
  host: { class: 'page-physical-resources-deactivate' }
})
export class PhysicalResourcesDeactivateComponent {
  private route = inject(ActivatedRoute);
  private svc = inject(PhysicalResourcesService);
  private router = inject(Router);
  t = inject(TranslationService);

  loading = signal(false);
  error = signal<string | null>(null);
  item = signal<PhysicalResourceDTO | null>(null);
  items = signal<PhysicalResourceDTO[]>([]);

  id = computed(() => this.route.snapshot.paramMap.get('id'));

  constructor() {
    void this.init();
  }

  async init(): Promise<void> {
    const id = this.id();
    if (id) {
      await this.loadItem(id);
    } else {
      await this.loadList();
    }
  }

  async loadList(): Promise<void> {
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

  async loadItem(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const it = await this.svc.get(id);
      this.item.set(it);
      this.error.set(null);
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load item');
    } finally {
      this.loading.set(false);
    }
  }

  // Helper to determine if resource is active (public arrow function to satisfy template type checker)
  isActive = (it: PhysicalResourceDTO): boolean => {
    return !it.PhysicalResourceStatus || it.PhysicalResourceStatus.toLowerCase() !== 'inactive';
  };

  async confirm(): Promise<void> {
    const id = this.id();
    if (!id) return;
    this.loading.set(true);
    try {
      await this.svc.deactivate(id);
      await this.router.navigate(['/physical-resources']);
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_DEACTIVATE') ?? 'Failed to deactivate');
    } finally {
      this.loading.set(false);
    }
  }

  cancel(): void {
    void this.router.navigate(['/physical-resources']);
  }

  goToDeactivate(id: string): void {
    void this.router.navigate(['/physical-resources/deactivate', id]);
  }
}
