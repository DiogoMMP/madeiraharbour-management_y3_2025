import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { VesselVisitExecutionListComponent } from './vessel_visit_execution-list.component';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { VesselVisitExecutionDTO, VveStatus } from '../../models/vessel_visit_execution.model';

describe('VesselVisitExecutionListComponent', () => {
  let component: VesselVisitExecutionListComponent;
  let fixture: ComponentFixture<VesselVisitExecutionListComponent>;
  let mockVveService: jasmine.SpyObj<VesselVisitExecutionService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockTranslationService: jasmine.SpyObj<TranslationService>;

  const mockVves: VesselVisitExecutionDTO[] = [
    {
      vveId: '2025-APRAM-VVE000001',
      vvnId: '2025-APRAM-000003',
      vesselIMO: '2345674',
      arrivalTime: '2025-12-20T08:00:00.000Z',
      userId: 'operator-1',
      status: 'InProgress' as VveStatus
    },
    {
      vveId: '2025-APRAM-VVE000002',
      vvnId: '2025-APRAM-000005',
      vesselIMO: '2345674',
      arrivalTime: '2025-12-21T09:30:00.000Z',
      userId: 'operator-2',
      status: 'Completed' as VveStatus
    },
    {
      vveId: '2025-APRAM-VVE000003',
      vvnId: '2025-APRAM-000003',
      vesselIMO: '7654321',
      arrivalTime: '2025-12-22T10:00:00.000Z',
      userId: 'operator-1',
      status: 'InProgress' as VveStatus
    }
  ];

  beforeEach(async () => {
    mockVveService = jasmine.createSpyObj('VesselVisitExecutionService', [
      'getAllVves',
      'completeVve'
    ]);
    mockNotificationService = jasmine.createSpyObj('NotificationService', [
      'success',
      'error'
    ]);
    mockTranslationService = jasmine.createSpyObj('TranslationService', [
      'translate'
    ]);

    mockTranslationService.translate.and.returnValue('Translated text');
    mockVveService.getAllVves.and.returnValue(
      of({ count: mockVves.length, data: mockVves })
    );

    await TestBed.configureTestingModule({
      imports: [
        VesselVisitExecutionListComponent,
        HttpClientTestingModule
      ],
      providers: [
        { provide: VesselVisitExecutionService, useValue: mockVveService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: TranslationService, useValue: mockTranslationService },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { params: {}, queryParams: {} },
            params: of({}),
            queryParams: of({})
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselVisitExecutionListComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should load VVEs on initialization', () => {
      fixture.detectChanges(); // triggers ngOnInit

      expect(mockVveService.getAllVves).toHaveBeenCalled();
      expect(component.allVves()).toEqual(mockVves);
      expect(component.loading()).toBe(false);
      expect(component.errorMessage()).toBeNull();
    });

    it('should handle error when loading VVEs fails', () => {
      const error = { status: 500, message: 'Internal server error' };
      mockVveService.getAllVves.and.returnValue(throwError(() => error));

      fixture.detectChanges(); // triggers ngOnInit

      expect(component.loading()).toBe(false);
      expect(component.errorMessage()).toBeTruthy();
      expect(component.allVves()).toEqual([]);
    });
  });

  describe('filtering', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should filter by VVE ID', () => {
      component.searchVveId.set('VVE000001');

      const filtered = component.filteredVves();
      expect(filtered.length).toBe(1);
      expect(filtered[0].vveId).toBe('2025-APRAM-VVE000001');
    });

    it('should filter by vessel IMO', () => {
      component.searchVesselImo.set('7654321');

      const filtered = component.filteredVves();
      expect(filtered.length).toBe(1);
      expect(filtered[0].vesselIMO).toBe('7654321');
    });

    it('should filter by status', () => {
      component.searchStatus.set('inprogress');

      const filtered = component.filteredVves();
      expect(filtered.length).toBe(2);
    });

    it('should return all VVEs when no filters applied', () => {
      const filtered = component.filteredVves();
      expect(filtered.length).toBe(mockVves.length);
    });
  });
});
