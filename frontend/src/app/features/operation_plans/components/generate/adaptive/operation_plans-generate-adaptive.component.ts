import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { OperationPlansGenerateAdaptiveViewModel } from './operation_plans-generate-adaptive.view-model';
import { AuthService } from '../../../../../services/auth/auth.service';

@Component({
  selector: 'app-operation-plans-generate-adaptive',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './operation_plans-generate-adaptive.component.html',
  styleUrls: ['./operation_plans-generate-adaptive.component.css']
})
export class OperationPlansGenerateAdaptiveComponent implements OnInit {
  public vm = inject(OperationPlansGenerateAdaptiveViewModel);
  public t = inject(TranslationService);
  public auth = inject(AuthService);

  ngOnInit(): void {
    this.vm.initialize();
  }

  // Helper used by template buttons to refresh cranes for the currently selected dock
  refreshDockCranes(): void {
    const dock = this.vm.selectedApprovedDock$.value;
    this.vm.onApprovedDockSelected(dock).catch(() => {});
  }

  // Trigger generate+save for adaptive (genetic) using current user as author
  onGenerateAndSave(algorithm: string): void {
    const user = this.auth.user();
    const author = user?.name || user?.id || 'unknown';
    this.vm.generateAndSaveAndNotifyAll(author, algorithm);
  }
}
