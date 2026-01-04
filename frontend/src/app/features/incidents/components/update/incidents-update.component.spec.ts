import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { IncidentsUpdateComponent } from './incidents-update.component';
import { IncidentsUpdateViewModel } from './incidents-update.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { SeverityLevel, IncidentStatus } from '../../models/incident.model';
import { ActivatedRoute } from '@angular/router';

describe('IncidentsUpdateComponent', () => {
  let component: IncidentsUpdateComponent;
  let fixture: ComponentFixture<IncidentsUpdateComponent>;
  let viewModelSpy: any;
  let translationServiceSpy: jasmine.SpyObj<TranslationService>;

  // BehaviorSubjects para poder alterar valores durante testes
  let isLoading$: BehaviorSubject<boolean>;
  let isSaving$: BehaviorSubject<boolean>;
  let incidentTypes$: BehaviorSubject<any[]>;
  let availableVves$: BehaviorSubject<any[]>;

  const mockIncidentTypes = [
    { id: 'TYPE-001', name: 'Equipment Failure', description: 'Test' },
    { id: 'TYPE-002', name: 'Weather', description: 'Test' }
  ];

  const mockVves = [
    { vveId: 'VVE-001', vvnId: 'VVN-001', vesselIMO: 'IMO1234567', arrivalTime: '2026-01-04T10:00:00Z', userId: 'USER-001', status: 'InProgress' as const },
    { vveId: 'VVE-002', vvnId: 'VVN-002', vesselIMO: 'IMO7654321', arrivalTime: '2026-01-04T12:00:00Z', userId: 'USER-001', status: 'InProgress' as const }
  ];

  beforeEach(async () => {
    isLoading$ = new BehaviorSubject<boolean>(false);
    isSaving$ = new BehaviorSubject<boolean>(false);
    incidentTypes$ = new BehaviorSubject<any[]>(mockIncidentTypes);
    availableVves$ = new BehaviorSubject<any[]>(mockVves);

    viewModelSpy = {
      loadData: jasmine.createSpy('loadData'),
      submit: jasmine.createSpy('submit'),
      cancel: jasmine.createSpy('cancel'),
      toggleVve: jasmine.createSpy('toggleVve'),
      isVveSelected: jasmine.createSpy('isVveSelected').and.returnValue(true),
      isLoading$,
      isSaving$,
      incidentTypes$,
      availableVves$,
      incidentId$: new BehaviorSubject<string>('INC-001'),
      incidentTypeId$: new BehaviorSubject<string>('TYPE-001'),
      startTime$: new BehaviorSubject<string>('2026-01-04T10:00'),
      endTime$: new BehaviorSubject<string>('2026-01-04T12:00'),
      severity$: new BehaviorSubject<SeverityLevel>(SeverityLevel.MAJOR),
      description$: new BehaviorSubject<string>('Test incident'),
      affectedVves$: new BehaviorSubject<string[]>(['VVE-001']),
      status$: new BehaviorSubject<IncidentStatus>(IncidentStatus.RESOLVED)
    };

    const tSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    tSpy.translate.and.returnValue('Translated Text');

    await TestBed.configureTestingModule({
      imports: [
        CommonModule,
        RouterModule.forRoot([]),
        FormsModule,
        HttpClientTestingModule,
        IncidentsUpdateComponent
      ],
      providers: [
        { provide: TranslationService, useValue: tSpy },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'INC-001' } } } }
      ]
    })
    .overrideComponent(IncidentsUpdateComponent, {
      set: {
        providers: [{ provide: IncidentsUpdateViewModel, useValue: viewModelSpy }]
      }
    })
    .compileComponents();

    translationServiceSpy = TestBed.inject(TranslationService) as jasmine.SpyObj<TranslationService>;

    fixture = TestBed.createComponent(IncidentsUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call loadData on init', () => {
    expect(viewModelSpy.loadData).toHaveBeenCalled();
  });

  it('should have severity levels available', () => {
    expect(component.severities).toContain(SeverityLevel.MINOR);
    expect(component.severities).toContain(SeverityLevel.MAJOR);
    expect(component.severities).toContain(SeverityLevel.CRITICAL);
  });

  it('should have status values available', () => {
    expect(component.statuses).toContain(IncidentStatus.ACTIVE);
    expect(component.statuses).toContain(IncidentStatus.RESOLVED);
  });

  describe('Template Rendering', () => {
    it('should render title', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const title = compiled.querySelector('h1');
      expect(title).toBeTruthy();
    });

    it('should render form when not loading', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('form')).toBeTruthy();
    });

    it('should render incident type dropdown with options', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const select = compiled.querySelector('select#incidentType');
      expect(select).toBeTruthy();
      const options = compiled.querySelectorAll('select#incidentType option');
      expect(options.length).toBe(mockIncidentTypes.length + 1);
    });

    it('should render start time input', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const input = compiled.querySelector('input#startTime');
      expect(input).toBeTruthy();
      expect(input?.getAttribute('type')).toBe('datetime-local');
    });

    it('should render end time input', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const input = compiled.querySelector('input#endTime');
      expect(input).toBeTruthy();
      expect(input?.getAttribute('type')).toBe('datetime-local');
    });

    it('should render severity dropdown', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const select = compiled.querySelector('select#severity');
      expect(select).toBeTruthy();
    });

    it('should render status dropdown', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const select = compiled.querySelector('select#status');
      expect(select).toBeTruthy();
    });

    it('should render description textarea', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const textarea = compiled.querySelector('textarea#description');
      expect(textarea).toBeTruthy();
    });

    it('should render VVE selection checkboxes', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const checkboxes = compiled.querySelectorAll('.vve-checkbox input[type="checkbox"]');
      expect(checkboxes.length).toBe(mockVves.length);
    });

    it('should check VVE checkboxes for selected VVEs', () => {
      expect(viewModelSpy.isVveSelected).toHaveBeenCalled();
    });

    it('should render update and cancel buttons', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const buttons = compiled.querySelectorAll('.form-actions button');
      expect(buttons.length).toBe(2);
    });

    it('should call submit when form is submitted', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const form = compiled.querySelector('form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));
      expect(viewModelSpy.submit).toHaveBeenCalled();
    });

    it('should call cancel when cancel button is clicked', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const cancelBtn = compiled.querySelector('button.btn-secondary') as HTMLButtonElement;
      cancelBtn.click();
      expect(viewModelSpy.cancel).toHaveBeenCalled();
    });

    it('should call toggleVve when checkbox is changed', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const checkbox = compiled.querySelector('.vve-checkbox input[type="checkbox"]') as HTMLInputElement;
      checkbox.dispatchEvent(new Event('change'));
      expect(viewModelSpy.toggleVve).toHaveBeenCalled();
    });

    it('should disable update button when saving', () => {
      isSaving$.next(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const submitBtn = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(true);
    });

    it('should disable cancel button when saving', () => {
      isSaving$.next(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const cancelBtn = compiled.querySelector('button.btn-secondary') as HTMLButtonElement;
      expect(cancelBtn.disabled).toBe(true);
    });

    it('should show "No VVEs available" message when VVE list is empty', () => {
      availableVves$.next([]);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const noVvesMsg = compiled.querySelector('.no-vves');
      expect(noVvesMsg).toBeTruthy();
    });

    it('should show loading message when loading', () => {
      isLoading$.next(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const loading = compiled.querySelector('.loading');
      expect(loading).toBeTruthy();
    });

    it('should hide form when loading', () => {
      isLoading$.next(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const form = compiled.querySelector('form');
      expect(form).toBeNull();
    });

    it('should display update button text when not saving', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const submitBtn = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
      // Should contain "Update" or translation text
      expect(submitBtn.textContent).toBeTruthy();
    });

    it('should display saving text when saving', () => {
      isSaving$.next(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const submitBtn = compiled.querySelector('button[type="submit"]') as HTMLButtonElement;
      // Should contain "Saving..." or translation text
      expect(submitBtn.textContent).toBeTruthy();
    });
  });

  describe('Form Validation', () => {
    it('should mark incident type as required', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const select = compiled.querySelector('select#incidentType') as HTMLSelectElement;
      expect(select.hasAttribute('required')).toBe(true);
    });

    it('should mark start time as required', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const input = compiled.querySelector('input#startTime') as HTMLInputElement;
      expect(input.hasAttribute('required')).toBe(true);
    });

    it('should mark severity as required', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const select = compiled.querySelector('select#severity') as HTMLSelectElement;
      expect(select.hasAttribute('required')).toBe(true);
    });

    it('should mark status as required', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const select = compiled.querySelector('select#status') as HTMLSelectElement;
      expect(select.hasAttribute('required')).toBe(true);
    });

    it('should not mark end time as required', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const input = compiled.querySelector('input#endTime') as HTMLInputElement;
      expect(input.hasAttribute('required')).toBe(false);
    });

    it('should not mark description as required', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const textarea = compiled.querySelector('textarea#description') as HTMLTextAreaElement;
      expect(textarea.hasAttribute('required')).toBe(false);
    });
  });
});
