import {Component, ChangeDetectionStrategy, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {TranslationService} from '../../services/translation.service';

@Component({
  selector: 'app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: 'footer.component.html',
  styleUrls: ['footer.component.css'],
  host: { class: 'layout-footer' }
})
export class FooterComponent {
  readonly year = new Date().getFullYear();

  private tService = inject(TranslationService);
  t = this.tService;
}
