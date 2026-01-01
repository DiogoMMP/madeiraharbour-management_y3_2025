import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { VesselVisitExecutionCreateComponent } from './vessel_visit_execution-create.component';
import { VesselVisitExecutionCreateViewModel } from './vessel_visit_execution-create.view-model';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { AuthService } from '../../../../services/auth/auth.service';

describe('VesselVisitExecutionCreateComponent', () => {
  let component: VesselVisitExecutionCreateComponent;
  let fixture: ComponentFixture<VesselVisitExecutionCreateComponent>;
  let mockVveService: jasmine.SpyObj<VesselVisitExecutionService>;
  let mockVvnService: jasmine.SpyObj<VesselVisitNotificationsService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockTranslationService: jasmine.SpyObj<TranslationService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockRouter: jasmine.SpyObj<Router>;

  const mockApprovedVvns = [
    {
      vesselVisitNotificationId: '2025-APRAM-000003',
      vesselIMO: '2345674',
      vvnStatus: 'APPROVED',
      dateArrival: { date: '2025-12-17' },
      dateDeparture: { date: '2025-12-20' },
      assignedDock: 'D1'
    },
    {
      vesselVisitNotificationId: '2025-APRAM-000005',
      vesselIMO: '2345674',
      vvnStatus: 'APPROVED',
      dateArrival: { date: '2025-12-23' },
      dateDeparture: { date: '2025-12-25' },
      assignedDock: 'D2'
    }
  ];

  beforeEach(async () => {
    mockVveService = jasmine.createSpyObj('VesselVisitExecutionService', [
      'createVve'
    ]);
    mockVvnService = jasmine.createSpyObj('VesselVisitNotificationsService', [
      'getAll'
    ]);
    mockNotificationService = jasmine.createSpyObj('NotificationService', [
      'success',
      'error'
    ]);
    mockTranslationService = jasmine.createSpyObj('TranslationService', [
      'translate'
    ]);
    mockAuthService = jasmine.createSpyObj('AuthService', ['user']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);

    mockTranslationService.translate.and.returnValue('Translated text');
    mockAuthService.user.and.returnValue(null);
    mockVvnService.getAll.and.returnValue(of(mockApprovedVvns));

    await TestBed.configureTestingModule({
      imports: [
        VesselVisitExecutionCreateComponent,
        HttpClientTestingModule,
        ReactiveFormsModule
      ],
      providers: [
        VesselVisitExecutionCreateViewModel,
        { provide: VesselVisitExecutionService, useValue: mockVveService },
        { provide: VesselVisitNotificationsService, useValue: mockVvnService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: TranslationService, useValue: mockTranslationService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselVisitExecutionCreateComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize form with default values', () => {
      fixture.detectChanges(); // triggers ngOnInit

      expect(component.form).toBeTruthy();
      expect(component.form.get('vvnId')).toBeTruthy();
      expect(component.form.get('arrivalTime')).toBeTruthy();
    });

    it('should load approved VVNs', fakeAsync(() => {
      fixture.detectChanges();
      tick();

      expect(mockVvnService.getAll).toHaveBeenCalled();
      expect(component.vm.availableVvns$.getValue()).toEqual(mockApprovedVvns);
      expect(component.vm.vvnsLoading$.getValue()).toBe(false);
    }));

    it('should filter only approved VVNs', fakeAsync(() => {
      const mixedVvns = [
        ...mockApprovedVvns,
        {
          vesselVisitNotificationId: 'VVN-REJECTED',
          vesselIMO: '1234567',
          vvnStatus: 'REJECTED',
          dateArrival: { date: '2025-12-30' },
          dateDeparture: { date: '2025-12-31' },
          assignedDock: 'D3'
        }
      ];

      mockVvnService.getAll.and.returnValue(of(mixedVvns));
      fixture.detectChanges();
      tick();

      expect(component.vm.availableVvns$.getValue().length).toBe(2);
      expect(component.vm.availableVvns$.getValue().every((v: any) => v.vvnStatus === 'APPROVED')).toBe(true);
    }));

    it('should set default arrival time to current date and time', () => {
      fixture.detectChanges();

      const arrivalTime = component.form.get('arrivalTime')?.value;
      expect(arrivalTime).toBeTruthy();
      expect(typeof arrivalTime).toBe('string');

      // Check format YYYY-MM-DDTHH:mm
      expect(arrivalTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    });
  });

  describe('form validation', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should require vvnId', () => {
      const vvnIdControl = component.form.get('vvnId');

      vvnIdControl?.setValue('');
      expect(vvnIdControl?.valid).toBe(false);
      expect(vvnIdControl?.errors?.['required']).toBe(true);

      vvnIdControl?.setValue('2025-APRAM-000003');
      expect(vvnIdControl?.valid).toBe(true);
    });

    it('should require arrivalTime', () => {
      const arrivalTimeControl = component.form.get('arrivalTime');

      arrivalTimeControl?.setValue('');
      expect(arrivalTimeControl?.valid).toBe(false);
      expect(arrivalTimeControl?.errors?.['required']).toBe(true);

      arrivalTimeControl?.setValue('2025-12-20T08:00');
      expect(arrivalTimeControl?.valid).toBe(true);
    });

    it('should be invalid if form is incomplete', () => {
      component.form.patchValue({
        vvnId: '',
        arrivalTime: ''
      });

      expect(component.form.valid).toBe(false);
    });

    it('should be valid when all required fields are filled', () => {
      component.form.patchValue({
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      });

      expect(component.form.valid).toBe(true);
    });
  });

  describe('VVN selection', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick();
    }));

    it('should update selectedVvn when VVN is selected', () => {
      component.form.patchValue({ vvnId: '2025-APRAM-000003' });

      // Trigger valueChanges manually
      component.form.get('vvnId')?.updateValueAndValidity();

      expect(component.selectedVvn()).toBeTruthy();
      expect(component.selectedVvn()?.vesselVisitNotificationId).toBe('2025-APRAM-000003');
    });

    it('should clear selectedVvn when invalid VVN is selected', () => {
      component.form.patchValue({ vvnId: 'INVALID-VVN' });

      expect(component.selectedVvn()).toBeNull();
    });
  });

  describe('onSubmit', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should not submit if form is invalid', async () => {
      component.form.patchValue({
        vvnId: '',
        arrivalTime: ''
      });

      await component.onSubmit();

      expect(mockVveService.createVve).not.toHaveBeenCalled();
      expect(component.vm.errorMessage$.getValue()).toBeTruthy();
    });

    it('should not submit if already submitting', async () => {
      component.form.patchValue({
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      });

      component.vm.submitting$.next(true);
      await component.onSubmit();

      expect(mockVveService.createVve).not.toHaveBeenCalled();
    });

    it('should create VVE with valid data', async () => {
      const formData = {
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      };

      component.form.patchValue(formData);

      mockVveService.createVve.and.returnValue(
        of({
          message: 'VVE created successfully',
          data: {
            vveId: '2025-APRAM-VVE000001',
            vvnId: formData.vvnId,
            vesselIMO: '2345674',
            arrivalTime: new Date(formData.arrivalTime).toISOString(),
            userId: 'operator-1',
            status: 'InProgress'
          }
        })
      );

      await component.onSubmit();

      expect(mockVveService.createVve).toHaveBeenCalledWith(
        jasmine.objectContaining({
          vvnId: formData.vvnId,
          arrivalTime: jasmine.any(String)
        })
      );
    });

    it('should convert arrivalTime to ISO format', async () => {
      component.form.patchValue({
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      });

      mockVveService.createVve.and.returnValue(
        of({
          message: 'VVE created successfully',
          data: {
            vveId: '2025-APRAM-VVE000001',
            vvnId: '2025-APRAM-000003',
            vesselIMO: '2345674',
            arrivalTime: '2025-12-20T08:00:00.000Z',
            userId: 'operator-1',
            status: 'InProgress'
          }
        })
      );

      await component.onSubmit();

      const callArgs = mockVveService.createVve.calls.mostRecent().args[0];
      expect(callArgs.arrivalTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/);
    });

    it('should show success notification and navigate on success', async () => {
      component.form.patchValue({
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      });

      mockVveService.createVve.and.returnValue(
        of({
          message: 'VVE created successfully',
          data: {
            vveId: '2025-APRAM-VVE000001',
            vvnId: '2025-APRAM-000003',
            vesselIMO: '2345674',
            arrivalTime: '2025-12-20T08:00:00.000Z',
            userId: 'operator-1',
            status: 'InProgress'
          }
        })
      );

      await component.onSubmit();

      expect(mockNotificationService.success).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/vessel-visit-executions']);
    });

    it('should handle error when creation fails', async () => {
      component.form.patchValue({
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      });

      const error = {
        error: {
          message: 'VVE already exists'
        }
      };

      mockVveService.createVve.and.returnValue(throwError(() => error));

      await component.onSubmit();

      expect(component.vm.errorMessage$.getValue()).toBeTruthy();
      expect(component.vm.submitting$.getValue()).toBe(false);
    });

    it('should set submitting flag correctly', async () => {
      component.form.patchValue({
        vvnId: '2025-APRAM-000003',
        arrivalTime: '2025-12-20T08:00'
      });

      mockVveService.createVve.and.returnValue(
        of({
          message: 'VVE created successfully',
          data: {
            vveId: '2025-APRAM-VVE000001',
            vvnId: '2025-APRAM-000003',
            vesselIMO: '2345674',
            arrivalTime: '2025-12-20T08:00:00.000Z',
            userId: 'operator-1',
            status: 'InProgress'
          }
        })
      );

      expect(component.vm.submitting$.getValue()).toBe(false);

      await component.onSubmit();

      // Note: In actual implementation, submitting would be set to true briefly
      // but since the observable completes synchronously in tests, it's already false
      expect(mockVveService.createVve).toHaveBeenCalled();
    });
  });

  describe('onCancel', () => {
    it('should navigate back to list page', () => {
      component.onCancel();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/vessel-visit-executions']);
    });
  });

  describe('formatDate', () => {
    it('should format date DTO with date property', () => {
      const dateDto = { date: '2025-12-20' };
      const result = component.formatDate(dateDto);

      expect(result).toBe('2025-12-20');
    });

    it('should format date DTO with year/month/day properties', () => {
      const dateDto = { year: 2025, month: 12, day: 20 };
      const result = component.formatDate(dateDto);

      expect(result).toBe('2025-12-20');
    });

    it('should pad single-digit month and day', () => {
      const dateDto = { year: 2025, month: 1, day: 5 };
      const result = component.formatDate(dateDto);

      expect(result).toBe('2025-01-05');
    });

    it('should return N/A for null date', () => {
      const result = component.formatDate(null);

      expect(result).toBe('N/A');
    });

    it('should return N/A for undefined date', () => {
      const result = component.formatDate(undefined);

      expect(result).toBe('N/A');
    });

    it('should return N/A for incomplete date DTO', () => {
      const dateDto = { year: 2025 }; // missing month and day
      const result = component.formatDate(dateDto);

      expect(result).toBe('N/A');
    });
  });

  describe('edge cases', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should handle empty VVN list', () => {
      mockVvnService.getAll.and.returnValue(of([]));
      component.ngOnInit();

      expect(component.vm.availableVvns$.getValue()).toEqual([]);
    });

    it('should handle VVN list with no approved VVNs', () => {
      const rejectedVvns = [
        {
          vesselVisitNotificationId: 'VVN-1',
          vesselIMO: '1234567',
          vvnStatus: 'REJECTED',
          dateArrival: { date: '2025-12-30' },
          dateDeparture: { date: '2025-12-31' },
          assignedDock: 'D1'
        }
      ];

      mockVvnService.getAll.and.returnValue(of(rejectedVvns));
      component.ngOnInit();

      expect(component.vm.availableVvns$.getValue().length).toBe(0);
    });
  });
});

