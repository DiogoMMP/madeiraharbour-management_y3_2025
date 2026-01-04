import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormGroup } from '@angular/forms';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import type { UpdateComplementaryTaskDTO, TaskExecutionMode } from '../../models/complementary-task.model';
import { TaskStatus } from '../../models/complementary-task.model';

/**
 * View Model for updating Complementary Task
 */
@Injectable()
export class ComplementaryTaskUpdateViewModel {
  private taskService = inject(ComplementaryTaskService);
  private categoryService = inject(ComplementaryTaskCategoryService);
  private notification = inject(NotificationService);
  private router = inject(Router);
  public t = inject(TranslationService);

  // State
  readonly submitting$ = signal<boolean>(false);
  readonly errorMessage$ = signal<string | null>(null);
  readonly loading$ = signal<boolean>(false);

  // Task ID
  private taskId: string | null = null;
  private formRef: FormGroup | null = null;

  // Categories
  readonly categoriesOptions$ = signal<any[]>([]);
  readonly categoriesLoading$ = signal<boolean>(false);
  readonly categoriesError$ = signal<string | null>(null);

  // Getters
  submitting() { return this.submitting$(); }
  error() { return this.errorMessage$(); }
  loading() { return this.loading$(); }
  isEditMode() { return true; }

  // Expose observables for async pipe
  get categoriesOptionsObs$() { return this.categoriesOptions$.asReadonly(); }

  categoriesOptions() { return this.categoriesOptions$(); }
  categoriesLoading() { return this.categoriesLoading$(); }
  categoriesError() { return this.categoriesError$(); }

  setError(msg: string) {
    this.errorMessage$.set(msg);
    this.notification.error(msg);
  }

  /**
   init(id: string, form: FormGroup): void {
   */
  init(id: string, form: FormGroup): void {
    console.log('[ComplementaryTaskUpdateViewModel] init called with ID:', id);

    this.taskId = id;
    this.formRef = form;
    this.loading$.set(true);

    // Load categories and task in parallel
    this.categoriesLoading$.set(true);
    this.categoriesError$.set(null);

    this.categoryService.getAllCategories().subscribe({
      next: (response: any) => {
        console.log('[ComplementaryTaskUpdateViewModel] Categories loaded:', response);
        this.categoriesOptions$.set(response.data || []);
        this.categoriesLoading$.set(false);

        if (this.categoriesOptions().length === 0) {
          this.categoriesError$.set(this.t.translate('COMPLEMENTARY_TASKS.NO_CATEGORIES'));
        }
      },
      error: (err: any) => {
        console.error('[VM] Failed to load categories', err);
        this.categoriesError$.set(this.t.translate('COMPLEMENTARY_TASKS.FAILED_LOAD_CATEGORIES'));
        this.categoriesLoading$.set(false);
      }
    });

    // Load task immediately (don't wait for categories)
    this.loadTaskForEdit(form);
  }

  /**
   * Load categories
   */
  private loadCategories(): void {
    this.categoriesLoading$.set(true);
    this.categoriesError$.set(null);

    this.categoryService.getAllCategories().subscribe({
      next: (response: any) => {
        this.categoriesOptions$.set(response.data || []);
        this.categoriesLoading$.set(false);

        if (this.categoriesOptions().length === 0) {
          this.categoriesError$.set(this.t.translate('COMPLEMENTARY_TASKS.NO_CATEGORIES'));
        }
      },
      error: (err: any) => {
        console.error('[VM] Failed to load categories', err);
        this.categoriesError$.set(this.t.translate('COMPLEMENTARY_TASKS.FAILED_LOAD_CATEGORIES'));
        this.categoriesLoading$.set(false);
      }
    });
  }

  /**
   * Refresh categories
   */
  refreshCategories(): void {
    this.loadCategories();
  }

  /**
   * Load task for editing
   */
  loadTaskForEdit(form: FormGroup): void {
    console.log('[ComplementaryTaskUpdateViewModel] loadTaskForEdit called with taskId:', this.taskId);

    if (!this.taskId) {
      console.error('[ComplementaryTaskUpdateViewModel] No taskId set!');
      return;
    }

    this.loading$.set(true);
    this.errorMessage$.set(null);

    console.log('[ComplementaryTaskUpdateViewModel] Fetching task from API...');

    const req$ = this.taskService.getTaskById(this.taskId) as any;
    if (!req$ || typeof req$.subscribe !== 'function') {
      console.error('[ComplementaryTaskUpdateViewModel] taskService.getTaskById did not return an Observable');
      this.errorMessage$.set(this.t.translate('COMPLEMENTARY_TASKS.ERROR_LOAD'));
      this.loading$.set(false);
      return;
    }

    req$.subscribe({
      next: (response: any) => {
        console.log('[ComplementaryTaskUpdateViewModel] Task loaded:', response);
        const task = response.data || response;

        // Parse datetime
        const startDateTime = new Date(task.startTime);
        let endDate = '';
        let endTime = '';

        if (task.endTime) {
          const endDateTime = new Date(task.endTime);
          endDate = endDateTime.toISOString().split('T')[0];
          endTime = endDateTime.toTimeString().slice(0, 5);
        }

        form.patchValue({
          taskRecordId: task.taskRecordId,
          taskCategoryId: task.taskCategoryId,
          vveId: task.vveId,
          assignedStaff: task.assignedStaff.join(', '),
          startDate: startDateTime.toISOString().split('T')[0],
          startTime: startDateTime.toTimeString().slice(0, 5),
          endDate: endDate,
          endTime: endTime,
          executionMode: task.executionMode,
          status: task.status,
          notes: task.notes || ''
        });

        console.log('[ComplementaryTaskUpdateViewModel] Form patched with values');

        // Disable non-editable fields (ID, Category, VVE, Execution Mode, Status)
        form.get('taskRecordId')?.disable();
        form.get('taskCategoryId')?.disable();
        form.get('vveId')?.disable();
        form.get('executionMode')?.disable();
        form.get('status')?.disable();

        this.loading$.set(false);
        console.log('[ComplementaryTaskUpdateViewModel] Loading set to false, form should be visible now');
      },
      error: (err: any) => {
        console.error('[UpdateVM] Failed to load task', err);
        this.errorMessage$.set(this.t.translate('COMPLEMENTARY_TASKS.ERROR_LOAD'));
        this.notification.error(this.t.translate('COMPLEMENTARY_TASKS.ERROR_LOAD'));
        this.loading$.set(false);
        this.router.navigate(['/complementary-tasks']);
      }
    });
  }

