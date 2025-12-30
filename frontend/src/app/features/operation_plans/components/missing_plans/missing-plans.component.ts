import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TranslationService } from '../../../../services/translation/translation.service';
import { MissingPlansViewModel } from './missing-plans.view-model';

@Component({
  selector: 'app-missing-plans',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './missing-plans.component.html'
})
export class MissingPlansComponent implements OnInit, OnDestroy {
  public t = inject(TranslationService);
  public vm = inject(MissingPlansViewModel);

  ngOnInit(): void {
    // Ensure translations are loaded
    void this.t.load(this.t.currentLang());

    // Initialize view model
    this.vm.init();
  }

  ngOnDestroy(): void {
    // Clear all selections/state when leaving the screen
    this.vm.clearAll();
  }

  /**
   * Get the vessel key (IMO) from a VVN object safely
   */
  getVesselKey(vvn: any): string {
    return vvn?.vesselIMO || vvn?.imo || '';
  }

  /**
   * Handle input change for unload hours
   */
  onUnloadHoursChange(event: Event, editedSchedule: any): void {
    const value = (event.target as HTMLInputElement).value;
    editedSchedule.unloadHours = value ? Number(value) : null;
  }

  /**
   * Handle input change for load hours
   */
  onLoadHoursChange(event: Event, editedSchedule: any): void {
    const value = (event.target as HTMLInputElement).value;
    editedSchedule.loadHours = value ? Number(value) : null;
  }

  /**
   * Persist the generated schedule as operation plans (same as other generate screens).
   */
  onGenerateAndSave(algorithmLabel: 'Bruteforce' | 'Genetic' | 'Heuristic'): void {
    // author label is just metadata; keep consistent with missing plans
    const author = 'MissingPlans';
    this.vm.generateAndSaveAndNotifyAll(author, algorithmLabel);

    // Refresh missing list after save
    void this.vm.loadAllVvnsWithoutPlans();
  }
}
