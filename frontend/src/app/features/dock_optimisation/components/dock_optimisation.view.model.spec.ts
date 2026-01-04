import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DockOptimisationViewModel } from './dock_optimisation.view-model';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../services/staff/staff.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { DockOptimisationService } from '../services/dock_optimisation.service';
import { of, throwError } from 'rxjs';

describe('DockOptimisationViewModel', () => {
  let viewModel: DockOptimisationViewModel;
  let vvnService: jasmine.SpyObj<VesselVisitNotificationsService>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let dockingService: jasmine.SpyObj<DockOptimisationService>;
  let docksService: jasmine.SpyObj<DocksService>;
  let physicalResourcesService: jasmine.SpyObj<PhysicalResourcesService>;
  let staffService: jasmine.SpyObj<StaffService>;
  let translationService: jasmine.SpyObj<TranslationService>;

  beforeEach(() => {
    // Create spies for all services
    const vvnServiceSpy = jasmine.createSpyObj('VesselVisitNotificationsService', [
      'getBySubmissionDateRange',
      'getApprovedBySubmissionDateRangeGroupedByDock'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'info',
      'success',
      'error'
    ]);
    const dockingServiceSpy = jasmine.createSpyObj('DockOptimisationService', [
      'runRebalance',
      'confirmRebalance'
    ]);
    const docksServiceSpy = jasmine.createSpyObj('DocksService', ['getAll']);
    const physicalResourcesServiceSpy = jasmine.createSpyObj('PhysicalResourcesService', [
      'list',
      'getCranesByAssignedDock'
    ]);
    const staffServiceSpy = jasmine.createSpyObj('StaffService', [
      'getStaffAssignedToPhysicalResource'
    ]);
    const translationServiceSpy = jasmine.createSpyObj('TranslationService', ['translate']);

    // Setup default return values
    translationServiceSpy.translate.and.returnValue('Translated Text');
    docksServiceSpy.getAll.and.returnValue(of([]));
    physicalResourcesServiceSpy.list.and.returnValue(Promise.resolve([]));

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        DockOptimisationViewModel,
        { provide: VesselVisitNotificationsService, useValue: vvnServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: DockOptimisationService, useValue: dockingServiceSpy },
        { provide: DocksService, useValue: docksServiceSpy },
        { provide: PhysicalResourcesService, useValue: physicalResourcesServiceSpy },
        { provide: StaffService, useValue: staffServiceSpy },
        { provide: TranslationService, useValue: translationServiceSpy }
      ]
    });

    viewModel = TestBed.inject(DockOptimisationViewModel);
    vvnService = TestBed.inject(VesselVisitNotificationsService) as jasmine.SpyObj<VesselVisitNotificationsService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    dockingService = TestBed.inject(DockOptimisationService) as jasmine.SpyObj<DockOptimisationService>;
    docksService = TestBed.inject(DocksService) as jasmine.SpyObj<DocksService>;
    physicalResourcesService = TestBed.inject(PhysicalResourcesService) as jasmine.SpyObj<PhysicalResourcesService>;
    staffService = TestBed.inject(StaffService) as jasmine.SpyObj<StaffService>;
    translationService = TestBed.inject(TranslationService) as jasmine.SpyObj<TranslationService>;
  });

  afterEach(() => {
    // Clear localStorage after each test
    localStorage.clear();
  });

  it('should be created', () => {
    expect(viewModel).toBeTruthy();
  });

  describe('Initialization', () => {
    it('should initialize with default values', () => {
      expect(viewModel.selectedDate$.value).toBeNull();
      expect(viewModel.schedules$.value).toEqual({});
      expect(viewModel.vvnKeys$.value).toEqual([]);
      expect(viewModel.hasRunRebalance$.value).toBe(false);
      expect(viewModel.inProgress$.value).toBe(false);
    });

    it('should call initialize and load saved state', () => {
      spyOn<any>(viewModel, 'loadStoredOutput');
      spyOn<any>(viewModel, 'loadFormState');
      spyOn<any>(viewModel, 'refreshDocks');
      spyOn<any>(viewModel, 'refreshCranes');

      viewModel.initialize();

      expect((viewModel as any).loadStoredOutput).toHaveBeenCalled();
      expect((viewModel as any).loadFormState).toHaveBeenCalled();
      expect((viewModel as any).refreshDocks).toHaveBeenCalled();
      expect((viewModel as any).refreshCranes).toHaveBeenCalled();
    });
  });

  describe('Date Selection and VVN Fetching', () => {
    it('should set date and trigger fetch operations', () => {
      spyOn<any>(viewModel, 'fetchApprovedDocksForDate').and.returnValue(Promise.resolve());
      spyOn(viewModel, 'fetchVvnsForDate');

      viewModel.setDate('2025-12-19');

      expect(viewModel.selectedDate$.value).toBe('2025-12-19');
      expect(viewModel.fetchVvnsForDate).toHaveBeenCalled();
      expect((viewModel as any).fetchApprovedDocksForDate).toHaveBeenCalled();
    });

    it('should show info notification if date not selected when fetching VVNs', async () => {
      viewModel.selectedDate$.next(null);

      await viewModel.fetchVvnsForDate();

      expect(notificationService.info).toHaveBeenCalled();
    });

    it('should fetch VVNs for selected date', async () => {
      const mockVvns = [
        {
          vesselIMO: '123456',
          vesselVisitNotificationId: 'VVN001',
          cargoManifest: {
            loading: [{ containerId: 'C1' }],
            unloading: [{ containerId: 'C2' }],
            containers: []
          }
        },
        {
          vesselIMO: '789012',
          vesselVisitNotificationId: 'VVN002',
          cargoManifest: {
            loading: [],
            unloading: [{ containerId: 'C3' }],
            containers: []
          }
        }
      ] as any;

      viewModel.selectedDate$.next('2025-12-19');
      vvnService.getBySubmissionDateRange.and.returnValue(of(mockVvns));

      await viewModel.fetchVvnsForDate();

      expect(vvnService.getBySubmissionDateRange).toHaveBeenCalledWith('19/12/2025', '19/12/2025');
      expect(viewModel.vvnList$.value).toEqual(mockVvns);
      expect(viewModel.vvnKeys$.value.length).toBe(2);
      expect(viewModel.schedules$.value['123456']).toBeDefined();
      expect(viewModel.schedules$.value['123456'].allowsLoad).toBe(true);
      expect(viewModel.schedules$.value['123456'].allowsUnload).toBe(true);
    });

    it('should handle error when fetching VVNs', async () => {
      viewModel.selectedDate$.next('2025-12-19');
      vvnService.getBySubmissionDateRange.and.returnValue(throwError(() => new Error('Network error')));

      await viewModel.fetchVvnsForDate();

      expect(viewModel.vvnLoaded$.value).toBe(true);
    });
  });

  describe('Dock Selection', () => {
    it('should fetch approved docks for date', async () => {
      const mockDocks = [
        { dockId: 'D001', dockName: 'Dock 1' },
        { dockId: 'D002', dockName: 'Dock 2' }
      ];

      vvnService.getApprovedBySubmissionDateRangeGroupedByDock.and.returnValue(of(mockDocks));
      spyOn(viewModel, 'updateCranesForSelectedDocks').and.returnValue(Promise.resolve());

      await viewModel.fetchApprovedDocksForDate('19/12/2025');

      expect(viewModel.approvedDocksOptions$.value.length).toBe(2);
      expect(viewModel.selectedDocks$.value).toEqual(['D001', 'D002']);
      expect(viewModel.updateCranesForSelectedDocks).toHaveBeenCalled();
    });

    it('should check if dock is selected', () => {
      viewModel.selectedDocks$.next(['D001', 'D002']);

      expect(viewModel.isDockSelected('D001')).toBe(true);
      expect(viewModel.isDockSelected('D003')).toBe(false);
    });

    it('should update cranes for selected docks', async () => {
      const mockCranes = [
        { PhysicalResourceId: 'C001', Description: 'Crane 1' },
        { PhysicalResourceId: 'C002', Description: 'Crane 2' }
      ];

      viewModel.selectedDocks$.next(['D001']);
      physicalResourcesService.getCranesByAssignedDock.and.returnValue(Promise.resolve(mockCranes));

      await viewModel.updateCranesForSelectedDocks();

      expect(physicalResourcesService.getCranesByAssignedDock).toHaveBeenCalledWith('D001');
      expect(viewModel.dockCranesOptions$.value.length).toBe(2);
      expect(viewModel.craneOptionsByDock$.value['D001']).toBeDefined();
    });
  });

  describe('Crane Selection', () => {
    it('should toggle crane selection on', () => {
      staffService.getStaffAssignedToPhysicalResource.and.returnValue(of([]));

      viewModel.toggleCrane('C001', true);

      expect(viewModel.filterCranes$.value).toContain('C001');
      expect(staffService.getStaffAssignedToPhysicalResource).toHaveBeenCalledWith('C001');
    });

    it('should toggle crane selection off', () => {
      viewModel.filterCranes$.next(['C001', 'C002']);
      viewModel.staffOptionsByCrane$.next({ 'C001': [], 'C002': [] });

      viewModel.toggleCrane('C001', false);

      expect(viewModel.filterCranes$.value).not.toContain('C001');
      expect(viewModel.staffOptionsByCrane$.value['C001']).toBeUndefined();
    });

    it('should check if crane is selected', () => {
      viewModel.filterCranes$.next(['C001', 'C002']);

      expect(viewModel.isCraneSelected('C001')).toBe(true);
      expect(viewModel.isCraneSelected('C003')).toBe(false);
    });
  });

  describe('Staff Selection', () => {
    it('should load staff for crane', async () => {
      const mockStaff = [
        { staffMemberId: 'S001', staffMemberName: 'John Doe' },
        { staffMemberId: 'S002', staffMemberName: 'Jane Smith' }
      ];

      staffService.getStaffAssignedToPhysicalResource.and.returnValue(of(mockStaff));

      await viewModel.loadStaffForCrane('C001');

      expect(staffService.getStaffAssignedToPhysicalResource).toHaveBeenCalledWith('C001');
      expect(viewModel.staffOptionsByCrane$.value['C001'].length).toBe(2);
    });

    it('should auto-select staff if only one available', async () => {
      const mockStaff = [{ staffMemberId: 'S001', staffMemberName: 'John Doe' }];

      staffService.getStaffAssignedToPhysicalResource.and.returnValue(of(mockStaff));
      viewModel.filterStaffByCrane$.next({ 'C001': [] });

      await viewModel.loadStaffForCrane('C001');

      expect(viewModel.filterStaffByCrane$.value['C001']).toEqual(['S001']);
    });

    it('should toggle staff selection', () => {
      viewModel.filterStaffByCrane$.next({ 'C001': ['S001'] });

      viewModel.toggleStaff('C001', 'S002', true);

      expect(viewModel.filterStaffByCrane$.value['C001']).toContain('S002');

      viewModel.toggleStaff('C001', 'S001', false);

      expect(viewModel.filterStaffByCrane$.value['C001']).not.toContain('S001');
    });

    it('should check if staff is selected', () => {
      viewModel.filterStaffByCrane$.next({ 'C001': ['S001', 'S002'] });

      expect(viewModel.isStaffSelected('C001', 'S001')).toBe(true);
      expect(viewModel.isStaffSelected('C001', 'S003')).toBe(false);
    });
  });

  describe('Schedule Configuration Modal', () => {
    it('should open config modal for existing schedule', () => {
      viewModel.schedules$.next({
        'IMO123': {
          vesselIMO: 'IMO123',
          requestedArrivalHour: 1,
          latestDepartureHour: 5,
          allowsLoad: true,
          allowsUnload: false
        }
      });

      viewModel.openConfigModal('IMO123');

      expect(viewModel.showConfigModalFor$.value).toBe('IMO123');
      expect(viewModel.modalAllowsLoad$.value).toBe(true);
      expect(viewModel.modalAllowsUnload$.value).toBe(false);
      expect(viewModel.editedSchedule$.value.unloadHours).toBe(0);
    });

    it('should open config modal for new schedule', () => {
      viewModel.openConfigModal('new-123');

      expect(viewModel.showConfigModalFor$.value).toBe('new-123');
      expect(viewModel.modalAllowsLoad$.value).toBe(true);
      expect(viewModel.modalAllowsUnload$.value).toBe(true);
    });

    it('should close config modal', () => {
      viewModel.showConfigModalFor$.next('IMO123');
      viewModel.editedSchedule$.next({ vesselIMO: 'IMO123' });

      viewModel.closeConfigModal();

      expect(viewModel.showConfigModalFor$.value).toBeNull();
      expect(viewModel.editedSchedule$.value).toEqual({});
    });

    it('should save schedule config with valid data', () => {
      // Prepare modal to edit an existing IMO (not a new entry)
      viewModel.showConfigModalFor$.next('IMO123');
      viewModel.editedSchedule$.next({
        vesselIMO: 'IMO123',
        requestedArrivalHour: 2,
        latestDepartureHour: 6,
        unloadHours: 1,
        loadHours: 2
      });

      // Ensure the VVN keys already include the IMO we're editing (existing schedule)
      viewModel.vvnKeys$.next(['IMO123', 'IMO456']);

      // Ensure modal allows load/unload so validations pass
      viewModel.modalAllowsLoad$.next(true);
      viewModel.modalAllowsUnload$.next(true);

      viewModel.saveScheduleConfig();

      expect(viewModel.schedules$.value['IMO123']).toBeDefined();
      expect(viewModel.schedules$.value['IMO123'].configured).toBe(true);
      expect(viewModel.vvnKeys$.value).toContain('IMO123');
      expect(viewModel.showConfigModalFor$.value).toBeNull();
    });

    it('should not save if vessel IMO is missing for new schedule', () => {
      viewModel.showConfigModalFor$.next('new-123');
      viewModel.editedSchedule$.next({ vesselIMO: '' });

      viewModel.saveScheduleConfig();

      expect(notificationService.info).toHaveBeenCalled();
      expect(viewModel.showConfigModalFor$.value).toBe('new-123');
    });

    it('should not save if required fields are missing', () => {
      viewModel.showConfigModalFor$.next('IMO123');
      viewModel.editedSchedule$.next({
        vesselIMO: 'IMO123',
        requestedArrivalHour: null,
        latestDepartureHour: 6
      });

      viewModel.saveScheduleConfig();

      expect(notificationService.info).toHaveBeenCalled();
    });
  });

  describe('Rebalance Execution', () => {
    beforeEach(() => {
      // Setup valid state for running rebalance
      viewModel.selectedDate$.next('2025-12-19');
      viewModel.vvnKeys$.next(['IMO123', 'IMO456']);
      viewModel.schedules$.next({
        'IMO123': {
          vesselIMO: 'IMO123',
          requestedArrivalHour: 1,
          latestDepartureHour: 5,
          unloadHours: 1,
          loadHours: 2,
          configured: true
        },
        'IMO456': {
          vesselIMO: 'IMO456',
          requestedArrivalHour: 3,
          latestDepartureHour: 7,
          unloadHours: 2,
          loadHours: 1,
          configured: true
        }
      });
      viewModel.selectedDocks$.next(['D001']);
      viewModel.filterCranes$.next(['C001']);
      viewModel.filterStaffByCrane$.next({ 'C001': ['S001'] });
      viewModel.approvedDocksOptions$.next([{ id: 'D001', name: 'Dock 1' }]);

      physicalResourcesService.getCranesByAssignedDock.and.returnValue(
        Promise.resolve([{ PhysicalResourceId: 'C001' }])
      );
    });

    it('should not run if date not selected', async () => {
      viewModel.selectedDate$.next(null);

      await viewModel.runRebalance();

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.runRebalance).not.toHaveBeenCalled();
    });

    it('should not run if no vessels configured', async () => {
      viewModel.vvnKeys$.next([]);

      await viewModel.runRebalance();

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.runRebalance).not.toHaveBeenCalled();
    });

    it('should not run if not all vessels configured', async () => {
      viewModel.schedules$.next({
        'IMO123': { configured: true, requestedArrivalHour: 1, latestDepartureHour: 5, unloadHours: 1, loadHours: 2 },
        'IMO456': { configured: false }
      });

      await viewModel.runRebalance();

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.runRebalance).not.toHaveBeenCalled();
    });

    it('should not run if no docks selected', async () => {
      viewModel.selectedDocks$.next([]);

      await viewModel.runRebalance();

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.runRebalance).not.toHaveBeenCalled();
    });

    it('should not run if no cranes selected', async () => {
      viewModel.filterCranes$.next([]);

      await viewModel.runRebalance();

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.runRebalance).not.toHaveBeenCalled();
    });

    it('should not run if no staff selected', async () => {
      viewModel.filterStaffByCrane$.next({});

      await viewModel.runRebalance();

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.runRebalance).not.toHaveBeenCalled();
    });

    it('should execute rebalance with valid data', async () => {
      const mockResponse = {
        success: true,
        orderedSchedule: [
          { vesselImo: 'IMO123', assignedDockId: 'D001', assignedCraneIds: ['C001'] }
        ],
        craneUsages: [{ craneId: 'C001', workedHours: 5 }],
        dockResults: [{ dockId: 'D001', activeResources: 1, utilizationPercentage: 50, accumulatedDelay: 0 }],
        totalGlobalDelayHours: 0
      };

      dockingService.runRebalance.and.returnValue(of(mockResponse));

      await viewModel.runRebalance();

      expect(viewModel.hasRunRebalance$.value).toBe(true);
      expect(dockingService.runRebalance).toHaveBeenCalled();
      expect(viewModel.scheduleTable$.value.length).toBeGreaterThan(0);
      expect(notificationService.success).toHaveBeenCalled();
    });

    it('should handle rebalance API error', async () => {
      dockingService.runRebalance.and.returnValue(throwError(() => new Error('API Error')));

      await viewModel.runRebalance();

      expect(notificationService.error).toHaveBeenCalled();
      expect(viewModel.inProgress$.value).toBe(false);
    });

    it('should handle rebalance execution flow', async () => {
      const mockResponse = {
        success: true,
        orderedSchedule: [
          { vesselImo: 'IMO123', assignedDockId: 'D001', assignedCraneIds: ['C001'] }
        ],
        craneUsages: [{ craneId: 'C001', workedHours: 5 }],
        dockResults: [{ dockId: 'D001', activeResources: 1, utilizationPercentage: 50, accumulatedDelay: 0 }],
        totalGlobalDelayHours: 0
      };

      dockingService.runRebalance.and.returnValue(of(mockResponse));

      await viewModel.runRebalance();

      expect(dockingService.runRebalance).toHaveBeenCalled();
      expect(viewModel.hasRunRebalance$.value).toBe(true);
      expect(viewModel.inProgress$.value).toBe(false);
      expect(notificationService.success).toHaveBeenCalled();
    });
  });

  describe('Confirm Rebalance', () => {
    it('should not confirm if no results', async () => {
      viewModel.scheduleTable$.next([]);

      await viewModel.confirmRebalance('officer123');

      expect(notificationService.info).toHaveBeenCalled();
      expect(dockingService.confirmRebalance).not.toHaveBeenCalled();
    });

    it('should confirm rebalance with valid data', async () => {
      viewModel.scheduleTable$.next([
        { vesselIMO: 'IMO123', dock: 'D001' }
      ]);

      dockingService.confirmRebalance.and.returnValue(of({ success: true }));

      await viewModel.confirmRebalance('officer123');

      expect(dockingService.confirmRebalance).toHaveBeenCalled();
      expect(notificationService.success).toHaveBeenCalled();
    });

    it('should handle confirm error', async () => {
      viewModel.scheduleTable$.next([{ vesselIMO: 'IMO123' }]);

      dockingService.confirmRebalance.and.returnValue(
        throwError(() => ({ error: { Errors: ['Validation failed'] } }))
      );

      await viewModel.confirmRebalance('officer123');

      expect(notificationService.error).toHaveBeenCalled();
    });
  });

  describe('LocalStorage Persistence', () => {
    it('should save form state to localStorage', () => {
      viewModel.selectedDate$.next('2025-12-19');
      viewModel.hasRunRebalance$.next(true);

      (viewModel as any).saveFormState();

      const saved = localStorage.getItem('dockOptimisation.formState');
      expect(saved).toBeTruthy();

      const parsed = JSON.parse(saved!);
      expect(parsed.selectedDate).toBe('2025-12-19');
      expect(parsed.hasRunRebalance).toBe(true);
    });

    it('should load form state from localStorage', () => {
      const mockState = {
        selectedDate: '2025-12-19',
        schedules: { 'IMO123': { vesselIMO: 'IMO123' } },
        filters: { docks: ['D001'], cranes: ['C001'], staffByCrane: {} },
        genetic: { populationSize: 50, maxGeneration: 100, timeLimitSeconds: 30 },
        hasRunRebalance: true
      };

      localStorage.setItem('dockOptimisation.formState', JSON.stringify(mockState));

      (viewModel as any).loadFormState();

      expect(viewModel.selectedDate$.value).toBe('2025-12-19');
      expect(viewModel.hasRunRebalance$.value).toBe(true);
      expect(viewModel.selectedDocks$.value).toEqual(['D001']);
    });

    it('should save table results to localStorage', () => {
      viewModel.scheduleTable$.next([{ vesselIMO: 'IMO123' }]);
      viewModel.totalDelay$.next(5);

      (viewModel as any).saveFormTable();

      const saved = localStorage.getItem('dockOptimisation.formState.table');
      expect(saved).toBeTruthy();

      const parsed = JSON.parse(saved!);
      expect(parsed.table.length).toBe(1);
      expect(parsed.totalDelay).toBe(5);
    });
  });

  describe('Clear Operations', () => {
    it('should clear output and reset button state', () => {
      viewModel.scheduleTable$.next([{ vesselIMO: 'IMO123' }]);
      viewModel.hasRunRebalance$.next(true);

      viewModel.clearOutput();

      expect(viewModel.scheduleTable$.value).toEqual([]);
      expect(viewModel.hasRunRebalance$.value).toBe(false);
      expect(viewModel.totalDelay$.value).toBeNull();
    });

    it('should clear all state', () => {
      viewModel.selectedDate$.next('2025-12-19');
      viewModel.schedules$.next({ 'IMO123': {} });
      viewModel.hasRunRebalance$.next(true);

      viewModel.clearAll();

      expect(viewModel.selectedDate$.value).toBeNull();
      expect(viewModel.schedules$.value).toEqual({});
      expect(viewModel.hasRunRebalance$.value).toBe(false);
      expect(viewModel.vvnKeys$.value).toEqual([]);
    });
  });

  describe('Computed Properties', () => {
    it('should calculate isReadyToRun correctly', () => {
      viewModel.selectedDate$.next('2025-12-19');
      viewModel.selectedDocks$.next(['D001']);
      viewModel.filterCranes$.next(['C001']);
      viewModel.filterStaffByCrane$.next({ 'C001': ['S001'] });
      viewModel.vvnKeys$.next(['IMO123']);

      expect(viewModel.isReadyToRun).toBe(true);

      viewModel.selectedDate$.next(null);

      expect(viewModel.isReadyToRun).toBe(false);
    });

    it('should calculate configuredCount correctly', () => {
      viewModel.vvnKeys$.next(['IMO123', 'IMO456', 'IMO789']);
      viewModel.schedules$.next({
        'IMO123': { requestedArrivalHour: 1, latestDepartureHour: 5, unloadHours: 1, loadHours: 2 },
        'IMO456': { requestedArrivalHour: 2, latestDepartureHour: 6, unloadHours: 1, loadHours: 1 },
        'IMO789': { requestedArrivalHour: null, latestDepartureHour: 7, unloadHours: 1, loadHours: 1 }
      });

      expect(viewModel.configuredCount).toBe(2);
    });

    it('should check if schedule is complete', () => {
      const completeSchedule = {
        requestedArrivalHour: 1,
        latestDepartureHour: 5,
        unloadHours: 1,
        loadHours: 2
      };

      const incompleteSchedule = {
        requestedArrivalHour: 1,
        latestDepartureHour: null,
        unloadHours: 1,
        loadHours: 2
      };

      expect(viewModel.isScheduleComplete(completeSchedule)).toBe(true);
      expect(viewModel.isScheduleComplete(incompleteSchedule)).toBe(false);
      expect(viewModel.isScheduleComplete(null)).toBe(false);
    });
  });
});

