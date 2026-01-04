import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ComplementaryTaskCategoryInputDTO } from '../../../models/complementary-task-category.model';
import { ComplementaryTaskCategoryService } from '../../../services/complementary-task-category.service';

@Injectable()
export class CategoriesCreateViewModel {
  public isLoading$ = new BehaviorSubject<boolean>(false);
  public error$ = new BehaviorSubject<string | null>(null);
  public success$ = new BehaviorSubject<boolean>(false);

  constructor(
    private categoryService: ComplementaryTaskCategoryService,
    private router: Router
  ) {}

  /**
   * Create a new category
   */
  createCategory(dto: ComplementaryTaskCategoryInputDTO): void {
    this.isLoading$.next(true);
    this.error$.next(null);
    this.success$.next(false);

    this.categoryService.createCategory(dto).subscribe({
      next: (created) => {
        console.log('Category created:', created);
        this.success$.next(true);
        this.isLoading$.next(false);

        // Navigate back to list after a short delay
        setTimeout(() => {
          this.router.navigate(['/complementary-tasks/categories']);
        }, 1500);
      },
      error: (err) => {
        console.error('Error creating category:', err);
        this.error$.next(err.error?.error || 'Failed to create category');
        this.isLoading$.next(false);
      }
    });
  }

  /**
   * Cancel and go back to list
   */
  cancel(): void {
    this.router.navigate(['/complementary-tasks/categories']);
  }
}

