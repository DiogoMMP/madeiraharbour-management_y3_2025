import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { VesselVisitNotificationsListRepresentativeComponent } from './vessel_visit_notifications-list-representative.component';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselVisitNotificationDTO } from '../data/vessel_visit_notifications.model';
import { AuthService, Role, User } from '../../../services/auth/auth.service';

class MockVvnService {
  // prefix param with underscore to indicate intentionally unused in the mock
  getByRepresentative(_id: string) { return of([]); }
}

class MockTranslation { translate(key: string) { return key; } load() { return Promise.resolve(); } currentLang() { return 'en'; } }
class MockNotifier { success(_msg: string) {} error(_msg: string) {} }
class MockAuthService {
  private _user: User = { id: 'rep-1', name: 'Rep Test', role: 'ShippingAgentRepresentative' } as any;
  user() { return this._user; }
  get role(): Role { return this._user.role; }
}

describe('VesselVisitNotificationsListRepresentativeComponent', () => {
  let component: VesselVisitNotificationsListRepresentativeComponent;
  let fixture: ComponentFixture<VesselVisitNotificationsListRepresentativeComponent>;
  let svc: VesselVisitNotificationsService;
  let notifier: NotificationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VesselVisitNotificationsListRepresentativeComponent],
      providers: [
        { provide: VesselVisitNotificationsService, useClass: MockVvnService },
        { provide: TranslationService, useClass: MockTranslation },
        { provide: NotificationService, useClass: MockNotifier },
        { provide: AuthService, useClass: MockAuthService },
        // use Angular helper to provide a proper ParamMap shape and avoid runtime warnings
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'rep-1' }) } } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselVisitNotificationsListRepresentativeComponent);
    component = fixture.componentInstance;
    svc = TestBed.inject(VesselVisitNotificationsService);
    notifier = TestBed.inject(NotificationService);
  });

  it('should load notifications on init', fakeAsync(() => {
    const sample: VesselVisitNotificationDTO[] = [ { vesselVisitNotificationId: '1', vesselIMO: 'IMO123', vvnStatus: 'NEW', dateArrival: { date: '2025-01-01' } } as any ];

    spyOn(svc, 'getByRepresentative').and.returnValue(of(sample));
    spyOn(notifier, 'success');

    fixture.detectChanges(); // ngOnInit
    tick();

    expect(svc.getByRepresentative).toHaveBeenCalledWith('rep-1');
    expect(component.notifications.length).toBe(1);
    expect(component.uniqueVessels).toContain('IMO123');
    expect(component.uniqueStatuses).toContain('NEW');
    expect(component.filtered.length).toBeGreaterThanOrEqual(0);
    // we no longer show a success toast on load
    expect(notifier.success).not.toHaveBeenCalled();
  }));

  it('should handle service error and notify user', fakeAsync(() => {
    const err = { status: 404, message: 'Not found' };
    spyOn(svc, 'getByRepresentative').and.returnValue(throwError(() => err));
    spyOn(notifier, 'error');

    fixture.detectChanges();
    tick();

    expect(component.error).toBeTruthy();
    expect(notifier.error).toHaveBeenCalled();
  }));

});
