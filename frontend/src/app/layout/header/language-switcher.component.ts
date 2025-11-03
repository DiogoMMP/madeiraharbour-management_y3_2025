import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgOptimizedImage } from '@angular/common';
import { TranslationService } from '../../services/translation.service';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  imports: [CommonModule, NgOptimizedImage],
  templateUrl: 'language-switcher.component.html',
  styleUrls: ['language-switcher.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lang-switcher-host' }
})
export class LanguageSwitcherComponent {
  protected ts = inject(TranslationService);

  readonly langs = [
    { code: 'pt', label: 'Português', flag: '/flags/pt.png' },
    { code: 'en', label: 'English', flag: '/flags/en.png' },
    { code: 'es', label: 'Español', flag: '/flags/es.png' }
  ] as const;

  constructor() {
    void this.ts.load(this.ts.currentLang());
  }

  select(code: string): void {
    console.log('[LanguageSwitcher] clicked:', code, 'current before:', this.ts.currentLang());
    this.ts.setLang(code);
  }
}
