import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { VesselsUpdateComponent } from './vessels-update.component';
import { VesselsService } from '../data/vessels.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router, ActivatedRoute } from '@angular/router';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse, HttpClient } from '@angular/common/http';
import { DocksService } from '../../docks/data/docks.service';

function dto(imo: string, name: string, size = 100, type = 'TypeA', dockId: string | null = 'D001', operator = 'OpA') {
  return { imo, vesselName: name, size, vesselTypeName: type, dockId, shippingAgentId: operator } as any;
}

describe('VesselsUpdateComponent', () => {
  let fixture: ComponentFixture<VesselsUpdateComponent>;
  let component: VesselsUpdateComponent;
  let mockService: jasmine.SpyObj<VesselsService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockRoute: Partial<ActivatedRoute>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;
  let mockHttp: jasmine.SpyObj<HttpClient>;
  let mockDocks: jasmine.SpyObj<DocksService>;

  beforeEach(async () => {
    mockService = jasmine.createSpyObj('VesselsService', ['getByImo', 'update']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    mockHttp = jasmine.createSpyObj('HttpClient', ['get']);

    mockHttp.get.and.returnValue(of([{ VesselTypeName: 'TypeA' }, { VesselTypeName: 'TypeB' }]));

    // mock getByImo to return an existing vessel
    mockService.getByImo.and.returnValue(of(dto('1234567', 'Alpha', 200, 'TypeA', 'D001', 'OpA')));

    // mock docks service so validateVesselTypeAgainstDock returns true for TypeA
    mockDocks = jasmine.createSpyObj('DocksService', ['getById']);
    mockDocks.getById.and.returnValue(of({ dockId: 'D001', dockName: 'Dock D001', location: 'XLoc', length: 200, depth: 20, maxDraft: 10, vesselTypes: ['TypeA'] }));

    mockRoute = { snapshot: { paramMap: { get: () => '1234567' } } } as any;
    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    await TestBed.configureTestingModule({
      imports: [VesselsUpdateComponent],
      providers: [
        { provide: VesselsService, useValue: mockService },
        { provide: HttpClient, useValue: mockHttp },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT },
        { provide: DocksService, useValue: mockDocks }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselsUpdateComponent);
    component = fixture.componentInstance;
    // trigger ngOnInit and let lifecycle run; wait for async tasks to settle
    fixture.detectChanges();
    // wait for async tasks (http/get, patching) to settle
    await fixture.whenStable();
  });

  it('initializes with the item when id present', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.form).toBeTruthy();
    expect(component.form.get('imo')?.value).toBe('1234567');
    expect(component.error()).toBeNull();
  }));

  it('applies vessel type options from fetch', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.vesselTypesOptions).toContain('TypeA');
    expect(component.vesselTypesOptions).toContain('TypeB');
  }));

  it('submits update and navigates on success', async () => {
    mockService.update.and.returnValue(of(dto('1234567', 'Alpha Updated', 210, 'TypeA', 'D001', 'OpA')));

    component.form.get('vesselName')?.setValue('Alpha Updated');
    component.form.get('size')?.setValue(210);
    component.form.get('vesselTypeName')?.setValue('TypeA');
    component.form.get('shippingAgentId')?.setValue('OpA');

    await component.submit();
    // wait for navigation promise
    await Promise.resolve();

    expect(mockService.update).toHaveBeenCalledWith('1234567', jasmine.any(Object));
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/vessels']);
  });

  it('handles backend validation errors gracefully', async () => {
    // make the form valid so submit() calls update, then server returns validation errors
    component.form.get('vesselName')?.setValue('Valid Name');
    component.form.get('size')?.setValue(100);
    component.form.get('vesselTypeName')?.setValue('TypeA');
    // mock server to reply 400 with field errors
    const srvErr = new HttpErrorResponse({ status: 400, error: { errors: { vesselName: ['required'], size: ['invalid'] } } });
    mockService.update.and.returnValue(throwError(() => srvErr));

    await component.submit();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.error()).toBeTruthy();
    const ctrlName = component.form.get('vesselName');
    const ctrlSize = component.form.get('size');
    expect(ctrlName?.errors?.['server']).toContain('required');
    expect(ctrlSize?.errors?.['server']).toContain('invalid');
  });

  it('mapServerFieldToControl maps fields correctly', () => {
    const map = (s: string | null | undefined) => (component as any).mapServerFieldToControl(s);
    expect(map('imo')).toBe('imo');
    expect(map('vesselName')).toBe('vesselName');
    expect(map('size')).toBe('size');
    expect(map('vesselType')).toBe('vesselTypeName');
    expect(map('dock')).toBe('dockId');
    expect(map('shippingAgent')).toBe('shippingAgentId');
    expect(map('unknown')).toBeNull();
  });

  it('handleServerError attaches field errors and sets global message', () => {
    const err = { status: 400, error: { errors: { vesselName: ['required'], other: ['bad'] } } } as any;
    (component as any).handleServerError(err);

    const ctrl = component.form.get('vesselName');
    expect(ctrl?.errors).toBeTruthy();
    expect(ctrl?.errors?.['server']).toBe('required');
    expect(component.error()).toContain('other: bad');
  });

});
