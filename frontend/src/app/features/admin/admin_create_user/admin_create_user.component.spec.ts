import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminCreateUserComponent } from './admin_create_user.component';
import { UsersService } from '../../../services/user/users.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { Router, ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

describe('AdminCreateUserComponent', () => {
  let component: AdminCreateUserComponent;
  let fixture: ComponentFixture<AdminCreateUserComponent>;
  let mockUsers: jasmine.SpyObj<UsersService>;
  let mockNotifier: jasmine.SpyObj<NotificationService>;
  let mockT: jasmine.SpyObj<TranslationService>;
  let mockRouter: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    mockUsers = jasmine.createSpyObj('UsersService', ['createUser']);
    mockNotifier = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    mockT = jasmine.createSpyObj('TranslationService', ['translate']);
    mockRouter = jasmine.createSpyObj('Router', ['navigateByUrl']);

    // default translate returns the key so we can assert easily
    mockT.translate.and.callFake((k: string) => k);

    await TestBed.configureTestingModule({
      imports: [AdminCreateUserComponent],
      providers: [
        { provide: UsersService, useValue: mockUsers },
        { provide: NotificationService, useValue: mockNotifier },
        { provide: TranslationService, useValue: mockT },
        { provide: Router, useValue: mockRouter },
        // RouterLink directive in the component template may request ActivatedRoute; provide a minimal stub
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: (_: string) => null } }, paramMap: of({ get: (_: string) => null }) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminCreateUserComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show error when required fields missing', async () => {
    component.name = '';
    component.email = '';

    await component.submit();

    expect(mockNotifier.error).toHaveBeenCalled();
    // translate should be called for REQUIRED_FIELD
    expect(mockT.translate).toHaveBeenCalledWith('COMMON.REQUIRED_FIELD');
  });

  it('should create user successfully and navigate home', async () => {
    component.name = 'New User';
    component.email = 'new@test.com';

    const response = { id: 'u-new', name: 'New User', email: 'new@test.com', role: 'user', isActive: true };
    mockUsers.createUser.and.returnValue(of(response));
    mockRouter.navigateByUrl.and.returnValue(Promise.resolve(true));

    await component.submit();

    expect(mockUsers.createUser).toHaveBeenCalledWith({ name: 'New User', email: 'new@test.com' });
    expect(mockNotifier.success).toHaveBeenCalled();
    expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/home');
  });

  it('should handle 409 email conflict and show specific message', async () => {
    component.name = 'New User';
    component.email = 'exists@test.com';

    const httpErr = new HttpErrorResponse({ status: 409, error: 'email already exists' });
    mockUsers.createUser.and.returnValue(throwError(() => httpErr));

    // make translate return a friendly message for EMAIL_EXISTS
    mockT.translate.and.callFake((k: string) => (k === 'ADMIN_CREATE_USER.EMAIL_EXISTS' ? 'Email exists' : k));

    await component.submit();

    expect(mockNotifier.error).toHaveBeenCalled();
    // ensure translate was invoked with expected key for conflict
    expect(mockT.translate).toHaveBeenCalledWith('ADMIN_CREATE_USER.EMAIL_EXISTS');
  });
});
