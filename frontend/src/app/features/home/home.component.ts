import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {RouterModule, Routes} from '@angular/router';
import { TranslationService } from '../../services/translation.service';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'home.component.html',
  styleUrls: ['home.component.css'],
  host: { class: 'page-home' }
})
export class HomeComponent {
  private tService = inject(TranslationService);
  t = this.tService;
}

export const routes: Routes = [
  { path: '', component: HomeComponent }
];
