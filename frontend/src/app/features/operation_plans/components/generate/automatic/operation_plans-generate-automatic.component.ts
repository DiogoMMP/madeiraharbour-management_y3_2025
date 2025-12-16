import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { OperationPlansGenerateAutomaticViewModel } from './operation_plans-generate-automatic.view-model';

@Component({
  selector: 'app-operation-plans-generate-automatic',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './operation_plans-generate-automatic.component.html',
  styleUrls: ['./operation_plans-generate-automatic.component.css']
})
export class OperationPlansGenerateAutomaticComponent implements OnInit {
  public vm = inject(OperationPlansGenerateAutomaticViewModel);
  public t = inject(TranslationService);

  ngOnInit(): void {
    this.vm.initialize();
  }
}
