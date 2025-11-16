import { TestBed, ComponentFixture } from '@angular/core/testing';
import { AuthComponent } from './auth.component';
import { AuthService, User } from '../../services/auth/auth.service';
import { NotificationService } from '../../services/notification/notification.service';
import { Router } from '@angular/router';
import { PLATFORM_ID } from '@angular/core';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';

class SpyNotification {
  success = jasmine.createSpy('success');
  error = jasmine.createSpy('error');
}
class SpyRouter {
  navigateByUrl = jasmine.createSpy('navigateByUrl');
  // Added navigate spy to match AuthService usage (returns Promise<boolean>)
  navigate = jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true));
}

describe('Auth integration (component + service + http)', () => {
  let fixture: ComponentFixture<AuthComponent>;
  let component: AuthComponent;
  let httpMock: HttpTestingController;
  let notification: SpyNotification;
  let router: SpyRouter;
  let authService: AuthService;

  beforeEach(async () => {
    notification = new SpyNotification();
    router = new SpyRouter();

    await TestBed.configureTestingModule({
      imports: [AuthComponent, HttpClientTestingModule],
      providers: [
        { provide: NotificationService, useValue: notification },
        { provide: Router, useValue: router },
        { provide: PLATFORM_ID, useValue: 'browser' }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AuthComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    // cleanup window.google if any
    // @ts-ignore
    if ((window as any).google) delete (window as any).google;
  });

  it('should sign in successfully: component calls backend and navigates', async () => {
    const credential = 'id-token-123';
    const mockUser: User = { id: 'u-123', name: 'Integration', role: 'PortAuthority' };

    // trigger credential handling
    // @ts-ignore
    const p = component['onCredential']({ credential });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ Credential: credential });

    // respond with a successful user payload
    req.flush(mockUser);

    await p;

    // Notifications and navigation should happen
    // Navigation should happen to home after successful login
    expect(router.navigateByUrl).toHaveBeenCalledWith('/home');
  });

  it('should handle backend error and show friendly error notification', async () => {
    const credential = 'bad-token';

    // trigger credential handling
    // @ts-ignore
    const p = component['onCredential']({ credential });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    // respond with 401 Unauthorized
    req.flush({ message: 'invalid token' }, { status: 401, statusText: 'Unauthorized' });

    // component handles the error internally (doesn't rethrow) so await completion
    await p;

    expect(notification.error.calls.any()).toBeTrue();
    // router should not navigate on failure
    expect(router.navigateByUrl).not.toHaveBeenCalledWith('/home');
  });

  it('AuthService.signInWithGoogle should set user on success', async () => {
    const credential = 'svc-token';
    const mockUser: User = { id: 'svc-1', name: 'Svc', role: 'PortAuthority' };

    const p = authService.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    req.flush(mockUser);

    await p;
    expect(authService.user()!.id).toBe('svc-1');
  });

  it('AuthService.signInWithGoogle should throw on backend error', async () => {
    const credential = 'svc-bad';

    const p = authService.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    req.flush({ message: 'bad' }, { status: 400, statusText: 'Bad Request' });

    await expectAsync(p).toBeRejected();
    expect(authService.user()).toBeNull();
  });
});
