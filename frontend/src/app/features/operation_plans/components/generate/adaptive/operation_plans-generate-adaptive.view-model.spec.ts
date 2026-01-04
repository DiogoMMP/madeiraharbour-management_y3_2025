import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { OperationPlansGenerateAdaptiveViewModel } from './operation_plans-generate-adaptive.view-model';
import { VesselVisitNotificationsService } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../../services/notification/notification.service';
import { OperationPlansService } from '../../../services/operation_plans.service';
import { DocksService } from '../../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../../services/staff/staff.service';
import { TranslationService } from '../../../../../services/translation/translation.service';

describe('OperationPlansGenerateAdaptiveViewModel', () => {
  let vm: OperationPlansGenerateAdaptiveViewModel;

  const vvnMock: any = { getBySubmissionDateRange: jasmine.createSpy('getBySubmissionDateRange').and.returnValue(of([])), getApprovedBySubmissionDateRangeGroupedByDock: jasmine.createSpy('getApprovedBySubmissionDateRangeGroupedByDock').and.returnValue(of([])) };
  const notificationMock: any = { info: jasmine.createSpy('info'), error: jasmine.createSpy('error'), success: jasmine.createSpy('success') };
  const dockingMock: any = { runMultiCraneGenetic: jasmine.createSpy('runMultiCraneGenetic').and.returnValue(of({})) };
  const docksMock: any = { getAll: jasmine.createSpy('getAll').and.returnValue(of([])) };
  const physMock: any = { list: jasmine.createSpy('list').and.returnValue(of([])), getCranesByAssignedDock: jasmine.createSpy('getCranesByAssignedDock').and.returnValue(of([])) };
  const staffMock: any = { getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource').and.returnValue(of([])) };
  const tMock: any = { translate: (k: string) => k };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        OperationPlansGenerateAdaptiveViewModel,
        { provide: VesselVisitNotificationsService, useValue: vvnMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: OperationPlansService, useValue: dockingMock },
        { provide: DocksService, useValue: docksMock },
        { provide: PhysicalResourcesService, useValue: physMock },
        { provide: StaffService, useValue: staffMock },
        { provide: TranslationService, useValue: tMock }
      ]
    });

    vm = TestBed.inject(OperationPlansGenerateAdaptiveViewModel);

    // reset spies
    vvnMock.getBySubmissionDateRange.calls.reset();
    notificationMock.info.calls.reset();
    notificationMock.error.calls.reset();
    notificationMock.success.calls.reset();
    dockingMock.runMultiCraneGenetic.calls.reset();
  });

  it('should notify when running without date', async () => {
    vm.selectedDate$.next(null);
    await vm.runAdaptive();
    expect(notificationMock.info).toHaveBeenCalled();
  });

  it('runAdaptive sets lastRunAlgorithm to genetic and calls docking, populates table on success', async () => {
    // prepare state
    vm.selectedDate$.next('2025-12-30');
    vm.selectedApprovedDock$.next('D1');
    vm.filterDock$.next('D1');
    vm.filterCranes$.next(['CR-1']);
    vm.filterStaffByCrane$.next({ 'CR-1': ['S1'] });
    vm.vvnKeys$.next(['5679038']);
    vm.schedules$.next({ '5679038': { vesselIMO: '5679038', requestedArrivalHour: 8, latestDepartureHour: 16, unloadHours: 0, loadHours: 1, configured: true } });

    const fakeResp = {
      orderedSchedule: [
        {
          vesselImo: '5679038',
          expectedArrivalHour: 8,
          expectedDepartureHour: 16,
          unloadHours: 0,
          loadHours: 1,
          sequenceOrder: 1
        }
      ],
      totalDelay: 0,
      craneUsages: []
    };
    dockingMock.runMultiCraneGenetic.and.returnValue(of(fakeResp));

    await vm.runAdaptive();

    expect(vm.lastRunAlgorithm$.value).toBe('genetic');
    expect(dockingMock.runMultiCraneGenetic).toHaveBeenCalled();
    const table = vm.scheduleTable$.value;
    expect(Array.isArray(table)).toBeTrue();
    expect(table.length).toBeGreaterThanOrEqual(1);
  });

});

