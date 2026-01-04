import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { MissingPlansViewModel } from './missing-plans.view-model';
import { VvnsService } from '../../services/missing-plans.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';

// Base view-model deps (inherited)
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { OperationPlansService } from '../../services/operation_plans.service';
import { DocksService } from '../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../services/staff/staff.service';

describe('MissingPlansViewModel (unit)', () => {
  let vm: MissingPlansViewModel;
  let vvnsService: jasmine.SpyObj<VvnsService>;
  let notification: jasmine.SpyObj<NotificationService>;
  let t: jasmine.SpyObj<TranslationService>;

  beforeEach(() => {
    vvnsService = jasmine.createSpyObj<VvnsService>('VvnsService', ['getVVNsWithoutOperationPlan', 'getAllVVNs']);
    notification = jasmine.createSpyObj<NotificationService>('NotificationService', ['info', 'error', 'success']);
    t = jasmine.createSpyObj<TranslationService>('TranslationService', ['translate']);
    t.translate.and.callFake((k: string) => k);

    // Minimal mocks required by base class
    const mockVvnService: any = {
      getBySubmissionDateRange: jasmine.createSpy('getBySubmissionDateRange').and.returnValue(of([]))
    };
    const mockDocking: any = {
      runMultiCraneGreedy: jasmine.createSpy('runMultiCraneGreedy').and.returnValue(of({})),
      runMultiCraneBruteforce: jasmine.createSpy('runMultiCraneBruteforce').and.returnValue(of({})),
      runMultiCraneAuto: jasmine.createSpy('runMultiCraneAuto').and.returnValue(of({}))
    };
    const mockDocks: any = { getAll: jasmine.createSpy('getAll').and.returnValue(of([])) };
    const mockPhysicalResources: any = { list: jasmine.createSpy('list').and.returnValue(of([])) };
    const mockStaff: any = { getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource').and.returnValue(of([])) };

    TestBed.configureTestingModule({
      providers: [
        MissingPlansViewModel,
        { provide: VvnsService, useValue: vvnsService },
        { provide: NotificationService, useValue: notification },
        { provide: TranslationService, useValue: t },
        { provide: VesselVisitNotificationsService, useValue: mockVvnService },
        { provide: OperationPlansService, useValue: mockDocking },
        { provide: DocksService, useValue: mockDocks },
        { provide: PhysicalResourcesService, useValue: mockPhysicalResources },
        { provide: StaffService, useValue: mockStaff }
      ]
    });

    vm = TestBed.inject(MissingPlansViewModel);

    notification.info.calls.reset();
    notification.error.calls.reset();
  });

  it('should be created', () => {
    expect(vm).toBeTruthy();
  });

  describe('loadAllVvnsWithoutPlans', () => {
    it('should set empty lists and notify when there are no missing vvns', async () => {
      vvnsService.getVVNsWithoutOperationPlan.and.returnValue(of({ vvnIds: [] }));

      await vm.loadAllVvnsWithoutPlans();

      expect(vm.allVvns$.value).toEqual([]);
      expect(vm.filteredVvns$.value).toEqual([]);
      expect(notification.info).toHaveBeenCalled();
    });

    it('should load full VVNs and filter by missing ids', async () => {
      vvnsService.getVVNsWithoutOperationPlan.and.returnValue(of({ vvnIds: ['VVN-1'] }));
      vvnsService.getAllVVNs.and.returnValue(of([
        { vesselVisitNotificationId: 'VVN-1', vesselIMO: 'IMO1', vvnStatus: 'Approved', expectedArrivalDate: { day: 3, month: 1, year: 2026 } },
        { vesselVisitNotificationId: 'VVN-2', vesselIMO: 'IMO2', vvnStatus: 'Approved', expectedArrivalDate: { day: 3, month: 1, year: 2026 } }
      ]));

      vm.setDate('2026-01-03');
      await vm.loadAllVvnsWithoutPlans();

      expect(vm.allVvns$.value.length).toBe(1);
      expect(vm.allVvns$.value[0].vvnId).toBe('VVN-1');
      expect(vm.filteredVvns$.value.length).toBe(1);
      expect(vm.filteredVvns$.value[0].vvnId).toBe('VVN-1');
    });

    it('should handle service error and set vvnsError$', async () => {
      vvnsService.getVVNsWithoutOperationPlan.and.returnValue(throwError(() => ({ message: 'boom' })));

      await vm.loadAllVvnsWithoutPlans();

      expect(vm.vvnsError$.value).toContain('boom');
      expect(vm.filteredVvns$.value).toEqual([]);
      expect(notification.error).toHaveBeenCalled();
    });
  });

  describe('displayDate', () => {
    it('should display date VO', () => {
      expect(vm.displayDate({ day: 3, month: 1, year: 2026 })).toBe('3/1/2026');
    });

    it('should return "-" for invalid', () => {
      expect(vm.displayDate(undefined)).toBe('-');
      expect(vm.displayDate(null as any)).toBe('-');
    });
  });
});

