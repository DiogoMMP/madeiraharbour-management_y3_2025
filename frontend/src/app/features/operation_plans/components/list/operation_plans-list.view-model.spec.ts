import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OperationPlansListViewModel } from './operation_plans-list.view-model';
import { OperationPlansService } from '../../services/operation_plans.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { IOperationPlanDTO, IDateDTO } from '../../dto/operation-plan.dto';

describe('OperationPlansListViewModel', () => {
  let viewModel: OperationPlansListViewModel;
  let httpMock: HttpTestingController;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let translationService: jasmine.SpyObj<TranslationService>;

  const mockDate: IDateDTO = { day: 17, month: 12, year: 2025 };

  const mockPlan: IOperationPlanDTO = {
    id: 'OP-2025-00001',
    imo: '1234567',
    day: mockDate,
    author: 'Test Author',
    algorithm: 'Heuristic',
    docks: [{ dockId: 'D-00001' }],
    resources: [{ resourceId: 'crane-1', dockId: 'D-00001', assignedStaffId: 'staff-1' }],
    staff: [{ staffId: 'staff-1', dockId: 'D-00001', assignedResourceId: 'crane-1' }],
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
    createdAt: mockDate
  };

  beforeEach(() => {
    const notificationSpy = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);
    const translationSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    translationSpy.translate.and.returnValue('Translated text');

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        OperationPlansListViewModel,
        OperationPlansService,
        { provide: NotificationService, useValue: notificationSpy },
        { provide: TranslationService, useValue: translationSpy }
      ]
    });

    viewModel = TestBed.inject(OperationPlansListViewModel);
    httpMock = TestBed.inject(HttpTestingController);
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    translationService = TestBed.inject(TranslationService) as jasmine.SpyObj<TranslationService>;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(viewModel).toBeTruthy();
  });

  it('should initialize with empty state', () => {
    expect(viewModel.operationPlans$.value).toEqual([]);
    expect(viewModel.filteredPlans$.value).toEqual([]);
    expect(viewModel.loading$.value).toBe(false);
    expect(viewModel.hasSearched$.value).toBe(false);
  });

  it('should format date correctly', () => {
    const formatted = viewModel.formatDate(mockDate);
    expect(formatted).toBe('2025-12-17');
  });

  it('should get docks summary', () => {
    const summary = viewModel.getDocksSummary(mockPlan);
    expect(summary).toBe('D-00001');
  });

  it('should get resources summary', () => {
    const summary = viewModel.getResourcesSummary(mockPlan);
    expect(summary).toBe('crane-1');
  });

  it('should get staff summary', () => {
    const summary = viewModel.getStaffSummary(mockPlan);
    expect(summary).toBe('staff-1');
  });

  it('should clear search correctly', () => {
    // Set some state
    viewModel.searchStartDate$.next('2025-12-17');
    viewModel.searchEndDate$.next('2025-12-20');
    viewModel.searchVesselImo$.next('1234567');
    viewModel.operationPlans$.next([mockPlan]);
    viewModel.hasSearched$.next(true);

    // Clear
    viewModel.clearSearch();

    // Verify cleared
    expect(viewModel.searchStartDate$.value).toBeNull();
    expect(viewModel.searchEndDate$.value).toBeNull();
    expect(viewModel.searchVesselImo$.value).toBeNull();
    expect(viewModel.operationPlans$.value).toEqual([]);
    expect(viewModel.hasSearched$.value).toBe(false);
  });

  it('should sort by vessel IMO ascending', () => {
    const plan1: IOperationPlanDTO = { ...mockPlan, imo: '9999999' };
    const plan2: IOperationPlanDTO = { ...mockPlan, imo: '1111111' };
    viewModel.filteredPlans$.next([plan1, plan2]);

    viewModel.sortBy('vesselImo');

    const sorted = viewModel.filteredPlans$.value;
    expect(sorted[0].imo).toBe('1111111');
    expect(sorted[1].imo).toBe('9999999');
    expect(viewModel.sortDirection$.value).toBe('asc');
  });

  it('should sort by vessel IMO descending on second click', () => {
    const plan1: IOperationPlanDTO = { ...mockPlan, imo: '1111111' };
    const plan2: IOperationPlanDTO = { ...mockPlan, imo: '9999999' };
    viewModel.filteredPlans$.next([plan1, plan2]);

    viewModel.sortBy('vesselImo'); // First click - ascending
    viewModel.sortBy('vesselImo'); // Second click - descending

    const sorted = viewModel.filteredPlans$.value;
    expect(sorted[0].imo).toBe('9999999');
    expect(sorted[1].imo).toBe('1111111');
    expect(viewModel.sortDirection$.value).toBe('desc');
  });

  describe('Helper methods', () => {
    it('should calculate earliest start hour correctly', () => {
      const earliestHour = (viewModel as any).getEarliestStartHour(mockPlan);
      expect(earliestHour).toBe(8);
    });

    it('should calculate latest end hour correctly', () => {
      const latestHour = (viewModel as any).getLatestEndHour(mockPlan);
      expect(latestHour).toBe(12);
    });

    it('should get primary dock', () => {
      const dock = (viewModel as any).getPrimaryDock(mockPlan);
      expect(dock).toBe('D-00001');
    });

    it('should convert date to comparable number', () => {
      const comparable = (viewModel as any).dateToComparable(mockDate);
      expect(comparable).toBe(20251217);
    });
  });
});

