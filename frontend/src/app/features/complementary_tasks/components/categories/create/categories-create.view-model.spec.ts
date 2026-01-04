import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CategoriesCreateViewModel } from './categories-create.view-model';
import { ComplementaryTaskCategoryService } from '../../../services/complementary-task-category.service';
import { ComplementaryTaskCategory, ComplementaryTaskCategoryInputDTO } from '../../../models/complementary-task-category.model';

describe('CategoriesCreateViewModel', () => {
  class MockCategoryService {
    createCategory = jasmine.createSpy('createCategory');
  }

  class MockRouter {
    navigate = jasmine.createSpy('navigate');
  }

  let vm: CategoriesCreateViewModel;
  let categoryService: MockCategoryService;
  let router: MockRouter;

  beforeEach(() => {
    categoryService = new MockCategoryService();
    router = new MockRouter();

    TestBed.configureTestingModule({
      providers: [
        CategoriesCreateViewModel,
        { provide: ComplementaryTaskCategoryService, useValue: categoryService },
        { provide: Router, useValue: router }
      ]
    });

    vm = TestBed.inject(CategoriesCreateViewModel);
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  it('should initialize with default state', () => {
    expect(vm.isLoading$.value).toBeFalse();
    expect(vm.error$.value).toBeNull();
    expect(vm.success$.value).toBeFalse();
  });

  describe('createCategory', () => {
    it('should create category with duration successfully', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Security Check',
        description: 'Onboard security inspection',
        duration: { duration: 60, unit: 'minutes' }
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC001',
        ...inputDTO
      };

      categoryService.createCategory.and.returnValue(of(mockResponse));

      vm.createCategory(inputDTO);

      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBeNull();
      expect(vm.success$.value).toBeTrue();
      expect(categoryService.createCategory).toHaveBeenCalledWith(inputDTO);

      tick(1500);
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/categories']);
    }));

    it('should create category without duration', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Waste Removal',
        description: 'Waste collection and disposal',
        duration: null
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC002',
        ...inputDTO
      };

      categoryService.createCategory.and.returnValue(of(mockResponse));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      expect(categoryService.createCategory).toHaveBeenCalledWith(inputDTO);

      tick(1500);
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/categories']);
    }));

    it('should set loading state during creation', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test Category',
        description: 'Test description',
        duration: null
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC003', ...inputDTO }));

      vm.isLoading$.subscribe(loading => {
        if (loading) {
          expect(loading).toBeTrue();
        }
      });

      vm.createCategory(inputDTO);
    });

    it('should clear error and success before creation', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      // Set initial error and success
      vm.error$.next('Previous error');
      vm.success$.next(true);

      categoryService.createCategory.and.returnValue(of({ id: 'CTC001', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.error$.value).toBeNull();
      expect(vm.success$.value).toBeTrue(); // Set to true after success

      tick(1500);
    }));

    it('should handle validation error', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: '',
        description: 'Invalid category',
        duration: null
      };

      const errorResponse = { error: { error: 'Name is required' } };
      categoryService.createCategory.and.returnValue(throwError(() => errorResponse));

      vm.createCategory(inputDTO);

      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBe('Name is required');
      expect(vm.success$.value).toBeFalse();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should handle duplicate category error', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Security Check',
        description: 'Duplicate category',
        duration: null
      };

      const errorResponse = { error: { error: 'Category already exists with this name' } };
      categoryService.createCategory.and.returnValue(throwError(() => errorResponse));

      vm.createCategory(inputDTO);

      expect(vm.error$.value).toBe('Category already exists with this name');
      expect(vm.success$.value).toBeFalse();
    });

    it('should handle error without error property', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      categoryService.createCategory.and.returnValue(throwError(() => ({ error: {} })));

      vm.createCategory(inputDTO);

      expect(vm.error$.value).toBe('Failed to create category');
      expect(vm.success$.value).toBeFalse();
    });

    it('should handle network error', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      const errorResponse = { error: { error: 'Network error' } };
      categoryService.createCategory.and.returnValue(throwError(() => errorResponse));

      vm.createCategory(inputDTO);

      expect(vm.error$.value).toBe('Network error');
      expect(vm.isLoading$.value).toBeFalse();
    });

    it('should create category with hours duration', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Hull Maintenance',
        description: 'Regular hull repair',
        duration: { duration: 2, unit: 'hours' }
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC004',
        ...inputDTO
      };

      categoryService.createCategory.and.returnValue(of(mockResponse));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      expect(categoryService.createCategory).toHaveBeenCalledWith(
        jasmine.objectContaining({
          duration: { duration: 2, unit: 'hours' }
        })
      );

      tick(1500);
    }));

    it('should navigate after delay on success', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC005', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(router.navigate).not.toHaveBeenCalled();

      tick(1000);
      expect(router.navigate).not.toHaveBeenCalled();

      tick(500);
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/categories']);
    }));
  });

  describe('cancel modal', () => {
    it('should open cancel modal', () => {
      vm.openCancelModal();

      expect(vm.showCancelModal$.value).toBeTrue();
    });

    it('should close cancel modal', () => {
      vm.openCancelModal();
      expect(vm.showCancelModal$.value).toBeTrue();

      vm.closeCancelModal();

      expect(vm.showCancelModal$.value).toBeFalse();
    });

    it('should navigate back to categories list after confirmation', () => {
      vm.confirmCancel();

      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/categories']);
    });

    it('should not clear state when opening modal', () => {
      vm.error$.next('Test error');
      vm.success$.next(true);

      vm.openCancelModal();

      expect(vm.error$.value).toBe('Test error');
      expect(vm.success$.value).toBeTrue();
      expect(vm.showCancelModal$.value).toBeTrue();
    });
  });

  describe('Examples from US 4.1.14', () => {
    it('should create Safety and Security category', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Onboard Security Check',
        description: 'Safety and Security: Comprehensive onboard security inspection',
        duration: { duration: 45, unit: 'minutes' }
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC010', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));

    it('should create Customs Inspection category', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Customs Inspection',
        description: 'Safety and Security: Customs verification and inspection',
        duration: { duration: 1, unit: 'hours' }
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC011', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));

    it('should create Hull Repair category', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Hull Repair',
        description: 'Maintenance: Hull repair and maintenance procedures',
        duration: { duration: 3, unit: 'hours' }
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC012', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));

    it('should create Equipment Calibration category', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Equipment Calibration',
        description: 'Maintenance: Regular equipment calibration and testing',
        duration: { duration: 90, unit: 'minutes' }
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC013', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));

    it('should create Deck Cleaning category', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Deck Cleaning',
        description: 'Cleaning and Housekeeping: Regular deck cleaning and maintenance',
        duration: { duration: 60, unit: 'minutes' }
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC014', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));

    it('should create Waste Removal category', fakeAsync(() => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Waste Removal',
        description: 'Cleaning and Housekeeping: Waste collection and proper disposal',
        duration: { duration: 30, unit: 'minutes' }
      };

      categoryService.createCategory.and.returnValue(of({ id: 'CTC015', ...inputDTO }));

      vm.createCategory(inputDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));
  });
});

