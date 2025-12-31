import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { VesselVisitExecutionCreateViewModel } from './vessel_visit_execution-create.view-model';

describe('VesselVisitExecutionCreateViewModel', () => {
  let vm: any;
  let mockVveService: any;
  let mockVvnService: any;
  let mockNotificationService: any;
  let mockAuthService: any;

  beforeEach(() => {
    // Configure TestBed with mock services
    TestBed.configureTestingModule({
      providers: [
        { provide: VesselVisitExecutionService, useValue: {} },
        { provide: VesselVisitNotificationsService, useValue: {} },
        { provide: NotificationService, useValue: { success: () => {}, error: () => {} } },
        { provide: TranslationService, useValue: { translate: (k: string) => k } },
        { provide: AuthService, useValue: { user: () => null } },
        VesselVisitExecutionCreateViewModel
      ]
    });

    // Get the view-model instance from TestBed
    vm = TestBed.inject(VesselVisitExecutionCreateViewModel);

    // Replace injected services with spies/mocks
    mockVveService = {
      createVve: jasmine.createSpy('createVve')
    };
    mockVvnService = {
      getAll: jasmine.createSpy('getAll')
    };
    mockNotificationService = {
      success: jasmine.createSpy('success'),
      error: jasmine.createSpy('error')
    };
    mockAuthService = {
      user: jasmine.createSpy('user').and.returnValue(null)
    };

    (vm as any).vveService = mockVveService;
    (vm as any).vvnService = mockVvnService;
    (vm as any).notificationService = mockNotificationService;
    (vm as any).authService = mockAuthService;
    (vm as any).t = { translate: (k: string) => k };
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  it('loadApprovedVvns filters and sets only approved VVNs', async () => {
    const mockVvns = [
      { vesselVisitNotificationId: 'VVN1', vvnStatus: 'Approved', vesselIMO: 'IMO001' },
      { vesselVisitNotificationId: 'VVN2', vvnStatus: 'Pending', vesselIMO: 'IMO002' },
      { vesselVisitNotificationId: 'VVN3', vvnStatus: 'approved', vesselIMO: 'IMO003' },
      { vesselVisitNotificationId: 'VVN4', vvnStatus: 'Rejected', vesselIMO: 'IMO004' }
    ];
    mockVvnService.getAll.and.returnValue(of(mockVvns));

    await vm.loadApprovedVvns();

    expect(vm.vvnsLoading$.getValue()).toBe(false);
    expect(vm.availableVvns$.getValue().length).toBe(2);
    expect(vm.availableVvns$.getValue()[0].vesselVisitNotificationId).toBe('VVN1');
    expect(vm.availableVvns$.getValue()[1].vesselVisitNotificationId).toBe('VVN3');
  });

  it('loadApprovedVvns handles error and sets error message', async () => {
    mockVvnService.getAll.and.returnValue(throwError(() => new Error('Network error')));

    await vm.loadApprovedVvns();

    expect(vm.vvnsLoading$.getValue()).toBe(false);
    expect(vm.vvnsError$.getValue()).toBeTruthy();
  });

  it('selectVvn sets the selected VVN correctly', () => {
    const mockVvns = [
      { vesselVisitNotificationId: 'VVN1', vesselIMO: 'IMO001' },
      { vesselVisitNotificationId: 'VVN2', vesselIMO: 'IMO002' }
    ];
    vm.availableVvns$.next(mockVvns);

    vm.selectVvn('VVN2');

    expect(vm.selectedVvn$.getValue()).toEqual(mockVvns[1]);
  });

  it('selectVvn sets null when VVN not found', () => {
    const mockVvns = [
      { vesselVisitNotificationId: 'VVN1', vesselIMO: 'IMO001' }
    ];
    vm.availableVvns$.next(mockVvns);

    vm.selectVvn('VVN999');

    expect(vm.selectedVvn$.getValue()).toBeNull();
  });

  it('createVve successfully creates a VVE', async () => {
    const mockResponse = { data: { vveId: 'VVE123' } };
    mockVveService.createVve.and.returnValue(of(mockResponse));

    const result = await vm.createVve('VVN1', '2025-12-31T10:00:00');

    expect(mockVveService.createVve).toHaveBeenCalledWith({
      vvnId: 'VVN1',
      arrivalTime: jasmine.any(String)
    });
    expect(vm.submitting$.getValue()).toBe(false);
    expect(mockNotificationService.success).toHaveBeenCalled();
    expect(result).toEqual(mockResponse);
  });

  it('createVve includes userId when user is authenticated', async () => {
    const mockResponse = { data: { vveId: 'VVE123' } };
    mockVveService.createVve.and.returnValue(of(mockResponse));
    mockAuthService.user.and.returnValue({ name: 'testuser' });

    await vm.createVve('VVN1', '2025-12-31T10:00:00');

    expect(mockVveService.createVve).toHaveBeenCalledWith({
      vvnId: 'VVN1',
      arrivalTime: jasmine.any(String),
      userId: 'testuser'
    });
  });

  it('createVve handles error and sets error message', async () => {
    const mockError = { error: { message: 'Creation failed' } };
    mockVveService.createVve.and.returnValue(throwError(() => mockError));

    try {
      await vm.createVve('VVN1', '2025-12-31T10:00:00');
      fail('Should have thrown an error');
    } catch (err) {
      expect(vm.errorMessage$.getValue()).toContain('VVE.FAILED_CREATE');
      expect(mockNotificationService.error).toHaveBeenCalled();
      expect(vm.submitting$.getValue()).toBe(false);
    }
  });

  it('createVve does not proceed if already submitting', async () => {
    vm.submitting$.next(true);

    await vm.createVve('VVN1', '2025-12-31T10:00:00');

    expect(mockVveService.createVve).not.toHaveBeenCalled();
  });

  it('formatDate returns N/A for null/undefined', () => {
    expect(vm.formatDate(null)).toBe('N/A');
    expect(vm.formatDate(undefined)).toBe('N/A');
  });

  it('formatDate returns date string when dateDto.date exists', () => {
    expect(vm.formatDate({ date: '2025-12-31' })).toBe('2025-12-31');
  });

  it('formatDate formats date from year/month/day', () => {
    const result = vm.formatDate({ year: 2025, month: 1, day: 5 });
    expect(result).toBe('2025-01-05');
  });

  it('formatDate returns N/A for incomplete date object', () => {
    expect(vm.formatDate({ year: 2025 })).toBe('N/A');
    expect(vm.formatDate({})).toBe('N/A');
  });
});

