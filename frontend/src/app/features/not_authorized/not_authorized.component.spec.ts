import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NotAuthorizedComponent } from './not_authorized.component';
import { TranslationService } from '../../services/translation/translation.service';
import { ActivatedRoute } from '@angular/router';

/**
 * Unit tests for NotAuthorizedComponent.
 */
describe('NotAuthorizedComponent', () => {
  let fixture: ComponentFixture<NotAuthorizedComponent>;
  let component: NotAuthorizedComponent;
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

    const mockRoute = { snapshot: { paramMap: { get: (_?: string) => null } } } as any;

    await TestBed.configureTestingModule({
      imports: [NotAuthorizedComponent],
      providers: [
        { provide: TranslationService, useValue: mockT },
        { provide: ActivatedRoute, useValue: mockRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NotAuthorizedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Test to check component creation.
   */
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /**
   * Test to check translation service exposure.
   */
  it('should expose translation service as t', () => {
    expect((component as any).t).toBe(mockT);
    expect((component as any).t.translate('NOT_AUTHORIZED.ERROR')).toBe('NOT_AUTHORIZED.ERROR');
  });
});
