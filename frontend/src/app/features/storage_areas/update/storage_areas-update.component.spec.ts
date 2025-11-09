import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { StorageAreasUpdateComponent } from './storage_areas-update.component';
import { StorageAreasService } from '../data/storage_areas.service';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { DocksService } from '../../docks/data/docks.service';

describe('StorageAreasUpdateComponent', () => {
  let fixture: ComponentFixture<StorageAreasUpdateComponent>;
  let component: StorageAreasUpdateComponent;
  let mockService: jasmine.SpyObj<StorageAreasService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockT: Partial<TranslationService>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  const fakeRoute = {
    snapshot: {
      paramMap: { get: (_: string) => null },
      queryParamMap: { get: (_: string) => null }
    }
  } as unknown as ActivatedRoute;

  beforeEach(async () => {
    mockService = jasmine.createSpyObj('StorageAreasService', [
      'getAll', 'getByStorageId', 'setDistance', 'addContainer', 'removeContainer', 'update', 'removeDistance'
    ]);
    mockService.getAll.and.returnValue(of([]));
    // use a realistic StorageAreaDto default to satisfy typings
    const defaultDto = {
      storageId: '',
      ocuppancy: 0,
      storageType: '',
      capacity: 0,
      location: '',
      rows: 0,
      bays: 0,
      tiers: 0,
      containerId: [],
      distances: {}
    } as any;
    mockService.getByStorageId.and.returnValue(of(defaultDto));
    mockService.setDistance.and.returnValue(of(defaultDto));
    mockService.addContainer.and.returnValue(of(defaultDto));
    mockService.removeContainer.and.returnValue(of(defaultDto));
    mockService.update.and.returnValue(of(defaultDto));
    mockService.removeDistance.and.returnValue(of(defaultDto));

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));

    mockT = { translate: (k: string) => k };
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    const docksMock = jasmine.createSpyObj('DocksService', { getAll: of([{ dockName: 'DockA' }, { dockName: 'DockB' }]) });
    await TestBed.configureTestingModule({
       imports: [StorageAreasUpdateComponent],
       providers: [
         { provide: StorageAreasService, useValue: mockService },
         { provide: ActivatedRoute, useValue: fakeRoute },
         { provide: Router, useValue: mockRouter },
         { provide: TranslationService, useValue: mockT },
         { provide: NotificationService, useValue: mockNotif },
         { provide: DocksService, useValue: docksMock }
       ]
     }).compileComponents();

    fixture = TestBed.createComponent(StorageAreasUpdateComponent);
    component = fixture.componentInstance;

    // allow async init to complete
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('should compute capacity correctly and refreshCapacity updates form control', () => {
    component.form.get('rows')!.setValue(2);
    component.form.get('bays')!.setValue(3);
    component.form.get('tiers')!.setValue(4);

    const cap = (component as any).computeCapacity();
    expect(cap).toBe(24);

    component.refreshCapacity();
    expect(component.form.get('capacity')!.value).toBe(24);
  });

  it('onSetDistance calls service.setDistance and reloads item', async () => {
    // prepare service to return an item on getByStorageId so loadItem can run
    const item = {
      storageId: 'S1',
      distances: { DockA: 10 },
      containerId: [],
      rows: 1, bays: 1, tiers: 1,
      capacity: 1, storageType: 'X', location: 'Y'
    } as any;
    mockService.getByStorageId.and.returnValue(of(item));

    // set storageId in form
    component.form.patchValue({ storageId: 'S1' });
    component.distanceDock = 'DockB';
    component.distanceMeters = 25;

    await component.onSetDistance();

    expect(mockService.setDistance).toHaveBeenCalledWith('S1', 'DockB', 25);
    expect(mockService.getByStorageId).toHaveBeenCalled();
  });

  it('onAddContainer calls service.addContainer and reloads item', async () => {
    const item = {
      storageId: 'S2',
      distances: {},
      containerId: ['C1'],
      rows: 1, bays: 1, tiers: 1,
      capacity: 1, storageType: 'X', location: 'Y'
    } as any;
    mockService.getByStorageId.and.returnValue(of(item));

    component.form.patchValue({ storageId: 'S2' });
    component.containerToAdd = 'C2';

    await component.onAddContainer();

    expect(mockService.addContainer).toHaveBeenCalledWith('S2', 'C2');
    expect(mockService.getByStorageId).toHaveBeenCalled();
  });

  it('onUpdateDistance updates meters and reloads item', async () => {
    const id = 'S3';
    component.form.patchValue({ storageId: id });
    component.distances = [{ dock: 'DockA', meters: 10 }];
    component.distancesEditable = { DockA: 30 };
    mockService.getByStorageId.and.returnValue(of({
      storageId: id,
      distances: { DockA: 30 },
      containerId: [], rows: 1, bays: 1, tiers: 1, capacity: 1, storageType: 'X', location: 'Y'
    } as any));

    await component.onUpdateDistance('DockA');

    expect(mockService.setDistance).toHaveBeenCalledWith(id, 'DockA', 30);
    expect(mockService.getByStorageId).toHaveBeenCalled();
  });

  it('toggleEditDistance cancels edit and resets editable value', () => {
    component.distances = [{ dock: 'D1', meters: 42 }];
    component.distancesEditable = { D1: 99 };
    component.editingDistance = { D1: true };

    component.toggleEditDistance('D1');

    expect(component.editingDistance['D1']).toBeFalse();
    expect(component.distancesEditable['D1']).toBe(42);
  });

  it('toggleEditContainer cancels edits and resets containersEditable to original id', () => {
    component.containers = ['Orig'];
    component.containersEditable = { Orig: 'Edited' };
    component.editingContainer = { Orig: true };

    component.toggleEditContainer('Orig');

    expect(component.editingContainer['Orig']).toBeFalse();
    expect(component.containersEditable['Orig']).toBe('Orig');
  });

  it('onUpdateContainer removes old and adds new id then reloads item', async () => {
    const id = 'S4';
    component.form.patchValue({ storageId: id });
    component.containers = ['C-old'];
    component.containersEditable = { 'C-old': 'C-new' };

    await component.onUpdateContainer('C-old');

    expect(mockService.removeContainer).toHaveBeenCalledWith(id, 'C-old');
    expect(mockService.addContainer).toHaveBeenCalledWith(id, 'C-new');
    expect(mockService.getByStorageId).toHaveBeenCalled();
  });

  it('onRemoveContainer calls service only when confirmed', async () => {
    const id = 'S5';
    component.form.patchValue({ storageId: id });

    // cancel path
    spyOn(window, 'confirm').and.returnValue(false);
    await component.onRemoveContainer('C1');
    expect(mockService.removeContainer).not.toHaveBeenCalledWith(id, 'C1');

    // confirm path
    (window.confirm as jasmine.Spy).and.returnValue(true);
    await component.onRemoveContainer('C1');
    expect(mockService.removeContainer).toHaveBeenCalledWith(id, 'C1');
  });

  it('onRemoveDistance calls service only when confirmed', async () => {
    const id = 'S6';
    component.form.patchValue({ storageId: id });
    spyOn(window, 'confirm').and.returnValue(true);

    await component.onRemoveDistance('DockZ');
    expect(mockService.removeDistance).toHaveBeenCalledWith(id, 'DockZ');
  });

  it('canSave returns true only when id exists, form valid and capacity > 0', () => {
    // invalid initially (no id, capacity 0)
    expect(component.canSave()).toBeFalse();
    // provide valid values
    component.form.patchValue({ storageId: 'SS', storageType: 'Type', location: 'Loc', rows: 1, bays: 2, tiers: 3 });
    component.refreshCapacity();
    expect(component.form.valid).toBeTrue();
    expect(component.canSave()).toBeTrue();
  });

  it('submit happy path calls service.update and navigates', async () => {
    component.form.patchValue({
      storageId: 'S100',
      storageType: 'T',
      location: 'L',
      rows: 2,
      bays: 2,
      tiers: 2
    });
    // update already returns defaultDto; ensure navigate is called
    await component.submit();
    expect(mockService.update).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/storage-areas/list']);
    expect(mockNotif.success).toHaveBeenCalled();
  });

  it('submit with invalid form sets error and not call update', async () => {
    // Provide id so submit executes validation, leave required fields blank
    component.form.patchValue({ storageId: 'BAD', storageType: '', location: '' });
    await component.submit();
    expect(mockService.update).not.toHaveBeenCalled();
    // Error should be set on component
    expect(component.error()).toBeTruthy();
    // Optional: allow notification error call but don't fail if environment suppresses
    if (mockNotif.error.calls) {
      expect(mockNotif.error.calls.count()).toBeGreaterThan(0);
    }
  });

  it('submit with server validation error maps errors to controls', async () => {
    component.form.patchValue({
      storageId: 'S200',
      storageType: 'T',
      location: 'L',
      rows: 1,
      bays: 1,
      tiers: 1
    });
    const serverErr = {
      status: 400,
      error: {
        errors: {
          storageId: ['Already exists'],
          tiers: ['Too low']
        }
      }
    };
    mockService.update.and.returnValue(throwError(() => serverErr));

    await component.submit();

    const idCtrl = component.form.get('storageId');
    const tiersCtrl = component.form.get('tiers');
    expect(idCtrl?.errors?.['server']).toBeTruthy();
    expect(tiersCtrl?.errors?.['server']).toBeTruthy();
    // Component shows field-level errors only (no global message for 400)
    expect(component.error()).toBeFalsy();
  });

  it('mapServerFieldToControl maps common fields', () => {
    const map = (component as any).mapServerFieldToControl.bind(component);
    expect(map('storageId')).toBe('storageId');
    expect(map('storagetype')).toBe('storageType');
    expect(map('occu')).toBe('ocuppancy');
    expect(map('capacity')).toBe('capacity');
    expect(map('rows')).toBe('rows');
    expect(map('bays')).toBe('bays');
    expect(map('tiers')).toBe('tiers');
  });

});
