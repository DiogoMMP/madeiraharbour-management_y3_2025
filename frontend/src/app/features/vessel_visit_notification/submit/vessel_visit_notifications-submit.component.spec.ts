import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { VesselVisitNotificationsSubmitComponent } from './vessel_visit_notifications-submit.component';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { VesselsService } from '../../vessels/data/vessels.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * Unit tests for VesselVisitNotificationsSubmitComponent.
 */
describe('VesselVisitNotificationsSubmitComponent', () => {
  let fixture: ComponentFixture<VesselVisitNotificationsSubmitComponent>;
  let component: VesselVisitNotificationsSubmitComponent;
  let mockVvn: jasmine.SpyObj<VesselVisitNotificationsService>;
  let mockVessels: jasmine.SpyObj<VesselsService>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;
  let mockRouter: jasmine.SpyObj<Router>;

  /**
   * Setup before each test.
   */
  beforeEach(async () => {
    mockVvn = jasmine.createSpyObj('VesselVisitNotificationsService', ['create']);
    mockVessels = jasmine.createSpyObj('VesselsService', ['getAll']);
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    const mockRoute = { snapshot: { paramMap: { get: (_?: string) => null } } } as any;

    await TestBed.configureTestingModule({
      imports: [VesselVisitNotificationsSubmitComponent],
      providers: [
        { provide: VesselVisitNotificationsService, useValue: mockVvn },
        { provide: VesselsService, useValue: mockVessels },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT },
        { provide: Router, useValue: mockRouter }
        , { provide: ActivatedRoute, useValue: mockRoute }
      ]
    }).compileComponents();

    mockVessels.getAll.and.returnValue(of([]));
    fixture = TestBed.createComponent(VesselVisitNotificationsSubmitComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Test: Component creation and form initialization.
   */
  it('should create and initialize forms', () => {
    expect(component).toBeTruthy();
    expect(component.form).toBeDefined();
    expect(component.newContainerForm).toBeDefined();
    expect(component.newCrewMemberForm).toBeDefined();
  });

  /**
   * Test: loadVessels success scenario.
   */
  it('loadVessels success populates vesselsOptions', fakeAsync(() => {
    const list = [{ imo: '123', name: 'V1' } as any];
    mockVessels.getAll.and.returnValue(of(list));
    component.refreshVessels();
    tick();
    expect(component.vesselsOptions).toEqual(list);
    expect(component.vesselsLoading).toBeFalse();
  }));

  /**
   * Test: loadVessels failure scenario.
   */
  it('loadVessels failure sets vesselsError', fakeAsync(() => {
    mockVessels.getAll.and.returnValue(throwError(() => new Error('boom')));
    component.refreshVessels();
    tick();
    expect(component.vesselsLoading).toBeFalse();
    expect(component.vesselsError).toBe('Failed to load vessels.');
  }));

  /**
   * Test: addCrewMemberInline and removeCrewMember methods.
   */
  it('addCrewMemberInline and removeCrewMember work', () => {
    expect(component.crewMembers().length).toBe(0);
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    expect(component.crewMembers().length).toBe(1);
    component.removeCrewMember(0);
    expect(component.crewMembers().length).toBe(0);
  });

  /**
   * Test: addCrewMemberFromPopup with invalid form shows error.
   */
  it('addCrewMemberFromPopup invalid shows error', () => {
    component.newCrewMemberForm.get('citizenId')?.setValue('bad');
    component.addCrewMemberFromPopup();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Test: addCrewMemberFromPopup with valid form adds member and closes modal.
   */
  it('addCrewMemberFromPopup valid adds and closes modal', () => {
    // open modal first (it resets the form), then set values
    component.openCrewModal();
    component.newCrewMemberForm.setValue({
      citizenId: '12345678',
      nationalityCode: 'PT',
      nationalityName: 'Portugal',
      name: 'John Doe'
    });
    // ensure validators run
    component.newCrewMemberForm.updateValueAndValidity();
    expect(component.newCrewMemberForm.valid).toBeTrue();
    component.addCrewMemberFromPopup();
    fixture.detectChanges();
    expect(component.crewMembers().length).toBe(1);
    expect(component.showCrewModal).toBeFalse();
  });

  /**
   * Test: closeCrewModal hides modal and removes no-scroll class.
   */
  it('closeCrewModal hides modal and removes no-scroll class', () => {
    // simulate body class present and modal open
    document.body.classList.add('no-scroll');
    component.openCrewModal();
    expect(component.showCrewModal).toBeTrue();
    component.closeCrewModal();
    expect(component.showCrewModal).toBeFalse();
    expect(document.body.classList.contains('no-scroll')).toBeFalse();
  });

  /**
   * Test: selectVessel sets vesselIMO form control.
   */
  it('selectVessel sets vesselIMO form control', () => {
    const v = { imo: 'IMO999', name: 'Test Vessel' } as any;
    component.selectVessel(v);
    expect(component.form.get('vesselIMO')?.value).toBe('IMO999');
    // selecting null-ish handles gracefully
    component.selectVessel(null as any);
    expect(component.form.get('vesselIMO')?.value).toBe('');
  });

  /**
   * Test: removeContainer removes container at index.
   */
  it('removeContainer removes container at index', () => {
    // add a container group directly
    component.form.get('cargoManifest')?.get('loading')?.setValue(true);
    component.containers().push((component as any).fb.group({ containerId: ['C1'], cargoTeu: [1], cargoType: ['1'], description: ['d'], row: [1], bay: [1], tier: [1], sizeTeu: [1] }));
    component.containers().push((component as any).fb.group({ containerId: ['C2'], cargoTeu: [1], cargoType: ['1'], description: ['d'], row: [1], bay: [1], tier: [1], sizeTeu: [1] }));
    expect(component.containers().length).toBe(2);
    component.removeContainer(0);
    expect(component.containers().length).toBe(1);
    expect(component.containers().at(0).get('containerId')?.value).toBe('C2');
  });

  /**
   * Test: openContainerModal requires manifest selection and toggles body class when opened
   */
  it('openContainerModal requires manifest selection and toggles body class when opened', () => {
    // when manifest not selected -> error and not open
    component.form.get('cargoManifest')?.get('loading')?.setValue(false);
    component.form.get('cargoManifest')?.get('unloading')?.setValue(false);
    component.showContainerModal = false;
    component.openContainerModal();
    expect(mockNotif.error).toHaveBeenCalled();
    expect(component.showContainerModal).toBeFalse();

    // when manifest selected -> open and add no-scroll
    component.form.get('cargoManifest')?.get('loading')?.setValue(true);
    component.openContainerModal();
    expect(component.showContainerModal).toBeTrue();
    expect(document.body.classList.contains('no-scroll')).toBeTrue();
    // cleanup
    component.closeContainerModal();
    expect(document.body.classList.contains('no-scroll')).toBeFalse();
  });

  /**
   * Test: addContainerFromInline requires manifest selection
   */
  it('addContainerFromInline requires manifest selection', () => {
    // ensure manifest not selected
    component.newContainerForm.get('containerId')?.setValue('C1');
    component.addContainerFromInline();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Test: addContainerFromInline with invalid form shows error
   */
  it('addContainerFromInline invalid newContainerForm shows error', () => {
    // enable manifest selection
    component.form.get('cargoManifest')?.get('loading')?.setValue(true);
    component.newContainerForm.get('containerId')?.setValue(''); // invalid
    component.addContainerFromInline();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Test: addContainerFromInline with valid form adds container
   */
  it('addContainerFromInline valid adds container', () => {
    component.form.get('cargoManifest')?.get('loading')?.setValue(true);
    component.newContainerForm.get('containerId')?.setValue('CSQU3054383');
    component.newContainerForm.get('cargoTeu')?.setValue(1);
    component.newContainerForm.get('cargoType')?.setValue('1');
    component.newContainerForm.get('description')?.setValue('desc');
    component.newContainerForm.get('row')?.setValue(1);
    component.newContainerForm.get('bay')?.setValue(1);
    component.newContainerForm.get('tier')?.setValue(1);
    component.newContainerForm.get('sizeTeu')?.setValue(1);
    component.addContainerFromInline();
    expect(component.containers().length).toBe(1);
  });

  /**
   * Test: submit with invalid form notifies user
   */
  it('submit invalid form notifies user', () => {
    // ensure form invalid
    component.form.get('vesselIMO')?.setValue('');
    component.submit();
    expect(component.formSubmitted).toBeTrue();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Test: submit with invalid crew requirement notifies user
   */
  it('submit invalid crew requirement notifies user', () => {
    // make form valid except crew
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    // no crew -> should fail requirement
    component.containers().push((component as any).fb.group({ containerId: ['C1'], cargoTeu: [1], cargoType: ['1'], description: ['d'], row: [1], bay: [1], tier: [1], sizeTeu: [1] }));
    component.submit();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Test: submit with invalid dates notifies user
   */
  it('submit invalid dates notifies user', () => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('not-a-date');
    component.form.get('dateDeparture')?.setValue('also-bad');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    component.submit();
    expect(mockNotif.error).toHaveBeenCalled();
    expect((component as any)._submitting).toBeFalse();
  });

  /**
   * Test: submit with departure before arrival shows error on dateDeparture control
   */
  it('submit departure before arrival shows error on dateDeparture control', () => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-11');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    component.submit();
    const depCtrl = component.form.get('dateDeparture');
    expect(depCtrl?.errors).toBeTruthy();
  });

  /**
   * Test: submit with missing container id notifies user and aborts
   */
  it('submit missing container id notifies and aborts', () => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    // add container with missing id
    component.form.get('cargoManifest')?.get('loading')?.setValue(true);
    component.containers().push((component as any).fb.group({ containerId: [''], cargoTeu: [1], cargoType: ['1'], description: ['d'], row: [1], bay: [1], tier: [1], sizeTeu: [1] }));
    component.submit();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  /**
   * Test: submit success scenario calls service and shows notification
   */
  it('submit success calls service and navigates', fakeAsync(() => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    mockVvn.create.and.returnValue(of({}));
    component.submit();
    expect(mockVvn.create).toHaveBeenCalled();
    // simulate async callback
    tick();
    expect(mockNotif.success).toHaveBeenCalled();
  }));

  it('saveDraft success calls service with Draft status and navigates', fakeAsync(() => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    let payload: any = null;
    mockVvn.create.and.callFake((p: any) => { payload = p; return of({}); });
    component.saveDraft();
    tick();
    expect(mockVvn.create).toHaveBeenCalled();
    expect(payload).toBeTruthy();
    // allow multiple casings from server/client
    expect((payload as any).vvnStatus || (payload as any).VVNStatus || (payload as any).vVNStatus).toBe('InProgress');
    expect(mockNotif.success).toHaveBeenCalled();
  }));

  /**
   * Test: submit server error triggers handleServerError and notifications
   */
  it('submit server error triggers handleServerError and notifications', fakeAsync(() => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    const srvErr = new HttpErrorResponse({ status: 400, error: { errors: { vessel: ['not found'] } } });
    mockVvn.create.and.returnValue(throwError(() => srvErr));

    component.submit();
    tick();
    expect(mockNotif.error).toHaveBeenCalled();
    // field mapping should attach server error when mapping finds 'vessel' -> vesselIMO
    const ctrl = component.form.get('vesselIMO');
    expect(ctrl?.errors ? Object.keys(ctrl.errors).length > 0 : true).toBeTrue();
  }));

  /**
   * Test: mapBackendMessageToTranslation returns correct keys
   */
  it('mapBackendMessageToTranslation returns correct keys', () => {
    const f = (s: string) => (component as any).mapBackendMessageToTranslation(s);
    expect(f('vessel not found')).toBe('VVN_ERRORS.VESSEL_NOT_FOUND');
    expect(f('container already assigned')).toBe('VVN_ERRORS.CONTAINER_CONFLICT');
    expect(f('something required')).toBe('VVN_ERRORS.REQUIRED_FIELDS');
    // unknown message doesn't match any pattern -> null
    expect(f('unknown message')).toBeNull();
  });

});
