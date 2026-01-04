import { TestBed } from '@angular/core/testing';
import { IncidentTypesUpdateViewModel } from './incident_types-update.view-model';
import { IncidentTypesService } from '../../services/incident-types.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

class MockService {
  getAll = jasmine.createSpy('getAll');
  getById = jasmine.createSpy('getById');
  update = jasmine.createSpy('update');
}
class MockNotification {
  success = jasmine.createSpy('success');
  error = jasmine.createSpy('error');
  show = jasmine.createSpy('show');
}
class MockRouter {
  navigate = jasmine.createSpy('navigate');
}

describe('IncidentTypesUpdateViewModel', () => {
  let vm: IncidentTypesUpdateViewModel;
  let svc: MockService;
  let notif: MockNotification;
  let router: MockRouter;

  beforeEach(() => {
    svc = new MockService();
    notif = new MockNotification();
    router = new MockRouter();

    TestBed.configureTestingModule({
      providers: [
        IncidentTypesUpdateViewModel,
        { provide: IncidentTypesService, useValue: svc },
        { provide: NotificationService, useValue: notif },
        { provide: Router, useValue: router }
      ]
    });

    vm = TestBed.inject(IncidentTypesUpdateViewModel);
  });

  it('loadData success sets current and all types', () => {
    const all = [{ id: '1', name: 'R', description: '', severityLevel: 'Minor', parentIncidentType: null } as any];
    const current = { id: '1', name: 'R', description: '', severityLevel: 'Minor', parentIncidentType: null } as any;
    (svc.getAll as any).and.returnValue(of(all));
    (svc.getById as any).and.returnValue(of(current));

    vm.loadData('1');
    expect(vm.isLoading$.value).toBeFalse();
    expect(vm.currentType$.value).toBeTruthy();
    expect(vm.allTypes$.value.length).toBe(1);
  });

  it('loadData error notifies and navigates back', () => {
    (svc.getAll as any).and.returnValue(throwError(() => new Error('x')));
    (svc.getById as any).and.returnValue(of({} as any));

    vm.loadData('1');
    expect(notif.error).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
  });

  it('onTargetLevelChanged excludes current and descendants', () => {
    // Setup a small tree: parent (1) -> child (2) -> grandchild (3)
    const all = [
      { id: '1', level: 1 } as any,
      { id: '2', level: 2, parentIncidentType: { parentIncidentTypeId: '1' } as any } as any,
      { id: '3', level: 3, parentIncidentType: { parentIncidentTypeId: '2' } as any } as any
    ];
    vm.allTypes$.next(all);

    vm.onTargetLevelChanged(2, '2');
    // level 2 requires parents of level 1; should exclude current '2' and descendants of '2' (3)
    expect(vm.availableParents$.value.every((p: any) => p.id !== '2' && p.id !== '3')).toBeTrue();
  });

  it('submit success without descendants navigates and notifies', () => {
    const beforeAll = [ { id: '1', level: 1, name: 'A', description: '', severityLevel: 'Minor' } as any ];
    vm.allTypes$.next(beforeAll);

    (svc.update as any).and.returnValue(of({}));
    (svc.getAll as any).and.returnValue(of(beforeAll));

    vm.submit('1', { name: 'A', description: '', severityLevel: 'Minor', isChild: false } as any);

    expect(notif.success).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
  });

  it('submit when level changed and descendants exist should update descendants and navigate', () => {
    // beforeAll has id 1 level 1 and child id 2 level2
    const beforeAll = [ { id: '1', level: 1, name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: null } as any,
                        { id: '2', level: 2, name: 'B', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: '1' } as any } as any ];
    vm.allTypes$.next(beforeAll);

    (svc.update as any).and.returnValue(of({}));
    // after first update, server returns all with changed levels (simulate level change)
    const afterAll = [ { id: '1', level: 2, name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: 'X' } as any } as any,
                       { id: '2', level: 3, name: 'B', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: '1' } as any } as any ];
    // First getAll after update
    (svc.getAll as any).and.returnValues(of(afterAll), of(afterAll));
    // svc.update for descendants should return observables that complete
    (svc.update as any).and.returnValue(of({}));

    vm.submit('1', { name: 'A', description: '', severityLevel: 'Minor', isChild: false } as any);

    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
    expect(notif.success).toHaveBeenCalled();
  });

  it('submit shows error and clears loading on update failure', () => {
    (svc.update as any).and.returnValue(throwError(() => ({ error: { message: 'bad' } })));
    vm.submit('1', { name: 'X', description: '', severityLevel: 'Minor' } as any);

    expect(notif.error).toHaveBeenCalled();
    expect(vm.isLoading$.value).toBeFalse();
  });

  it('if descendant updates fail show warning and navigate', () => {
    const beforeAll = [ { id: '1', level: 1, name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: null } as any,
                        { id: '2', level: 2, name: 'B', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: '1' } as any } as any ];
    vm.allTypes$.next(beforeAll);

    (svc.update as any).and.returnValue(of({}));
    const afterAll = [ { id: '1', level: 2, name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: 'X' } as any } as any,
                       { id: '2', level: 3, name: 'B', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: '1' } as any } as any ];
    (svc.getAll as any).and.returnValues(of(afterAll));
    // Make descendant updates fail by returning throwError on forkJoin updates sequence - to simulate, we'll make update return throwError on second call
    let call = 0;
    (svc.update as any).and.callFake(() => { call++; if (call > 1) return throwError(() => new Error('fail')); return of({}); });

    vm.submit('1', { name: 'A', description: '', severityLevel: 'Minor', isChild: false } as any);

    expect(notif.show).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
  });

  it('submit handles getAll error after update by notifying success and navigating', () => {
    const beforeAll = [ { id: '1', level: 1, name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: null } as any ];
    vm.allTypes$.next(beforeAll);

    (svc.update as any).and.returnValue(of({}));
    (svc.getAll as any).and.returnValue(throwError(() => new Error('fail')));

    vm.submit('1', { name: 'A', description: '', severityLevel: 'Minor', isChild: false } as any);

    expect(router.navigate).toHaveBeenCalledWith(['/incident-types']);
    expect(notif.success).toHaveBeenCalled();
  });
});
