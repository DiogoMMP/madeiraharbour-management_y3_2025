import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { FormBuilder } from '@angular/forms';

import { ComplementaryTaskUpdateViewModel } from './complementary-task-update.view-model';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { TaskStatus } from '../../models/complementary-task.model';

describe('ComplementaryTaskUpdateViewModel', () => {
  class MockTaskService {
    getTaskById = jasmine.createSpy('getTaskById');
    updateTask = jasmine.createSpy('updateTask');
    updateTaskStatus = jasmine.createSpy('updateTaskStatus');
  }
  class MockCategoryService {
    getAllCategories = jasmine.createSpy('getAllCategories');
  }
  class MockNotification {
    success = jasmine.createSpy('success');
    error = jasmine.createSpy('error');
  }
  class MockRouter {
    navigate = jasmine.createSpy('navigate');
  }
  class MockTranslation {
    translate = jasmine.createSpy('translate').and.callFake((k: string) => k);
  }

  let vm: ComplementaryTaskUpdateViewModel;
  let taskSvc: MockTaskService;
  let catSvc: MockCategoryService;
  let notif: MockNotification;
  let router: MockRouter;
  let fb: FormBuilder;

  beforeEach(() => {
    taskSvc = new MockTaskService();
    catSvc = new MockCategoryService();
    notif = new MockNotification();
    router = new MockRouter();

    TestBed.configureTestingModule({
      providers: [
        FormBuilder,
        ComplementaryTaskUpdateViewModel,
        { provide: ComplementaryTaskService, useValue: taskSvc },
        { provide: ComplementaryTaskCategoryService, useValue: catSvc },
        { provide: NotificationService, useValue: notif },
        { provide: Router, useValue: router },
        { provide: TranslationService, useClass: MockTranslation }
      ]
    });

    fb = TestBed.inject(FormBuilder);
    vm = TestBed.inject(ComplementaryTaskUpdateViewModel);
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  describe('init', () => {
    it('stores taskId and loads categories', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [{ id: 'CAT-1', name: 'Cat' }] }));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);
      expect(catSvc.getAllCategories).toHaveBeenCalled();
      expect(vm.categoriesOptions$().length).toBe(1);
    });

    it('handles categories load error', () => {
      catSvc.getAllCategories.and.returnValue(throwError(() => new Error('x')));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);
      expect(vm.categoriesError$()).toBe('COMPLEMENTARY_TASKS.FAILED_LOAD_CATEGORIES');
    });
  });

  describe('loadTaskForEdit', () => {
    it('patches form and disables fields', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [] }));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);

      const form = fb.group({
        taskRecordId: '',
        taskCategoryId: '',
        vveId: '',
        assignedStaff: '',
        startDate: '',
        startTime: '',
        endDate: '',
        endTime: '',
        executionMode: '',
        status: '',
        notes: ''
      });

      taskSvc.getTaskById.and.returnValue(of({
        data: {
          taskRecordId: 'TR-1',
          taskCategoryId: 'CAT-1',
          vveId: 'VVE-1',
          assignedStaff: ['S1', 'S2'],
          startTime: '2026-01-03T10:00:00Z',
          endTime: '2026-01-03T11:00:00Z',
          executionMode: 'Parallel',
          status: 'InProgress',
          notes: 'n'
        }
      }));

      vm.loadTaskForEdit(form);

      expect(form.value.assignedStaff).toBe('S1, S2');
      expect(form.get('taskRecordId')?.disabled).toBeTrue();
      expect(form.get('taskCategoryId')?.disabled).toBeTrue();
      expect(form.get('vveId')?.disabled).toBeTrue();
      expect(form.get('executionMode')?.disabled).toBeTrue();
      expect(form.get('status')?.disabled).toBeTrue();
    });

    it('navigates away on load error', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [] }));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);

      const form = fb.group({
        taskRecordId: '',
        taskCategoryId: '',
        vveId: '',
        assignedStaff: '',
        startDate: '',
        startTime: '',
        endDate: '',
        endTime: '',
        executionMode: '',
        status: '',
        notes: ''
      });

      taskSvc.getTaskById.and.returnValue(throwError(() => new Error('x')));

      vm.loadTaskForEdit(form);

      expect(notif.error).toHaveBeenCalledWith('COMPLEMENTARY_TASKS.ERROR_LOAD');
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks']);
    });
  });

  describe('submit', () => {
    it('updates task then updates status to Completed and navigates', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [] }));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);

      const form = fb.group({
        assignedStaff: 'S1',
        startDate: '2026-01-03',
        startTime: '10:00',
        endDate: '2026-01-03',
        endTime: '11:00',
        notes: 'n'
      });

      taskSvc.updateTask.and.returnValue(of({}));
      taskSvc.updateTaskStatus.and.returnValue(of({}));

      vm.submit(form);

      expect(taskSvc.updateTask).toHaveBeenCalled();
      expect(taskSvc.updateTaskStatus).toHaveBeenCalledWith('TR-1', jasmine.objectContaining({ status: TaskStatus.Completed }));
      expect(notif.success).toHaveBeenCalledWith('COMPLEMENTARY_TASKS.UPDATE_SUCCESS');
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks']);
    });

    it('shows error on update failure', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [] }));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);

      const form = fb.group({
        assignedStaff: 'S1',
        startDate: '2026-01-03',
        startTime: '10:00',
        endDate: '2026-01-03',
        endTime: '11:00'
      });

      taskSvc.updateTask.and.returnValue(throwError(() => ({ error: { message: 'bad' } })));

      vm.submit(form);

      expect(notif.error).toHaveBeenCalledWith('bad');
      expect(vm.submitting$()).toBeFalse();
    });
  });

  describe('saveDraft', () => {
    it('updates task then sets status InProgress and navigates', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [] }));
      const mockForm = fb.group({}); vm.init('TR-1', mockForm);

      const form = fb.group({
        assignedStaff: 'S1',
        startDate: '2026-01-03',
        startTime: '10:00',
        endDate: '2026-01-03',
        endTime: '11:00'
      });

      taskSvc.updateTask.and.returnValue(of({}));
      taskSvc.updateTaskStatus.and.returnValue(of({}));

      vm.saveDraft(form);

      expect(taskSvc.updateTask).toHaveBeenCalled();
      expect(taskSvc.updateTaskStatus).toHaveBeenCalledWith('TR-1', jasmine.objectContaining({ status: TaskStatus.InProgress }));
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks']);
    });
  });

  describe('getCategoryName', () => {
    it('returns category name when found, id when not found', () => {
      (vm as any).categoriesOptions$.set([{ id: 'CAT-1', name: 'Cat' }]);
      expect(vm.getCategoryName('CAT-1')).toBe('Cat');
      expect(vm.getCategoryName('CAT-X')).toBe('CAT-X');
      expect(vm.getCategoryName(undefined)).toBe('-');
    });
  });
});


