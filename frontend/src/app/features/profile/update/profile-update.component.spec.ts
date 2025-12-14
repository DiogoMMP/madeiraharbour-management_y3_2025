import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of, throwError, from } from 'rxjs';
import { RouterTestingModule } from '@angular/router/testing';
import { Router } from '@angular/router';
import { ProfileUpdateComponent } from './profile-update.component';
import { UsersService } from '../../../services/user/users.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { ActivatedRoute } from '@angular/router';

describe('ProfileUpdateComponent', () => {
  let fixture: ComponentFixture<ProfileUpdateComponent>;
  let component: ProfileUpdateComponent;

  const mockProfile = {
    userId: 'user-123',
    email: 'test@example.com',
    name: 'Test User',
    role: 'Admin',
    picture: ''
  } as any;

  let usersServiceSpy: jasmine.SpyObj<UsersService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let translateSpy: jasmine.SpyObj<TranslationService>;

  beforeEach(async () => {
    usersServiceSpy = jasmine.createSpyObj('UsersService', ['getUserById', 'updateName']);
    notificationSpy = jasmine.createSpyObj('NotificationService', ['info', 'success', 'error']);
    translateSpy = jasmine.createSpyObj('TranslationService', ['translate']);

    // Default translations: return the key so assertions are stable
    translateSpy.translate.and.callFake((k: string) => k);

    // Emit profile asynchronously so change detection in the component completes before subscription runs
    usersServiceSpy.getUserById.and.returnValue(from(Promise.resolve(mockProfile)));
    usersServiceSpy.updateName.and.returnValue(of(mockProfile));

    await TestBed.configureTestingModule({
      imports: [ProfileUpdateComponent, RouterTestingModule],
      providers: [
        { provide: UsersService, useValue: usersServiceSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: TranslationService, useValue: translateSpy },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'user-123' } } } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(); // triggers ngOnInit/constructor side-effects (loadProfile)
    // Wait for async profile emission and allow component to settle
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with email and role disabled', () => {
    const emailControl = component.form.get('email');
    const roleControl = component.form.get('role');
    expect(emailControl?.disabled).toBeTrue();
    expect(roleControl?.disabled).toBeTrue();
  });

  it('should load profile and patch form values', () => {
    expect(usersServiceSpy.getUserById).toHaveBeenCalledWith('user-123');
    expect(component.profile).toBeTruthy();
    expect(component.form.get('name')?.value).toBe('Test User');
    // Even though email/role are disabled, their values should be patched
    expect(component.form.get('email')?.value).toBe('test@example.com');
    expect(component.form.get('role')?.value).toBe('Admin');
  });

  it('save() should show info notification when form invalid', () => {
    // Make name invalid
    component.form.get('name')?.setValue('');
    component.form.get('name')?.markAsTouched();
    component.save();
    expect(notificationSpy.info).toHaveBeenCalledWith('PROFILE.NAME_REQUIRED');
  });

  it('save() should call updateName and navigate on success', (done) => {
    // Ensure profile exists with userId
    component.profile = { userId: 'user-123' } as any;
    component.form.get('name')?.setValue('New Name');

    // Spy on navigation by injecting Router from TestBed
    const routerInstance = TestBed.inject(Router);
    spyOn(routerInstance, 'navigate').and.returnValue(Promise.resolve(true));

    usersServiceSpy.updateName.and.returnValue(of(mockProfile));

    component.save();

    // Allow async navigation promise to resolve
    setTimeout(() => {
      expect(usersServiceSpy.updateName).toHaveBeenCalledWith('user-123', 'New Name');
      expect(notificationSpy.success).toHaveBeenCalledWith('PROFILE.UPDATE_NAME_SUCCESS');
      expect(routerInstance.navigate).toHaveBeenCalledWith(['/profile']);
      done();
    }, 0);
  });

  it('save() should show error notification on update failure', (done) => {
    component.profile = { userId: 'user-123' } as any;
    component.form.get('name')?.setValue('Another Name');
    usersServiceSpy.updateName.and.returnValue(throwError(() => new Error('fail')));

    component.save();

    setTimeout(() => {
      expect(notificationSpy.error).toHaveBeenCalledWith('PROFILE.UPDATE_NAME_FAIL');
      done();
    }, 0);
  });
});
