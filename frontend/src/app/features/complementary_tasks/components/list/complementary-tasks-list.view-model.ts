import { Injectable, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import type { ComplementaryTaskRecord } from '../../models/complementary-task.model';

/**
 * View Model for Complementary Tasks List
 */
@Injectable()
export class ComplementaryTasksListViewModel {
  private taskService = inject(ComplementaryTaskService);
  private categoryService = inject(ComplementaryTaskCategoryService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  public t = inject(TranslationService);

  // State
  readonly loading$ = signal(true);
  readonly errorMessage$ = signal<string | null>(null);
  readonly allTasks$ = signal<ComplementaryTaskRecord[]>([]);
  readonly taskToDelete$ = signal<ComplementaryTaskRecord | null>(null);
  readonly taskToCancel$ = signal<ComplementaryTaskRecord | null>(null);
  readonly selectedTask$ = signal<ComplementaryTaskRecord | null>(null);
  readonly categories$ = signal<any[]>([]);

  // Filters
  readonly filterStatus$ = signal<string>('');
  readonly filterVveId$ = signal<string>('');
  readonly filterStartDate$ = signal<string>('');
  readonly filterEndDate$ = signal<string>('');
  readonly showOnlyBlocking$ = signal<boolean>(false);

  // Computed: filtered tasks
  readonly filteredTasks$ = computed(() => {
    let tasks = this.allTasks$();

    const status = this.filterStatus$();
    if (status) {
      tasks = tasks.filter(t => t.status === status);
    }

    const vveId = this.filterVveId$().trim();
    if (vveId) {
      tasks = tasks.filter(t => t.vveId.toLowerCase().includes(vveId.toLowerCase()));
    }

    const startDate = this.filterStartDate$();
    const endDate = this.filterEndDate$();
    // Filter by start date (exact day)
    if (startDate) {
      tasks = tasks.filter(t => {
        const taskStartDate = new Date(t.startTime).toISOString().split('T')[0];
        return taskStartDate === startDate;
      });
    }

    // Filter by end date (exact day)
    if (endDate) {
      tasks = tasks.filter(t => {
        const taskEndDate = new Date(t.endTime).toISOString().split('T')[0];
        return taskEndDate === endDate;
      });
    }

    if (this.showOnlyBlocking$()) {
      tasks = tasks.filter(t => t.executionMode === 'Blocking');
    }

    return tasks;
  });

  // Computed: ongoing blocking tasks count
  readonly ongoingBlockingTasksCount$ = computed(() => {
    return this.allTasks$().filter(t => t.blocksCargoOperations).length;
  });

  /**
   * Initialize and load tasks
   */
  init(): void {
    this.loadTasks();
    this.loadCategories();
  }

  /**
   * Load all tasks
   */
  loadTasks(): void {
    this.loading$.set(true);
    this.errorMessage$.set(null);

    this.taskService.getAllTasks().subscribe({
      next: (response: any) => {
        this.allTasks$.set(response.data || []);
        this.loading$.set(false);
      },
      error: (err: any) => {
        console.error('[ComplementaryTasksListVM] Failed to load tasks', err);
        this.errorMessage$.set(this.t.translate('COMPLEMENTARY_TASKS.ERROR_LOAD'));
        this.loading$.set(false);
      }
    });
  }

  /**
   * Load categories for display
   */
  private loadCategories(): void {
    this.categoryService.getAllCategories().subscribe({
      next: (response: any) => {
        this.categories$.set(response.data || []);
      },
      error: (err: any) => {
        console.error('[ComplementaryTasksListVM] Failed to load categories', err);
      }
    });
  }

  /**
   * Navigate to create task
   */
  createTask(): void {
    this.router.navigate(['/complementary-tasks/records/create']);
  }

  /**
   * Navigate to edit task
   */
  editTask(task: ComplementaryTaskRecord): void {
    console.log('[ComplementaryTasksListVM] Navigating to edit task:', task.taskRecordId);
    this.router.navigate(['/complementary-tasks/records/edit', task.taskRecordId]);
  }

  /**
   * Confirm cancel task
   */
  confirmCancel(task: ComplementaryTaskRecord): void {
    this.taskToCancel$.set(task);
  }

  /**
   * Cancel task
   */
  cancelTask(): void {
    const task = this.taskToCancel$();
    if (!task) return;

    this.loading$.set(true);

    this.taskService.cancelTask(task.taskRecordId).subscribe({
      next: () => {
        this.notificationService.success(
          this.t.translate('COMPLEMENTARY_TASKS.CANCELLED').replace('{id}', task.taskRecordId)
        );
        this.taskToCancel$.set(null);
        this.loadTasks();
      },
      error: (err: any) => {
        console.error('[ComplementaryTasksListVM] Failed to cancel task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message;
        this.notificationService.error(
          this.t.translate('COMPLEMENTARY_TASKS.CANCEL_FAILED') + (errorMsg ? ': ' + errorMsg : '')
        );
        this.loading$.set(false);
      }
    });
  }

  /**
   * Cancel the cancel operation
   */
  cancelCancelTask(): void {
    this.taskToCancel$.set(null);
  }

  /**
   * Confirm delete task
   */
  confirmDelete(task: ComplementaryTaskRecord): void {
    this.taskToDelete$.set(task);
  }

  /**
   * Delete task
   */
  deleteTask(): void {
    const task = this.taskToDelete$();
    if (!task) return;

    this.loading$.set(true);

    this.taskService.deleteTask(task.taskRecordId).subscribe({
      next: () => {
        this.notificationService.success(
          this.t.translate('COMPLEMENTARY_TASKS.DELETED').replace('{id}', task.taskRecordId)
        );
        this.taskToDelete$.set(null);
        this.loadTasks();
      },
      error: (err: any) => {
        console.error('[ComplementaryTasksListVM] Failed to delete task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message;
        this.notificationService.error(
          this.t.translate('COMPLEMENTARY_TASKS.DELETE_FAILED') + (errorMsg ? ': ' + errorMsg : '')
        );
        this.loading$.set(false);
      }
    });
  }

  /**
   * Cancel delete
   */
  cancelDelete(): void {
    this.taskToDelete$.set(null);
  }

  /**
   * Clear all filters
   */
  clearFilters(): void {
    this.filterStatus$.set('');
    this.filterVveId$.set('');
    this.filterStartDate$.set('');
    this.filterEndDate$.set('');
    this.showOnlyBlocking$.set(false);
  }

  /**
   * Get status badge class
   */
  getStatusClass(status: string): string {
    switch (status) {
      case 'Scheduled':
        return 'status-scheduled';
      case 'InProgress':
        return 'status-in-progress';
      case 'Completed':
        return 'status-completed';
      case 'Cancelled':
        return 'status-cancelled';
      case 'Suspended':
        return 'status-suspended';
      default:
        return 'status-unknown';
    }
  }

  /**
   * Get execution mode badge class
   */
  getExecutionModeClass(mode: string): string {
    return mode === 'Blocking' ? 'execution-blocking' : 'execution-parallel';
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
   * Format duration
   */
  formatDuration(minutes: number | null | undefined): string {
    if (minutes == null) return 'N/A';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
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
   * Open view modal
   */
  openView(task: ComplementaryTaskRecord): void {
    this.selectedTask$.set(task);
  }

  /**
   * Close view modal
   */
  closeView(): void {
    this.selectedTask$.set(null);
  }
}
