import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TranslationService } from '../../../services/translation/translation.service';
import { MissingPlansViewModel } from './missing-plans.view-model';

@Component({
  selector: 'app-missing-plans',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './missing-plans.component.html'
})
export class MissingPlansComponent implements OnInit {
  public t = inject(TranslationService);
  public vm = inject(MissingPlansViewModel);

  ngOnInit(): void {
    try {
      console.log('[MissingPlansComponent] Initializing...');

      // Ensure translations are loaded
      void this.t.load(this.t.currentLang());

      // Initialize view model - it will auto-load VVNs without operation plans
      console.log('[MissingPlansComponent] Calling vm.init()...');
      this.vm.init();

      console.log('[MissingPlansComponent] Initialization complete');
    } catch (error) {
      console.error('[MissingPlansComponent] Error during initialization:', error);
    }
  }

  // Helper to manually refresh docks
  refreshDocks(): void {
    this.vm.onDockSelected(null);
    this.vm.refreshDocks();
  }

  // Helper to refresh cranes for currently selected dock
  refreshDockCranes(): void {
    const dock = this.vm.filterDock$.value || this.vm.selectedApprovedDock$.value;
    if (dock) {
      this.vm.onDockSelected(dock);
    }
  }
}


