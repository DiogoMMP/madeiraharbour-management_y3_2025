import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { OperationPlansGenerateSingleCraneViewModel } from './operation_plans-generate-single-crane.view-model';
import {AuthService} from '../../../../../services/auth/auth.service';

@Component({
  selector: 'app-operation-plans-generate-single-crane',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './operation_plans-generate-single-crane.component.html',
  styleUrls: ['./operation_plans-generate-single-crane.component.css']
})
export class OperationPlansGenerateSingleCraneComponent implements OnInit {
  public vm = inject(OperationPlansGenerateSingleCraneViewModel);
  public t = inject(TranslationService);
  public auth = inject(AuthService);

  ngOnInit(): void {
    this.vm.initialize();
  }

  // Trigger generate+save for all rows using the current user as author.
  onGenerateAndSave(algorithm: string): void {
    const user = this.auth.user();
    const author = user?.name || user?.id || 'unknown';

    this.vm.generateAndSaveAndNotifyAll(author, algorithm);
  }
}
