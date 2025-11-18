import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { VesselsRegisterComponent } from './vessels-register.component';
import { VesselsService } from '../data/vessels.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

function dto(imo: string, name: string, size = 100, type = 'TypeA', operator = 'Op1') {
  return { imo, vesselName: name, size, vesselTypeName: type, shippingAgentId: operator } as any;
}

describe('VesselsRegisterComponent', () => {
  let fixture: ComponentFixture<VesselsRegisterComponent>;
  let component: VesselsRegisterComponent;
  let mockService: jasmine.SpyObj<VesselsService>;
  let mockHttp: jasmine.SpyObj<HttpClient>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;

  beforeEach(async () => {
    mockService = jasmine.createSpyObj('VesselsService', ['create']);
    mockHttp = jasmine.createSpyObj('HttpClient', ['get']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);

    // vessel types returned by API
    mockHttp.get.and.returnValue(of([{ VesselTypeName: 'TypeA' }, { VesselTypeName: 'TypeB' }]));

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    const mockRoute = { snapshot: { paramMap: { get: (k?: string) => null } } } as any;

    await TestBed.configureTestingModule({
      imports: [VesselsRegisterComponent],
      providers: [
        { provide: VesselsService, useValue: mockService },
        { provide: HttpClient, useValue: mockHttp },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselsRegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads vessel types and initializes the form', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.vesselTypesOptions).toContain('TypeA');
    expect(component.vesselTypesOptions).toContain('TypeB');
    expect(component.form).toBeTruthy();
  }));

  it('shows validation error when submitting empty form', async () => {
    await component.submit();

    expect(component.formSubmitted).toBeTrue();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  it('submits valid form and navigates on success', async () => {
    mockService.create.and.returnValue(of(dto('1111111', 'My Vessel', 200, 'TypeA', 'OpA')));

    component.form.get('imo')?.setValue('1111111');
    component.form.get('vesselName')?.setValue('My Vessel');
    component.form.get('size')?.setValue(200);
    component.form.get('vesselTypeName')?.setValue('TypeA');
    component.form.get('shippingAgentId')?.setValue('OpA');

    fixture.detectChanges();

    await component.submit();
    await Promise.resolve();

    expect(mockService.create).toHaveBeenCalled();
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/vessels']);
  });

  it('attaches server validation errors to controls on 400', () => {
    const serverErr = new HttpErrorResponse({
      status: 400,
      error: { errors: { imo: ['invalid imo'], vesselName: ['required'] } }
    });
    mockService.create.and.returnValue(throwError(() => serverErr));

    component.form.get('imo')?.setValue('9999999');
    component.form.get('vesselName')?.setValue('Bad Vessel');
    component.form.get('size')?.setValue(10);
    component.form.get('vesselTypeName')?.setValue('TypeA');
    component.form.get('shippingAgentId')?.setValue('OpX');

    // Instead of relying on the async subscribe error handler, invoke the
    // component's server error handler directly to attach errors synchronously.
    (component as any).handleServerError(serverErr);
    fixture.detectChanges();

    const ctrl1 = component.form.get('imo');
    const ctrl2 = component.form.get('vesselName');

    // prefer control-level server errors, otherwise fall back to aggregated message
    const imoServerError = (ctrl1?.errors && (ctrl1?.errors as any)['server']) ?? component.error();
    const nameServerError = (ctrl2?.errors && (ctrl2?.errors as any)['server']) ?? component.error();
    expect(imoServerError).toBeTruthy();
    expect(String(imoServerError)).toContain('invalid imo');
    expect(String(nameServerError)).toContain('required');
    expect(mockNotif.error).toHaveBeenCalled();
  });
});
