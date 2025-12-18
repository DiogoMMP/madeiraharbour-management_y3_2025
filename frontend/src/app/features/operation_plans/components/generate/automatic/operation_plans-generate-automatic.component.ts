import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { OperationPlansGenerateAutomaticViewModel } from './operation_plans-generate-automatic.view-model';
import { AuthService } from '../../../../../services/auth/auth.service';

@Component({
  selector: 'app-operation-plans-generate-automatic',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './operation_plans-generate-automatic.component.html',
  styleUrls: ['./operation_plans-generate-automatic.component.css']
})
export class OperationPlansGenerateAutomaticComponent implements OnInit {
  public vm = inject(OperationPlansGenerateAutomaticViewModel);
  public t = inject(TranslationService);
  public auth = inject(AuthService);

  ngOnInit(): void {
    this.vm.initialize();
  }

  onGenerateAndSave(algorithm: string): void {
    const user = this.auth.user();
    const author = user?.name || user?.id || 'unknown';
    this.vm.generateAndSaveAndNotifyAll(author, algorithm);
  }
}
