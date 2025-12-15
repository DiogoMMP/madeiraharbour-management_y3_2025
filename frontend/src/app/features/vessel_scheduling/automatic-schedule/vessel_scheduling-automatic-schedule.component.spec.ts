import { TestBed, ComponentFixture, waitForAsync } from '@angular/core/testing';
import { of } from 'rxjs';
import { VesselSchedulingAutomaticScheduleComponent } from './vessel_scheduling-automatic-schedule.component';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../data/staff.service';

describe('VesselSchedulingAutomaticScheduleComponent', () => {
  let component: VesselSchedulingAutomaticScheduleComponent;
  let fixture: ComponentFixture<VesselSchedulingAutomaticScheduleComponent>;

  const mockTranslation = { translate: (k: string) => k } as any as TranslationService;
  const mockNotification = jasmine.createSpyObj('NotificationService', ['info', 'error']);

  const mockVvnService = jasmine.createSpyObj('VesselVisitNotificationsService', ['getApprovedBySubmissionDateRangeGroupedByDock', 'getBySubmissionDateRange']);
  const mockDocksService = jasmine.createSpyObj('DocksService', ['getAll']);
  const mockPhysicalResources = jasmine.createSpyObj('PhysicalResourcesService', ['list', 'getCranesByAssignedDock']);
  const mockStaffService = jasmine.createSpyObj('StaffService', ['getStaffAssignedToPhysicalResource']);
  const mockDocking = jasmine.createSpyObj('VesselSchedulingService', ['runMultiCraneAuto']);

  beforeEach(waitForAsync(() => {
    // default mocks
    mockVvnService.getBySubmissionDateRange.and.returnValue(of([{ vesselIMO: '5679038', vesselVisitNotificationId: 'vvn-1' }]));
    mockVvnService.getApprovedBySubmissionDateRangeGroupedByDock.and.returnValue(of([{ dockId: 'D00001', dockName: 'Dock 1' }]));
    mockDocksService.getAll.and.returnValue(of([]));
    mockPhysicalResources.list.and.returnValue(Promise.resolve([{ PhysicalResourceId: 'CR-001', PhysicalResourceType: 'Crane', Description: 'Crane 1' }]));
    mockPhysicalResources.getCranesByAssignedDock.and.returnValue(Promise.resolve([{ PhysicalResourceId: 'CR-001', Description: 'Crane 1' }]));
    mockStaffService.getStaffAssignedToPhysicalResource.and.callFake(() => of([{ staffMemberId: '900000015', staffMemberName: 'Staff A' }]));

    const sampleResp = {
      success: true,
      message: 'Automatic algorithm selection completed. Algorithm: HEURISTICA (Algoritmo Greedy). Vessels analyzed: 1. Scheduled: 1 vessel(s), Unscheduled: 0 vessel(s).',
      selectedAlgorithm: 'HEURISTICA',
      assignments: [
        { craneId: 'CR-001', vesselImo: '5679038', assignedStartHour: 1, assignedEndHour: 1, delayHours: 0 }
      ],
      orderedSchedule: [
        {
          vesselImo: '5679038', unloadHours: 0, loadHours: 1,
          assignedDockId: 'D00001', assignedStaffIds: ['900000015'], assignedCraneIds: ['CR-001'],
          expectedArrivalHour: 1, actualArrivalHour: 1, expectedDepartureHour: 1, actualDepartureHour: 1,
          delayHours: 0, sequenceOrder: 1
        }
      ],
      totalDelayHours: 0,
      craneUsages: [ { craneId: 'CR-001', workedHours: 1, utilizationPercent: 100 } ]
    };

    mockDocking.runMultiCraneAuto.and.returnValue(of(sampleResp));

    TestBed.configureTestingModule({
      imports: [VesselSchedulingAutomaticScheduleComponent],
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
      fixture = TestBed.createComponent(VesselSchedulingAutomaticScheduleComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });
  }));

  it('should create', () => {
    expect(component).toBeDefined();
  });

  it('isReadyToRun should be true when minimal inputs provided', () => {
    component.selectedDate = '2025-12-12';
    component.selectedApprovedDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    expect(component.isReadyToRun).toBeTrue();
  });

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
    component.schedules = {} as any;
    component.run();
    setTimeout(() => {
      expect(mockNotification.info).toHaveBeenCalledWith('VESSEL_SCHEDULING.PLEASE_CONFIGURE');
    }, 0);
  }));

  it('run warns when no dock selected', waitForAsync(() => {
    mockNotification.info.calls.reset();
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

  it('run calls automatic API, populates table and summary and passes GA params', waitForAsync(() => {
    component.selectedDate = '2025-12-12';
    component.filterDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 1, unloadHours: 0, loadHours: 1 } } as any;
    component.populationSize = 30;
    component.maxGenerations = 10;
    component.timeLimitSeconds = 3;

    component.run();

    setTimeout(() => {
      expect(mockDocking.runMultiCraneAuto).toHaveBeenCalled();
      const args = (mockDocking.runMultiCraneAuto as jasmine.Spy).calls.mostRecent().args;
      expect(args[1]).toBe('D00001');
      expect(args[2]).toBe(30);
      expect(args[3]).toBe(10);
      expect(args[4]).toBe(3);

      expect(component.scheduleTable.length).toBeGreaterThan(0);
      expect(component.craneSummary.length).toBeGreaterThan(0);
      expect(component.totalCraneHours).toBeGreaterThanOrEqual(0);

      expect(component.lastRunSummaryTranslated).toBeTruthy();
    }, 0);
  }));

  it('clearOutput clears table, crane summary, totalCraneHours and summary', waitForAsync(() => {
    component.scheduleTable = [{ vesselIMO: 'X', actualArrivalHour: 1, estimatedDepartureHour: 1, unloadHours: 0, loadHours: 1, delay: 0 } as any];
    component.totalDelay = 0;
    component.craneSummary = [{ craneId: 'CR-001', workedHours: 1 }];
    component.totalCraneHours = 1;
    component.lastRunSummaryTranslated = 'some summary';

    component.clearOutput();

    setTimeout(() => {
      expect(component.scheduleTable.length).toBe(0);
      expect(component.totalDelay).toBeNull();
      expect(component.craneSummary.length).toBe(0);
      expect(component.totalCraneHours).toBeNull();
      expect(component.lastRunSummaryTranslated).toBeNull();
    }, 0);
  }));

  it('clearAll resets configuration and removes persisted state', waitForAsync(() => {
    spyOn(localStorage, 'removeItem');
    component.selectedDate = '2025-12-12';
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 1, unloadHours: 0, loadHours: 1 } } as any;
    component.populationSize = 10;
    component.maxGenerations = 5;
    component.timeLimitSeconds = 2;
    component.lastRunSummaryTranslated = 'summary';

    component.clearAll();

    setTimeout(() => {
      expect(component.selectedDate).toBeNull();
      expect(component.vvnKeys.length).toBe(0);
      expect(component.schedules).toEqual({});
      expect(component.populationSize).toBeNull();
      expect(component.maxGenerations).toBeNull();
      expect(component.timeLimitSeconds).toBeNull();
      expect(component.lastRunSummaryTranslated).toBeNull();
      expect(localStorage.removeItem).toHaveBeenCalled();
    }, 0);
  }));
});

