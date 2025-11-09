import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TranslationService } from './translation.service';

/**
 * Unit tests for TranslationService.
 */
describe('TranslationService', () => {
  let service: TranslationService;
  let httpMock: HttpTestingController;

  /**
   * Setup TestBed and inject service and HTTP mock before each test.
   */
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [TranslationService]
    });

    service = TestBed.inject(TranslationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  /**
   * Verify no outstanding HTTP requests after each test.
   */
  afterEach(() => {
    httpMock.verify();
  });

  /**
   * Test to ensure the service is created successfully.
   */
  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  /**
   * Test load() method for fetching translations and translating flat keys.
   */
  it('load() fetches translations, sets currentLang and translate works for flat keys', async () => {
    const payload = { 'GREETING': 'Hello' } as any;
    const p = service.load('en');

    const req = httpMock.expectOne('/i18n/en.json');
    expect(req.request.method).toBe('GET');
    req.flush(payload);

    await p;

    expect(service.currentLang()).toBe('en');
    expect(service.translate('GREETING')).toBe('Hello');
    // missing key returns the key itself
    expect(service.translate('UNKNOWN.KEY')).toBe('UNKNOWN.KEY');
  });

  /**
   * Test translate() method for nested object keys.
   */
  it('translate supports nested objects (nested keys)', async () => {
    const nested = { NEST: { A: 'Alpha', B: 'Beta' } } as any;
    const p = service.load('pt');
    const req = httpMock.expectOne('/i18n/pt.json');
    req.flush(nested);
    await p;

    expect(service.currentLang()).toBe('pt');
    expect(service.translate('NEST.A')).toBe('Alpha');
    expect(service.translate('NEST.B')).toBe('Beta');
  });

  /**
   * Test setLang() method to ensure it sets current language immediately and caches translations.
   */
  it('setLang sets current immediately and triggers load only once (caching)', async () => {
    // First call will fetch
    service.setLang('en');
    const req1 = httpMock.expectOne('/i18n/en.json');
    req1.flush({ 'K': 'V' } as any);
    // wait a tick for async load to complete
    await Promise.resolve();

    expect(service.currentLang()).toBe('en');
    // second setLang to same should not trigger another http request because cache exists
    service.setLang('en');
    httpMock.expectNone('/i18n/en.json');
  });

  /**
   * Test load() method to handle HTTP errors gracefully.
   */
  it('load() handles HTTP error gracefully and sets empty translations for the lang', async () => {
    const p = service.load('fr');
    const req = httpMock.expectOne('/i18n/fr.json');
    req.flush('Not Found', { status: 404, statusText: 'Not Found' });

    await p;

    // even on error, currentLang is set to requested language
    expect(service.currentLang()).toBe('fr');
    // translate falls back to key
    expect(service.translate('ANY')).toBe('ANY');
  });

});
