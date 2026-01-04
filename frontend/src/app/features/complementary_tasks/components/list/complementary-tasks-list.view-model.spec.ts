import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Router } from '@angular/router';

import { ComplementaryTasksListViewModel } from './complementary-tasks-list.view-model';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';

describe('ComplementaryTasksListViewModel', () => {
  class MockTaskService {
    getAllTasks = jasmine.createSpy('getAllTasks');
    cancelTask = jasmine.createSpy('cancelTask');
    deleteTask = jasmine.createSpy('deleteTask');
  }

  class MockCategoryService {
    getAllCategories = jasmine.createSpy('getAllCategories');
  }

  class MockTranslation {
    translate = jasmine.createSpy('translate').and.callFake((k: string) => k);
  }

  class MockNotification {
    success = jasmine.createSpy('success');
    error = jasmine.createSpy('error');
  }

  class MockRouter {
    navigate = jasmine.createSpy('navigate');
  }

  let vm: ComplementaryTasksListViewModel;
  let taskSvc: MockTaskService;
  let catSvc: MockCategoryService;
  let notif: MockNotification;
  let router: MockRouter;

  const baseTask: any = {
    taskRecordId: 'TR-1',
    taskCategoryId: 'CAT-1',
    vveId: 'VVE-1',
    assignedStaff: ['S1'],
    startTime: '2026-01-03T10:00:00Z',
    endTime: '2026-01-03T11:00:00Z',
    executionMode: 'Blocking',
    status: 'InProgress',
    notes: 'n',
    blocksCargoOperations: true,
    durationMinutes: 60
  };

  beforeEach(() => {
    taskSvc = new MockTaskService();
    catSvc = new MockCategoryService();
    notif = new MockNotification();
    router = new MockRouter();

    TestBed.configureTestingModule({
      providers: [
        ComplementaryTasksListViewModel,
        { provide: ComplementaryTaskService, useValue: taskSvc },
        { provide: ComplementaryTaskCategoryService, useValue: catSvc },
        { provide: NotificationService, useValue: notif },
        { provide: Router, useValue: router },
        { provide: TranslationService, useClass: MockTranslation }
      ]
    });

    vm = TestBed.inject(ComplementaryTasksListViewModel);
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  describe('init', () => {
    it('loads tasks and categories', () => {
      taskSvc.getAllTasks.and.returnValue(of({ data: [baseTask] }));
      catSvc.getAllCategories.and.returnValue(of({ data: [{ id: 'CAT-1', name: 'Cat' }] }));

      vm.init();

      expect(taskSvc.getAllTasks).toHaveBeenCalled();
      expect(catSvc.getAllCategories).toHaveBeenCalled();
      expect(vm.allTasks$()).toEqual([baseTask]);
    });
  });

  describe('loadTasks', () => {
    it('sets tasks from response.data', () => {
      taskSvc.getAllTasks.and.returnValue(of({ data: [baseTask] }));
      vm.loadTasks();
      expect(vm.loading$()).toBeFalse();
      expect(vm.allTasks$().length).toBe(1);
    });

    it('sets errorMessage on failure', () => {
      taskSvc.getAllTasks.and.returnValue(throwError(() => new Error('boom')));
      vm.loadTasks();
      expect(vm.loading$()).toBeFalse();
      expect(vm.errorMessage$()).toBe('COMPLEMENTARY_TASKS.ERROR_LOAD');
    });
  });

  describe('filteredTasks$', () => {
    it('filters by status, vveId, startDate, endDate and execution mode (blocking)', () => {
      vm.allTasks$.set([
        baseTask,
        { ...baseTask, taskRecordId: 'TR-2', status: 'Completed', vveId: 'VVE-2', executionMode: 'Parallel', blocksCargoOperations: false }
      ]);

      vm.filterStatus$.set('InProgress');
      vm.filterVveId$.set('vve-1');
      vm.filterStartDate$.set('2026-01-03');
      vm.filterEndDate$.set('2026-01-03');
      vm.showOnlyBlocking$.set(true);

      const filtered = vm.filteredTasks$();
      expect(filtered.length).toBe(1);
      expect(filtered[0].taskRecordId).toBe('TR-1');
    });
  });

  describe('createTask', () => {
    it('navigates to create route', () => {
      vm.createTask();
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/create']);
    });
  });

  describe('editTask', () => {
    it('navigates to edit route with id', () => {
      vm.editTask(baseTask);
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/edit', 'TR-1']);
    });
  });

  describe('cancelTask', () => {
    it('calls cancelTask and reloads on success', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      taskSvc.cancelTask.and.returnValue(of({}));
      taskSvc.getAllTasks.and.returnValue(of({ data: [baseTask] }));

      vm.cancelTask(baseTask);

      expect(taskSvc.cancelTask).toHaveBeenCalledWith('TR-1');
      expect(notif.success).toHaveBeenCalled();
      expect(taskSvc.getAllTasks).toHaveBeenCalled();
    });

    it('does nothing when confirm is false', () => {
      spyOn(window, 'confirm').and.returnValue(false);
      vm.cancelTask(baseTask);
      expect(taskSvc.cancelTask).not.toHaveBeenCalled();
    });

    it('shows error on failure', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      taskSvc.cancelTask.and.returnValue(throwError(() => ({ error: { message: 'no' } })));

      vm.cancelTask(baseTask);

      expect(notif.error).toHaveBeenCalled();
      expect(vm.loading$()).toBeFalse();
    });
  });

  describe('deleteTask', () => {
    it('deletes selected task and reloads', () => {
      taskSvc.deleteTask.and.returnValue(of({}));
      taskSvc.getAllTasks.and.returnValue(of({ data: [] }));

      vm.confirmDelete(baseTask);
      vm.deleteTask();

      expect(taskSvc.deleteTask).toHaveBeenCalledWith('TR-1');
      expect(notif.success).toHaveBeenCalled();
      expect(vm.taskToDelete$()).toBeNull();
    });

    it('shows error on delete failure', () => {
      taskSvc.deleteTask.and.returnValue(throwError(() => ({ error: { error: 'bad' } })));

      vm.confirmDelete(baseTask);
      vm.deleteTask();

      expect(notif.error).toHaveBeenCalled();
      expect(vm.loading$()).toBeFalse();
    });

    it('cancelDelete clears taskToDelete', () => {
      vm.confirmDelete(baseTask);
      vm.cancelDelete();
      expect(vm.taskToDelete$()).toBeNull();
    });
  });

  describe('helpers', () => {
    it('clearFilters resets all filter signals', () => {
      vm.filterStatus$.set('x');
      vm.filterVveId$.set('x');
      vm.filterStartDate$.set('2026-01-03');
      vm.filterEndDate$.set('2026-01-03');
      vm.showOnlyBlocking$.set(true);

      vm.clearFilters();

      expect(vm.filterStatus$()).toBe('');
      expect(vm.filterVveId$()).toBe('');
      expect(vm.filterStartDate$()).toBe('');
      expect(vm.filterEndDate$()).toBe('');
      expect(vm.showOnlyBlocking$()).toBeFalse();
    });

    it('formatDateTime returns N/A for undefined and formatted for valid', () => {
      expect(vm.formatDateTime(undefined)).toBe('N/A');
      expect(vm.formatDateTime('2026-01-03T10:00:00Z')).toContain('2026');
    });

    it('getStatusClass maps known statuses', () => {
      expect(vm.getStatusClass('Scheduled')).toBe('status-scheduled');
      expect(vm.getStatusClass('InProgress')).toBe('status-in-progress');
      expect(vm.getStatusClass('Completed')).toBe('status-completed');
      expect(vm.getStatusClass('Cancelled')).toBe('status-cancelled');
      expect(vm.getStatusClass('Suspended')).toBe('status-suspended');
      expect(vm.getStatusClass('Other')).toBe('status-unknown');
    });

    it('getExecutionModeClass maps blocking/parallel', () => {
      expect(vm.getExecutionModeClass('Blocking')).toBe('execution-blocking');
      expect(vm.getExecutionModeClass('Parallel')).toBe('execution-parallel');
    });
  });
});
