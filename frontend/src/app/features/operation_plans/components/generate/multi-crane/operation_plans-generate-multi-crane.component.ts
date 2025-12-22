import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../../../services/translation/translation.service';
import { OperationPlansGenerateMultiCraneViewModel } from './operation_plans-generate-multi-crane.view-model';
import { AuthService } from '../../../../../services/auth/auth.service';

@Component({
  selector: 'app-operation-plans-generate-multi-crane',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './operation_plans-generate-multi-crane.component.html',
  styleUrls: ['./operation_plans-generate-multi-crane.component.css']
})
export class OperationPlansGenerateMultiCraneComponent implements OnInit {
  public vm = inject(OperationPlansGenerateMultiCraneViewModel);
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

  // Trigger generate+save for all rows using the current user as author.
  onGenerateAndSave(algorithm: string): void {
    const user = this.auth.user();
    const author = user?.name || user?.id || 'unknown';

    this.vm.generateAndSaveAndNotifyAll(author, algorithm);
  }
}
