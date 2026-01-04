import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';

import { ComplementaryTaskUpdateComponent } from './complementary-task-update.component';
import { ComplementaryTaskUpdateViewModel } from './complementary-task-update.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';

class MockVM {
  init = jasmine.createSpy('init');
  loadTaskForEdit = jasmine.createSpy('loadTaskForEdit');
  submit = jasmine.createSpy('submit');
  saveDraft = jasmine.createSpy('saveDraft');
  setError = jasmine.createSpy('setError');

  loading = jasmine.createSpy('loading').and.returnValue(false);
  submitting = jasmine.createSpy('submitting').and.returnValue(false);
  error = jasmine.createSpy('error').and.returnValue(null);
  categoriesOptions = jasmine.createSpy('categoriesOptions').and.returnValue([]);
  categoriesLoading = jasmine.createSpy('categoriesLoading').and.returnValue(false);
  categoriesError = jasmine.createSpy('categoriesError').and.returnValue(null);
  refreshCategories = jasmine.createSpy('refreshCategories');
}

class MockTranslation {
  translate = (k: string) => k;
}

describe('ComplementaryTaskUpdateComponent', () => {
  let fixture: ComponentFixture<ComplementaryTaskUpdateComponent>;
  let component: ComplementaryTaskUpdateComponent;
  let vm: MockVM;

  beforeEach(async () => {
    vm = new MockVM();

    const route: any = { snapshot: { paramMap: { get: () => 'TR-1' } } };

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([]), HttpClientTestingModule, ComplementaryTaskUpdateComponent],
      providers: [
        { provide: ComplementaryTaskUpdateViewModel, useValue: vm },
        { provide: ActivatedRoute, useValue: route },
        { provide: TranslationService, useClass: MockTranslation }
      ]
    });

    TestBed.overrideComponent(ComplementaryTaskUpdateComponent, {
      set: {
        providers: [
          { provide: ComplementaryTaskUpdateViewModel, useValue: vm }
        ]
      }
    });

    await TestBed.compileComponents();

    fixture = TestBed.createComponent(ComplementaryTaskUpdateComponent);
    component = fixture.componentInstance;

    // avoid waiting 200ms in test:
    spyOn(window as any, 'setTimeout').and.callFake((fn: any) => {
      fn();
      return 0 as any;
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('ngOnInit calls vm.init with id and form', () => {
    expect(vm.init).toHaveBeenCalledWith('TR-1', jasmine.any(Object));
  });

  it('submit calls vm.submit when form valid', () => {
    component.form.patchValue({
      taskCategoryId: 'CAT-1',
      vveId: 'VVE-1',
      assignedStaff: 'S1',
      startDate: '2026-01-03',
      startTime: '10:00',
      endDate: '2026-01-03',
      endTime: '11:00',
      executionMode: 'Parallel'
    });

    component.submit();
    expect(vm.submit).toHaveBeenCalledWith(component.form);
  });

  it('saveDraft calls vm.saveDraft when form valid', () => {
    component.form.patchValue({
      taskCategoryId: 'CAT-1',
      vveId: 'VVE-1',
      assignedStaff: 'S1',
      startDate: '2026-01-03',
      startTime: '10:00',
      endDate: '2026-01-03',
      endTime: '11:00',
      executionMode: 'Parallel'
    });

    component.saveDraft();
    expect(vm.saveDraft).toHaveBeenCalledWith(component.form);
  });
});
