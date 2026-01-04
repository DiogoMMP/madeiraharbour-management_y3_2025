import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { PhysicalResourcesService } from '../../../physical_resources/data/physical_resources.service';
import { StaffService } from '../../../../services/staff/staff.service';
import { DocksService } from '../../../docks/data/docks.service';
import { ComplementaryTaskService } from '../../../complementary_tasks/services/complementary-task.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { VveUpdateOperationsViewModel } from './vessel_visit_execution-update-operations.view-model';
import { OperationVVEStatus } from '../../models/vessel_visit_execution.model';

describe('VveUpdateOperationsViewModel', () => {
  let vm: any;
  let mockRouter: any;

  beforeEach(() => {
    mockRouter = {
      navigate: jasmine.createSpy('navigate')
    };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: VesselVisitExecutionService, useValue: {} },
        { provide: PhysicalResourcesService, useValue: {} },
        { provide: StaffService, useValue: {} },
        { provide: DocksService, useValue: {} },
        { provide: ComplementaryTaskService, useValue: {} },
        { provide: NotificationService, useValue: { success: () => {}, error: () => {}, info: () => {} } },
        { provide: Router, useValue: mockRouter },
        VveUpdateOperationsViewModel
      ]
    });

    vm = TestBed.inject(VveUpdateOperationsViewModel);

    // Replace injected services with spies
    (vm as any).service = {
      getVveById: jasmine.createSpy('getVveById'),
      getAllVves: jasmine.createSpy('getAllVves'),
      getActiveIncidents: jasmine.createSpy('getActiveIncidents'),
      updateExecutedOperations: jasmine.createSpy('updateExecutedOperations'),
      getMatchingPlan: jasmine.createSpy('getMatchingPlan'),
      getAllOperationPlans: jasmine.createSpy('getAllOperationPlans').and.returnValue(of([])),
      getIncidentsByDateRange: jasmine.createSpy('getIncidentsByDateRange').and.returnValue(of([]))
    };
    (vm as any).physicalResources = {
      getCranesByAssignedDock: jasmine.createSpy('getCranesByAssignedDock'),
      list: jasmine.createSpy('list')
    };
    (vm as any).staffService = {
      getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource')
    };
    (vm as any).docksService = {
      getAll: jasmine.createSpy('getAll')
    };
    (vm as any).complementaryTaskService = {
      getTasksByVVE: jasmine.createSpy('getTasksByVVE')
    };
    (vm as any).notification = {
      success: jasmine.createSpy('success'),
      error: jasmine.createSpy('error'),
      info: jasmine.createSpy('info')
    };
  });

  describe('loadData', () => {
    it('should load VVE successfully', async () => {
      const mockVve = {
        vveId: '2026-APRAM-VVE000001',
        vvnId: 'VVN-001',
        vesselIMO: '1234567',
        arrivalTime: '2026-01-15T10:00:00.000Z',
        dockId: 'D00001',
        status: 'InProgress',
        operations: []
      };

      (vm.service.getVveById as jasmine.Spy).and.returnValue(of(mockVve));
      (vm.service.getActiveIncidents as jasmine.Spy).and.returnValue(of([]));
      (vm.service.getAllVves as jasmine.Spy).and.returnValue(of({ data: [] }));
      (vm.complementaryTaskService.getTasksByVVE as jasmine.Spy).and.returnValue(of([]));
      (vm.docksService.getAll as jasmine.Spy).and.returnValue(of([]));
      (vm.service.getMatchingPlan as jasmine.Spy).and.returnValue(of([]));

      await vm.loadData('2026-APRAM-VVE000001');

      expect(vm.vve()).toEqual(mockVve);
      expect(vm.service.getVveById).toHaveBeenCalledWith('2026-APRAM-VVE000001');
    });

    it('should handle incidents gracefully when service returns 404', async () => {
      const mockVve = {
        vveId: '2026-APRAM-VVE000002',
        status: 'InProgress',
        operations: []
      };

      (vm.service.getVveById as jasmine.Spy).and.returnValue(of(mockVve));
      (vm.service.getActiveIncidents as jasmine.Spy).and.returnValue(throwError(() => ({ status: 404 })));
      (vm.service.getAllVves as jasmine.Spy).and.returnValue(of({ data: [] }));
      (vm.complementaryTaskService.getTasksByVVE as jasmine.Spy).and.returnValue(of([]));
      (vm.docksService.getAll as jasmine.Spy).and.returnValue(of([]));
      (vm.service.getMatchingPlan as jasmine.Spy).and.returnValue(of([]));

      await vm.loadData('2026-APRAM-VVE000002');

      expect(vm.vve()).toEqual(mockVve);
      expect(vm.incidents()).toEqual([]);
    });
  });

  describe('addOperation', () => {
    beforeEach(() => {
      vm.vve.set({
        vveId: '2026-APRAM-VVE000001',
        arrivalTime: '2026-01-15T10:00:00.000Z',
        dockId: 'D00001'
      });
      vm.operations.set([]);
    });

    it('should add a new operation with generated ID', () => {
      const newOp = {
        operationType: 'Loading',
        startTime: '2026-01-15T10:00:00.000Z',
        endTime: '2026-01-15T14:00:00.000Z',
        resourceId: 'CR-001',
        staffId: '800000005',
        status: OperationVVEStatus.Started,
        resourceName: 'CR-001',
        delayMinutes: 0
      };

      vm.addOperation(newOp);

      expect(vm.operations().length).toBe(1);
      expect(vm.operations()[0].operationType).toBe('Loading');
      expect(vm.operations()[0].id).toContain('new-');
    });

    it('should inherit VVE dock if not provided', () => {
      const newOp = {
        operationType: 'Loading',
        startTime: '2026-01-15T10:00:00.000Z',
        endTime: '2026-01-15T14:00:00.000Z',
        resourceName: 'CR-001',
        status: OperationVVEStatus.Started,
        delayMinutes: 0
      };

      vm.addOperation(newOp);

      expect(vm.operations()[0].dockId).toBe('D00001');
    });
  });

  describe('updateOperation', () => {
    beforeEach(() => {
      vm.vve.set({ vveId: '2026-APRAM-VVE000001', dockId: 'D00001' });
      vm.operations.set([
        {
          id: 'op-1',
          operationType: 'Loading',
          startTime: '2026-01-15T10:00:00.000Z',
          endTime: '2026-01-15T14:00:00.000Z',
          plannedStartTime: '2026-01-15T10:00:00.000Z',
          plannedEndTime: '2026-01-15T14:00:00.000Z',
          resourceName: 'CR-001',
          status: OperationVVEStatus.Started,
          delayMinutes: 0
        }
      ]);
    });

    it('should update an existing operation', () => {
      vm.updateOperation('op-1', {
        status: OperationVVEStatus.Completed
      });

      expect(vm.operations()[0].status).toBe(OperationVVEStatus.Completed);
      // Note: delayMinutes is recalculated by recalculateImpacts(), so we just verify status changed
    });
  });

  describe('removeOperation', () => {
    beforeEach(() => {
      vm.operations.set([
        {
          id: 'op-1',
          operationType: 'Loading',
          startTime: '2026-01-15T10:00:00.000Z',
          endTime: '2026-01-15T14:00:00.000Z',
          resourceName: 'CR-001',
          status: OperationVVEStatus.Started,
          delayMinutes: 0
        },
        {
          id: 'op-2',
          operationType: 'Unloading',
          startTime: '2026-01-15T14:30:00.000Z',
          endTime: '2026-01-15T18:00:00.000Z',
          resourceName: 'CR-002',
          status: OperationVVEStatus.Started,
          delayMinutes: 0
        }
      ]);
    });

    it('should delete an operation by id', () => {
      vm.removeOperation('op-1');

      expect(vm.operations().length).toBe(1);
      expect(vm.operations()[0].id).toBe('op-2');
    });
  });

  describe('conflict detection', () => {
    beforeEach(() => {
      vm.vve.set({
        vveId: '2026-APRAM-VVE000001',
        arrivalTime: '2026-01-15T10:00:00.000Z'
      });
    });

    it('should detect cross-VVE conflicts', () => {
      vm.otherVves.set([
        {
          vveId: '2026-APRAM-VVE000002',
          status: 'InProgress',
          operations: [
            {
              operationType: 'Loading',
              startISO: '2026-01-15T10:00:00.000Z',
              endISO: '2026-01-15T14:00:00.000Z',
              dockId: 'D00001',
              assignedResourceId: 'CR-001'
            }
          ]
        }
      ]);

      vm.operations.set([
        {
          id: 'op-1',
          operationType: 'Loading',
          startTime: '2026-01-15T12:00:00.000Z',
          endTime: '2026-01-15T16:00:00.000Z',
          plannedStartTime: '2026-01-15T12:00:00.000Z',
          plannedEndTime: '2026-01-15T16:00:00.000Z',
          resourceName: 'CR-001',
          resourceId: 'CR-001',
          dockId: 'D00001',
          status: OperationVVEStatus.Started,
          delayMinutes: 0
        }
      ]);

      const conflicts = vm.conflicts();
      const crossVveConflict = conflicts.find((c: any) => c.source === 'Cross-VVE');
      expect(crossVveConflict).toBeDefined();
    });

    it('should not report conflicts with own VVE', () => {
      vm.otherVves.set([
        {
          vveId: '2026-APRAM-VVE000001',
          status: 'InProgress',
          operations: [
            {
              operationType: 'Loading',
              startISO: '2026-01-15T10:00:00.000Z',
              endISO: '2026-01-15T14:00:00.000Z',
              dockId: 'D00001'
            }
          ]
        }
      ]);

      vm.operations.set([
        {
          id: 'op-1',
          operationType: 'Loading',
          startTime: '2026-01-15T12:00:00.000Z',
          endTime: '2026-01-15T16:00:00.000Z',
          plannedStartTime: '2026-01-15T12:00:00.000Z',
          plannedEndTime: '2026-01-15T16:00:00.000Z',
          resourceName: 'CR-001',
          dockId: 'D00001',
          status: OperationVVEStatus.Started,
          delayMinutes: 0
        }
      ]);

      const conflicts = vm.conflicts();
      const crossVveConflict = conflicts.find((c: any) => c.source === 'Cross-VVE');
      expect(crossVveConflict).toBeUndefined();
    });
  });
});

