import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {RouterModule, Routes} from '@angular/router';
import { TranslationService } from '../../services/translation/translation.service';

/**
 * Not Authorized component displaying the 403 page content.
 */
@Component({
  selector: 'app-not-authorized',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'not_authorized.component.html',
  styleUrls: ['not_authorized.component.css']
})

/**
 * Not Authorized component class.
 */
export class NotAuthorizedComponent {
  private tService = inject(TranslationService);
  t = this.tService;
}

/**
 * Routes for the not found feature module.
 */
export const routes: Routes = [
  { path: '', component: NotAuthorizedComponent }
];
