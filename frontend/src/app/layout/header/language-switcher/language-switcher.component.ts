import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgOptimizedImage } from '@angular/common';
import { TranslationService } from '../../../services/translation/translation.service';

/**
 * Language switcher component allowing users to change the application language.
 */
@Component({
  selector: 'app-language-switcher',
  standalone: true,
  imports: [CommonModule, NgOptimizedImage],
  templateUrl: 'language-switcher.component.html',
  styleUrls: ['language-switcher.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'lang-switcher-host' }
})

/**
 * LanguageSwitcher component class.
 */
export class LanguageSwitcherComponent {
  protected ts = inject(TranslationService);

  /**
   * Supported languages with their codes, labels, and flag image paths.
   */
  readonly langs = [
    { code: 'pt', label: 'Português', flag: '/flags/pt.png' },
    { code: 'en', label: 'English', flag: '/flags/en.png' },
    { code: 'es', label: 'Español', flag: '/flags/es.png' }
  ] as const;

  /**
   * Constructor loads the current language on initialization.
   */
  constructor() {
    void this.ts.load(this.ts.currentLang());
  }

  /**
   * Selects a language by its code and updates the translation service.
   * @param code The language code to select.
   */
  select(code: string): void {
    console.log('[LanguageSwitcher] clicked:', code, 'current before:', this.ts.currentLang());
    this.ts.setLang(code);
  }
}
