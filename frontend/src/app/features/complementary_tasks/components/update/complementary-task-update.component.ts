import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslationService } from '../../../../services/translation/translation.service';
import { ComplementaryTaskUpdateViewModel } from './complementary-task-update.view-model';

@Component({
  selector: 'app-complementary-task-update',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  providers: [ComplementaryTaskUpdateViewModel],
  templateUrl: './complementary-task-update.component.html'
})
export class ComplementaryTaskUpdateComponent implements OnInit {
  public vm = inject(ComplementaryTaskUpdateViewModel);
  private fb = inject(FormBuilder);
  public t = inject(TranslationService);
  private route = inject(ActivatedRoute);

  form!: FormGroup;
  formSubmitted = false;

  constructor() {
    this.form = this.fb.group({
      taskRecordId: [''],
      taskCategoryId: ['', Validators.required],
      vveId: ['', Validators.required],
      assignedStaff: ['', Validators.required],
      startDate: ['', Validators.required],
      startTime: ['', Validators.required],
      endDate: ['', Validators.required],    // Now required
      endTime: ['', Validators.required],    // Now required
      executionMode: ['Parallel', Validators.required],
      status: [''],
      notes: ['']
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    console.log('[ComplementaryTaskUpdateComponent] Loading task with ID:', id);

    if (id) {
      this.vm.init(id);
      // Wait a bit for categories to load, then load the task
      setTimeout(() => {
        this.vm.loadTaskForEdit(this.form);
      }, 200);
    } else {
      console.error('[ComplementaryTaskUpdateComponent] No task ID in route!');
      this.vm.setError('No task ID provided');
    }
  }

  // Getters for template
  submitting() { return this.vm.submitting(); }
  error() { return this.vm.error(); }
  categoriesOptions() { return this.vm.categoriesOptions(); }
  categoriesLoading() { return this.vm.categoriesLoading(); }
  categoriesError() { return this.vm.categoriesError(); }

  refreshCategories() {
    this.vm.refreshCategories();
  }

  submit() {
    this.formSubmitted = true;
    this.form.markAllAsTouched();

    if (this.form.valid) {
      this.vm.submit(this.form);
    } else {
      this.vm.setError(this.t.translate('ERRORS.FILL_REQUIRED'));
    }
  }

  saveDraft() {
    this.formSubmitted = true;
    this.form.markAllAsTouched();

    if (this.form.valid) {
      this.vm.saveDraft(this.form);
    } else {
      this.vm.setError(this.t.translate('ERRORS.FILL_REQUIRED'));
    }
  }
}

