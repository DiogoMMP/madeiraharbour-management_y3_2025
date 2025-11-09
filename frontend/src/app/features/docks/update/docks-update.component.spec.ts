import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DocksUpdateComponent } from './docks-update.component';
import { DocksService } from '../data/docks.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { NotificationService } from '../../../services/notification/notification.service';

/**
 * Helper to create a dock DTO
 * @param id id
 * @param name name
 * @param location location
 * @param vesselTypes vessel types
 * @returns dock DTO
 */
function dto(id: string, name: string, location: string, vesselTypes: string[] = []) {
  return { dockId: id, dockName: name, location, vesselTypes } as any;
}

/**
 * Tests for DocksUpdateComponent
 */
describe('DocksUpdateComponent', () => {
  let fixture: ComponentFixture<DocksUpdateComponent>;
  let component: DocksUpdateComponent;
  let mockService: jasmine.SpyObj<DocksService>;
  let mockHttp: jasmine.SpyObj<HttpClient>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockRoute: Partial<ActivatedRoute>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;

  /**
   * Setup before each test
   */
  beforeEach(async () => {
    mockService = jasmine.createSpyObj('DocksService', ['getAll', 'getById', 'update']);
    mockHttp = jasmine.createSpyObj('HttpClient', ['get']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    mockHttp.get.and.returnValue(of([{ VesselTypeName: 'TypeA' }, { VesselTypeName: 'TypeB' }]));
    mockService.getById.and.returnValue(of(dto('D00010', 'Existing Dock', 'North', ['TypeA'])));
    mockService.getAll.and.returnValue(of([dto('D00010', 'Existing Dock', 'North', ['TypeA'])]));

    mockRoute = { snapshot: { paramMap: { get: () => 'D00010' } } } as any;

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    await TestBed.configureTestingModule({
      imports: [DocksUpdateComponent],
      providers: [
        { provide: DocksService, useValue: mockService },
        { provide: HttpClient, useValue: mockHttp },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DocksUpdateComponent);
    component = fixture.componentInstance;
    // Explicitly run the component initialization and wait for async loads to complete
    await component.init();
    fixture.detectChanges();
  });

  /**
   * Test initialization with existing item
   */
  it('initializes with the item when id present', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.item()).toBeTruthy();
    expect(component.form.get('dockId')?.value).toBe('D00010');
  }));

  /**
   * Test application of local vessel type options
   */
  it('applies local vessel type options', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.vesselTypesOptions()).toContain('TypeA');
  }));

  /**
   * Test submission of update
   */
  it('submits update and navigates on success', async () => {
    mockService.update.and.returnValue(of(dto('D00010', 'Updated', 'North', ['TypeA'])));

    component.form.get('dockName')?.setValue('Updated');
    component.form.get('location')?.setValue('North');
    (component.form.get('length') as any)?.setValue(10 as any);
    (component.form.get('depth') as any)?.setValue(2 as any);
    (component.form.get('maxDraft') as any)?.setValue(1 as any);
    component.form.get('vesselTypes')?.setValue(['TypeA']);

    await component.submit();
    // wait for navigation Promise to resolve
    await Promise.resolve();

    expect(mockService.update).toHaveBeenCalled();
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/docks']);
  });

  /**
   * Test handling of backend validation errors
   */
  it('handles backend validation errors gracefully', async () => {
    const srvErr = { status: 400, error: { errors: { dockName: ['required'] } } } as any;
    mockService.update.and.returnValue(throwError(() => srvErr));

    component.form.get('dockName')?.setValue('');
    await component.submit();
    fixture.detectChanges();

    expect(component.error()).toBeTruthy();
  });

  /**
   * Test loadList success scenario
   */
  it('loadList populates items and clears error on success', async () => {
    const list = [dto('D1', 'Dock1', 'X', ['TypeA'])];
    mockService.getAll.and.returnValue(of(list));

    await component.loadList();

    expect(component.items()).toEqual(list);
    expect(component.error()).toBeNull();
    expect(component.loading()).toBeFalse();
  });

  /**
   * Test loadList failure scenario
   */
  it('loadList sets error on failure', async () => {
    mockService.getAll.and.returnValue(throwError(() => ({ message: 'boom' })));
    await component.loadList();
    expect(component.items()).toEqual([]);
    expect(component.error()).toBe('ERRORS.FAILED_LOAD');
    expect(component.loading()).toBeFalse();
  });

  /**
   * Test toggleVesselType method
   */
  it('toggleVesselType toggles without event and with event', fakeAsync(() => {
    // start empty
    component.form.get('vesselTypes')?.setValue([]);

    // toggle without event -> add
    component.toggleVesselType('TypeA');
    expect(component.form.get('vesselTypes')?.value).toContain('TypeA');

    // toggle without event -> remove
    component.toggleVesselType('TypeA');
    expect(component.form.get('vesselTypes')?.value).not.toContain('TypeA');

    // with checked event true -> add
    const evCheck = { target: { checked: true } } as unknown as Event;
    component.toggleVesselType('TypeB', evCheck);
    expect(component.form.get('vesselTypes')?.value).toContain('TypeB');

    // with checked event false -> remove
    const evUncheck = { target: { checked: false } } as unknown as Event;
    component.toggleVesselType('TypeB', evUncheck);
    expect(component.form.get('vesselTypes')?.value).not.toContain('TypeB');
  }));

  /**
   * Test back() method
   */
  it('back() navigates to /docks', () => {
    component.back();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/docks']);
  });

  /**
   * Test mapServerFieldToControl method
   */
  it('mapServerFieldToControl maps server fields correctly', () => {
    const map = (s: string | null | undefined) => (component as any).mapServerFieldToControl(s);
    expect(map('dockName')).toBe('dockName');
    expect(map('name')).toBe('dockName');
    expect(map('location')).toBe('location');
    expect(map('length')).toBe('length');
    expect(map('depth')).toBe('depth');
    expect(map('maxDraft')).toBe('maxDraft');
    expect(map('vesselType')).toBe('vesselTypes');
    expect(map('unknown')).toBeNull();
  });

  /**
   * Test handleServerError method
   */
  it('handleServerError attaches field errors and global messages', () => {
    // reset form errors
    component.form.get('dockName')?.setErrors(null);
    const err = {
      status: 400,
      error: {
        errors: {
          dockName: ['required'],
          other: ['bad']
        }
      }
    } as any;

    (component as any).handleServerError(err);

    // field error attached
    const ctrl = component.form.get('dockName');
    expect(ctrl?.errors).toBeTruthy();
    expect(ctrl?.errors?.['server']).toBe('required');

    // global should contain 'other: bad'
    expect(component.error()).toContain('other: bad');
  });
});
