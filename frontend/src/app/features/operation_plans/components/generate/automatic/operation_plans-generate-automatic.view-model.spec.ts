import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { OperationPlansGenerateAutomaticViewModel } from './operation_plans-generate-automatic.view-model';
import { VesselVisitNotificationsService } from '../../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../../../services/notification/notification.service';
import { OperationPlansService } from '../../../services/operation_plans.service';
import { DocksService } from '../../../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../../services/staff/staff.service';
import { TranslationService } from '../../../../../services/translation/translation.service';

describe('OperationPlansGenerateAutomaticViewModel', () => {
  let vm: OperationPlansGenerateAutomaticViewModel;

  const vvnMock: any = { getBySubmissionDateRange: jasmine.createSpy('getBySubmissionDateRange').and.returnValue(of([])), getApprovedBySubmissionDateRangeGroupedByDock: jasmine.createSpy('getApprovedBySubmissionDateRangeGroupedByDock').and.returnValue(of([])) };
  const notificationMock: any = { info: jasmine.createSpy('info'), error: jasmine.createSpy('error'), success: jasmine.createSpy('success') };
  const dockingMock: any = { runMultiCraneAuto: jasmine.createSpy('runMultiCraneAuto').and.returnValue(of({})) };
  const docksMock: any = { getAll: jasmine.createSpy('getAll').and.returnValue(of([])) };
  const physMock: any = { list: jasmine.createSpy('list').and.returnValue(of([])), getCranesByAssignedDock: jasmine.createSpy('getCranesByAssignedDock').and.returnValue(of([])) };
  const staffMock: any = { getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource').and.returnValue(of([])) };
  const tMock: any = { translate: (k: string) => k };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        OperationPlansGenerateAutomaticViewModel,
        { provide: VesselVisitNotificationsService, useValue: vvnMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: OperationPlansService, useValue: dockingMock },
        { provide: DocksService, useValue: docksMock },
        { provide: PhysicalResourcesService, useValue: physMock },
        { provide: StaffService, useValue: staffMock },
        { provide: TranslationService, useValue: tMock }
      ]
    });

    vm = TestBed.inject(OperationPlansGenerateAutomaticViewModel);
    vvnMock.getBySubmissionDateRange.calls.reset();
    notificationMock.info.calls.reset();
    dockingMock.runMultiCraneAuto.calls.reset();
  });

  it('should notify when running without date', async () => {
    vm.selectedDate$.next(null);
    await vm.runAutomatic();
    expect(notificationMock.info).toHaveBeenCalled();
  });

  it('runAutomatic maps algorithm and calls docking', async () => {
    vm.selectedDate$.next('2025-12-30');
    vm.selectedApprovedDock$.next('D1');
    vm.filterDock$.next('D1');
    vm.filterCranes$.next(['CR-1']);
    vm.filterStaffByCrane$.next({ 'CR-1': ['S1'] });
    vm.vvnKeys$.next(['5679038']);
    vm.schedules$.next({ '5679038': { vesselIMO: '5679038', requestedArrivalHour: 8, latestDepartureHour: 16, unloadHours: 0, loadHours: 1, configured: true } });

    const fakeResp = {
      message: 'Selection complete. Algorithm: EVOLUTIVA. ',
      selectedAlgorithm: 'EVOLUTIVA',
      orderedSchedule: [{ vesselImo: '5679038' }]
    };
    dockingMock.runMultiCraneAuto.and.returnValue(of(fakeResp));

    await vm.runAutomatic();

    expect(vm.lastRunAlgorithmKey$.value).toBe('EVOLUTIVA');
    expect((vm as any).lastRunAlgorithm$?.value).toBe('genetic');
    expect(dockingMock.runMultiCraneAuto).toHaveBeenCalled();
    expect((vm.scheduleTable$.value || []).length).toBeGreaterThanOrEqual(1);
  });

});

