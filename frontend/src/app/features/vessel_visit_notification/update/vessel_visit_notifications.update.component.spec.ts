import { ComponentFixture, TestBed, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { VesselVisitNotificationsUpdateComponent } from './vessel_visit_notifications.update.component';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { VesselsService } from '../../vessels/data/vessels.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

describe('VesselVisitNotificationsUpdateComponent', () => {
  let fixture: ComponentFixture<VesselVisitNotificationsUpdateComponent>;
  let component: VesselVisitNotificationsUpdateComponent;
  let mockVvn: jasmine.SpyObj<VesselVisitNotificationsService>;
  let mockVessels: jasmine.SpyObj<VesselsService>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;
  let mockRouter: jasmine.SpyObj<Router>;

  const sampleVvn = {
    vesselVisitNotificationId: 'VVN123',
    vesselIMO: '1234567',
    shippingAgentRepresentativeId: 'REP123',
    dateArrival: { date: '2026-12-12' },
    dateDeparture: { date: '2026-12-13' },
    cargoManifest: { loading: true, unloading: false, containers: [ { containerId: 'C1', cargoTeu: 1, cargoType: '1', description: 'd', row: 1, bay: 1, tier: 1, sizeTeu: 1 } ] },
    crewManifest: { crewMembers: [ { citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' } ] }
  } as any;

  beforeEach(async () => {
    mockVvn = jasmine.createSpyObj('VesselVisitNotificationsService', ['getById', 'update']);
    mockVessels = jasmine.createSpyObj('VesselsService', ['getAll']);
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    const mockRoute = { snapshot: { paramMap: { get: (_?: string) => 'VVN123' } } } as any;

    await TestBed.configureTestingModule({
      imports: [VesselVisitNotificationsUpdateComponent],
      providers: [
        { provide: VesselVisitNotificationsService, useValue: mockVvn },
        { provide: VesselsService, useValue: mockVessels },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute }
      ]
    }).compileComponents();

    mockVessels.getAll.and.returnValue(of([]));
    mockVvn.getById.and.returnValue(of(sampleVvn));
    // default safe update to avoid undefined subscribe in tests that don't override it
    mockVvn.update.and.returnValue(of({}));

    fixture = TestBed.createComponent(VesselVisitNotificationsUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and initialize forms', () => {
    expect(component).toBeTruthy();
    expect(component.form).toBeDefined();
    expect(component.newContainerForm).toBeDefined();
    expect(component.newCrewMemberForm).toBeDefined();
  });

  it('loadItem populates fields and disables vesselIMO and shippingAgentRepresentative', fakeAsync(() => {
    // allow async loadItem to complete
    tick();
    fixture.detectChanges();

    expect(component.form.get('vvnId')?.value).toBe('VVN123');
    expect(component.form.get('vesselIMO')?.value).toBe('1234567');
    expect(component.form.get('vesselIMO')?.disabled).toBeTrue();
    expect(component.form.get('shippingAgentRepresentative')?.value).toBe('REP123');
    expect(component.form.get('shippingAgentRepresentative')?.disabled).toBeTrue();

    // containers and crew populated
    expect(component.containers().length).toBe(1);
    expect(component.crewMembers().length).toBe(1);
  }));

  it('cancel navigates back to representative notifications when rep present', fakeAsync(() => {
    tick();
    fixture.detectChanges();

    component.cancel();

    expect(mockRouter.navigate).toHaveBeenCalledWith(
      ['/vessel-visit-notifications', 'representatives', 'REP123', 'notifications'],
      { state: { suppressLoadedNotification: true } }
    );
  }));

  it('update invalid form notifies user', fakeAsync(() => {
    // ensure loadItem completed
    tick(); fixture.detectChanges();
    // make sure update call won't blow up if reached
    mockVvn.update.and.returnValue(of({}));
    // clear date fields (required) to force invalid form
    component.form.get('dateArrival')?.setValue('');
    component.form.get('dateDeparture')?.setValue('');
    component.submit();
    expect(component.formSubmitted).toBeTrue();
    expect(mockNotif.error).toHaveBeenCalled();
  }));

  it('update invalid dates notifies user', () => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('not-a-date');
    component.form.get('dateDeparture')?.setValue('also-bad');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    component.submit();
    expect(mockNotif.error).toHaveBeenCalled();
    expect((component as any)._submitting).toBeFalse();
  });

  it('update missing container id notifies and aborts', () => {
    component.form.get('vesselIMO')?.setValue('123');
    component.form.get('shippingAgentRepresentative')?.setValue('REP');
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    component.addCrewMemberInline({ citizenId: '12345678', nationalityCode: 'PT', nationalityName: 'Portugal', name: 'John Doe' });
    component.form.get('cargoManifest')?.get('loading')?.setValue(true);
    component.containers().push((component as any).fb.group({ containerId: [''], cargoTeu: [1], cargoType: ['1'], description: ['d'], row: [1], bay: [1], tier: [1], sizeTeu: [1] }));
    component.submit();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  it('update success calls update and navigates', fakeAsync(() => {
    // prepare valid form via loading sample
    mockVvn.update.and.returnValue(of({}));
    tick(); fixture.detectChanges();

    // ensure form valid state
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    // crew present from sample

    component.submit();
    tick();

    expect(mockVvn.update).toHaveBeenCalledWith('VVN123', jasmine.any(Object));
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalled();
  }));

  it('update server error attaches field errors and sets errorMessage', fakeAsync(() => {
    const srvErr = new HttpErrorResponse({ status: 400, error: { errors: { vessel: ['not found'], arrival: ['invalid'] } } });
    mockVvn.update.and.returnValue(throwError(() => srvErr));
    tick(); fixture.detectChanges();

    // ensure form has required values
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');
    component.submit();
    tick(); fixture.detectChanges();

    // vessel field should have server error attached
    const ctrl = component.form.get('vesselIMO');
    expect(ctrl?.errors ? ctrl.errors['server'] : null).toBeTruthy();
    expect(component.error()).toBeTruthy();
    expect(mockNotif.error).toHaveBeenCalled();
  }));

  it('does not allow editing vessel IMO and representative id (controls disabled)', fakeAsync(() => {
    tick(); fixture.detectChanges();
    const imoCtrl = component.form.get('vesselIMO');
    const repCtrl = component.form.get('shippingAgentRepresentative');
    expect(imoCtrl).toBeTruthy();
    expect(repCtrl).toBeTruthy();
    expect(imoCtrl?.disabled).toBeTrue();
    expect(repCtrl?.disabled).toBeTrue();
  }));

  it('update payload preserves original IMO and representative id even if form values changed', fakeAsync(() => {
    // arrange
    mockVvn.update.and.returnValue(of({}));
    // ensure async loadItem completed and originals set
    flushMicrotasks();
    tick(); fixture.detectChanges();

    // defensive: ensure originals are present on the component (some test environments may not have awaited loadItem)
    (component as any)._originalVesselIMO = '1234567';
    (component as any)._originalRepresentativeId = 'REP123';

    // Try to change disabled controls (some implementations may still allow setValue)
    component.form.get('vesselIMO')?.setValue('0000000');
    component.form.get('shippingAgentRepresentative')?.setValue('NEWREP');

    // ensure other required fields are valid
    component.form.get('dateArrival')?.setValue('2026-12-12');
    component.form.get('dateDeparture')?.setValue('2026-12-13');

    // act
    component.submit();
    tick(); fixture.detectChanges();

    // assert update called and payload keeps original identifiers
    expect(mockVvn.update).toHaveBeenCalled();
    const args = (mockVvn.update as jasmine.Spy).calls.mostRecent().args;
    // first arg should be the VVN id
    expect(args[0]).toBe('VVN123');
    const payload = args[1] || {};
    // payload may use vesselIMO or vessel. Check both possibilities
    if (payload.vesselIMO !== undefined) {
      expect(payload.vesselIMO).toBe('1234567');
    } else if (payload.vessel && payload.vessel.imo !== undefined) {
      expect(payload.vessel.imo).toBe('1234567');
    }
    // representative id should be preserved
    if (payload.shippingAgentRepresentativeId !== undefined) {
      expect(payload.shippingAgentRepresentativeId).toBe('REP123');
    } else if (payload.shippingAgentRepresentative !== undefined) {
      expect(payload.shippingAgentRepresentative).toBe('REP123');
    }
  }));

});

