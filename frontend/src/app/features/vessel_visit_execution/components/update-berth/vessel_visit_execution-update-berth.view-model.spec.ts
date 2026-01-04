import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { VesselVisitExecutionService } from '../../services/vessel_visit_execution.service';
import { VesselVisitNotificationsService } from '../../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { DocksService } from '../../../docks/data/docks.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';
import { VesselVisitExecutionUpdateBerthViewModel } from './vessel_visit_execution-update-berth.view-model';
import { UpdateBerthInfoDTO } from '../../dto/vessel_visit_execution.dto';

describe('VesselVisitExecutionUpdateBerthViewModel', () => {
  let vm: any;

  beforeEach(() => {
    // configure TestBed so inject() in the view-model has providers available
    TestBed.configureTestingModule({
      providers: [
        { provide: VesselVisitExecutionService, useValue: {} },
        { provide: VesselVisitNotificationsService, useValue: {} },
        { provide: DocksService, useValue: {} },
        { provide: NotificationService, useValue: { success: () => {}, error: () => {} } },
        { provide: TranslationService, useValue: { translate: (k: string) => k } },
        // register the view-model as a provider so TestBed can instantiate it with DI
        VesselVisitExecutionUpdateBerthViewModel
      ]
    });

    // get the view-model instance from TestBed (constructed inside Angular DI context)
    vm = TestBed.inject(VesselVisitExecutionUpdateBerthViewModel);

    // replace injected services with spies/mocks
    (vm as any).vveService = {
      getVveById: jasmine.createSpy('getVveById'),
      updateBerthInfo: jasmine.createSpy('updateBerthInfo')
    };
    (vm as any).vvnService = {
      getById: jasmine.createSpy('getById')
    };
    (vm as any).docksService = {
      getAll: jasmine.createSpy('getAll')
    };
    // silence notifications/translation
    (vm as any).notification = { success: jasmine.createSpy('success'), error: jasmine.createSpy('error') };
    (vm as any).t = { translate: (k: string) => k };
  });

  it('loadVve sets vve$ and does not call vvnService when dockId present', async () => {
    const fakeVve = { vvnId: 'VVN1', dockId: 'D00001' };
    (vm.vveService.getVveById as jasmine.Spy).and.returnValue(of(fakeVve));

    await vm.loadVve('VVE1');

    expect(vm.vve$.getValue()).toEqual(fakeVve);
    expect(vm.vvnService.getById).not.toHaveBeenCalled();
  });

  it('loadVve without dockId fetches VVN dock and sets fallbackDockId$', async () => {
    const fakeVve = { vvnId: 'VVN2', dockId: null };
    const fakeVvn = { assignedDock: 'D00002' };
    (vm.vveService.getVveById as jasmine.Spy).and.returnValue(of(fakeVve));
    (vm.vvnService.getById as jasmine.Spy).and.returnValue(of(fakeVvn));

    await vm.loadVve('VVE2');

    expect(vm.vve$.getValue()).toEqual(fakeVve);
    expect(vm.vvnService.getById).toHaveBeenCalledWith('VVN2');
    expect(vm.fallbackDockId$.getValue()).toBe('D00002');
  });

  it('loadDocks maps docks to options', async () => {
    const docks = [{ dockId: 'D00001', dockName: 'Dock One' }, { dockId: 'D00002', dockName: 'Dock Two' }];
    (vm.docksService.getAll as jasmine.Spy).and.returnValue(of(docks));

    await vm.loadDocks();

    expect(vm.docksOptions$.getValue()).toEqual([
      { id: 'D00001', name: 'Dock One' },
      { id: 'D00002', name: 'Dock Two' }
    ]);
  });

  it('updateBerthInfo removes empty notes before calling service (dock changed)', async () => {
    const updateSpy = vm.vveService.updateBerthInfo as jasmine.Spy;
    updateSpy.and.returnValue(of({}));

    // current VVE has dock D00002, user selects D00001 (changed)
    vm.vve$.next({ dockId: 'D00002', vvnId: 'VVN-X' });

    const payload: UpdateBerthInfoDTO = {
      dockId: 'D00001',
      actualArrive: '2025-12-27T15:00:00Z',
      userId: 'user123',
      notes: ''
    } as any;

    await vm.updateBerthInfo('VVE-1', payload);

    expect(updateSpy).toHaveBeenCalled();
    const callArgs = updateSpy.calls.mostRecent().args;
    expect(callArgs[0]).toBe('VVE-1');
    expect(callArgs[1].dockId).toBe('D00001');
    expect(callArgs[1].actualArrive).toBe('2025-12-27T15:00:00Z');
    expect(callArgs[1].userId).toBe('user123');
    expect(callArgs[1].hasOwnProperty('notes')).toBe(false);
  });

  it('updateBerthInfo includes notes when dock changed and notes non-empty', async () => {
    const updateSpy = vm.vveService.updateBerthInfo as jasmine.Spy;
    updateSpy.and.returnValue(of({}));

    // current VVE has dock D00002, user selects D00001 (changed)
    vm.vve$.next({ dockId: 'D00002', vvnId: 'VVN-X' });

    const payload: UpdateBerthInfoDTO = {
      dockId: 'D00001',
      actualArrive: '2025-12-27T15:00:00Z',
      userId: 'user123',
      notes: 'Some note'
    } as any;

    await vm.updateBerthInfo('VVE-2', payload);

    expect(updateSpy).toHaveBeenCalled();
    const callArgs = updateSpy.calls.mostRecent().args;
    expect(callArgs[1].notes).toBe('Some note');
  });

  it('updateBerthInfo removes notes when dock unchanged even if notes non-empty', async () => {
    const updateSpy = vm.vveService.updateBerthInfo as jasmine.Spy;
    updateSpy.and.returnValue(of({}));

    // current VVE has dock D00001, user selects same dock D00001 (unchanged)
    vm.vve$.next({ dockId: 'D00001', vvnId: 'VVN-Y' });

    const payload: UpdateBerthInfoDTO = {
      dockId: 'D00001',
      actualArrive: '2025-12-27T15:00:00Z',
      userId: 'user123',
      notes: 'Should be ignored'
    } as any;

    await vm.updateBerthInfo('VVE-3', payload);

    const callArgs = updateSpy.calls.mostRecent().args;
    expect(callArgs[1].hasOwnProperty('notes')).toBe(false);
  });

  it('updateBerthInfo removes whitespace-only notes when dock changed', async () => {
    const updateSpy = vm.vveService.updateBerthInfo as jasmine.Spy;
    updateSpy.and.returnValue(of({}));

    // current VVE has dock D00002, user selects D00003 (changed)
    vm.vve$.next({ dockId: 'D00002', vvnId: 'VVN-Z' });

    const payload: UpdateBerthInfoDTO = {
      dockId: 'D00003',
      actualArrive: '2025-12-27T16:00:00Z',
      userId: 'user321',
      notes: '   '
    } as any;

    await vm.updateBerthInfo('VVE-4', payload);

    const callArgs = updateSpy.calls.mostRecent().args;
    expect(callArgs[1].hasOwnProperty('notes')).toBe(false);
  });
});
