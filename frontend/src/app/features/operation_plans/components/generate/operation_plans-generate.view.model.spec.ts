import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { OperationPlansGenerateViewModel } from './operation_plans-generate.view-model';
import { OperationPlansService } from '../../services/operation_plans.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';

describe('OperationPlansGenerateViewModel', () => {
  let vm: OperationPlansGenerateViewModel;
  let opServiceMock: any;
  let notificationMock: any;
  let tMock: any;

  beforeEach(() => {
    opServiceMock = {
      generateFromCargoManifest: jasmine.createSpy('generateFromCargoManifest'),
      createOperationPlan: jasmine.createSpy('createOperationPlan')
    };

    notificationMock = {
      success: jasmine.createSpy('success'),
      error: jasmine.createSpy('error'),
      info: jasmine.createSpy('info')
    };

    tMock = {
      translate: (k: string) => k // return key to simplify assertions
    };

    TestBed.configureTestingModule({
      providers: [
        OperationPlansGenerateViewModel,
        { provide: OperationPlansService, useValue: opServiceMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: TranslationService, useValue: tMock }
      ]
    });

    vm = TestBed.inject(OperationPlansGenerateViewModel);
  });

  it('buildPayloadForRow returns cargo manifest DTO with IMO and author/algorithm', () => {
    const row = {
      vesselIMO: '1234567',
      requestedArrivalHour: 8,
      latestDepartureHour: 16,
      unloadHours: 2,
      loadHours: 1,
      crane: 'CR-1',
      dock: 'D1',
      staff: 'S1',
      staffIds: ['S1']
    } as any;

    const dto: any = vm.buildPayloadForRow(row, 'user-123', 'Heuristic');
    expect(dto).toBeDefined();
    expect(dto.imo).toBe('1234567');
    expect(dto.author).toBe('user-123');
    expect(dto.algorithm).toBe('Heuristic');
    expect(dto.dockId).toBe('D1');
    expect(dto.resourceId).toBe('CR-1');
    expect(dto.staffId).toBe('S1');
  });

  it('generateAndSaveAndNotifyAll: successful generate and save triggers success notifications', (done) => {
    // prepare a single table row
    const row = {
      vesselIMO: '5679038',
      requestedArrivalHour: 1,
      latestDepartureHour: 5,
      unloadHours: 0,
      loadHours: 1,
      crane: 'CR-004',
      dock: 'D00002',
      staff: '900000015'
    } as any;

    vm.selectedDate$.next('2025-12-30');
    vm.scheduleTable$.next([row]);

    const generatedPlan = {
      imo: '5679038',
      day: { day: 30, month: 12, year: 2025 },
      author: 'Diogo Pereira',
      algorithm: 'Heuristic',
      docks: [{ dockId: 'D00002' }],
      resources: [{ resourceId: 'CR-004', dockId: 'D00002', assignedStaffId: '900000015' }],
      staff: [{ staffId: '900000015', dockId: 'D00002', assignedResourceId: 'CR-004' }],
      operations: [],
      createdAt: { day: 16, month: 12, year: 2025 }
    };

    opServiceMock.generateFromCargoManifest.and.returnValue(of(generatedPlan));
    opServiceMock.createOperationPlan.and.returnValue(of(generatedPlan));

    // call the method under test
    vm.generateAndSaveAndNotifyAll('Diogo Pereira', 'Heuristic');

    // give Rx a tick to complete forkJoin
    setTimeout(() => {
      expect(opServiceMock.generateFromCargoManifest).toHaveBeenCalledTimes(1);
      expect(opServiceMock.createOperationPlan).toHaveBeenCalledTimes(1);
      expect(notificationMock.success).toHaveBeenCalled();
      // final summary notification should be called (translation key used as text)
      const calledWith = notificationMock.success.calls.mostRecent().args[0];
      expect(calledWith).toContain('OPERATION_PLANS.GENERATE_SAVE_SUCCESS');
      done();
    }, 10);
  });

  it('generateAndSaveAndNotifyAll: save failure triggers error notification for item and final failure', (done) => {
    const row = { vesselIMO: '9999999', requestedArrivalHour: 1, latestDepartureHour: 5, unloadHours: 0, loadHours: 1, crane: 'C1', dock: 'D1', staff: 'S1' } as any;
    vm.selectedDate$.next('2025-12-30');
    vm.scheduleTable$.next([row]);

    const generatedPlan = { imo: '9999999', docks: [{ dockId: 'D1' }], resources: [], staff: [], operations: [], day: { day: 30, month: 12, year: 2025 }, createdAt: { day: 16, month: 12, year: 2025 } };

    opServiceMock.generateFromCargoManifest.and.returnValue(of(generatedPlan));
    // simulate backend error response
    opServiceMock.createOperationPlan.and.returnValue(throwError(() => ({ error: { Errors: ['db error'] }, status: 400 })));

    vm.generateAndSaveAndNotifyAll('user-1', 'Heuristic');

    setTimeout(() => {
      expect(opServiceMock.generateFromCargoManifest).toHaveBeenCalledTimes(1);
      expect(opServiceMock.createOperationPlan).toHaveBeenCalledTimes(1);
      // an item-level error notification should have been shown
      expect(notificationMock.error).toHaveBeenCalled();
      // final notification should be either partial or failed
      const last = notificationMock.error.calls.mostRecent().args[0] || notificationMock.info.calls.mostRecent().args[0];
      expect(typeof last).toBe('string');
      done();
    }, 10);
  });

});

