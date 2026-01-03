import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ComplementaryTaskRegisterViewModel } from './complementary-task-register.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';

/**
 * Component for creating/editing complementary tasks
 */
@Component({
  selector: 'app-complementary-task-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './complementary-task-register.component.html',
  styleUrls: ['./complementary-task-register.component.css'],
  providers: [ComplementaryTaskRegisterViewModel]
})
export class ComplementaryTaskRegisterComponent implements OnInit {
  // View Model with saveDraft method
  public vm = inject(ComplementaryTaskRegisterViewModel);
  private fb = inject(FormBuilder);
  public t = inject(TranslationService);

  form!: FormGroup;
  formSubmitted = false;

  constructor() {
    this.form = this.fb.group({
      taskCategoryId: ['', Validators.required],
      vveId: ['', Validators.required],
      assignedStaff: ['', Validators.required],
      startDate: ['', Validators.required],
      startTime: ['', Validators.required],
      endDate: ['', Validators.required],    // Now required
      endTime: ['', Validators.required],    // Now required
      executionMode: ['Parallel', Validators.required],
      notes: ['']
    });
  }

  ngOnInit() {
    this.vm.loadInitialData();

    // Set default date/time to now if not edit mode
    if (!this.vm.isEditMode()) {
      const now = new Date();
      this.form.patchValue({
        startDate: now.toISOString().split('T')[0],
        startTime: now.toTimeString().slice(0, 5)
      });
    }

    // If edit mode, load task and populate form
    if (this.vm.isEditMode()) {
      this.vm.loadTaskForEdit(this.form);
    }
  }

  // Getters for template
  submitting() { return this.vm.submitting(); }
  isEditMode() { return this.vm.isEditMode(); }
  error() { return this.vm.error(); }
  categoriesOptions() { return this.vm.categoriesOptions(); }
  categoriesLoading() { return this.vm.categoriesLoading(); }
  categoriesError() { return this.vm.categoriesError(); }
  vvesOptions() { return this.vm.vvesOptions(); }
  vvesLoading() { return this.vm.vvesLoading(); }
  vvesError() { return this.vm.vvesError(); }

  refreshCategories() {
    this.vm.refreshCategories();
  }

  refreshVVEs() {
    this.vm.refreshVVEs();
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

