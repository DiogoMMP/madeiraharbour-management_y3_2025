import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup } from '@angular/forms';

import { ComplementaryTaskRegisterViewModel } from './complementary-task-register.view-model';
import { ComplementaryTaskService } from '../../services/complementary-task.service';
import { VesselVisitExecutionService } from '../../../vessel_visit_execution/services/vessel_visit_execution.service';
import { ComplementaryTaskCategoryService } from '../../services/complementary-task-category.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { TaskStatus } from '../../models/complementary-task.model';

describe('ComplementaryTaskRegisterViewModel', () => {
  class MockTaskService {
    getTaskById = jasmine.createSpy('getTaskById');
    createTask = jasmine.createSpy('createTask');
    updateTask = jasmine.createSpy('updateTask');
    updateTaskStatus = jasmine.createSpy('updateTaskStatus');
  }
  class MockVveService {
    getAllVves = jasmine.createSpy('getAllVves');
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
  class MockAuth {
    user = jasmine.createSpy('user').and.returnValue({ name: 'Tester' });
  }

  let vm: ComplementaryTaskRegisterViewModel;
  let taskSvc: MockTaskService;
  let vveSvc: MockVveService;
  let catSvc: MockCategoryService;
  let notif: MockNotification;
  let router: MockRouter;
  let fb: FormBuilder;

  function buildForm(): FormGroup {
    return fb.group({
      taskCategoryId: 'CAT-1',
      vveId: 'VVE-1',
      assignedStaff: 'S1, S2',
      startDate: '2026-01-03',
      startTime: '10:00',
      endDate: '2026-01-03',
      endTime: '11:00',
      executionMode: 'Parallel',
      notes: 'n'
    });
  }

  describe('create mode', () => {
    beforeEach(() => {
      taskSvc = new MockTaskService();
      vveSvc = new MockVveService();
      catSvc = new MockCategoryService();
      notif = new MockNotification();
      router = new MockRouter();

      const route: any = { snapshot: { paramMap: { get: () => null } } };

      TestBed.configureTestingModule({
        providers: [
          FormBuilder,
          ComplementaryTaskRegisterViewModel,
          { provide: ComplementaryTaskService, useValue: taskSvc },
          { provide: VesselVisitExecutionService, useValue: vveSvc },
          { provide: ComplementaryTaskCategoryService, useValue: catSvc },
          { provide: NotificationService, useValue: notif },
          { provide: Router, useValue: router },
          { provide: ActivatedRoute, useValue: route },
          { provide: AuthService, useClass: MockAuth },
          { provide: TranslationService, useClass: MockTranslation }
        ]
      });

      fb = TestBed.inject(FormBuilder);
      vm = TestBed.inject(ComplementaryTaskRegisterViewModel);
    });

    it('loadInitialData loads categories and vves', () => {
      catSvc.getAllCategories.and.returnValue(of({ data: [] }));
      vveSvc.getAllVves.and.returnValue(of({ data: [] }));

      vm.loadInitialData();

      expect(catSvc.getAllCategories).toHaveBeenCalled();
      expect(vveSvc.getAllVves).toHaveBeenCalled();
    });

    it('submit creates task then updates status to Completed (if id returned)', () => {
      taskSvc.createTask.and.returnValue(of({ data: { taskRecordId: 'TR-1' } }));
      taskSvc.updateTaskStatus.and.returnValue(of({}));

      vm.submit(buildForm());

      expect(taskSvc.createTask).toHaveBeenCalled();
      expect(taskSvc.updateTaskStatus).toHaveBeenCalledWith('TR-1', jasmine.objectContaining({ status: TaskStatus.Completed }));
      expect(notif.success).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks']);
    });

    it('submit create handles create failure', () => {
      taskSvc.createTask.and.returnValue(throwError(() => ({ error: { message: 'bad' } })));

      vm.submit(buildForm());

      expect(notif.error).toHaveBeenCalledWith('bad');
      expect(vm.submitting()).toBeFalse();
    });
  });

  describe('edit mode', () => {
    beforeEach(() => {
      taskSvc = new MockTaskService();
      vveSvc = new MockVveService();
      catSvc = new MockCategoryService();
      notif = new MockNotification();
      router = new MockRouter();

      const route: any = { snapshot: { paramMap: { get: () => 'TR-1' } } };

      TestBed.configureTestingModule({
        providers: [
          FormBuilder,
          ComplementaryTaskRegisterViewModel,
          { provide: ComplementaryTaskService, useValue: taskSvc },
          { provide: VesselVisitExecutionService, useValue: vveSvc },
          { provide: ComplementaryTaskCategoryService, useValue: catSvc },
          { provide: NotificationService, useValue: notif },
          { provide: Router, useValue: router },
          { provide: ActivatedRoute, useValue: route },
          { provide: AuthService, useClass: MockAuth },
          { provide: TranslationService, useClass: MockTranslation }
        ]
      });

      fb = TestBed.inject(FormBuilder);
      vm = TestBed.inject(ComplementaryTaskRegisterViewModel);
    });

    it('isEditMode returns true', () => {
      expect(vm.isEditMode()).toBeTrue();
    });

    it('loadTaskForEdit patches and disables read-only fields', async () => {
      const form = fb.group({
        taskCategoryId: '',
        vveId: '',
        assignedStaff: '',
        startDate: '',
        startTime: '',
        executionMode: '',
        notes: ''
      });

      taskSvc.getTaskById.and.returnValue(of({
        taskCategoryId: 'CAT-1',
        vveId: 'VVE-1',
        assignedStaff: ['S1'],
        startTime: '2026-01-03T10:00:00Z',
        executionMode: 'Parallel',
        notes: 'n'
      }));

      await vm.loadTaskForEdit(form);

      expect(form.get('taskCategoryId')?.disabled).toBeTrue();
      expect(form.get('vveId')?.disabled).toBeTrue();
      expect(form.get('startDate')?.disabled).toBeTrue();
      expect(form.get('executionMode')?.disabled).toBeTrue();
    });

    it('loadTaskForEdit navigates away on error', async () => {
      const form = fb.group({
        taskCategoryId: '',
        vveId: '',
        assignedStaff: '',
        startDate: '',
        startTime: '',
        executionMode: '',
        notes: ''
      });

      taskSvc.getTaskById.and.returnValue(throwError(() => new Error('x')));

      await vm.loadTaskForEdit(form);

      expect(notif.error).toHaveBeenCalledWith('COMPLEMENTARY_TASKS.ERROR_LOAD');
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks']);
    });
  });
});

