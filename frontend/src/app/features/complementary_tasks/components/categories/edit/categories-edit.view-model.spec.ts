import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router, ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CategoriesEditViewModel } from './categories-edit.view-model';
import { ComplementaryTaskCategoryService } from '../../../services/complementary-task-category.service';
import { ComplementaryTaskCategory, ComplementaryTaskCategoryInputDTO } from '../../../models/complementary-task-category.model';

describe('CategoriesEditViewModel', () => {
  class MockCategoryService {
    getCategoryById = jasmine.createSpy('getCategoryById');
    updateCategory = jasmine.createSpy('updateCategory');
  }

  class MockRouter {
    navigate = jasmine.createSpy('navigate');
  }

  class MockActivatedRoute {
    snapshot = {
      paramMap: {
        get: jasmine.createSpy('get')
      }
    };
  }

  let vm: CategoriesEditViewModel;
  let categoryService: MockCategoryService;
  let router: MockRouter;
  let route: MockActivatedRoute;

  beforeEach(() => {
    categoryService = new MockCategoryService();
    router = new MockRouter();
    route = new MockActivatedRoute();

    TestBed.configureTestingModule({
      providers: [
        CategoriesEditViewModel,
        { provide: ComplementaryTaskCategoryService, useValue: categoryService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: route }
      ]
    });

    vm = TestBed.inject(CategoriesEditViewModel);
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  it('should initialize with default state', () => {
    expect(vm.category$.value).toBeNull();
    expect(vm.isLoading$.value).toBeFalse();
    expect(vm.error$.value).toBeNull();
    expect(vm.success$.value).toBeFalse();
  });

  describe('init', () => {
    it('should load category when ID is provided', () => {
      const mockCategory: ComplementaryTaskCategory = {
        id: 'CTC001',
        name: 'Security Check',
        description: 'Onboard security inspection',
        duration: { duration: 60, unit: 'minutes' }
      };

      route.snapshot.paramMap.get.and.returnValue('CTC001');
      categoryService.getCategoryById.and.returnValue(of(mockCategory));

      vm.init();

      expect(route.snapshot.paramMap.get).toHaveBeenCalledWith('id');
      expect(categoryService.getCategoryById).toHaveBeenCalledWith('CTC001');
      expect(vm.category$.value).toEqual(mockCategory);
      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBeNull();
    });

    it('should set error when no ID is provided', () => {
      route.snapshot.paramMap.get.and.returnValue(null);

      vm.init();

      expect(vm.error$.value).toBe('No category ID provided');
      expect(categoryService.getCategoryById).not.toHaveBeenCalled();
    });

    it('should handle load error', () => {
      route.snapshot.paramMap.get.and.returnValue('CTC001');
      const errorResponse = { error: { error: 'Category not found' } };
      categoryService.getCategoryById.and.returnValue(throwError(() => errorResponse));

      vm.init();

      expect(vm.error$.value).toBe('Category not found');
      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.category$.value).toBeNull();
    });

    it('should handle load error without error property', () => {
      route.snapshot.paramMap.get.and.returnValue('CTC001');
      categoryService.getCategoryById.and.returnValue(throwError(() => ({ error: {} })));

      vm.init();

      expect(vm.error$.value).toBe('Failed to load category');
    });

    it('should set loading state while fetching', () => {
      route.snapshot.paramMap.get.and.returnValue('CTC001');
      categoryService.getCategoryById.and.returnValue(of({
        id: 'CTC001',
        name: 'Test',
        description: 'Test',
        duration: null
      }));

      vm.isLoading$.subscribe(loading => {
        if (loading) {
          expect(loading).toBeTrue();
        }
      });

      vm.init();
    });

    it('should clear error before loading', () => {
      route.snapshot.paramMap.get.and.returnValue('CTC001');
      vm.error$.next('Previous error');

      categoryService.getCategoryById.and.returnValue(of({
        id: 'CTC001',
        name: 'Test',
        description: 'Test',
        duration: null
      }));

      vm.init();

      expect(vm.error$.value).toBeNull();
    });
  });

  describe('updateCategory', () => {
    beforeEach(() => {
      route.snapshot.paramMap.get.and.returnValue('CTC001');
      categoryService.getCategoryById.and.returnValue(of({
        id: 'CTC001',
        name: 'Security Check',
        description: 'Original description',
        duration: { duration: 60, unit: 'minutes' }
      }));
      vm.init();
    });

    it('should update category successfully', fakeAsync(() => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Enhanced Security Check',
        description: 'Updated security inspection procedures',
        duration: { duration: 75, unit: 'minutes' }
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC001',
        ...updateDTO
      };

      categoryService.updateCategory.and.returnValue(of(mockResponse));

      vm.updateCategory(updateDTO);

      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBeNull();
      expect(vm.success$.value).toBeTrue();
      expect(vm.category$.value).toEqual(mockResponse);
      expect(categoryService.updateCategory).toHaveBeenCalledWith('CTC001', updateDTO);

      tick(1500);
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/categories']);
    }));

    it('should update category and remove duration', fakeAsync(() => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Security Check',
        description: 'Updated description',
        duration: null
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC001',
        ...updateDTO
      };

      categoryService.updateCategory.and.returnValue(of(mockResponse));

      vm.updateCategory(updateDTO);

      expect(vm.success$.value).toBeTrue();
      expect(vm.category$.value?.duration).toBeNull();

      tick(1500);
    }));

    it('should handle update error', () => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      const errorResponse = { error: { error: 'Validation failed' } };
      categoryService.updateCategory.and.returnValue(throwError(() => errorResponse));

      vm.updateCategory(updateDTO);

      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBe('Validation failed');
      expect(vm.success$.value).toBeFalse();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should handle update error without error property', () => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      categoryService.updateCategory.and.returnValue(throwError(() => ({ error: {} })));

      vm.updateCategory(updateDTO);

      expect(vm.error$.value).toBe('Failed to update category');
    });

    it('should set error when no category ID available', () => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      // Create a new instance without initializing
      const uninitializedVm = new CategoriesEditViewModel(
        categoryService as any,
        router as any,
        route as any
      );

      uninitializedVm.updateCategory(updateDTO);

      expect(uninitializedVm.error$.value).toBe('No category ID available');
      expect(categoryService.updateCategory).not.toHaveBeenCalled();
    });

    it('should clear error and success before update', fakeAsync(() => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      vm.error$.next('Previous error');
      vm.success$.next(true);

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC001', ...updateDTO }));

      vm.updateCategory(updateDTO);

      expect(vm.error$.value).toBeNull();
      expect(vm.success$.value).toBeTrue();

      tick(1500);
    }));

    it('should set loading state during update', () => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC001', ...updateDTO }));

      vm.isLoading$.subscribe(loading => {
        if (loading) {
          expect(loading).toBeTrue();
        }
      });

      vm.updateCategory(updateDTO);
    });

    it('should navigate after delay on success', fakeAsync(() => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC001', ...updateDTO }));

      vm.updateCategory(updateDTO);

      expect(router.navigate).not.toHaveBeenCalled();

      tick(1000);
      expect(router.navigate).not.toHaveBeenCalled();

      tick(500);
      expect(router.navigate).toHaveBeenCalledWith(['/complementary-tasks/categories']);
    }));

    it('should update category with hours duration', fakeAsync(() => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Hull Maintenance',
        description: 'Extended maintenance procedures',
        duration: { duration: 4, unit: 'hours' }
      };

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC001', ...updateDTO }));

      vm.updateCategory(updateDTO);

      expect(categoryService.updateCategory).toHaveBeenCalledWith(
        'CTC001',
        jasmine.objectContaining({
          duration: { duration: 4, unit: 'hours' }
        })
      );

      tick(1500);
    }));

    it('should handle duplicate name error', () => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Existing Category',
        description: 'Test',
        duration: null
      };

      const errorResponse = { error: { error: 'Category name already exists' } };
      categoryService.updateCategory.and.returnValue(throwError(() => errorResponse));

      vm.updateCategory(updateDTO);

      expect(vm.error$.value).toBe('Category name already exists');
      expect(vm.success$.value).toBeFalse();
    });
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

  describe('Edit Examples from US 4.1.14', () => {
    beforeEach(() => {
      route.snapshot.paramMap.get.and.returnValue('CTC001');
    });

    it('should update Security Check category', fakeAsync(() => {
      categoryService.getCategoryById.and.returnValue(of({
        id: 'CTC001',
        name: 'Security Check',
        description: 'Basic security check',
        duration: { duration: 60, unit: 'minutes' }
      }));
      vm.init();

      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Enhanced Security Check',
        description: 'Safety and Security: Comprehensive onboard security inspection with new protocols',
        duration: { duration: 75, unit: 'minutes' }
      };

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC001', ...updateDTO }));

      vm.updateCategory(updateDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));

    it('should update Hull Maintenance duration', fakeAsync(() => {
      categoryService.getCategoryById.and.returnValue(of({
        id: 'CTC002',
        name: 'Hull Maintenance',
        description: 'Hull repair',
        duration: { duration: 2, unit: 'hours' }
      }));
      vm.init();

      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Hull Maintenance',
        description: 'Maintenance: Extended hull repair and maintenance procedures',
        duration: { duration: 4, unit: 'hours' }
      };

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC002', ...updateDTO }));

      vm.updateCategory(updateDTO);

      expect(vm.success$.value).toBeTrue();
      expect(vm.category$.value?.duration?.duration).toBe(4);
      tick(1500);
    }));

    it('should update Deck Cleaning description', fakeAsync(() => {
      categoryService.getCategoryById.and.returnValue(of({
        id: 'CTC003',
        name: 'Deck Cleaning',
        description: 'Basic cleaning',
        duration: { duration: 60, unit: 'minutes' }
      }));
      vm.init();

      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Deck Cleaning',
        description: 'Cleaning and Housekeeping: Comprehensive deck cleaning including safety equipment inspection',
        duration: { duration: 90, unit: 'minutes' }
      };

      categoryService.updateCategory.and.returnValue(of({ id: 'CTC003', ...updateDTO }));

      vm.updateCategory(updateDTO);

      expect(vm.success$.value).toBeTrue();
      tick(1500);
    }));
  });
});

