import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslationService } from '../../../services/translation/translation.service';
import { DockOptimisationViewModel } from './dock_optimisation.view-model';
import { AuthService } from '../../../services/auth/auth.service';

@Component({
  selector: 'app-dock-optimisation',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './dock_optimisation.component.html',
  styleUrls: ['./dock_optimisation.component.css']
})
export class DockOptimisationComponent implements OnInit {
  public vm = inject(DockOptimisationViewModel);
  public t = inject(TranslationService);
  public auth = inject(AuthService);

  ngOnInit(): void {
    this.vm.initialize();
  }

  // Trigger rebalance run
  onRunRebalance(): void {
    this.vm.runRebalance();
  }

  // Trigger confirm (save) using current user as officer
  onConfirmRebalance(): void {
    const user = this.auth.user();
    const officerId = user?.id || 'unknown';
    this.vm.confirmRebalance(officerId);
  }
}
