import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { IncidentsListComponent } from './incidents-list.component';
import { IncidentsListViewModel } from './incidents-list.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { IncidentModel, SeverityLevel, IncidentStatus } from '../../models/incident.model';

describe('IncidentsListComponent', () => {
  let component: IncidentsListComponent;
  let fixture: ComponentFixture<IncidentsListComponent>;
  let viewModelSpy: any;
  let translationServiceSpy: jasmine.SpyObj<TranslationService>;

  // BehaviorSubjects para poder alterar valores durante testes
  let allData$: BehaviorSubject<IncidentModel[]>;
  let filteredData$: BehaviorSubject<IncidentModel[]>;
  let isLoading$: BehaviorSubject<boolean>;
  let error$: BehaviorSubject<string | null>;

  const mockIncident: IncidentModel = {
    id: 'INC-001',
    incidentTypeId: 'TYPE-001',
    startTime: '2026-01-04T10:00:00Z',
    endTime: '2026-01-04T12:00:00Z',
    severity: SeverityLevel.MAJOR,
    description: 'Test incident',
    creatorId: 'USER-001',
    affectedVves: ['VVE-001', 'VVE-002'],
    duration: 120,
    status: IncidentStatus.RESOLVED
  };

  const mockActiveIncident: IncidentModel = {
    ...mockIncident,
    id: 'INC-002',
    status: IncidentStatus.ACTIVE,
    endTime: undefined,
    duration: undefined
  };

  beforeEach(async () => {
    allData$ = new BehaviorSubject<IncidentModel[]>([mockIncident]);
    filteredData$ = new BehaviorSubject<IncidentModel[]>([mockIncident, mockActiveIncident]);
    isLoading$ = new BehaviorSubject<boolean>(false);
    error$ = new BehaviorSubject<string | null>(null);

    viewModelSpy = {
      loadData: jasmine.createSpy('loadData'),
      clearFilters: jasmine.createSpy('clearFilters'),
      deleteItem: jasmine.createSpy('deleteItem'),
      allData$,
      filteredData$,
      isLoading$,
      error$,
      filterVveId$: new BehaviorSubject<string>(''),
      filterStartDate$: new BehaviorSubject<string>(''),
      filterEndDate$: new BehaviorSubject<string>(''),
      filterSeverity$: new BehaviorSubject<string>(''),
      filterStatus$: new BehaviorSubject<string>(''),
      filterIncidentTypeId$: new BehaviorSubject<string>('')
    };

    const tSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    tSpy.translate.and.returnValue('Translated Text');

    await TestBed.configureTestingModule({
      imports: [
        CommonModule,
        RouterModule.forRoot([]),
        FormsModule,
        HttpClientTestingModule,
        IncidentsListComponent
      ],
      providers: [
        { provide: TranslationService, useValue: tSpy }
      ]
    })
    .overrideComponent(IncidentsListComponent, {
      set: {
        providers: [{ provide: IncidentsListViewModel, useValue: viewModelSpy }]
      }
    })
    .compileComponents();

    translationServiceSpy = TestBed.inject(TranslationService) as jasmine.SpyObj<TranslationService>;

    fixture = TestBed.createComponent(IncidentsListComponent);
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

  describe('formatDate', () => {
    it('should format ISO date string', () => {
      const formatted = component.formatDate('2026-01-04T10:00:00Z');
      expect(formatted).toContain('2026');
      expect(formatted).not.toBe('-');
    });

    it('should return "-" for undefined date', () => {
      const formatted = component.formatDate(undefined);
      expect(formatted).toBe('-');
    });

    it('should return "-" for empty string', () => {
      const formatted = component.formatDate('');
      expect(formatted).toBe('-');
    });
  });

  describe('isActive', () => {
    it('should return true for active incident', () => {
      expect(component.isActive(mockActiveIncident)).toBe(true);
    });

    it('should return false for resolved incident', () => {
      expect(component.isActive(mockIncident)).toBe(false);
    });
  });

  describe('getSeverityClass', () => {
    it('should return correct class for CRITICAL severity', () => {
      expect(component.getSeverityClass(SeverityLevel.CRITICAL)).toBe('severity-critical');
    });

    it('should return correct class for MAJOR severity', () => {
      expect(component.getSeverityClass(SeverityLevel.MAJOR)).toBe('severity-major');
    });

    it('should return correct class for MINOR severity', () => {
      expect(component.getSeverityClass(SeverityLevel.MINOR)).toBe('severity-minor');
    });

    it('should return empty string for unknown severity', () => {
      expect(component.getSeverityClass('Unknown' as SeverityLevel)).toBe('');
    });
  });

  describe('getStatusClass', () => {
    it('should return "status-active" for active status', () => {
      expect(component.getStatusClass(IncidentStatus.ACTIVE)).toBe('status-active');
    });

    it('should return "status-resolved" for resolved status', () => {
      expect(component.getStatusClass(IncidentStatus.RESOLVED)).toBe('status-resolved');
    });
  });

  describe('Template Rendering', () => {
    it('should render title', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('h1')).toBeTruthy();
    });


    it('should render filter inputs', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const filters = compiled.querySelectorAll('.filter-item input, .filter-item select');
      expect(filters.length).toBeGreaterThan(0);
    });

    it('should render clear filters button', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const clearBtn = compiled.querySelector('button.btn-secondary');
      expect(clearBtn).toBeTruthy();
    });

    it('should call clearFilters when clear button clicked', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const clearBtn = compiled.querySelector('button.btn-secondary') as HTMLButtonElement;
      clearBtn.click();
      expect(viewModelSpy.clearFilters).toHaveBeenCalled();
    });

    it('should not show loading when isLoading$ is false', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const loading = compiled.querySelector('.loading');
      expect(loading).toBeNull();
    });

    it('should show loading when isLoading$ is true', () => {
      isLoading$.next(true);
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const loading = compiled.querySelector('.loading');
      expect(loading).toBeTruthy();
    });

    it('should render table when data is available', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const table = compiled.querySelector('table');
      expect(table).toBeTruthy();
    });

    it('should render table headers', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const headers = compiled.querySelectorAll('th');
      expect(headers.length).toBeGreaterThan(0);
    });

    it('should apply active-incident class to active incidents', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      const rows = compiled.querySelectorAll('tbody tr');

      // Check if any row has the active-incident class
      const hasActiveClass = Array.from(rows).some(row =>
        row.classList.contains('active-incident')
      );

      expect(hasActiveClass).toBe(true);
    });

    it('should render edit and delete buttons for each incident', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const editButtons = compiled.querySelectorAll('button.btn-info');
      const deleteButtons = compiled.querySelectorAll('button.btn-danger');

      expect(editButtons.length).toBeGreaterThan(0);
      expect(deleteButtons.length).toBeGreaterThan(0);
    });

    it('should call deleteItem when delete button clicked', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const deleteBtn = compiled.querySelector('button.btn-danger') as HTMLButtonElement;
      deleteBtn.click();
      expect(viewModelSpy.deleteItem).toHaveBeenCalled();
    });
  });
});

