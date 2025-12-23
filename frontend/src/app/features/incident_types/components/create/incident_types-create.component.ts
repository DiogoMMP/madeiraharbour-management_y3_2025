import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IncidentTypesCreateViewModel } from './incident_types-create.view-model';
import {SeverityLevel} from '../../models/incident-type.model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-incident-types-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './incident_types-create.component.html',
  styleUrls: ['./incident_types-create.component.css'],
  providers: [IncidentTypesCreateViewModel]
})
export class IncidentTypesCreateComponent implements OnInit {
  public vm = inject(IncidentTypesCreateViewModel);
  private fb = inject(FormBuilder);
  public t: TranslationService = inject(TranslationService);

  form: FormGroup;
  severities = Object.values(SeverityLevel);

  constructor() {
    this.form = this.fb.group({
      name: ['', Validators.required],
      description: ['', Validators.required],
      severityLevel: ['', Validators.required],
      isChild: [false],
      targetLevel: [2, [Validators.min(2)]],
      parentIncidentTypeId: ['']
    });
  }

  ngOnInit() {
    this.vm.loadInitialData();

    // Reagir a mudanças no formulário para atualizar o VM
    this.form.get('isChild')?.valueChanges.subscribe(isChild => {
      const parentCtrl = this.form.get('parentIncidentTypeId');
      if (isChild) {
        parentCtrl?.setValidators(Validators.required);
        // Disparar lógica inicial de filtro
        this.vm.onTargetLevelChanged(this.form.get('targetLevel')?.value || 2);
      } else {
        parentCtrl?.clearValidators();
        parentCtrl?.setValue('');
      }
      parentCtrl?.updateValueAndValidity();
    });

    this.form.get('targetLevel')?.valueChanges.subscribe(lvl => {
      if (this.form.get('isChild')?.value) {
        this.vm.onTargetLevelChanged(lvl);
      }
    });
  }

  onSubmit() {
    if (this.form.valid) {
      this.vm.submit(this.form.value);
    }
  }
}
