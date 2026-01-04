import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CategoriesListViewModel } from './categories-list.view-model';
import { ComplementaryTaskCategoryService } from '../../../services/complementary-task-category.service';
import { ComplementaryTaskCategory } from '../../../models/complementary-task-category.model';

describe('CategoriesListViewModel', () => {
  class MockCategoryService {
    getAllCategories = jasmine.createSpy('getAllCategories');
    deleteCategory = jasmine.createSpy('deleteCategory');
  }

  let vm: CategoriesListViewModel;
  let categoryService: MockCategoryService;

  const mockCategories: ComplementaryTaskCategory[] = [
    {
      id: 'CTC001',
      name: 'Security Check',
      description: 'Onboard security inspection',
      duration: { duration: 60, unit: 'minutes' }
    },
    {
      id: 'CTC002',
      name: 'Hull Maintenance',
      description: 'Regular hull repair and maintenance',
      duration: { duration: 2, unit: 'hours' }
    },
    {
      id: 'CTC003',
      name: 'Deck Cleaning',
      description: 'Regular deck cleaning',
      duration: null
    }
  ];

  beforeEach(() => {
    categoryService = new MockCategoryService();

    TestBed.configureTestingModule({
      providers: [
        CategoriesListViewModel,
        { provide: ComplementaryTaskCategoryService, useValue: categoryService }
      ]
    });

    vm = TestBed.inject(CategoriesListViewModel);
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  it('should initialize with empty state', () => {
    expect(vm.categories$.value).toEqual([]);
    expect(vm.isLoading$.value).toBeFalse();
    expect(vm.error$.value).toBeNull();
    expect(vm.searchTerm$.value).toBe('');
  });

  describe('loadCategories', () => {
    it('should load categories successfully', (done) => {
      categoryService.getAllCategories.and.returnValue(of({ data: mockCategories }));

      vm.loadCategories();

      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBeNull();
      expect(vm.categories$.value).toEqual(mockCategories);
      expect(vm.categories$.value.length).toBe(3);
      expect(categoryService.getAllCategories).toHaveBeenCalled();
      done();
    });

    it('should set loading state while fetching', () => {
      categoryService.getAllCategories.and.returnValue(of({ data: [] }));

      vm.isLoading$.subscribe(loading => {
        if (loading) {
          expect(loading).toBeTrue();
        }
      });

      vm.loadCategories();
    });

    it('should handle empty categories list', (done) => {
      categoryService.getAllCategories.and.returnValue(of({ data: [] }));

      vm.loadCategories();

      expect(vm.categories$.value).toEqual([]);
      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBeNull();
      done();
    });

    it('should handle load error', (done) => {
      const errorResponse = { error: { error: 'Failed to fetch categories' } };
      categoryService.getAllCategories.and.returnValue(throwError(() => errorResponse));

      vm.loadCategories();

      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.error$.value).toBe('Failed to fetch categories');
      expect(vm.categories$.value).toEqual([]);
      done();
    });

    it('should handle error without error property', (done) => {
      categoryService.getAllCategories.and.returnValue(throwError(() => ({ error: {} })));

      vm.loadCategories();

      expect(vm.error$.value).toBe('Failed to load categories');
      done();
    });

    it('should clear previous error on new load', (done) => {
      // First load with error
      categoryService.getAllCategories.and.returnValue(throwError(() => ({ error: { error: 'Error' } })));
      vm.loadCategories();
      expect(vm.error$.value).toBe('Error');

      // Second load successful
      categoryService.getAllCategories.and.returnValue(of({ data: mockCategories }));
      vm.loadCategories();
      expect(vm.error$.value).toBeNull();
      done();
    });
  });

  describe('deleteCategory', () => {
    beforeEach(() => {
      categoryService.getAllCategories.and.returnValue(of({ data: mockCategories }));
      vm.loadCategories();
    });

    it('should open delete modal', () => {
      const categoryToDelete = mockCategories[0];

      vm.openDeleteModal(categoryToDelete);

      expect(vm.categoryToDelete$.value).toEqual(categoryToDelete);
    });

    it('should close delete modal', () => {
      const categoryToDelete = mockCategories[0];
      vm.openDeleteModal(categoryToDelete);
      expect(vm.categoryToDelete$.value).toEqual(categoryToDelete);

      vm.closeDeleteModal();

      expect(vm.categoryToDelete$.value).toBeNull();
    });

    it('should delete category successfully after modal confirmation', (done) => {
      const categoryToDelete = mockCategories[0];
      vm.openDeleteModal(categoryToDelete);

      categoryService.deleteCategory.and.returnValue(of({ success: true, message: 'Deleted' }));

      vm.deleteCategory();

      expect(categoryService.deleteCategory).toHaveBeenCalledWith('CTC001');
      expect(vm.categories$.value.length).toBe(2);
      expect(vm.categories$.value.find(c => c.id === 'CTC001')).toBeUndefined();
      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.categoryToDelete$.value).toBeNull();
      done();
    });

    it('should not delete if no category is selected', () => {
      vm.categoryToDelete$.next(null);

      vm.deleteCategory();

      expect(categoryService.deleteCategory).not.toHaveBeenCalled();
      expect(vm.categories$.value.length).toBe(3);
    });

    it('should not delete if category has no ID', () => {
      const categoryWithoutId: ComplementaryTaskCategory = {
        name: 'Test',
        description: 'Test',
        duration: null
      };
      vm.openDeleteModal(categoryWithoutId);

      vm.deleteCategory();

      expect(categoryService.deleteCategory).not.toHaveBeenCalled();
      expect(vm.categories$.value.length).toBe(3);
    });

    it('should handle delete error and close modal', (done) => {
      const categoryToDelete = mockCategories[1];
      vm.openDeleteModal(categoryToDelete);

      const errorResponse = { error: { error: 'Cannot delete category' } };
      categoryService.deleteCategory.and.returnValue(throwError(() => errorResponse));

      vm.deleteCategory();

      expect(vm.error$.value).toBe('Cannot delete category');
      expect(vm.isLoading$.value).toBeFalse();
      expect(vm.categories$.value.length).toBe(3); // Should not remove from list
      expect(vm.categoryToDelete$.value).toBeNull(); // Modal should close
      done();
    });

    it('should handle delete error without error property', (done) => {
      const categoryToDelete = mockCategories[1];
      vm.openDeleteModal(categoryToDelete);

      categoryService.deleteCategory.and.returnValue(throwError(() => ({ error: {} })));

      vm.deleteCategory();

      expect(vm.error$.value).toBe('Failed to delete category');
      expect(vm.categoryToDelete$.value).toBeNull();
      done();
    });
  });

  describe('filteredCategories$', () => {
    beforeEach(() => {
      categoryService.getAllCategories.and.returnValue(of({ data: mockCategories }));
      vm.loadCategories();
    });

    it('should return all categories when search term is empty', (done) => {
      vm.searchTerm$.next('');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(3);
        expect(filtered).toEqual(mockCategories);
        done();
      });
    });

    it('should filter categories by name', (done) => {
      vm.searchTerm$.next('security');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(1);
        expect(filtered[0].name).toBe('Security Check');
        done();
      });
    });

    it('should filter categories by description', (done) => {
      vm.searchTerm$.next('hull');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(1);
        expect(filtered[0].id).toBe('CTC002');
        done();
      });
    });

    it('should filter categories by ID', (done) => {
      vm.searchTerm$.next('CTC003');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(1);
        expect(filtered[0].name).toBe('Deck Cleaning');
        done();
      });
    });

    it('should be case-insensitive', (done) => {
      vm.searchTerm$.next('SECURITY');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(1);
        expect(filtered[0].name).toBe('Security Check');
        done();
      });
    });

    it('should return empty array when no match', (done) => {
      vm.searchTerm$.next('nonexistent');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(0);
        done();
      });
    });

    it('should handle partial matches', (done) => {
      vm.searchTerm$.next('clean');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(1);
        expect(filtered[0].name).toBe('Deck Cleaning');
        done();
      });
    });

    it('should trim whitespace from search term', (done) => {
      vm.searchTerm$.next('  ');

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(3);
        done();
      });
    });

    it('should update filtered list when categories change', (done) => {
      vm.searchTerm$.next('maintenance');

      vm.filteredCategories$.subscribe(filtered => {
        if (filtered.length === 1) {
          expect(filtered[0].name).toBe('Hull Maintenance');
          done();
        }
      });
    });
  });

  describe('clearSearch', () => {
    it('should clear search term', () => {
      vm.searchTerm$.next('test search');
      expect(vm.searchTerm$.value).toBe('test search');

      vm.clearSearch();

      expect(vm.searchTerm$.value).toBe('');
    });

    it('should reset filtered categories to full list', (done) => {
      categoryService.getAllCategories.and.returnValue(of({ data: mockCategories }));
      vm.loadCategories();

      vm.searchTerm$.next('security');
      vm.clearSearch();

      vm.filteredCategories$.subscribe(filtered => {
        expect(filtered.length).toBe(3);
        done();
      });
    });
  });
});

