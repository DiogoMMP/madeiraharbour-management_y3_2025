import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CategoriesListViewModel } from './categories-list.view-model';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { ComplementaryTaskCategory } from '../../../models/complementary-task-category.model';

@Component({
  selector: 'app-categories-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './categories-list.component.html',
  styleUrls: ['./categories-list.component.css'],
  providers: [CategoriesListViewModel]
})
export class CategoriesListComponent implements OnInit {
  public vm = inject(CategoriesListViewModel);
  public t = inject(TranslationService);

  ngOnInit(): void {
    this.vm.loadCategories();
  }

  formatDuration(category: ComplementaryTaskCategory): string {
    if (!category.duration) return '-';
    return `${category.duration.duration} ${category.duration.unit}`;
  }

  onSearchChange(value: string): void {
    this.vm.searchTerm$.next(value);
  }
}

