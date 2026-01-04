import { TestBed } from '@angular/core/testing';
import { OperationPlansGenerateMultiCraneViewModel } from './operation_plans-generate-multi-crane.view-model';
import { VesselVisitNotificationsService } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../../services/notification/notification.service';
import { OperationPlansService } from '../../../services/operation_plans.service';
import { DocksService } from '../../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../../services/staff/staff.service';
import { TranslationService } from '../../../../../services/translation/translation.service';

// Minimal mocks
const mockVvnService: any = {
  getBySubmissionDateRange: jasmine.createSpy('getBySubmissionDateRange').and.returnValue({})
};
const mockNotification: any = {
  info: jasmine.createSpy('info'),
  error: jasmine.createSpy('error'),
  success: jasmine.createSpy('success')
};
const mockDocking: any = {
  runMultiCraneGreedy: jasmine.createSpy('runMultiCraneGreedy').and.returnValue({}),
  runMultiCraneBruteforce: jasmine.createSpy('runMultiCraneBruteforce').and.returnValue({})
};
const mockDocksService: any = { getAll: jasmine.createSpy('getAll').and.returnValue({}) };
const mockPhysicalResourcesService: any = { list: jasmine.createSpy('list').and.returnValue({}) };
const mockStaffService: any = { getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource').and.returnValue({}) };
const mockT: any = { translate: (k: string) => k };

describe('OperationPlansGenerateMultiCraneViewModel (unit)', () => {
  let vm: OperationPlansGenerateMultiCraneViewModel;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        OperationPlansGenerateMultiCraneViewModel,
        { provide: VesselVisitNotificationsService, useValue: mockVvnService },
        { provide: NotificationService, useValue: mockNotification },
        { provide: OperationPlansService, useValue: mockDocking },
        { provide: DocksService, useValue: mockDocksService },
        { provide: PhysicalResourcesService, useValue: mockPhysicalResourcesService },
        { provide: StaffService, useValue: mockStaffService },
        { provide: TranslationService, useValue: mockT }
      ]
    });

    vm = TestBed.inject(OperationPlansGenerateMultiCraneViewModel);

    // Reset spies
    mockNotification.info.calls.reset();
    mockNotification.error.calls.reset();
    mockNotification.success.calls.reset();
  });

  it('should notify to select date when running without date', async () => {
    vm.selectedDate$.next(null);
    await (vm as any).run();
    expect(mockNotification.info).toHaveBeenCalled();
    const arg = mockNotification.info.calls.mostRecent().args[0];
    expect(arg).toContain('OPERATION_PLANS.SELECT_DATE');
  });

  it('should notify no vessels configured when vvnKeys empty', async () => {
    vm.selectedDate$.next('2025-12-17');
    vm.vvnKeys$.next([]);
    await (vm as any).run();
    expect(mockNotification.info).toHaveBeenCalled();
    const arg = mockNotification.info.calls.mostRecent().args[0];
    expect(arg).toContain('OPERATION_PLANS.NO_VESSELS_CONFIGURED');
  });

  it('toggleCrane should add and remove crane id from filterCranes$', () => {
    vm.filterCranes$.next([]);
    vm.toggleCrane('CR-1', true);
    expect(vm.filterCranes$.value).toContain('CR-1');
    vm.toggleCrane('CR-1', false);
    expect(vm.filterCranes$.value).not.toContain('CR-1');
  });

  it('toggleStaff should add and remove staff selection for crane', () => {
    vm.filterStaffByCrane$.next({});
    expect(vm.isStaffSelected('CR-1', 'S1')).toBeFalse();
    vm.toggleStaff('CR-1', 'S1', true);
    expect(vm.isStaffSelected('CR-1', 'S1')).toBeTrue();
    vm.toggleStaff('CR-1', 'S1', false);
    expect(vm.isStaffSelected('CR-1', 'S1')).toBeFalse();
  });
});
