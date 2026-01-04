import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { OperationPlansGenerateSingleCraneViewModel } from './operation_plans-generate-single-crane.view-model';
import { VesselVisitNotificationsService } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../../services/notification/notification.service';
import { OperationPlansService } from '../../../services/operation_plans.service';
import { DocksService } from '../../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../../services/staff/staff.service';
import { TranslationService } from '../../../../../services/translation/translation.service';

describe('OperationPlansGenerateSingleCraneViewModel', () => {
  let vm: OperationPlansGenerateSingleCraneViewModel;

  const vvnServiceMock: any = { getBySubmissionDateRange: jasmine.createSpy('getBySubmissionDateRange').and.returnValue(of([])), getApprovedBySubmissionDateRangeGroupedByDock: jasmine.createSpy('getApprovedBySubmissionDateRangeGroupedByDock').and.returnValue(of([])) };
  const notificationMock: any = { info: jasmine.createSpy('info'), error: jasmine.createSpy('error'), success: jasmine.createSpy('success') };
  const dockingMock: any = { run: jasmine.createSpy('run').and.returnValue(of({})), runBruteforce: jasmine.createSpy('runBruteforce').and.returnValue(of({})) };
  const docksMock: any = { getAll: jasmine.createSpy('getAll').and.returnValue(of([])) };
  const physMock: any = { list: jasmine.createSpy('list').and.returnValue(of([])), getCranesByAssignedDock: jasmine.createSpy('getCranesByAssignedDock').and.returnValue(of([])) };
  const staffMock: any = { getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource').and.returnValue(of([])) };
  const tMock: any = { translate: (k: string) => k };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        OperationPlansGenerateSingleCraneViewModel,
        { provide: VesselVisitNotificationsService, useValue: vvnServiceMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: OperationPlansService, useValue: dockingMock },
        { provide: DocksService, useValue: docksMock },
        { provide: PhysicalResourcesService, useValue: physMock },
        { provide: StaffService, useValue: staffMock },
        { provide: TranslationService, useValue: tMock }
      ]
    });

    vm = TestBed.inject(OperationPlansGenerateSingleCraneViewModel);

    // reset spies
    vvnServiceMock.getBySubmissionDateRange.calls.reset();
    notificationMock.info.calls.reset();
    notificationMock.error.calls.reset();
    notificationMock.success.calls.reset();
    dockingMock.run.calls.reset();
    dockingMock.runBruteforce.calls.reset();
  });

  it('prepareRun returns null and notifies when no date selected', () => {
    vm.selectedDate$.next(null);
    const res = (vm as any).prepareRun();
    expect(res).toBeNull();
    expect(notificationMock.info).toHaveBeenCalled();
  });

  it('isReadyToRun returns true when all filters are set', () => {
    vm.selectedDate$.next('2025-12-30');
    vm.selectedApprovedDock$.next('D1');
    vm.filterDock$.next('D1');
    vm.filterCrane$.next('CR-1');
    vm.filterStaff$.next(['S1']);
    vm.vvnKeys$.next(['5679038']);
    expect(vm.isReadyToRun).toBeTrue();
  });

  it('runScheduling sets lastRunAlgorithm$ to greedy and calls docking.run', async () => {
    vm.selectedDate$.next('2025-12-30');
    vm.selectedApprovedDock$.next('D1');
    vm.filterDock$.next('D1');
    vm.filterCrane$.next('CR-1');
    vm.filterStaff$.next(['S1']);
    vm.vvnKeys$.next(['5679038']);
    // ensure schedule is configured so prepareRun doesn't abort
    vm.schedules$.next({
      '5679038': { vesselIMO: '5679038', requestedArrivalHour: 8, latestDepartureHour: 16, unloadHours: 0, loadHours: 1, configured: true }
    });

    await vm.runScheduling();

    expect(vm.lastRunAlgorithm$.value).toBe('greedy');
    expect(dockingMock.run).toHaveBeenCalled();
  });

  it('runSchedulingBruteforce sets lastRunAlgorithm$ to bruteforce and calls docking.runBruteforce', async () => {
    vm.selectedDate$.next('2025-12-30');
    vm.selectedApprovedDock$.next('D1');
    vm.filterDock$.next('D1');
    vm.filterCrane$.next('CR-1');
    vm.filterStaff$.next(['S1']);
    vm.vvnKeys$.next(['5679038']);
    // ensure schedule is configured so prepareRun doesn't abort
    vm.schedules$.next({
      '5679038': { vesselIMO: '5679038', requestedArrivalHour: 8, latestDepartureHour: 16, unloadHours: 0, loadHours: 1, configured: true }
    });

    await vm.runSchedulingBruteforce();

    expect(vm.lastRunAlgorithm$.value).toBe('bruteforce');
    expect(dockingMock.runBruteforce).toHaveBeenCalled();
  });

});
