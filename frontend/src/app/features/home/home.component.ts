import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {RouterModule, Routes} from '@angular/router';
import { TranslationService } from '../../services/translation/translation.service';

/**
 * Home component displaying the home page content.
 */
@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'home.component.html',
  styleUrls: ['home.component.css'],
  host: { class: 'page-home' }
})

/**
 * Home component class.
 */
export class HomeComponent {
  private tService = inject(TranslationService);
  t = this.tService;
}

/**
 * Routes for the home feature module.
 */
export const routes: Routes = [
  { path: '', component: HomeComponent }
];
