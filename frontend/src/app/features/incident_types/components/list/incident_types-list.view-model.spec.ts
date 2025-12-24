import { TestBed } from '@angular/core/testing';
import { IncidentTypesListViewModel } from './incident_types-list.view-model';
import { IncidentTypesService } from '../../services/incident-types.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { of, throwError } from 'rxjs';
import { IncidentTypeDto } from '../../dto/incident-type.dto';
import { IncidentTypeModel } from '../../models/incident-type.model';

class MockService {
  getAll = jasmine.createSpy('getAll');
  delete = jasmine.createSpy('delete');
}

class MockNotification {
  success = jasmine.createSpy('success');
  error = jasmine.createSpy('error');
}

describe('IncidentTypesListViewModel', () => {
  let vm: IncidentTypesListViewModel;
  let svc: MockService;
  let notif: MockNotification;

  beforeEach(() => {
    svc = new MockService();
    notif = new MockNotification();

    TestBed.configureTestingModule({
      providers: [
        IncidentTypesListViewModel,
        { provide: IncidentTypesService, useValue: svc },
        { provide: NotificationService, useValue: notif }
      ]
    });

    vm = TestBed.inject(IncidentTypesListViewModel);
  });

  it('mapToModel should calculate level correctly', () => {
    const dto: IncidentTypeDto = { id: '1', name: 'Root', description: '', severityLevel: 'Minor', parentIncidentType: null } as any;
    const model = (vm as any).mapToModel(dto) as IncidentTypeModel;
    expect(model.level).toBe(1);

    const childDto: IncidentTypeDto = { id: '2', name: 'Child', description: '', severityLevel: 'Minor', parentIncidentType: { parentIncidentTypeId: '1', level: 1 } as any } as any;
    const childModel = (vm as any).mapToModel(childDto) as IncidentTypeModel;
    expect(childModel.level).toBe(2);
  });

  it('setFilterLevel should clamp and parse values', () => {
    vm.setFilterLevel('');
    expect(vm.filterLevel$.value).toBeNull();

    vm.setFilterLevel('3.9');
    expect(vm.filterLevel$.value).toBe(3);

    vm.setFilterLevel('0');
    expect(vm.filterLevel$.value).toBe(1);

    vm.setFilterLevel('abc');
    expect(vm.filterLevel$.value).toBeNull();
  });

  it('buildTree flat view filters name and severity', () => {
    const items: IncidentTypeModel[] = [
      { id: '1', name: 'Alpha', description: '', severityLevel: 'Minor', level: 1 } as any,
      { id: '2', name: 'Beta', description: '', severityLevel: 'Major', level: 1 } as any
    ];

    const res = (vm as any).buildTree(items, 'alp', null, '', '', '', 'flat');
    expect(res.length).toBe(1);
    expect(res[0].id).toBe('1');

    const res2 = (vm as any).buildTree(items, '', null, '', 'major', '', 'flat');
    expect(res2.length).toBe(1);
    expect(res2[0].id).toBe('2');
  });

  it('buildTree name/severity in tree mode returns flat filtered list', () => {
    const items: IncidentTypeModel[] = [
      { id: '1', name: 'Alpha', description: '', severityLevel: 'Minor', level: 1 } as any,
      { id: '2', name: 'Beta', description: '', severityLevel: 'Major', level: 1 } as any
    ];

    const res = (vm as any).buildTree(items, 'bet', null, '', '', '', 'tree');
    expect(res.length).toBe(1);
    expect(res[0].id).toBe('2');
  });

  it('buildTree level filter returns nodes at level with children expanded', () => {
    const items: IncidentTypeModel[] = [
      { id: '1', name: 'Root', description: '', severityLevel: 'Minor', level: 1 } as any,
      { id: '2', name: 'Child', description: '', severityLevel: 'Minor', level: 2, parentIncidentType: { parentIncidentTypeId: '1', level: 1 } as any } as any
    ];

    const res = (vm as any).buildTree(items, '', 1, '', '', '', 'tree');
    expect(res.length).toBe(1);
    expect(res[0].id).toBe('1');
    expect(res[0].isExpanded).toBeTrue();
  });

  it('buildTree parentId returns subtree or empty', () => {
    const items: IncidentTypeModel[] = [
      { id: '1', name: 'Root', description: '', severityLevel: 'Minor', level: 1 } as any,
      { id: '2', name: 'Child', description: '', severityLevel: 'Minor', level: 2, parentIncidentType: { parentIncidentTypeId: '1', level: 1 } as any } as any
    ];

    const res = (vm as any).buildTree(items, '', null, '', '', '1', 'tree');
    expect(res.length).toBe(1);
    expect(res[0].id).toBe('1');
    expect(res[0].isExpanded).toBeTrue();

    const res2 = (vm as any).buildTree(items, '', null, '', '', 'no', 'tree');
    expect(res2.length).toBe(0);
  });

  it('buildTree id filter exact and substring handling', () => {
    const items: IncidentTypeModel[] = [
      { id: 'parent', name: 'P', description: '', severityLevel: 'Minor', level: 1 } as any,
      { id: 'child', name: 'C', description: '', severityLevel: 'Minor', level: 2, parentIncidentType: { parentIncidentTypeId: 'parent', level: 1 } as any } as any,
      { id: 'other', name: 'O', description: '', severityLevel: 'Minor', level: 1 } as any
    ];

    const res = (vm as any).buildTree(items, '', null, 'parent', '', '', 'tree');
    expect(res.length).toBe(1);
    expect(res[0].id).toBe('parent');
    expect(res[0].isExpanded).toBeTrue();

    const res2 = (vm as any).buildTree(items, '', null, 'hild', '', '', 'tree');
    expect(res2.length).toBe(1);
    expect(res2[0].id).toBe('child');
  });

  it('loadData success and error notify', () => {
    const dto: IncidentTypeDto[] = [{ id: '1', name: 'A', description: '', severityLevel: 'Minor', parentIncidentType: null } as any];
    (svc.getAll as any).and.returnValue(of(dto));

    vm.loadData();
    expect(vm.isLoading$.value).toBeFalse();
    expect(vm.rawData$.value.length).toBe(1);

    (svc.getAll as any).and.returnValue(throwError(() => new Error('fail')));
    vm.loadData();
    expect(notif.error).toHaveBeenCalled();
    expect(vm.isLoading$.value).toBeFalse();
  });

  it('deleteItem should call delete and reload or show error', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    const item = { id: '1', name: 'I', level: 1 } as any;

    (svc.delete as any).and.returnValue(of({}));
    (svc.getAll as any).and.returnValue(of([]));

    vm.deleteItem(item);
    expect(notif.success).toHaveBeenCalled();

    (svc.delete as any).and.returnValue(throwError(() => ({ error: { message: 'bad' } })));
    vm.deleteItem(item);
    expect(notif.error).toHaveBeenCalled();
  });
});