  /**
   * Get category name by ID
   */
  getCategoryName(categoryId: string | undefined): string {
    if (!categoryId) return '-';
    const category = this.categoriesOptions().find(c => c.id === categoryId);
    return category ? category.name : categoryId;
  }

  /**
   * Submit form
   */
  submit(form: FormGroup): void {
    this.submitting$.set(true);
    this.errorMessage$.set(null);

    const raw = form.getRawValue();
    this.updateTask(raw);
  }

  /**
   * Update task
   */
  private updateTask(data: any): void {
    if (!this.taskId) return;

    // Parse staff IDs
    const staffIds = data.assignedStaff
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0);

    // Combine start date and time
    const startTimeISO = `${data.startDate}T${data.startTime}:00Z`;

    // Combine end date and time (now required)
    const endTimeISO = `${data.endDate}T${data.endTime}:00Z`;

    const payload: UpdateComplementaryTaskDTO = {
      assignedStaff: staffIds,
      notes: data.notes || undefined,
      startTime: startTimeISO,
      endTime: endTimeISO
    };

    const taskId = this.taskId; // Store for type safety

    this.taskService.updateTask(this.taskId, payload).subscribe({
      next: () => {
        // Update status to Completed (submitted task)
        if (!taskId) {
          this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.UPDATE_SUCCESS'));
          this.router.navigate(['/complementary-tasks']);
          return;
        }

        this.taskService.updateTaskStatus(taskId, { status: TaskStatus.Completed, endTime: endTimeISO }).subscribe({
          next: () => {
            this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.UPDATE_SUCCESS'));
            this.router.navigate(['/complementary-tasks']);
          },
          error: () => {
            // Task updated but status update failed
            this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.UPDATE_SUCCESS'));
            this.router.navigate(['/complementary-tasks']);
          }
        });
      },
      error: (err: any) => {
        console.error('[UpdateVM] Failed to update task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message || this.t.translate('COMPLEMENTARY_TASKS.UPDATE_FAILED');
        this.notification.error(errorMsg);
        this.errorMessage$.set(errorMsg);
        this.submitting$.set(false);
      }
    });
  }

  /**
   * Save as draft (updates task and sets status to InProgress)
   */
  saveDraft(form: FormGroup): void {
    this.submitting$.set(true);
    this.errorMessage$.set(null);

    const raw = form.getRawValue();
    this.saveDraftUpdate(raw);
  }

  /**
   * Update task as draft (InProgress status)
   */
  private saveDraftUpdate(data: any): void {
    if (!this.taskId) return;

    // Parse staff IDs
    const staffIds = data.assignedStaff
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0);

    // Combine start date and time
    const startTimeISO = `${data.startDate}T${data.startTime}:00Z`;

    // Combine end date and time
    const endTimeISO = `${data.endDate}T${data.endTime}:00Z`;

    const payload: UpdateComplementaryTaskDTO = {
      assignedStaff: staffIds,
      notes: data.notes || undefined,
      startTime: startTimeISO,
      endTime: endTimeISO
    };

    const taskId = this.taskId; // Store in local variable for type safety

    // Update task data first
    this.taskService.updateTask(this.taskId, payload).subscribe({
      next: () => {
        // Then update status to InProgress (draft)
        if (!taskId) return;

        this.taskService.updateTaskStatus(taskId, { status: TaskStatus.InProgress }).subscribe({
          next: () => {
            this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.DRAFT_SAVED'));
            this.router.navigate(['/complementary-tasks']);
          },
          error: () => {
            // Task updated but status update failed
            this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.UPDATE_SUCCESS'));
            this.router.navigate(['/complementary-tasks']);
          }
        });
      },
      error: (err: any) => {
        console.error('[UpdateVM] Failed to update draft task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message || this.t.translate('COMPLEMENTARY_TASKS.UPDATE_FAILED');
        this.notification.error(errorMsg);
        this.errorMessage$.set(errorMsg);
        this.submitting$.set(false);
      }
    });
  }
}
