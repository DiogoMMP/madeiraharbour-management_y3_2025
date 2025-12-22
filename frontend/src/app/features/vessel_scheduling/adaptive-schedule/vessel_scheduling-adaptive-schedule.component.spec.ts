import { TestBed, ComponentFixture, waitForAsync } from '@angular/core/testing';
import { of } from 'rxjs';

import { VesselSchedulingAdaptiveScheduleComponent } from './vessel_scheduling-adaptive-schedule.component';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../data/staff.service';

describe('VesselSchedulingAdaptiveScheduleComponent', () => {
  let component: VesselSchedulingAdaptiveScheduleComponent;
  let fixture: ComponentFixture<VesselSchedulingAdaptiveScheduleComponent>;

  const mockTranslation = { translate: (k: string) => k } as any as TranslationService;
  const mockNotification = jasmine.createSpyObj('NotificationService', ['info', 'error']);

  const mockVvnService = jasmine.createSpyObj('VesselVisitNotificationsService', ['getApprovedBySubmissionDateRangeGroupedByDock', 'getBySubmissionDateRange']);
  const mockDocksService = jasmine.createSpyObj('DocksService', ['getAll']);
  const mockPhysicalResources = jasmine.createSpyObj('PhysicalResourcesService', ['list', 'getCranesByAssignedDock']);
  const mockStaffService = jasmine.createSpyObj('StaffService', ['getStaffAssignedToPhysicalResource']);
  const mockDocking = jasmine.createSpyObj('VesselSchedulingService', ['runMultiCraneGenetic']);

  beforeEach(waitForAsync(() => {
    mockVvnService.getBySubmissionDateRange.and.returnValue(of([{ vesselIMO: '5679038', vesselVisitNotificationId: 'vvn-1' }]));
    mockVvnService.getApprovedBySubmissionDateRangeGroupedByDock.and.returnValue(of([{ dockId: 'D00001', dockName: 'Dock 1' }]));
    mockPhysicalResources.list.and.returnValue(Promise.resolve([{ PhysicalResourceId: 'CR-001', PhysicalResourceType: 'Crane', Description: 'Crane 1' }]));
    mockPhysicalResources.getCranesByAssignedDock.and.returnValue(Promise.resolve([{ PhysicalResourceId: 'CR-001', Description: 'Crane 1' }]));
    mockStaffService.getStaffAssignedToPhysicalResource.and.callFake(() => of([{ staffMemberId: '900000015', staffMemberName: 'Staff A' }]));

    const sampleResp = {
      success: true,
      assignments: [ { craneId: 'CR-001', vesselImo: '5679038', assignedStartHour: 1, assignedEndHour: 3 } ],
      orderedSchedule: [ { vesselImo: '5679038', unloadHours: 1, loadHours: 1, assignedDockId: 'D00001', assignedStaffIds: ['900000015'], assignedCraneIds: ['CR-001'], expectedArrivalHour: 1, actualArrivalHour: 1, expectedDepartureHour: 3, actualDepartureHour: 3, delayHours: 0, sequenceOrder: 1 } ],
      totalDelayHours: 0,
      craneUsages: [ { craneId: 'CR-001', workedHours: 2, utilizationPercent: 100 } ]
    };

    mockDocking.runMultiCraneGenetic.and.returnValue(of(sampleResp));

    TestBed.configureTestingModule({
      imports: [VesselSchedulingAdaptiveScheduleComponent],
      providers: [
        { provide: TranslationService, useValue: mockTranslation },
        { provide: NotificationService, useValue: mockNotification },
        { provide: VesselVisitNotificationsService, useValue: mockVvnService },
        { provide: VesselSchedulingService, useValue: mockDocking },
        { provide: DocksService, useValue: mockDocksService },
        { provide: PhysicalResourcesService, useValue: mockPhysicalResources },
        { provide: StaffService, useValue: mockStaffService }
      ]
    }).compileComponents().then(() => {
      fixture = TestBed.createComponent(VesselSchedulingAdaptiveScheduleComponent);
      component = fixture.componentInstance;
    });
  }));

  it('should create', () => {
    expect(component).toBeDefined();
  });

  it('onDateChange loads VVNs and approved docks', waitForAsync(() => {
    component.onDateChange('2025-12-12');
    setTimeout(() => {
      expect(component.selectedDate).toBe('2025-12-12');
      expect(component.vvnKeys.length).toBeGreaterThan(0);
      expect(component.approvedDocksOptions.length).toBeGreaterThan(0);
    }, 50);
  }));

  it('loadStaffForCrane fetches staff and auto-selects if single', waitForAsync(() => {
    spyOn(localStorage, 'setItem');
    component.filterCranes = ['CR-001'];
    component.loadStaffForCrane('CR-001').then(() => {
      expect(component.staffOptionsByCrane['CR-001'].length).toBe(1);
      expect(component.filterStaffByCrane['CR-001']).toBeDefined();
      expect(localStorage.setItem).toHaveBeenCalled();
    });
  }));

  it('run calls genetic API and populates table and summary and passes GA params', waitForAsync(() => {
    // prepare state
    component.selectedDate = '2025-12-12';
    component.filterDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 3, unloadHours: 1, loadHours: 1 } } as any;

    component.populationSize = 50;
    component.maxGenerations = 20;
    component.timeLimitSeconds = 5;

    component.run().then(() => {
      expect(mockDocking.runMultiCraneGenetic).toHaveBeenCalled();
      const callArgs = (mockDocking.runMultiCraneGenetic as jasmine.Spy).calls.mostRecent().args;
      // args: payload, effectiveDock, populationSize, maxGenerations, timeLimitSeconds
      expect(callArgs[1]).toBe('D00001');
      expect(callArgs[2]).toBe(50);
      expect(callArgs[3]).toBe(20);
      expect(callArgs[4]).toBe(5);

      expect(component.scheduleTable.length).toBeGreaterThan(0);
      expect(component.craneSummary.length).toBeGreaterThan(0);
      expect(component.totalCraneHours).toBeGreaterThanOrEqual(0);
    });
  }));

  it('run warns when no date is selected', waitForAsync(() => {
    mockNotification.info.calls.reset();
    component.selectedDate = null;
    component.vvnKeys = ['5679038'];
    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.SELECT_DATE');
    }, 0);
  }));

  it('run warns when no vessels are configured', waitForAsync(() => {
    mockNotification.info.calls.reset();
    component.selectedDate = '2025-12-12';
    component.vvnKeys = [];
    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.NO_VESSELS_CONFIGURED');
    }, 0);
  }));

  it('run warns when schedules are incomplete', waitForAsync(() => {
    mockNotification.info.calls.reset();
    component.selectedDate = '2025-12-12';
    component.vvnKeys = ['V1'];
    component.schedules = {}; // nothing configured
    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.PLEASE_CONFIGURE');
    }, 0);
  }));

  it('run warns when no dock selected', waitForAsync(() => {
    mockNotification.info.calls.reset();
    // prepare minimal configured state
    component.selectedDate = '2025-12-12';
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 2, unloadHours: 1, loadHours: 1 } } as any;
    component.filterDock = null;
    component.selectedApprovedDock = null;
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;

    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.SELECT_DOCK');
    }, 0);
  }));

  it('run warns when no cranes selected', waitForAsync(() => {
    mockNotification.info.calls.reset();
    component.selectedDate = '2025-12-12';
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 2, unloadHours: 1, loadHours: 1 } } as any;
    component.filterDock = 'D00001';
    component.filterCranes = [];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;

    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.SELECT_AT_LEAST_ONE_CRANE');
    }, 0);
  }));

  it('run warns when no staff selected', waitForAsync(() => {
    mockNotification.info.calls.reset();
    component.selectedDate = '2025-12-12';
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 2, unloadHours: 1, loadHours: 1 } } as any;
    component.filterDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = {} as any;

    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.SELECT_STAFF');
    }, 0);
  }));

  it('clearAll resets genetic params and removes persisted state', waitForAsync(() => {
    spyOn(localStorage, 'removeItem');
    component.populationSize = 10; component.maxGenerations = 5; component.timeLimitSeconds = 2;
    component.clearAll();
    setTimeout(() => {
      expect(component.populationSize).toBeNull();
      expect(component.maxGenerations).toBeNull();
      expect(component.timeLimitSeconds).toBeNull();
      expect(localStorage.removeItem).toHaveBeenCalled();
    }, 0);
  }));

  it('clearOutput clears crane summary and totalCraneHours', waitForAsync(() => {
    component.craneSummary = [{ craneId: 'CR-001', workedHours: 5 }];
    component.totalCraneHours = 5;
    component.clearOutput();
    setTimeout(() => {
      expect(component.craneSummary.length).toBe(0);
      expect(component.totalCraneHours).toBeNull();
    }, 0);
  }));

  it('run calls genetic with undefined GA params when not set', waitForAsync(() => {
    // prepare minimal valid state
    component.selectedDate = '2025-12-12';
    component.filterDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 3, unloadHours: 1, loadHours: 1 } } as any;

    // ensure GA params are null
    component.populationSize = null;
    component.maxGenerations = null;
    component.timeLimitSeconds = null;

    component.run().then(() => {
      expect(mockDocking.runMultiCraneGenetic).toHaveBeenCalled();
      const callArgs = (mockDocking.runMultiCraneGenetic as jasmine.Spy).calls.mostRecent().args;
      expect(callArgs[2]).toBeUndefined();
      expect(callArgs[3]).toBeUndefined();
      expect(callArgs[4]).toBeUndefined();
    });
  }));

});
