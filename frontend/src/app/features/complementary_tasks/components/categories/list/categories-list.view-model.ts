import { Injectable } from '@angular/core';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ComplementaryTaskCategory } from '../../../models/complementary-task-category.model';
import { ComplementaryTaskCategoryService } from '../../../services/complementary-task-category.service';

@Injectable()
export class CategoriesListViewModel {
  // State
  public categories$ = new BehaviorSubject<ComplementaryTaskCategory[]>([]);
  public isLoading$ = new BehaviorSubject<boolean>(false);
  public error$ = new BehaviorSubject<string | null>(null);

  // Filters
  public searchTerm$ = new BehaviorSubject<string>('');

  // Filtered data
  public filteredCategories$: Observable<ComplementaryTaskCategory[]>;

  constructor(private categoryService: ComplementaryTaskCategoryService) {
    // Setup filtered data stream
    this.filteredCategories$ = combineLatest([
      this.categories$,
      this.searchTerm$
    ]).pipe(
      map(([categories, searchTerm]) => {
        if (!searchTerm.trim()) {
          return categories;
        }
        const term = searchTerm.toLowerCase();
        return categories.filter(cat =>
          cat.name.toLowerCase().includes(term) ||
          cat.description.toLowerCase().includes(term) ||
          cat.id?.toLowerCase().includes(term)
        );
      })
    );
  }

  /**
   * Load all categories from the API
   */
  loadCategories(): void {
    this.isLoading$.next(true);
    this.error$.next(null);

    this.categoryService.getAllCategories().subscribe({
      next: (response: { data: ComplementaryTaskCategory[] }) => {
        this.categories$.next(response.data || []);
        this.isLoading$.next(false);
      },
      error: (err: any) => {
        console.error('Error loading categories:', err);
        this.error$.next(err.error?.error || 'Failed to load categories');
        this.isLoading$.next(false);
      }
    });
  }

  /**
   * Delete a category
   */
  deleteCategory(category: ComplementaryTaskCategory): void {
    if (!category.id) return;

    if (!confirm(`Are you sure you want to delete "${category.name}"?`)) {
      return;
    }

    this.isLoading$.next(true);
    this.categoryService.deleteCategory(category.id).subscribe({
      next: () => {
        // Remove from local state
        const current = this.categories$.value;
        this.categories$.next(current.filter(c => c.id !== category.id));
        this.isLoading$.next(false);
      },
      error: (err: any) => {
        console.error('Error deleting category:', err);
        this.error$.next(err.error?.error || 'Failed to delete category');
        this.isLoading$.next(false);
      }
    });
  }

  /**
   * Clear the search filter
   */
  clearSearch(): void {
    this.searchTerm$.next('');
  }
}

