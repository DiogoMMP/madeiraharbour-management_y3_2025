import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DocksRegisterComponent } from './docks-register.component';
import { DocksService } from '../data/docks.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

/**
 * Creates a Dock DTO object.
 * @param id id
 * @param name name
 * @param location location
 * @param vesselTypes vessel types
 */
function dto(id: string, name: string, location: string, vesselTypes: string[] = []) {
  return { dockId: id, dockName: name, location, vesselTypes } as any;
}

/**
 * Tests for DocksRegisterComponent.
 */
describe('DocksRegisterComponent', () => {
  let fixture: ComponentFixture<DocksRegisterComponent>;
  let component: DocksRegisterComponent;
  let mockService: jasmine.SpyObj<DocksService>;
  let mockHttp: jasmine.SpyObj<HttpClient>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;

  /**
   * Setup before each test.
   */
  beforeEach(async () => {
    mockService = jasmine.createSpyObj('DocksService', ['create']);
    mockHttp = jasmine.createSpyObj('HttpClient', ['get']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);

    // vessel types returned by API
    mockHttp.get.and.returnValue(of([{ VesselTypeName: 'TypeA' }, { VesselTypeName: 'TypeB' }]));

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    const mockRoute = { snapshot: { paramMap: { get: (k?: string) => null } } } as any;

    await TestBed.configureTestingModule({
      imports: [DocksRegisterComponent],
      providers: [
        { provide: DocksService, useValue: mockService },
        { provide: HttpClient, useValue: mockHttp },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DocksRegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Tests that vessel types are loaded and form is initialized.
   */
  it('loads vessel types and initializes the form', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.vesselTypesOptions).toContain('TypeA');
    expect(component.vesselTypesOptions).toContain('TypeB');
    expect(component.form).toBeTruthy();
  }));

  /**
   * Tests that submitting an empty form shows validation errors.
   */
  it('shows validation error when submitting empty form', async () => {
    await component.submit();

    expect(component.formSubmitted).toBeTrue();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Tests that submitting a valid form calls the create service and navigates on success.
   */
  it('submits valid form and navigates on success', async () => {
    // prepare mock create success
    mockService.create.and.returnValue(of(dto('D12345', 'My Dock', 'Here', ['TypeA'])));

    // fill form with valid values
    component.form.get('dockId')?.setValue('D12345');
    component.form.get('dockName')?.setValue('My Dock');
    component.form.get('location')?.setValue('Here');
    component.form.get('length')?.setValue(100);
    component.form.get('depth')?.setValue(10);
    component.form.get('maxDraft')?.setValue(5);
    component.form.get('vesselTypes')?.setValue(['TypeA']);

    fixture.detectChanges();

    await component.submit();
    await Promise.resolve();

    expect(mockService.create).toHaveBeenCalled();
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/docks']);
  });

  /**
   * Tests that server validation errors on 400 response are attached to form controls.
   */
  it('attaches server validation errors to controls on 400', async () => {
    const serverErr = new HttpErrorResponse({
      status: 400,
      error: { errors: { dockName: ['required'] } }
    });
    mockService.create.and.returnValue(throwError(() => serverErr));

    // fill form with values that would otherwise be accepted
    component.form.get('dockId')?.setValue('D54321');
    component.form.get('dockName')?.setValue('Bad Dock');
    component.form.get('location')?.setValue('Nowhere');
    component.form.get('length')?.setValue(10);
    component.form.get('depth')?.setValue(2);
    component.form.get('maxDraft')?.setValue(1);
    component.form.get('vesselTypes')?.setValue(['TypeA']);

    await component.submit();
    fixture.detectChanges();

    const ctrl = component.form.get('dockName');
    expect(ctrl?.errors).toBeTruthy();
    expect(ctrl?.errors?.['server']).toContain('required');
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Tests that toggleVesselType correctly selects, deselects, and avoids duplicates.
   */
  it('toggleVesselType selects, deselects and avoids duplicates', fakeAsync(() => {
    // ensure vessel types loaded
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    // start with empty selection
    component.form.get('vesselTypes')?.setValue([]);

    const evCheck = { target: { checked: true } } as unknown as Event;
    component.toggleVesselType('TypeA', evCheck);
    expect(component.form.get('vesselTypes')?.value).toContain('TypeA');

    // toggling checked again should not duplicate
    component.toggleVesselType('TypeA', evCheck);
    const arr1 = component.form.get('vesselTypes')?.value || [];
    expect(arr1.filter((x: string) => x === 'TypeA').length).toBe(1);

    // now uncheck
    const evUncheck = { target: { checked: false } } as unknown as Event;
    component.toggleVesselType('TypeA', evUncheck);
    expect(component.form.get('vesselTypes')?.value).not.toContain('TypeA');
  }));
});
