import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {RouterModule, Routes} from '@angular/router';
import { TranslationService } from '../../services/translation/translation.service';

/**
 * Not Found component displaying the 404 page content.
 */
@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'not_found.component.html',
  styleUrls: ['not_found.component.css']
})

/**
 * Not Found component class.
 */
export class NotFoundComponent {
  private tService = inject(TranslationService);
  t = this.tService;
}

/**
 * Routes for the not found feature module.
 */
export const routes: Routes = [
  { path: '', component: NotFoundComponent }
];
