import { TestBed, ComponentFixture, waitForAsync } from '@angular/core/testing';
import { of } from 'rxjs';

import { VesselSchedulingMultiCraneComponent } from './vessel_scheduling-multi-crane.component';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../data/staff.service';

describe('VesselSchedulingMultiCraneComponent', () => {
  let component: VesselSchedulingMultiCraneComponent;
  let fixture: ComponentFixture<VesselSchedulingMultiCraneComponent>;

  // Mocks
  const mockTranslation = { translate: (k: string) => k } as any as TranslationService;
  const mockNotification = jasmine.createSpyObj('NotificationService', ['info', 'error']);

  const mockVvnService = jasmine.createSpyObj('VesselVisitNotificationsService', ['getApprovedBySubmissionDateRangeGroupedByDock', 'getBySubmissionDateRange']);
  const mockDockService = jasmine.createSpyObj('DocksService', ['getAll']);
  const mockPhysicalResources = jasmine.createSpyObj('PhysicalResourcesService', ['list', 'getCranesByAssignedDock']);
  const mockStaffService = jasmine.createSpyObj('StaffService', ['getStaffAssignedToPhysicalResource']);
  const mockVesselScheduling = jasmine.createSpyObj('VesselSchedulingService', ['runMultiCraneBruteforce', 'runMultiCraneGreedy']);

  beforeEach(waitForAsync(() => {
    // Default mock behaviours
    mockDockService.getAll.and.returnValue(of([]));
    mockPhysicalResources.list.and.returnValue(Promise.resolve([{ PhysicalResourceId: 'CR-001', PhysicalResourceType: 'Crane', Description: 'Crane 1' }]));
    mockPhysicalResources.getCranesByAssignedDock.and.returnValue(Promise.resolve([{ PhysicalResourceId: 'CR-001', Description: 'Crane 1' }]));
    mockVvnService.getBySubmissionDateRange.and.returnValue(of([{ vesselIMO: '5679038', vesselVisitNotificationId: 'vvn-1' }]));
    mockVvnService.getApprovedBySubmissionDateRangeGroupedByDock.and.returnValue(of([{ dockId: 'D00001', dockName: 'Dock 1' }]));
    // Parameter name intentionally unused; return a stable observable of staff options for tests
    mockStaffService.getStaffAssignedToPhysicalResource.and.callFake(() => of([{ staffMemberId: '900000015', staffMemberName: 'Staff A' }, { staffMemberId: '300000022', staffMemberName: 'Staff B' }]));

    // Sample response for scheduling
    const sampleResp = {
      success: true,
      assignments: [
        { craneId: 'CR-001', vesselImo: '5679038', assignedStartHour: 1, assignedEndHour: 3, unloadStartHour: 1, unloadEndHour: 2, loadStartHour: 2, loadEndHour: 3 }
      ],
      orderedSchedule: [
        { vesselImo: '5679038', unloadHours: 1, loadHours: 1, assignedDockId: 'D00001', assignedStaffIds: ['900000015'], assignedCraneIds: ['CR-001'], expectedArrivalHour: 1, actualArrivalHour: 1, expectedDepartureHour: 3, actualDepartureHour: 3, delayHours: 0, sequenceOrder: 1 }
      ],
      totalDelayHours: 0,
      craneUsages: [ { craneId: 'CR-001', workedHours: 2, utilizationPercent: 100, timeline: ['[5679038 das H1 as H3]'] } ]
    };
    mockVesselScheduling.runMultiCraneBruteforce.and.returnValue(of(sampleResp));
    mockVesselScheduling.runMultiCraneGreedy.and.returnValue(of(sampleResp));

    TestBed.configureTestingModule({
      // The component is standalone; import it rather than declaring it
      imports: [VesselSchedulingMultiCraneComponent],
      providers: [
        { provide: TranslationService, useValue: mockTranslation },
        { provide: NotificationService, useValue: mockNotification },
        { provide: VesselVisitNotificationsService, useValue: mockVvnService },
        { provide: VesselSchedulingService, useValue: mockVesselScheduling },
        { provide: DocksService, useValue: mockDockService },
        { provide: PhysicalResourcesService, useValue: mockPhysicalResources },
        { provide: StaffService, useValue: mockStaffService }
      ]
    }).compileComponents().then(() => {
      fixture = TestBed.createComponent(VesselSchedulingMultiCraneComponent);
      component = fixture.componentInstance;
    });
  }));

  it('should create', () => {
    expect(component).toBeDefined();
  });

  it('onDateChange should set selectedDate and fetch VVNs and approved docks', waitForAsync(() => {
    component.onDateChange('2025-12-12');
    // allow async subscriptions to run
    setTimeout(() => {
      expect(component.selectedDate).toBe('2025-12-12');
      expect(component.vvnKeys.length).toBeGreaterThan(0);
      expect(component.approvedDocksOptions.length).toBeGreaterThan(0);
    }, 50);
  }));

  it('toggleCrane should add crane and load staff, auto-select if single option', waitForAsync(() => {
    // Arrange: make staffService return a single staff for this test
    mockStaffService.getStaffAssignedToPhysicalResource.and.returnValue(of([{ staffMemberId: 'S1', staffMemberName: 'Only' }]));
    spyOn(localStorage, 'setItem');

    // Act
    component.toggleCrane('CR-TEST');

    setTimeout(() => {
      expect(component.filterCranes).toContain('CR-TEST');
      expect(component.staffOptionsByCrane['CR-TEST'].length).toBe(1);
      // Because single staff, it should have been auto-selected
      expect(Array.isArray(component.filterStaffByCrane['CR-TEST'])).toBeTrue();
      expect(component.filterStaffByCrane['CR-TEST'][0]).toBe('S1');
      expect(localStorage.setItem).toHaveBeenCalled();
    }, 50);
  }));

  it('getSelectedStaffUnion should return deduplicated list', () => {
    component.filterStaffByCrane = { 'C1': ['A', 'B'], 'C2': ['B', 'C'] } as any;
    const u = (component as any).getSelectedStaffUnion();
    expect(u.sort()).toEqual(['A', 'B', 'C'].sort());
  });

  it('isReadyToRun should be true when minimal inputs provided', () => {
    component.selectedDate = '2025-12-12';
    component.selectedApprovedDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    expect(component.isReadyToRun).toBeTrue();
  });

  it('run should call bruteforce by default and populate table and crane summary', waitForAsync(() => {
    // Prepare minimal valid state
    component.selectedDate = '2025-12-12';
    component.filterDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 3, unloadHours: 1, loadHours: 1 } } as any;

    component.run();

    setTimeout(() => {
      expect(mockVesselScheduling.runMultiCraneBruteforce).toHaveBeenCalled();
      expect(component.scheduleTable.length).toBeGreaterThan(0);
      expect(component.craneSummary.length).toBeGreaterThan(0);
      expect(component.totalCraneHours).toBeGreaterThanOrEqual(0);
    }, 50);
  }));

  it('run should call greedy when requested', waitForAsync(() => {
    // Prepare minimal valid state
    component.selectedDate = '2025-12-12';
    component.filterDock = 'D00001';
    component.filterCranes = ['CR-001'];
    component.filterStaffByCrane = { 'CR-001': ['900000015'] } as any;
    component.vvnKeys = ['5679038'];
    component.schedules = { '5679038': { vesselIMO: '5679038', requestedArrivalHour: 1, latestDepartureHour: 3, unloadHours: 1, loadHours: 1 } } as any;

    component.run('greedy');

    setTimeout(() => {
      expect(mockVesselScheduling.runMultiCraneGreedy).toHaveBeenCalled();
      expect(component.scheduleTable.length).toBeGreaterThan(0);
    }, 50);
  }));

});
