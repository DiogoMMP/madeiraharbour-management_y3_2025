import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { ComplementaryTaskRegisterComponent } from './complementary-task-register.component';
import { ComplementaryTaskRegisterViewModel } from './complementary-task-register.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';

class MockVM {
  loadInitialData = jasmine.createSpy('loadInitialData');
  isEditMode = jasmine.createSpy('isEditMode').and.returnValue(false);
  loadTaskForEdit = jasmine.createSpy('loadTaskForEdit');
  submit = jasmine.createSpy('submit');
  saveDraft = jasmine.createSpy('saveDraft');
  setError = jasmine.createSpy('setError');

  submitting = jasmine.createSpy('submitting').and.returnValue(false);
  error = jasmine.createSpy('error').and.returnValue(null);
  categoriesOptions = jasmine.createSpy('categoriesOptions').and.returnValue([]);
  categoriesLoading = jasmine.createSpy('categoriesLoading').and.returnValue(false);
  categoriesError = jasmine.createSpy('categoriesError').and.returnValue(null);
  vvesOptions = jasmine.createSpy('vvesOptions').and.returnValue([]);
  vvesLoading = jasmine.createSpy('vvesLoading').and.returnValue(false);
  vvesError = jasmine.createSpy('vvesError').and.returnValue(null);
  refreshCategories = jasmine.createSpy('refreshCategories');
  refreshVVEs = jasmine.createSpy('refreshVVEs');
}

class MockTranslation {
  translate = (k: string) => k;
}

describe('ComplementaryTaskRegisterComponent', () => {
  let fixture: ComponentFixture<ComplementaryTaskRegisterComponent>;
  let component: ComplementaryTaskRegisterComponent;
  let vm: MockVM;

  beforeEach(async () => {
    vm = new MockVM();

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([]), HttpClientTestingModule, ComplementaryTaskRegisterComponent],
      providers: [
        { provide: ComplementaryTaskRegisterViewModel, useValue: vm },
        { provide: TranslationService, useClass: MockTranslation }
      ]
    });

    TestBed.overrideComponent(ComplementaryTaskRegisterComponent, {
      set: {
        providers: [
          { provide: ComplementaryTaskRegisterViewModel, useValue: vm },
          { provide: TranslationService, useClass: MockTranslation }
        ]
      }
    });

    await TestBed.compileComponents();

    fixture = TestBed.createComponent(ComplementaryTaskRegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('ngOnInit loads initial data', () => {
    expect(vm.loadInitialData).toHaveBeenCalled();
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

  it('submit sets error when form invalid', () => {
    component.form.patchValue({ taskCategoryId: '' });
    component.submit();
    expect(vm.setError).toHaveBeenCalledWith('ERRORS.FILL_REQUIRED');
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

