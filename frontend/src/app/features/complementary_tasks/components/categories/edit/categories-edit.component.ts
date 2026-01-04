import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesEditViewModel } from './categories-edit.view-model';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { ComplementaryTaskCategoryInputDTO } from '../../../models/complementary-task-category.model';

@Component({
  selector: 'app-categories-edit',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './categories-edit.component.html',
  styleUrls: ['./categories-edit.component.css'],
  providers: [CategoriesEditViewModel]
})
export class CategoriesEditComponent implements OnInit {
  public vm = inject(CategoriesEditViewModel);
  public t = inject(TranslationService);
  private fb = inject(FormBuilder);

  categoryForm!: FormGroup;
  durationUnits = ['minutes', 'hours', 'days'];

  ngOnInit(): void {
    this.initForm();
    this.vm.init();

    // Populate form when category loads
    this.vm.category$.subscribe(category => {
      if (category) {
        this.populateForm(category);
      }
    });
  }

  private initForm(): void {
    this.categoryForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      description: ['', [Validators.required, Validators.minLength(5)]],
      hasDuration: [false],
      duration: [''],
      durationUnit: ['minutes']
    });

    // Enable/disable duration fields based on hasDuration checkbox
    this.categoryForm.get('hasDuration')?.valueChanges.subscribe(hasDuration => {
      const durationControl = this.categoryForm.get('duration');
      if (hasDuration) {
        durationControl?.setValidators([Validators.required, Validators.min(1)]);
      } else {
        durationControl?.clearValidators();
      }
      durationControl?.updateValueAndValidity();
    });
  }

  private populateForm(category: any): void {
    const hasDuration = !!category.duration;
    this.categoryForm.patchValue({
      name: category.name,
      description: category.description,
      hasDuration: hasDuration,
      duration: category.duration?.duration || '',
      durationUnit: category.duration?.unit || 'minutes'
    });
  }

  onSubmit(): void {
    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return;
    }

    const formValue = this.categoryForm.value;
    const dto: ComplementaryTaskCategoryInputDTO = {
      name: formValue.name.trim(),
      description: formValue.description.trim(),
      duration: formValue.hasDuration
        ? {
            duration: Number(formValue.duration),
            unit: formValue.durationUnit
          }
        : null
    };

    this.vm.updateCategory(dto);
  }

  onCancel(): void {
    this.vm.openCancelModal();
  }
}

