import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { OperationPlansGenerateSingleCraneViewModel } from './operation_plans-generate-single-crane.view-model';

@Component({
  selector: 'app-operation-plans-generate-single-crane',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './operation_plans-generate-single-crane.component.html',
  styleUrls: ['./operation_plans-generate-single-crane.component.css']
})
export class OperationPlansGenerateSingleCraneComponent implements OnInit {
  public vm = inject(OperationPlansGenerateSingleCraneViewModel);
  public t = inject(TranslationService);

  ngOnInit(): void {
    this.vm.initialize();
  }

  // Proxy methods for template interaction where needed (or use vm directly)
  // For simplicity and MVVM purity, we can use vm methods in template.
}
