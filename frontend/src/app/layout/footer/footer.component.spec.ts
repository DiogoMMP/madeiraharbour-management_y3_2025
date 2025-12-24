import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FooterComponent } from './footer.component';
import { TranslationService } from '../../services/translation/translation.service';
import { RouterTestingModule } from '@angular/router/testing';

/**
 * Unit tests for FooterComponent.
 */
describe('FooterComponent', () => {
  let fixture: ComponentFixture<FooterComponent>;
  let component: FooterComponent;
  let mockT: Partial<TranslationService>;

  /**
   * Sets up the testing module and component before each test.
   */
  beforeEach(async () => {
    mockT = {
      translate: (k: string) => k,
      load: () => Promise.resolve(),
      currentLang: () => 'en'
    } as any;

    await TestBed.configureTestingModule({
      imports: [FooterComponent, RouterTestingModule],
      providers: [{ provide: TranslationService, useValue: mockT }]
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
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
   * Test to verify translation service exposure.
   */
  it('should expose the translation service as t', () => {
    expect((component as any).t).toBe(mockT);
    expect((component as any).t.translate('FOOTER.TEST')).toBe('FOOTER.TEST');
  });

  /**
   * Test to verify the current year is set correctly.
   */
  it('should have current year set', () => {
    const now = new Date().getFullYear();
    expect(component.year).toBe(now);
  });
});
