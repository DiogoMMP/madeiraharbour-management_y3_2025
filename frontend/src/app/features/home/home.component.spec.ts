import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HomeComponent } from './home.component';
import { TranslationService } from '../../services/translation/translation.service';

/**
 * Unit tests for HomeComponent.
 */
describe('HomeComponent', () => {
  let fixture: ComponentFixture<HomeComponent>;
  let component: HomeComponent;
  let mockT: Partial<TranslationService>;

  /**
   * Setup before each test.
   */
  beforeEach(async () => {
    mockT = {
      translate: (k: string) => k,
      load: () => Promise.resolve(),
      currentLang: () => 'en'
    } as any;

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [{ provide: TranslationService, useValue: mockT }]
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Test: should create the component.
   */
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /**
   * Test: should expose translation service as t.
   */
  it('should expose translation service as t', () => {
    expect((component as any).t).toBe(mockT);
    expect((component as any).t.translate('TEST')).toBe('TEST');
  });
});

