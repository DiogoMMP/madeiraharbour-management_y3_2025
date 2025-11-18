import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthComponent } from './auth.component';
import { AuthService, User } from '../../services/auth/auth.service';
import { NotificationService } from '../../services/notification/notification.service';
import { Router } from '@angular/router';
import { PLATFORM_ID } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';

class MockAuthService {
  user = jasmine.createSpy('user').and.returnValue(null);
  signInWithGoogle = jasmine.createSpy('signInWithGoogle');
}

class MockNotification {
  success = jasmine.createSpy('success');
  error = jasmine.createSpy('error');
}

class MockRouter {
  navigateByUrl = jasmine.createSpy('navigateByUrl');
}

describe('AuthComponent', () => {
  let component: AuthComponent;
  let fixture: ComponentFixture<AuthComponent>;
  let auth: MockAuthService;
  let notification: MockNotification;
  let router: MockRouter;

  beforeEach(async () => {
    auth = new MockAuthService();
    notification = new MockNotification();
    router = new MockRouter();

    await TestBed.configureTestingModule({
      // AuthComponent is standalone; HttpClientTestingModule provides the HttpClient
      imports: [AuthComponent, HttpClientTestingModule],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: notification },
        { provide: Router, useValue: router },
        { provide: PLATFORM_ID, useValue: 'browser' }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AuthComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    // cleanup global window.google if set
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    if ((window as any).google) delete (window as any).google;
  });

  it('should show error when credential missing and call notification.error', async () => {
    // call private method via any cast
    // @ts-ignore
    await component['onCredential']({});
    expect(notification.error).toHaveBeenCalled();
  });

  it('should call auth.signInWithGoogle and navigate on success', async () => {
    const credential = 'tok-xyz';
    // mock signInWithGoogle to resolve
    const mockUser = { id: 'u1', name: 'Test', role: 'PortAuthority' } as User;
    (auth.signInWithGoogle as jasmine.Spy).and.returnValue(Promise.resolve({ status: 200, user: mockUser }));
    // make user() return an actual user after login
    (auth.user as jasmine.Spy).and.returnValue({ id: 'u1', name: 'Test', role: 'PortAuthority' } as User);

    // @ts-ignore
    await component['onCredential']({ credential });

    expect(auth.signInWithGoogle).toHaveBeenCalledWith(credential);
    // notification may be called with a localized message or a translation key; assert it was called
    expect(notification.success.calls.any()).toBeTrue();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/home');
  });

  it('should handle auth.signInWithGoogle rejection and show notification', async () => {
    const credential = 'bad';
    (auth.signInWithGoogle as jasmine.Spy).and.returnValue(Promise.reject({ message: 'fail' }));

    // @ts-ignore
    await component['onCredential']({ credential });

    // error notification may receive a message or a translation key; ensure it was called
    expect(notification.error.calls.any()).toBeTrue();
  });

  it('should call google SDK renderButton and initialize when available', async () => {
    // simulate global google SDK
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    (window as any).google = {
      accounts: {
        id: {
          renderButton: jasmine.createSpy('renderButton'),
          initialize: jasmine.createSpy('initialize')
        }
      }
    };

    // create a fresh component instance so ngOnInit picks up the simulated SDK
    const localFixture = TestBed.createComponent(AuthComponent);
    localFixture.detectChanges();

    // renderButton and initialize should have been called during ngOnInit
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    expect((window as any).google.accounts.id.renderButton).toHaveBeenCalled();
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    expect((window as any).google.accounts.id.initialize).toHaveBeenCalled();

    // cleanup
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    delete (window as any).google;
  });
});
