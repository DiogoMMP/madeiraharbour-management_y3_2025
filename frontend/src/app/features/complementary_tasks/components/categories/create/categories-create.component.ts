import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesCreateViewModel } from './categories-create.view-model';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { ComplementaryTaskCategoryInputDTO } from '../../../models/complementary-task-category.model';

@Component({
  selector: 'app-categories-create',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './categories-create.component.html',
  styleUrls: ['./categories-create.component.css'],
  providers: [CategoriesCreateViewModel]
})
export class CategoriesCreateComponent implements OnInit {
  public vm = inject(CategoriesCreateViewModel);
  public t = inject(TranslationService);
  private fb = inject(FormBuilder);

  categoryForm!: FormGroup;
  durationUnits = ['minutes', 'hours', 'days'];

  ngOnInit(): void {
    this.initForm();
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

    this.vm.createCategory(dto);
  }

  onCancel(): void {
    this.vm.openCancelModal();
  }
}

