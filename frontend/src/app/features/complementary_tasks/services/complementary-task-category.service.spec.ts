import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ComplementaryTaskCategoryService } from './complementary-task-category.service';
import { ComplementaryTaskCategory, ComplementaryTaskCategoryInputDTO } from '../models/complementary-task-category.model';
import { environment } from '../../../../environments/environment';

describe('ComplementaryTaskCategoryService', () => {
  let service: ComplementaryTaskCategoryService;
  let httpMock: HttpTestingController;
  const apiBase = `${environment.oemApiBaseUrl}/complementary_task_categories`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ComplementaryTaskCategoryService]
    });
    service = TestBed.inject(ComplementaryTaskCategoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getAllCategories', () => {
    it('should retrieve all categories', () => {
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
        }
      ];

      service.getAllCategories().subscribe((response) => {
        expect(response.data).toEqual(mockCategories);
        expect(response.data.length).toBe(2);
      });

      const req = httpMock.expectOne(apiBase);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBeTrue();
      req.flush({ data: mockCategories });
    });

    it('should handle empty categories list', () => {
      service.getAllCategories().subscribe((response) => {
        expect(response.data).toEqual([]);
        expect(response.data.length).toBe(0);
      });

      const req = httpMock.expectOne(apiBase);
      req.flush({ data: [] });
    });
  });

  describe('getCategoryById', () => {
    it('should retrieve a category by ID', () => {
      const mockCategory: ComplementaryTaskCategory = {
        id: 'CTC001',
        name: 'Security Check',
        description: 'Onboard security inspection',
        duration: { duration: 60, unit: 'minutes' }
      };

      service.getCategoryById('CTC001').subscribe((category) => {
        expect(category).toEqual(mockCategory);
        expect(category.id).toBe('CTC001');
      });

      const req = httpMock.expectOne(`${apiBase}/CTC001`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBeTrue();
      req.flush(mockCategory);
    });

    it('should handle 404 error when category not found', () => {
      service.getCategoryById('INVALID').subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiBase}/INVALID`);
      req.flush({ error: 'Category not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('getCategoryByName', () => {
    it('should retrieve a category by name', () => {
      const mockCategory: ComplementaryTaskCategory = {
        id: 'CTC001',
        name: 'Security Check',
        description: 'Onboard security inspection',
        duration: { duration: 60, unit: 'minutes' }
      };

      service.getCategoryByName('Security Check').subscribe((category) => {
        expect(category).toEqual(mockCategory);
      });

      const req = httpMock.expectOne(`${apiBase}/name/Security%20Check`);
      expect(req.request.method).toBe('GET');
      expect(req.request.withCredentials).toBeTrue();
      req.flush(mockCategory);
    });

    it('should encode special characters in name', () => {
      service.getCategoryByName('Hull & Maintenance').subscribe();

      const req = httpMock.expectOne(`${apiBase}/name/Hull%20%26%20Maintenance`);
      expect(req.request.method).toBe('GET');
      req.flush(null);
    });

    it('should return null when category not found by name', () => {
      service.getCategoryByName('NonExistent').subscribe((category) => {
        expect(category).toBeNull();
      });

      const req = httpMock.expectOne(`${apiBase}/name/NonExistent`);
      req.flush(null);
    });
  });

  describe('createCategory', () => {
    it('should create a new category with duration', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Deck Cleaning',
        description: 'Regular deck cleaning and maintenance',
        duration: { duration: 90, unit: 'minutes' }
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC003',
        ...inputDTO
      };

      service.createCategory(inputDTO).subscribe((category) => {
        expect(category).toEqual(mockResponse);
        expect(category.id).toBe('CTC003');
        expect(category.name).toBe('Deck Cleaning');
      });

      const req = httpMock.expectOne(apiBase);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(inputDTO);
      expect(req.request.withCredentials).toBeTrue();
      req.flush(mockResponse);
    });

    it('should create a category without duration', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Waste Removal',
        description: 'Waste collection and disposal',
        duration: null
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: 'CTC004',
        ...inputDTO
      };

      service.createCategory(inputDTO).subscribe((category) => {
        expect(category.duration).toBeNull();
      });

      const req = httpMock.expectOne(apiBase);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should handle validation errors', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: '',
        description: 'Invalid category',
        duration: null
      };

      service.createCategory(inputDTO).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(400);
          expect(error.error.error).toContain('Name is required');
        }
      });

      const req = httpMock.expectOne(apiBase);
      req.flush({ error: 'Name is required' }, { status: 400, statusText: 'Bad Request' });
    });

    it('should handle duplicate category error', () => {
      const inputDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Security Check',
        description: 'Duplicate category',
        duration: null
      };

      service.createCategory(inputDTO).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(409);
        }
      });

      const req = httpMock.expectOne(apiBase);
      req.flush({ error: 'Category already exists' }, { status: 409, statusText: 'Conflict' });
    });
  });

  describe('updateCategory', () => {
    it('should update an existing category', () => {
      const categoryId = 'CTC001';
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Enhanced Security Check',
        description: 'Updated security inspection procedures',
        duration: { duration: 75, unit: 'minutes' }
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: categoryId,
        ...updateDTO
      };

      service.updateCategory(categoryId, updateDTO).subscribe((category) => {
        expect(category).toEqual(mockResponse);
        expect(category.name).toBe('Enhanced Security Check');
      });

      const req = httpMock.expectOne(`${apiBase}/${categoryId}`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(updateDTO);
      expect(req.request.withCredentials).toBeTrue();
      req.flush(mockResponse);
    });

    it('should update category and remove duration', () => {
      const categoryId = 'CTC002';
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Hull Maintenance',
        description: 'Updated description',
        duration: null
      };

      const mockResponse: ComplementaryTaskCategory = {
        id: categoryId,
        ...updateDTO
      };

      service.updateCategory(categoryId, updateDTO).subscribe((category) => {
        expect(category.duration).toBeNull();
      });

      const req = httpMock.expectOne(`${apiBase}/${categoryId}`);
      expect(req.request.method).toBe('PUT');
      req.flush(mockResponse);
    });

    it('should handle update of non-existent category', () => {
      const updateDTO: ComplementaryTaskCategoryInputDTO = {
        name: 'Test',
        description: 'Test',
        duration: null
      };

      service.updateCategory('INVALID', updateDTO).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiBase}/INVALID`);
      req.flush({ error: 'Category not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('deleteCategory', () => {
    it('should delete a category successfully', () => {
      const categoryId = 'CTC001';

      service.deleteCategory(categoryId).subscribe((response) => {
        expect(response.success).toBeTrue();
        expect(response.message).toBe('Category deleted successfully');
      });

      const req = httpMock.expectOne(`${apiBase}/${categoryId}`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.withCredentials).toBeTrue();
      req.flush({ success: true, message: 'Category deleted successfully' });
    });

    it('should handle delete of non-existent category', () => {
      service.deleteCategory('INVALID').subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiBase}/INVALID`);
      req.flush({ error: 'Category not found' }, { status: 404, statusText: 'Not Found' });
    });

    it('should handle delete with foreign key constraint', () => {
      service.deleteCategory('CTC001').subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(400);
          expect(error.error.error).toContain('Cannot delete');
        }
      });

      const req = httpMock.expectOne(`${apiBase}/CTC001`);
      req.flush(
        { error: 'Cannot delete category with associated tasks' },
        { status: 400, statusText: 'Bad Request' }
      );
    });
  });
});

