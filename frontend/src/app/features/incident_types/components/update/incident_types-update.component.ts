import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { IncidentTypesUpdateViewModel } from './incident_types-update.view-model';
import { SeverityLevel } from '../../models/incident-type.model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-incident-types-update',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './incident_types-update.component.html',
  styleUrls: ['./incident_types-update.component.css'],
  providers: [IncidentTypesUpdateViewModel]
})
export class IncidentTypesUpdateComponent implements OnInit {
  public vm = inject(IncidentTypesUpdateViewModel);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  public t: TranslationService = inject(TranslationService);

  form: FormGroup;
  severities = Object.values(SeverityLevel);
  id: string = '';

  constructor() {
    this.form = this.fb.group({
      name: ['', Validators.required],
      description: ['', Validators.required],
      severityLevel: ['', Validators.required],
      isChild: [false],
      targetLevel: [2],
      parentIncidentTypeId: ['']
    });
  }

  ngOnInit() {
    this.id = this.route.snapshot.params['id'];
    this.vm.loadData(this.id);

    // Preencher formulário quando dados chegarem
    this.vm.currentType$.subscribe(data => {
      if (data) {
        const isChild = !!data.parentIncidentType;
        // Se nível 1, target level padrão na UI pode ser 2 (para mudar), se já for filho, usa o nível dele
        const level = data.level > 1 ? data.level : 2;

        this.form.patchValue({
          name: data.name,
          description: data.description,
          severityLevel: data.severityLevel,
          isChild: isChild,
          targetLevel: level,
          parentIncidentTypeId: data.parentIncidentType?.parentIncidentTypeId || ''
        });

        // Disparar atualização de pais se for filho
        if (isChild) {
          this.vm.onTargetLevelChanged(level, this.id);
        }
      }
    });

    // Reatividade do Form (igual ao create)
    this.form.get('isChild')?.valueChanges.subscribe(isChild => {
      const parentCtrl = this.form.get('parentIncidentTypeId');
      if (isChild) {
        parentCtrl?.setValidators(Validators.required);
        this.vm.onTargetLevelChanged(this.form.get('targetLevel')?.value || 2, this.id);
      } else {
        parentCtrl?.clearValidators();
        parentCtrl?.setValue('');
      }
      parentCtrl?.updateValueAndValidity();
    });

    this.form.get('targetLevel')?.valueChanges.subscribe(lvl => {
      if (this.form.get('isChild')?.value) {
        this.vm.onTargetLevelChanged(lvl, this.id);
      }
    });
  }

  onSubmit() {
    if (this.form.valid) {
      this.vm.submit(this.id, this.form.value);
    }
  }
}
