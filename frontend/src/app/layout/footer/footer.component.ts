import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, NgOptimizedImage],
  templateUrl: 'footer.component.html',
  styleUrls: ['footer.component.css'],
  host: { class: 'layout-footer' }
})
export class FooterComponent {
  readonly year = new Date().getFullYear();
}
