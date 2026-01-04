import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { OperationPlansEditViewModel } from './operation_plans-edit.view-model';
import { OperationPlansService } from '../../services/operation_plans.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { IOperationPlanDTO } from '../../dto/operation-plan.dto';

describe('OperationPlansEditViewModel', () => {
  let viewModel: OperationPlansEditViewModel;
  let mockService: jasmine.SpyObj<OperationPlansService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotifier: jasmine.SpyObj<NotificationService>;
  let mockTranslation: jasmine.SpyObj<TranslationService>;

  const mockOperationPlan: IOperationPlanDTO = {
    id: 'OP-2025-00001',
    imo: '1234567',
    day: { year: 2025, month: 12, day: 17 },
    author: 'Test Author',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'D-00001' }],
    resources: [
      { resourceId: 'crane-1', dockId: 'D-00001', assignedStaffId: 'staff-1' }
    ],
    staff: [
      { staffId: 'staff-1', dockId: 'D-00001', assignedResourceId: 'crane-1' }
    ],
    operations: [
      {
        imo: '1234567',
        operationType: 'Loading',
        dockId: 'D-00001',
        timeWindow: { startHour: 8, endHour: 12 },
        assignedResourceId: 'crane-1',
        assignedStaffId: 'staff-1'
      }
    ],
    createdAt: { year: 2025, month: 12, day: 17 }
  };

  beforeEach(() => {
    mockService = jasmine.createSpyObj('OperationPlansService', [
      'getOperationPlanById',
      'updateOperationPlan'
    ]);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockNotifier = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);
    mockTranslation = jasmine.createSpyObj('TranslationService', ['translate']);
    mockTranslation.translate.and.returnValue('Translated Message');

    TestBed.configureTestingModule({
      providers: [
        OperationPlansEditViewModel,
        { provide: OperationPlansService, useValue: mockService },
        { provide: Router, useValue: mockRouter },
        { provide: NotificationService, useValue: mockNotifier },
        { provide: TranslationService, useValue: mockTranslation }
      ]
    });

    viewModel = TestBed.inject(OperationPlansEditViewModel);
  });

  it('should be created', () => {
    expect(viewModel).toBeTruthy();
  });

  describe('loadOperationPlan', () => {
    it('should set loading state to true immediately', () => {
      mockService.getOperationPlanById.and.returnValue(of(mockOperationPlan));

      expect(viewModel.loading$.value).toBe(false);
      viewModel.loadOperationPlan('OP-2025-00001');
      expect(viewModel.loading$.value).toBe(true);
      expect(mockService.getOperationPlanById).toHaveBeenCalledWith('OP-2025-00001');
    });

    it('should clear error state when loading', () => {
      viewModel.error$.next('Previous error');
      mockService.getOperationPlanById.and.returnValue(of(mockOperationPlan));

      viewModel.loadOperationPlan('OP-2025-00001');

      expect(viewModel.error$.value).toBeNull();
    });

    it('should handle 401 Unauthorized error', fakeAsync(() => {
      const error = { status: 401, statusText: 'Unauthorized' };
      mockService.getOperationPlanById.and.returnValue(throwError(() => error));

      viewModel.loadOperationPlan('OP-2025-00001').subscribe();

      tick();

      expect(viewModel.loading$.value).toBe(false);
      expect(viewModel.error$.value).toContain('autenticado');
      expect(mockNotifier.error).toHaveBeenCalled();

      tick(2000);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
    }));

    it('should handle general errors', (done) => {
      const error = {
        status: 500,
        statusText: 'Internal Server Error',
        error: { error: 'Database connection failed' }
      };
      mockService.getOperationPlanById.and.returnValue(throwError(() => error));

      viewModel.loadOperationPlan('OP-2025-00001').subscribe(plan => {
        expect(plan).toBeNull();
        expect(viewModel.loading$.value).toBe(false);
        expect(viewModel.error$.value).toBe('Database connection failed');
        expect(mockNotifier.error).toHaveBeenCalled();
        done();
      });
    });

    it('should show slow loading notification', fakeAsync(() => {
      mockService.getOperationPlanById.and.returnValue(of(mockOperationPlan));

      viewModel.loadOperationPlan('OP-2025-00001');

      tick(1500);

      expect(mockNotifier.info).toHaveBeenCalled();
    }));

    it('should handle 404 Not Found error', (done) => {
      const error = {
        status: 404,
        statusText: 'Not Found',
        error: { error: 'Operation plan not found' }
      };
      mockService.getOperationPlanById.and.returnValue(throwError(() => error));

      viewModel.loadOperationPlan('OP-2025-00001').subscribe(plan => {
        expect(plan).toBeNull();
        expect(viewModel.error$.value).toBe('Operation plan not found');
        done();
      });
    });
  });

  describe('validateUpdate', () => {
    it('should return empty warnings for valid plan', async () => {
      const warnings = await viewModel.validateUpdate(mockOperationPlan);

      expect(warnings).toEqual([]);
      expect(viewModel.validationWarnings$.value).toEqual([]);
    });

    it('should warn when no operations exist', async () => {
      const planWithoutOps = { ...mockOperationPlan, operations: [] };

      const warnings = await viewModel.validateUpdate(planWithoutOps);

      expect(warnings).toContain('OPERATION_PLANS.EDIT.WARNING_NO_OPERATIONS');
      expect(viewModel.validationWarnings$.value).toContain('OPERATION_PLANS.EDIT.WARNING_NO_OPERATIONS');
    });

    it('should detect time window overlaps', async () => {
      const planWithOverlaps = {
        ...mockOperationPlan,
        operations: [
          {
            imo: '1234567',
            operationType: 'Loading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 8, endHour: 12 },
            assignedResourceId: 'crane-1',
            assignedStaffId: 'staff-1'
          },
          {
            imo: '1234567',
            operationType: 'Unloading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 10, endHour: 14 }, // Overlaps with first operation
            assignedResourceId: 'crane-2',
            assignedStaffId: 'staff-2'
          }
        ]
      };

      const warnings = await viewModel.validateUpdate(planWithOverlaps);

      expect(warnings).toContain('OPERATION_PLANS.EDIT.WARNING_TIME_OVERLAPS');
    });

    it('should detect resource conflicts', async () => {
      const planWithResourceConflicts = {
        ...mockOperationPlan,
        operations: [
          {
            imo: '1234567',
            operationType: 'Loading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 8, endHour: 12 },
            assignedResourceId: 'crane-1',
            assignedStaffId: 'staff-1'
          },
          {
            imo: '1234567',
            operationType: 'Unloading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 10, endHour: 14 },
            assignedResourceId: 'crane-1', // Same resource, overlapping time
            assignedStaffId: 'staff-2'
          }
        ]
      };

      const warnings = await viewModel.validateUpdate(planWithResourceConflicts);

      expect(warnings).toContain('OPERATION_PLANS.EDIT.WARNING_RESOURCE_CONFLICTS');
    });

    it('should detect staff conflicts', async () => {
      const planWithStaffConflicts = {
        ...mockOperationPlan,
        operations: [
          {
            imo: '1234567',
            operationType: 'Loading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 8, endHour: 12 },
            assignedResourceId: 'crane-1',
            assignedStaffId: 'staff-1'
          },
          {
            imo: '1234567',
            operationType: 'Unloading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 10, endHour: 14 },
            assignedResourceId: 'crane-2',
            assignedStaffId: 'staff-1' // Same staff, overlapping time
          }
        ]
      };

      const warnings = await viewModel.validateUpdate(planWithStaffConflicts);

      expect(warnings).toContain('OPERATION_PLANS.EDIT.WARNING_STAFF_CONFLICTS');
    });

    it('should handle operations without time overlaps on different docks', async () => {
      const planWithDifferentDocks = {
        ...mockOperationPlan,
        operations: [
          {
            imo: '1234567',
            operationType: 'Loading' as const,
            dockId: 'D-00001',
            timeWindow: { startHour: 8, endHour: 12 },
            assignedResourceId: 'crane-1',
            assignedStaffId: 'staff-1'
          },
          {
            imo: '7654321',
            operationType: 'Unloading' as const,
            dockId: 'D-00002', // Different dock
            timeWindow: { startHour: 8, endHour: 12 }, // Same time, but different dock = OK
            assignedResourceId: 'crane-2',
            assignedStaffId: 'staff-2'
          }
        ]
      };

      const warnings = await viewModel.validateUpdate(planWithDifferentDocks);

      // Should not warn about overlaps since they're on different docks
      expect(warnings).not.toContain('OPERATION_PLANS.EDIT.WARNING_TIME_OVERLAPS');
    });
  });

  describe('updateOperationPlan', () => {

    it('should clear error state when updating', fakeAsync(() => {
      viewModel.error$.next('Previous error');
      mockService.updateOperationPlan.and.returnValue(of(mockOperationPlan));

      viewModel.updateOperationPlan('OP-2025-00001', mockOperationPlan, 'Test change reason');

      expect(viewModel.error$.value).toBeNull();
      tick(); // Process the observable
      expect(viewModel.updateSuccess$.value).toBe(true);
    }));

    it('should handle 401 Unauthorized error during update', fakeAsync(() => {
      const error = { status: 401, statusText: 'Unauthorized' };
      mockService.updateOperationPlan.and.returnValue(throwError(() => error));

      viewModel.updateOperationPlan('OP-2025-00001', mockOperationPlan, 'Test change reason');

      tick();

      expect(viewModel.saving$.value).toBe(false);
      expect(viewModel.updateSuccess$.value).toBe(false);
      expect(viewModel.error$.value).toContain('autenticado');
      expect(mockNotifier.error).toHaveBeenCalled();

      tick(1000);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
    }));

    it('should handle update errors', () => {
      const error = {
        status: 400,
        statusText: 'Bad Request',
        error: { error: 'Invalid operation plan data' }
      };
      mockService.updateOperationPlan.and.returnValue(throwError(() => error));

      viewModel.updateOperationPlan('OP-2025-00001', mockOperationPlan, 'Test change reason');

      expect(viewModel.saving$.value).toBe(false);
      expect(viewModel.updateSuccess$.value).toBe(false);
      expect(viewModel.error$.value).toBe('Invalid operation plan data');
      expect(mockNotifier.error).toHaveBeenCalled();
    });

    it('should handle update errors with error message', () => {
      const error = {
        status: 400,
        statusText: 'Bad Request',
        error: { message: 'Resource conflict detected' }
      };
      mockService.updateOperationPlan.and.returnValue(throwError(() => error));

      viewModel.updateOperationPlan('OP-2025-00001', mockOperationPlan, 'Test change reason');

      expect(viewModel.error$.value).toBe('Resource conflict detected');
    });

    it('should use statusText when no specific error message', () => {
      const error = {
        status: 500,
        statusText: 'Internal Server Error'
      };
      mockService.updateOperationPlan.and.returnValue(throwError(() => error));

      viewModel.updateOperationPlan('OP-2025-00001', mockOperationPlan, 'Test change reason');

      expect(viewModel.error$.value).toBe('Internal Server Error');
    });
  });

  describe('formatDate', () => {
    it('should format date correctly', () => {
      const date = { year: 2025, month: 12, day: 17 };
      const formatted = viewModel.formatDate(date);

      expect(formatted).toBe('2025-12-17');
    });

    it('should pad single digit month', () => {
      const date = { year: 2025, month: 5, day: 17 };
      const formatted = viewModel.formatDate(date);

      expect(formatted).toBe('2025-05-17');
    });

    it('should pad single digit day', () => {
      const date = { year: 2025, month: 12, day: 7 };
      const formatted = viewModel.formatDate(date);

      expect(formatted).toBe('2025-12-07');
    });

    it('should pad both single digit month and day', () => {
      const date = { year: 2025, month: 5, day: 7 };
      const formatted = viewModel.formatDate(date);

      expect(formatted).toBe('2025-05-07');
    });

    it('should handle edge case dates', () => {
      const date1 = { year: 2025, month: 1, day: 1 };
      expect(viewModel.formatDate(date1)).toBe('2025-01-01');

      const date2 = { year: 2025, month: 12, day: 31 };
      expect(viewModel.formatDate(date2)).toBe('2025-12-31');
    });
  });

  describe('Observable State Management', () => {
    it('should have all observable subjects initialized', () => {
      expect(viewModel.currentPlan$).toBeDefined();
      expect(viewModel.loading$).toBeDefined();
      expect(viewModel.saving$).toBeDefined();
      expect(viewModel.error$).toBeDefined();
      expect(viewModel.validationWarnings$).toBeDefined();
      expect(viewModel.updateSuccess$).toBeDefined();
    });

    it('should have correct initial values', () => {
      expect(viewModel.currentPlan$.value).toBeNull();
      expect(viewModel.loading$.value).toBe(false);
      expect(viewModel.saving$.value).toBe(false);
      expect(viewModel.error$.value).toBeNull();
      expect(viewModel.validationWarnings$.value).toEqual([]);
      expect(viewModel.updateSuccess$.value).toBe(false);
    });

    it('should update currentPlan$ when plan is loaded', (done) => {
      mockService.getOperationPlanById.and.returnValue(of(mockOperationPlan));

      viewModel.currentPlan$.subscribe(plan => {
        if (plan) {
          expect(plan).toEqual(mockOperationPlan);
          done();
        }
      });

      viewModel.loadOperationPlan('OP-2025-00001').subscribe();
    });

    it('should update validationWarnings$ when validating', async () => {
      const planWithoutOps = { ...mockOperationPlan, operations: [] };

      await viewModel.validateUpdate(planWithoutOps);

      expect(viewModel.validationWarnings$.value.length).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle null operation plan in validation', async () => {
      const warnings = await viewModel.validateUpdate({});

      expect(warnings).toContain('OPERATION_PLANS.EDIT.WARNING_NO_OPERATIONS');
    });

    it('should handle operations with no time windows', async () => {
      const planWithInvalidOps = {
        ...mockOperationPlan,
        operations: [
          {
            imo: '1234567',
            operationType: 'Loading',
            dockId: 'D-00001',
            assignedResourceId: 'crane-1',
            assignedStaffId: 'staff-1'
            // Missing timeWindow
          } as any
        ]
      };

      const warnings = await viewModel.validateUpdate(planWithInvalidOps);

      // Should not crash, might have warnings
      expect(warnings).toBeDefined();
    });

    it('should handle empty error response', () => {
      const error = { status: 500 };
      mockService.updateOperationPlan.and.returnValue(throwError(() => error));

      viewModel.updateOperationPlan('OP-2025-00001', mockOperationPlan, 'Test change reason');

      expect(viewModel.error$.value).toBe('Failed to update operation plan');
    });
  });
});

