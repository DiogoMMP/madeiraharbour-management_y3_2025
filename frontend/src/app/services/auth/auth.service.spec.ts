import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpHandlerFn, HttpRequest, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AuthService, User } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule, RouterTestingModule],
      providers: [AuthService]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load current user and set signal', async () => {
    const mockUser: User = { id: '1', name: 'Alice', role: 'PortAuthority' };

    const p = service.loadCurrentUser();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/me`);
    expect(req.request.method).toBe('GET');
    req.flush(mockUser);

    await p;
    expect(service.user()!.id).toBe('1');
    expect(service.role).toBe('PortAuthority');
  });

  it('clearUser should reset user signal', () => {
    service.user.set({ id: 'temp', name: 'Temp', role: 'Admin' });
    service.clearUser();
    expect(service.user()).toBeNull();
  });

  it('initializeAuth should load current user and not clear on success', async () => {
    const loadSpy = spyOn(service, 'loadCurrentUser').and.resolveTo();
    const clearSpy = spyOn(service, 'clearUser');

    await service.initializeAuth();

    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(clearSpy).not.toHaveBeenCalled();
  });

  it('initializeAuth should clear user when loadCurrentUser rejects', async () => {
    spyOn(service, 'loadCurrentUser').and.rejectWith(new Error('init error'));
    const clearSpy = spyOn(service, 'clearUser').and.callThrough();

    await service.initializeAuth();

    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  it('role getter should default to Guest when no user is set', () => {
    expect(service.user()).toBeNull();
    expect(service.role).toBe('Guest');
  });

  it('should set user to null on load error', async () => {
    const p = service.loadCurrentUser();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/me`);
    req.flush({ message: 'err' }, { status: 500, statusText: 'Server Error' });

    await p;
    expect(service.user()).toBeNull();
    expect(service.role).toBe('Guest');
  });

  it('logout should clear user', () => {
    service.user.set({ id: '2', name: 'Bob', role: 'Admin' });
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
    const mockUser: User = { id: '3', name: 'C', role: 'PortAuthority' };

    const p = service.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ Credential: credential });
    req.flush(mockUser);

    await p;
    expect(service.user()!.id).toBe('3');
  });

  it('signInWithGoogle should set the role from backend response', async () => {
    const credential = 'tok-role';
    const mockUser: User = { id: '4', name: 'Dana', role: 'Admin' };

    const p = service.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ Credential: credential });
    req.flush(mockUser);

    await p;
    expect(service.user()!.role).toBe('Admin');
    expect(service.role).toBe('Admin');
  });

  it('signInWithGoogle should return notFoundPayload on 404 and not set user', async () => {
    const credential = 'tok-notfound';

    const p = service.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ Credential: credential });
    const payload = { Message: 'No user found', Email: 'x@y.com' };
    req.flush(payload, { status: 404, statusText: 'Not Found' });

    const result = await p;
    expect(result.status).toBe(404);
    expect(result.notFoundPayload).toBeTruthy();
    expect(service.user()).toBeNull();
  });

  it('signInWithGoogle should propagate error on failure', async () => {
    const credential = 'bad';
    const p = service.signInWithGoogle(credential);
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/auth/google`);
    req.flush({ message: 'invalid' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(p).toBeRejected();
    expect(service.user()).toBeNull();
  });

  it('handleHttpInterceptor should add credentials and pass through events', async () => {
    const req = new HttpRequest('GET', '/api/test');
    const event = new HttpResponse({ status: 200, body: { ok: true } });
    const handlerSpy = jasmine.createSpy('handler').and.returnValue(of(event));
    const handler = handlerSpy as unknown as HttpHandlerFn;

    const result = await firstValueFrom(service.handleHttpInterceptor(req, handler));

    expect(handlerSpy).toHaveBeenCalledTimes(1);
    const forwardedReq = handlerSpy.calls.mostRecent().args[0] as HttpRequest<unknown>;
    expect(forwardedReq.withCredentials).toBeTrue();
    expect(result).toBe(event);
  });

  it('handleHttpInterceptor should clear user and redirect on 401 responses', async () => {
    service.user.set({ id: 'hydra', name: 'Hydra', role: 'Admin' });
    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    const handlerSpy = jasmine.createSpy('handler').and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
    );
    const handler = handlerSpy as unknown as HttpHandlerFn;
    const req = new HttpRequest('GET', '/secure');

    // mark service as initialized so interceptor will navigate when it receives 401
    service.initialized.set(true);

    await expectAsync(firstValueFrom(service.handleHttpInterceptor(req, handler))).toBeRejectedWith(jasmine.any(HttpErrorResponse));

    // wait one macrotask tick to allow setTimeout navigation to execute
    await new Promise(r => setTimeout(r, 0));

    expect(service.user()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
    expect(handlerSpy).toHaveBeenCalledTimes(1);
  });
});
