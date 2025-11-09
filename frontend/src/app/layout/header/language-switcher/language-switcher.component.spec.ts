import { TestBed, ComponentFixture } from '@angular/core/testing';
import { LanguageSwitcherComponent } from './language-switcher.component';
import { TranslationService } from '../../../services/translation/translation.service';

/**
 * Unit tests for LanguageSwitcherComponent.
 */
describe('LanguageSwitcherComponent', () => {
  let fixture: ComponentFixture<LanguageSwitcherComponent>;
  let component: LanguageSwitcherComponent;
  let mockT: any;

  /**
   * Setup before each test.
   */
  beforeEach(async () => {
    mockT = {
      load: jasmine.createSpy('load').and.returnValue(Promise.resolve()),
      currentLang: jasmine.createSpy('currentLang').and.returnValue('en'),
      setLang: jasmine.createSpy('setLang')
    };

    await TestBed.configureTestingModule({
      imports: [LanguageSwitcherComponent],
      providers: [{ provide: TranslationService, useValue: mockT }]
    }).compileComponents();

    fixture = TestBed.createComponent(LanguageSwitcherComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Test to verify component creation.
   */
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /**
   * Test to verify supported languages.
   */
  it('should expose supported languages', () => {
    const codes = component.langs.map(l => l.code);
    expect(codes).toEqual(jasmine.arrayContaining(['pt', 'en', 'es']));
  });

  /**
   * Test to verify constructor behavior.
   */
  it('constructor should call load with currentLang', () => {
    expect(mockT.currentLang).toHaveBeenCalled();
    expect(mockT.load).toHaveBeenCalledWith('en');
  });

  /**
   * Test to verify select method behavior.
   */
  it('select() should call setLang with provided code', () => {
    component.select('es');
    expect(mockT.setLang).toHaveBeenCalledWith('es');
  });
});

