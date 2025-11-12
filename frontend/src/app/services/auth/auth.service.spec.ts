import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService, User } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AuthService]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load current user and set signal', async () => {
    const mockUser: User = { id: '1', name: 'Alice', role: 'user' };

    const p = service.loadCurrentUser();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/me`);
    expect(req.request.method).toBe('GET');
    req.flush(mockUser);

    await p;
    expect(service.user()!.id).toBe('1');
    expect(service.role).toBe('user');
  });

  it('should set user to null on load error', async () => {
    const p = service.loadCurrentUser();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/me`);
    req.flush({ message: 'err' }, { status: 500, statusText: 'Server Error' });

    await p;
    expect(service.user()).toBeNull();
    expect(service.role).toBe('guest');
  });

  it('logout should clear user', () => {
    service.user.set({ id: '2', name: 'Bob', role: 'admin' });
    service.logout();

    // user should be cleared synchronously
    expect(service.user()).toBeNull();

    // backend request should still be made - fetch it and flush
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/logout`);
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Logged out' });
  });

  it('signInWithGoogle should post credential and set user on success', async () => {
    const credential = 'tok123';
    const mockUser: User = { id: '3', name: 'C', role: 'user' };

    const p = service.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ credential });
    req.flush(mockUser);

    await p;
    expect(service.user()!.id).toBe('3');
  });

  it('signInWithGoogle should propagate error on failure', async () => {
    const credential = 'bad';
    const p = service.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    req.flush({ message: 'invalid' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(p).toBeRejected();
    expect(service.user()).toBeNull();
  });
});
