import { TestBed, ComponentFixture, fakeAsync, tick, flush } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject, of, throwError } from 'rxjs';

import { ProfileComponent } from './profile.component';
import { AuthService, User } from '../../../services/auth/auth.service';
import { UsersService } from '../../../services/user/users.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';

describe('ProfileComponent (unit)', () => {
  let fixture: ComponentFixture<ProfileComponent>;
  let component: ProfileComponent;

  // Mocks and controllable subjects
  let userSignal = signal<User | null>(null);
  let usersGetSubject: Subject<any>;
  let usersServiceMock: any;
  let authServiceMock: any;
  let translationMock: any;
  let notificationMock: any;
  let cdrMock: any;
  let routerMock: any;

  beforeEach(() => {
    userSignal = signal<User | null>(null);
    usersGetSubject = new Subject<any>();

    usersServiceMock = {
      getUserById: jasmine.createSpy('getUserById').and.returnValue(usersGetSubject.asObservable()),
      deleteUserProfilePicture: jasmine.createSpy('deleteUserProfilePicture').and.returnValue(of(null)),
      deleteUserName: jasmine.createSpy('deleteUserName').and.returnValue(of(null)),
      deleteUser: jasmine.createSpy('deleteUser').and.returnValue(of(null))
    };

    authServiceMock = {
      user: { asReadonly: () => userSignal }
    };

    translationMock = {
      translate: jasmine.createSpy('translate').and.callFake((k: string) => {
        // return a deterministic translated string for known keys
        if (k === 'PROFILE.PROFILE_TITLE') return 'Profile';
        if (k.startsWith('PROFILE.')) return k + '_TRANSLATED';
        if (k.startsWith('ERRORS.')) return k + '_TRANSLATED';
        if (k === 'HEADER.LOGOUT_SUCCESS') return 'Logged out';
        return k;
      })
    };

    notificationMock = {
      error: jasmine.createSpy('error'),
      info: jasmine.createSpy('info'),
      success: jasmine.createSpy('success')
    };

    cdrMock = { detectChanges: jasmine.createSpy('detectChanges') };

    routerMock = {
      getCurrentNavigation: () => ({ extras: { state: { returnUrl: '/from' } } }),
      navigateByUrl: jasmine.createSpy('navigateByUrl').and.returnValue(Promise.resolve(true)),
      navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true))
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: UsersService, useValue: usersServiceMock },
        { provide: TranslationService, useValue: translationMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: ChangeDetectorRef, useValue: cdrMock },
        { provide: Router, useValue: routerMock }
      ],
      declarations: []
    });

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;

    // Overwrite injected runtime dependencies on the instance to ensure spies are called deterministically
    (component as any).cdr = cdrMock;
    (component as any).notificationService = notificationMock;
    (component as any).usersService = usersServiceMock;
    (component as any).router = routerMock;
  });

  it('should call getUserById when auth user becomes available', fakeAsync(() => {
    const u = { id: 'u1', name: 'Tester', role: 'Admin' } as User;
    expect(usersServiceMock.getUserById).not.toHaveBeenCalled();

    // trigger the signal change
    userSignal.set(u);
    // ensure Angular processes the change and effects run
    fixture.detectChanges();
    tick();

    expect(usersServiceMock.getUserById).toHaveBeenCalledWith('u1');
  }));

  it('should set loading while loading and assign profile after success', fakeAsync(() => {
    const u = { id: 'u2', name: 'Loader' } as User;
    userSignal.set(u);
    fixture.detectChanges();

    // at this point, loadProfile called and usersGetSubject is subscribed but not emitted
    expect(component.loading).toBeTrue();

    const profile = { userId: 'u2', name: 'Loader', email: 'a@b', picture: null };
    usersGetSubject.next(profile);
    usersGetSubject.complete();

    // allow microtasks
    tick();
    expect(component.loading).toBeFalse();
    expect(component.profile).toEqual(profile as any);
  }));

  it('should convert http picture to https on load', fakeAsync(() => {
    const u = { id: 'u3' } as User;
    userSignal.set(u);
    fixture.detectChanges();

    const p = { userId: 'u3', name: 'Pic', email: 'x@y', picture: 'http://example.com/image.jpg' } as any;
    usersGetSubject.next(p);
    usersGetSubject.complete();
    tick();

    expect(component.profile!.picture).toBe('https://example.com/image.jpg');
  }));

  it('should handle getUserById error: set error and notify', fakeAsync(() => {
    const u = { id: 'u4' } as User;
    userSignal.set(u);
    fixture.detectChanges();

    // simulate error
    usersGetSubject.error(new Error('fail'));
    tick();

    expect(component.loading).toBeFalse();
    expect(component.error).toBeDefined();
    expect(notificationMock.error).toHaveBeenCalled();
  }));

  it('initials computed works for single and multi-part names', () => {
    // computed tracks the AuthService user signal, so set that instead of assigning profile directly
    userSignal.set({ id: 'x', name: 'Single' } as any);
    fixture.detectChanges();
    expect(component.initials()).toBe('S');

    userSignal.set({ id: 'x', name: 'John Doe' } as any);
    fixture.detectChanges();
    expect(component.initials()).toBe('JD');

    userSignal.set({ id: 'x', name: '  ' } as any);
    fixture.detectChanges();
    expect(component.initials()).toBe('');
  });

  it('roleLabel and roleClass use translation when role is mapped', () => {
    component.profile = { role: 'Admin', userId: 'x' } as any;
    // ROLE_MAP maps 'Admin' to key 'PROFILE.ROLES.ADMIN' in the component
    // translationMock returns key + '_TRANSLATED' for PROFILE.* keys
    expect(component.roleLabel()).toBe('PROFILE.ROLES.ADMIN_TRANSLATED');
    expect(component.roleClass()).toBe('role-admin');
  });

  it('onImageError sets flag and notifies', () => {
    component.imageLoadFailed = false;
    component.onImageError();
    expect(component.imageLoadFailed).toBeTrue();
    expect(notificationMock.info).toHaveBeenCalled();
    expect(cdrMock.detectChanges).toHaveBeenCalled();
  });

  it('dataDownload early returns when no profile', async () => {
    component.profile = null;
    await component.dataDownload();
    expect(notificationMock.error).toHaveBeenCalled();
  });

  it('dataDownload creates PDF and calls save on success (image embed fails)', async () => {
    // provide a profile
    component.profile = { userId: 'p1', name: 'Doc Name', email: 'a@b', picture: 'https://x' } as any;
    // make fetchImageAsDataURL fail so code goes on without image
    spyOn<any>(component as any, 'fetchImageAsDataURL').and.returnValue(Promise.reject(new Error('no')));

    await component.dataDownload();

    // Notification success should be called when PDF generation finishes
    expect(notificationMock.success).toHaveBeenCalled();
  });

  it('deleteProfilePicture with no profile shows error and does not call service', () => {
    component.profile = null;
    component.deleteProfilePicture();
    expect(notificationMock.error).toHaveBeenCalled();
    expect(usersServiceMock.deleteUserProfilePicture).not.toHaveBeenCalled();
  });

});

