import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { Router, ActivatedRoute } from '@angular/router';
import { FormGroup } from '@angular/forms';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { VesselVisitExecutionService } from '../../../vessel_visit_execution/services/vessel_visit_execution.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import type { CreateComplementaryTaskDTO, UpdateComplementaryTaskDTO, TaskExecutionMode } from '../../models/complementary-task.model';

/**
 * View Model for Complementary Task Register
 */
@Injectable()
export class ComplementaryTaskRegisterViewModel {
  private taskService = inject(ComplementaryTaskService);
  private vveService = inject(VesselVisitExecutionService);
  private categoryService = inject(ComplementaryTaskCategoryService);
  private notification = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  public t = inject(TranslationService);

  // State
  readonly submitting$ = new BehaviorSubject<boolean>(false);
  readonly errorMessage$ = new BehaviorSubject<string | null>(null);

  // Edit mode
  private taskId: string | null = null;
  private editMode = false;

  // Categories
  readonly categoriesOptions$ = new BehaviorSubject<any[]>([]);
  readonly categoriesLoading$ = new BehaviorSubject<boolean>(false);
  readonly categoriesError$ = new BehaviorSubject<string | null>(null);

  // VVEs
  readonly vvesOptions$ = new BehaviorSubject<any[]>([]);
  readonly vvesLoading$ = new BehaviorSubject<boolean>(false);
  readonly vvesError$ = new BehaviorSubject<string | null>(null);

  constructor() {
    // Check if edit mode
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editMode = true;
      this.taskId = id;
    }
  }

  // Getters
  submitting() { return this.submitting$.getValue(); }
  error() { return this.errorMessage$.getValue(); }
  isEditMode() { return this.editMode; }
  categoriesOptions() { return this.categoriesOptions$.getValue(); }
  categoriesLoading() { return this.categoriesLoading$.getValue(); }
  categoriesError() { return this.categoriesError$.getValue(); }
  vvesOptions() { return this.vvesOptions$.getValue(); }
  vvesLoading() { return this.vvesLoading$.getValue(); }
  vvesError() { return this.vvesError$.getValue(); }

  setError(msg: string) {
    this.errorMessage$.next(msg);
    this.notification.error(msg);
  }

  /**
   * Load initial data
   */
  loadInitialData(): void {
    this.loadCategories();
    this.loadVVEs();
  }

  /**
   * Load categories
   */
  private loadCategories(): void {
    this.categoriesLoading$.next(true);
    this.categoriesError$.next(null);

    this.categoryService.getAllCategories().subscribe({
      next: (response: any) => {
        this.categoriesOptions$.next(response.data || []);
        this.categoriesLoading$.next(false);

        if (this.categoriesOptions().length === 0) {
          this.categoriesError$.next(this.t.translate('COMPLEMENTARY_TASKS.NO_CATEGORIES'));
        }
      },
      error: (err: any) => {
        console.error('[VM] Failed to load categories', err);
        this.categoriesError$.next(this.t.translate('COMPLEMENTARY_TASKS.FAILED_LOAD_CATEGORIES'));
        this.categoriesLoading$.next(false);
      }
    });
  }

  /**
   * Load VVEs
   */
  private loadVVEs(): void {
    this.vvesLoading$.next(true);
    this.vvesError$.next(null);

    this.vveService.getAllVves().subscribe({
      next: (response: any) => {
        this.vvesOptions$.next(response.data || []);
        this.vvesLoading$.next(false);

        if (this.vvesOptions().length === 0) {
          this.vvesError$.next(this.t.translate('COMPLEMENTARY_TASKS.NO_VVES'));
        }
      },
      error: (err: any) => {
        console.error('[VM] Failed to load VVEs', err);
        this.vvesError$.next(this.t.translate('COMPLEMENTARY_TASKS.FAILED_LOAD_VVES'));
        this.vvesLoading$.next(false);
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
   * Refresh VVEs
   */
  refreshVVEs(): void {
    this.loadVVEs();
  }

  /**
   * Load task for editing
   */
  async loadTaskForEdit(form: FormGroup): Promise<void> {
    if (!this.taskId) return;

    try {
      const task = await firstValueFrom(this.taskService.getTaskById(this.taskId));

      // Parse datetime
      const startDateTime = new Date(task.startTime);

      form.patchValue({
        taskCategoryId: task.taskCategoryId,
        vveId: task.vveId,
        assignedStaff: task.assignedStaff.join(', '),
        startDate: startDateTime.toISOString().split('T')[0],
        startTime: startDateTime.toTimeString().slice(0, 5),
        executionMode: task.executionMode,
        notes: task.notes || ''
      });

      // Disable fields in edit mode
      form.get('taskCategoryId')?.disable();
      form.get('vveId')?.disable();
      form.get('startDate')?.disable();
      form.get('startTime')?.disable();
      form.get('executionMode')?.disable();

    } catch (err: any) {
      console.error('[VM] Failed to load task', err);
      this.notification.error(this.t.translate('COMPLEMENTARY_TASKS.ERROR_LOAD'));
      this.router.navigate(['/complementary-tasks']);
    }
  }

  /**
   * Submit form
   */
  submit(form: FormGroup): void {
    this.submitting$.next(true);
    this.errorMessage$.next(null);

    const raw = form.getRawValue();

    if (this.editMode) {
      this.updateTask(raw);
    } else {
      this.createTask(raw);
    }
  }

  /**
   * Create task
   */
  private createTask(data: any): void {
    // Parse staff IDs
    const staffIds = data.assignedStaff
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0);

    // Combine date and time for startTime
    const startTimeISO = `${data.startDate}T${data.startTime}:00Z`;

    // Combine date and time for endTime (if provided)
    let endTimeISO: string | undefined = undefined;
    if (data.endDate && data.endTime) {
      endTimeISO = `${data.endDate}T${data.endTime}:00Z`;
    }

    const payload: CreateComplementaryTaskDTO = {
      taskCategoryId: data.taskCategoryId,
      vveId: data.vveId,
      createdBy: 'current-user', // TODO: Get from auth service
      assignedStaff: staffIds,
      startTime: startTimeISO,
      endTime: endTimeISO,
      executionMode: data.executionMode as TaskExecutionMode,
      notes: data.notes || undefined
    };

    this.taskService.createTask(payload).subscribe({
      next: () => {
        this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.CREATE_SUCCESS'));
        this.router.navigate(['/complementary-tasks']);
      },
      error: (err: any) => {
        console.error('[VM] Failed to create task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message || this.t.translate('COMPLEMENTARY_TASKS.CREATE_FAILED');
        this.notification.error(errorMsg);
        this.errorMessage$.next(errorMsg);
        this.submitting$.next(false);
      }
    });
  }

  /**
   * Update task
   */
  private updateTask(data: any): void {
    // Parse staff IDs
    const staffIds = data.assignedStaff
      .split(',')
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0);

    const payload: UpdateComplementaryTaskDTO = {
      assignedStaff: staffIds,
      notes: data.notes || undefined
    };

    this.taskService.updateTask(this.taskId!, payload).subscribe({
      next: () => {
        this.notification.success(this.t.translate('COMPLEMENTARY_TASKS.UPDATE_SUCCESS'));
        this.router.navigate(['/complementary-tasks']);
      },
      error: (err: any) => {
        console.error('[VM] Failed to update task', err);
        const errorMsg = err.error?.error || err.error?.message || err.message || this.t.translate('COMPLEMENTARY_TASKS.UPDATE_FAILED');
        this.notification.error(errorMsg);
        this.errorMessage$.next(errorMsg);
        this.submitting$.next(false);
      }
    });
  }
}

