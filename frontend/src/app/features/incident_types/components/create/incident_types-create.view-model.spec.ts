import { TestBed } from '@angular/core/testing';
import { IncidentTypesCreateViewModel } from './incident_types-create.view-model';
import { IncidentTypesService } from '../../services/incident-types.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

class MockService {
  getAll = jasmine.createSpy('getAll');
  create = jasmine.createSpy('create');
}
class MockNotification {
  success = jasmine.createSpy('success');
  error = jasmine.createSpy('error');
}
class MockRouter {
  navigate = jasmine.createSpy('navigate');
}

describe('IncidentTypesCreateViewModel', () => {
  let vm: IncidentTypesCreateViewModel;
  let svc: MockService;
  let notif: MockNotification;
  let router: MockRouter;

  beforeEach(() => {
    svc = new MockService();
    notif = new MockNotification();
    router = new MockRouter();

    TestBed.configureTestingModule({
      providers: [
        IncidentTypesCreateViewModel,
        { provide: IncidentTypesService, useValue: svc },
        { provide: NotificationService, useValue: notif },
        { provide: Router, useValue: router }
      ]
    });

    vm = TestBed.inject(IncidentTypesCreateViewModel);
  });

  it('loadInitialData success sets allTypes and clears loading', () => {
    const dtos = [{ id: '1', name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: null } as any];
    (svc.getAll as any).and.returnValue(of(dtos));

    vm.loadInitialData();
    expect(vm.isLoading$.value).toBeFalse();
    expect(vm.allTypes$.value.length).toBe(1);
  });

  it('loadInitialData error notifies and clears loading', () => {
    (svc.getAll as any).and.returnValue(throwError(() => new Error('fail')));
    vm.loadInitialData();
    expect(notif.error).toHaveBeenCalled();
    expect(vm.isLoading$.value).toBeFalse();
  });

  it('onTargetLevelChanged filters parents correctly', () => {
    const all = [
      { id: '1', level: 1, name: 'R' } as any,
      { id: '2', level: 2, name: 'A' } as any,
      { id: '3', level: 2, name: 'B' } as any
    ];
    vm.allTypes$.next(all);

    vm.onTargetLevelChanged(1);
    expect(vm.availableParents$.value.length).toBe(0);

    vm.onTargetLevelChanged(3);
    expect(vm.availableParents$.value.length).toBe(2);
  });

  it('submit creates root and navigates on success', () => {
    (svc.create as any).and.callFake((_payload: any) => of({}));

    const data = { name: 'X', description: '', severityLevel: 'Minor', isChild: false, parentIncidentTypeId: null } as any;
    vm.submit(data);

    expect(svc.create).toHaveBeenCalled();
    expect(notif.success).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
  });

  it('submit creates child when isChild true and includes parent in payload', () => {
    let captured: any = null;
    (svc.create as any).and.callFake((p: any) => { captured = p; return of({}); });

    const data = { name: 'Child', description: '', severityLevel: 'Major', isChild: true, parentIncidentTypeId: 'P1' } as any;
    vm.submit(data);

    expect(svc.create).toHaveBeenCalled();
    expect(captured.parentIncidentType).toBeTruthy();
    expect(captured.parentIncidentType.parentIncidentTypeId).toBe('P1');
    expect(notif.success).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
  });

  it('submit with isChild true but missing parent id should create root (no parent in payload)', () => {
    let captured: any = null;
    (svc.create as any).and.callFake((p: any) => { captured = p; return of({}); });

    const data = { name: 'OrphanChild', description: 'd', severityLevel: 'Minor', isChild: true } as any;
    vm.submit(data);

    expect(svc.create).toHaveBeenCalled();
    // parentIncidentType should remain null because no parentIncidentTypeId provided
    expect(captured.parentIncidentType).toBeNull();
  });

  it('submit shows error and clears loading on failure', () => {
    (svc.create as any).and.returnValue(throwError(() => ({ error: { message: 'bad' } })));

    const data = { name: 'X', description: '', severityLevel: 'Minor', isChild: false } as any;
    vm.submit(data);

    expect(notif.error).toHaveBeenCalled();
    expect(vm.isLoading$.value).toBeFalse();
  });
});
