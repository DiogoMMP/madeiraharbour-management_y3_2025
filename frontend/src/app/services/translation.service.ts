import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/**
 * TranslationService handles loading and retrieving translations for different languages.
 */
@Injectable({
  providedIn: 'root'
})

/**
 * TranslationService class to manage translations.
 */
export class TranslationService {

  /**
   * HttpClient instance for making HTTP requests.
   * @private
   */
  private http = inject(HttpClient);

  /**
   * Translations storage mapping language codes to their respective translation key-value pairs.
   * @private
   */
  private translations = signal<Record<string, Record<string, string>>>({});

  /**
   * Current language signal.
   * @private
   */
  private current = signal<string>('pt');

  /**
   * Computed signal for the current language.
   */
  readonly currentLang = computed(() => this.current());

  /**
   * Loads translations for the specified language.
   * @param lang - Language code to load translations for.
   */
  async load(lang: string): Promise<void> {
    if (this.translations()[lang]) {
      this.current.set(lang);
      return;
    }
    try {
      const payload = await firstValueFrom(this.http.get<Record<string, string>>(`/i18n/${lang}.json`));
      this.translations.update(prev => ({ ...prev, [lang]: payload }));
      this.current.set(lang);
    } catch (err) {
      // If loading fails, log the error and still set the current language so UI can react.
      console.error('[TranslationService] failed to load', lang, err);
      this.translations.update(prev => ({ ...prev, [lang]: {} }));
      this.current.set(lang);
    }
  }

  /**
   * Sets the current language.
   * @param lang - Language code to set as current.
   */
  setLang(lang: string): void {
    // Optimistically set the current language so UI reacts immediately.
    this.current.set(lang);
    void this.load(lang);
  }

  /**
   * Translates a given key to the current language.
   * @param key - The translation key.
   * @returns The translated string or the key if not found.
   */
  translate(key: string): string {
    const langData = this.translations()[this.current()];
    if (!langData) return key;

    // support nested keys like 'HOME.TITLE' by walking the object
    const parts = key.split('.');
    let cur: any = langData;
    for (const p of parts) {
      if (cur && typeof cur === 'object' && p in cur) {
        cur = cur[p];
      } else {
        return key; // fallback to key if lookup fails
      }
    }

    return typeof cur === 'string' ? cur : key;
  }
}
