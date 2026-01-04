import { Injectable } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ComplementaryTaskCategory, ComplementaryTaskCategoryInputDTO } from '../../../models/complementary-task-category.model';
import { ComplementaryTaskCategoryService } from '../../../services/complementary-task-category.service';

@Injectable()
export class CategoriesEditViewModel {
  public category$ = new BehaviorSubject<ComplementaryTaskCategory | null>(null);
  public isLoading$ = new BehaviorSubject<boolean>(false);
  public error$ = new BehaviorSubject<string | null>(null);
  public success$ = new BehaviorSubject<boolean>(false);
  public showCancelModal$ = new BehaviorSubject<boolean>(false);

  private categoryId: string | null = null;

  constructor(
    private categoryService: ComplementaryTaskCategoryService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  /**
   * Initialize and load category by ID from route
   */
  init(): void {
    this.categoryId = this.route.snapshot.paramMap.get('id');
    if (this.categoryId) {
      this.loadCategory(this.categoryId);
    } else {
      this.error$.next('No category ID provided');
    }
  }

  /**
   * Load category from API
   */
  private loadCategory(id: string): void {
    this.isLoading$.next(true);
    this.error$.next(null);

    this.categoryService.getCategoryById(id).subscribe({
      next: (category) => {
        this.category$.next(category);
        this.isLoading$.next(false);
      },
      error: (err) => {
        console.error('Error loading category:', err);
        this.error$.next(err.error?.error || 'Failed to load category');
        this.isLoading$.next(false);
      }
    });
  }

  /**
   * Update the category
   */
  updateCategory(dto: ComplementaryTaskCategoryInputDTO): void {
    if (!this.categoryId) {
      this.error$.next('No category ID available');
      return;
    }

    this.isLoading$.next(true);
    this.error$.next(null);
    this.success$.next(false);

    this.categoryService.updateCategory(this.categoryId, dto).subscribe({
      next: (updated) => {
        console.log('Category updated:', updated);
        this.category$.next(updated);
        this.success$.next(true);
        this.isLoading$.next(false);

        // Navigate back to list after a short delay
        setTimeout(() => {
          this.router.navigate(['/complementary-tasks/categories']);
        }, 1500);
      },
      error: (err) => {
        console.error('Error updating category:', err);
        this.error$.next(err.error?.error || 'Failed to update category');
        this.isLoading$.next(false);
      }
    });
  }

  /**
   * Open cancel confirmation modal
   */
  openCancelModal(): void {
    this.showCancelModal$.next(true);
  }

  /**
   * Close cancel confirmation modal
   */
  closeCancelModal(): void {
    this.showCancelModal$.next(false);
  }

  /**
   * Cancel and go back to list (after modal confirmation)
   */
  confirmCancel(): void {
    this.router.navigate(['/complementary-tasks/categories']);
  }
}

