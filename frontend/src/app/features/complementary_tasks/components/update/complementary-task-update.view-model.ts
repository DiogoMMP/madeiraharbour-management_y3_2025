import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import type { ComplementaryTaskRecord, UpdateComplementaryTaskDTO, TaskStatus } from '../../models/complementary-task.model';

/**
 * View Model for updating Complementary Task
 */
@Injectable()
export class ComplementaryTaskUpdateViewModel {
  private taskService = inject(ComplementaryTaskService);
  private categoryService = inject(ComplementaryTaskCategoryService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  public t = inject(TranslationService);

  // State
  readonly loading$ = signal(true);
  readonly saving$ = signal(false);
  readonly errorMessage$ = signal<string | null>(null);
  readonly task$ = signal<ComplementaryTaskRecord | null>(null);
  readonly submitted$ = signal(false);

  // Form fields (editable)
  readonly status$ = signal<string>('');
  readonly endDate$ = signal<string>('');
  readonly endTime$ = signal<string>('');
  readonly notes$ = signal<string>('');

  // Options for dropdowns
  readonly statusOptions$ = signal<string[]>(['Scheduled', 'InProgress', 'Completed', 'Cancelled', 'Suspended']);
  readonly categories$ = signal<any[]>([]);

  // Computed
  readonly isEditMode$ = computed(() => this.task$() !== null);

  /**
   * Initialize - load task by ID
   */
  init(id: string): void {
    this.loadTask(id);
    this.loadCategories();
  }

  /**
   * Load task by ID
   */
  private loadTask(id: string): void {
    this.loading$.set(true);
    this.errorMessage$.set(null);

    this.taskService.getTaskById(id).subscribe({
      next: (response: any) => {
        const task = response.data || response;
        this.task$.set(task);

        // Populate form fields
        this.status$.set(task.status || '');
        this.notes$.set(task.notes || '');

        // Parse endTime if exists
        if (task.endTime) {
          const endDateTime = new Date(task.endTime);
          this.endDate$.set(endDateTime.toISOString().split('T')[0]);
          this.endTime$.set(endDateTime.toTimeString().substring(0, 5));
        }

        this.loading$.set(false);
      },
      error: (err: any) => {
        console.error('[UpdateVM] Failed to load task', err);
        this.errorMessage$.set(this.t.translate('COMPLEMENTARY_TASKS.ERROR_LOAD'));
        this.loading$.set(false);
      }
    });
  }

  /**
   * Load categories
   */
  private loadCategories(): void {
    this.categoryService.getAllCategories().subscribe({
      next: (response: any) => {
        this.categories$.set(response.data || []);
      },
      error: (err: any) => {
        console.error('[UpdateVM] Failed to load categories', err);
      }
    });
  }

  /**
   * Get category name by ID
   */
  getCategoryName(categoryId: string | undefined): string {
    if (!categoryId) return '-';
    const category = this.categories$().find(c => c.id === categoryId);
    return category ? category.name : categoryId;
  }

  /**
   * Submit form
   */
  onSubmit(): void {
    this.submitted$.set(true);

    const task = this.task$();
    if (!task) return;

    // Validate status
    if (!this.status$()) {
      this.errorMessage$.set(this.t.translate('COMMON.REQUIRED_FIELD'));
      return;
    }

    this.updateTask(task.taskRecordId);
  }

  /**
   * Update task
   */
  private updateTask(id: string): void {
    this.saving$.set(true);
    this.errorMessage$.set(null);

    // Build endTime if provided
    let endTimeISO: string | undefined = undefined;
    if (this.endDate$() && this.endTime$()) {
      endTimeISO = `${this.endDate$()}T${this.endTime$()}:00Z`;
    }

    const payload: UpdateComplementaryTaskDTO = {
      status: this.status$() as TaskStatus,
      endTime: endTimeISO,
      notes: this.notes$() || undefined
    };

    this.taskService.updateTask(id, payload).subscribe({
      next: () => {
        this.notificationService.success(this.t.translate('COMPLEMENTARY_TASKS.UPDATE_SUCCESS'));
        this.router.navigate(['/complementary-tasks']);
      },
      error: (err: any) => {
        console.error('[UpdateVM] Failed to update task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message || this.t.translate('COMPLEMENTARY_TASKS.UPDATE_FAILED');
        this.notificationService.error(errorMsg);
        this.errorMessage$.set(errorMsg);
        this.saving$.set(false);
      }
    });
  }

  /**
   * Cancel and go back
   */
  cancel(): void {
    this.router.navigate(['/complementary-tasks']);
  }

  /**
   * Format date-time for display
   */
  formatDateTime(isoString: string | undefined): string {
    if (!isoString) return 'N/A';
    try {
      const date = new Date(isoString);
      return date.toLocaleString();
    } catch {
      return isoString;
    }
  }

  /**
   * Expose task for template
   */
  task() {
    return this.task$();
  }
}

