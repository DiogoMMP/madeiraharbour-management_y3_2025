import { Component, ChangeDetectionStrategy, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { PhysicalResourceDTO, PhysicalResourceUpdateDTO } from '../data/physical_resources.model';
import { TranslationService } from '../../../services/translation.service';

@Component({
  selector: 'app-physical-resources-update',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: 'physical_resources-update.component.html',
  styleUrls: ['physical_resources-update.component.css'],
  host: { class: 'page-physical-resources-update' }
})
export class PhysicalResourcesUpdateComponent {
  private svc = inject(PhysicalResourcesService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  t = inject(TranslationService);

  items = signal<PhysicalResourceDTO[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  item = signal<PhysicalResourceDTO | null>(null);

  id = computed(() => this.route.snapshot.paramMap.get('id'));

  form = this.fb.group({
    Description: [''],
    PhysicalResourceType: [''],
    SetupMinutes: [null]
  });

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
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load resources');
    } finally {
      this.loading.set(false);
    }
  }

  async loadItem(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const it = await this.svc.get(id);
      this.item.set(it);
      // populate form
      const patch: any = {
        Description: it.Description ?? '',
        PhysicalResourceType: it.PhysicalResourceType ?? ''
      } as any;
      if (it.SetupMinutes != null) patch.SetupMinutes = it.SetupMinutes;
      this.form.patchValue(patch as any);
      this.error.set(null);
    } catch (err) {
      this.error.set(this.t.translate('ERRORS.FAILED_LOAD') ?? 'Failed to load item');
    } finally {
      this.loading.set(false);
    }
  }

  goToEdit(id: string): void {
    void this.router.navigate(['/physical-resources/update', id]);
  }

  async submit(): Promise<void> {
    const id = this.id();
    if (!id) return;
    if (this.form.invalid) {
      this.error.set(this.t.translate('ERRORS.FILL_REQUIRED') ?? 'Please fill required fields');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const payload = this.form.value as PhysicalResourceUpdateDTO;
      await this.svc.update(id, payload);
      await this.router.navigate(['/physical-resources']);
    } catch (err: any) {
      this.error.set(this.t.translate('ERRORS.FAILED_CREATE') ?? 'Failed to update resource');
    } finally {
      this.loading.set(false);
    }
  }

  back(): void {
    void this.router.navigate(['/physical-resources']);
  }
}
