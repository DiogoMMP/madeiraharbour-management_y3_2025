import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminAddRolesComponent } from './admin-add-roles.component';
import { UsersService } from '../../../services/user/users.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { Router, ActivatedRoute } from '@angular/router';
import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { UserDTO } from '../data/users.model';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('AdminAddRolesComponent', () => {
  let component: AdminAddRolesComponent;
  let fixture: ComponentFixture<AdminAddRolesComponent>;
  let mockUsersService: jasmine.SpyObj<UsersService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockRoute: any;
  let mockNotifier: jasmine.SpyObj<NotificationService>;
  let mockTranslation: jasmine.SpyObj<TranslationService>;

  const mockPendingUser: UserDTO = {
    userId: 'user123',
    email: 'test@example.com',
    name: 'Test User',
    role: 'Pending',
    status: 'Inactive',
    isActive: false
  };

  beforeEach(async () => {
    mockUsersService = jasmine.createSpyObj('UsersService', ['getUserById', 'addRole']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
    mockNotifier = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    mockTranslation = jasmine.createSpyObj('TranslationService', ['translate']);
    mockTranslation.translate.and.returnValue('translated');

    mockRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.returnValue('user123')
        }
      },
      paramMap: of({
        get: (_key: string) => 'user123'
      })
    };

    await TestBed.configureTestingModule({
      imports: [AdminAddRolesComponent],
      providers: [
        FormBuilder,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UsersService, useValue: mockUsersService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotifier },
        { provide: TranslationService, useValue: mockTranslation }
      ]
    }).compileComponents();

    mockUsersService.getUserById.and.returnValue(of(mockPendingUser));
    fixture = TestBed.createComponent(AdminAddRolesComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load user on init when userId is provided', async () => {
    await fixture.whenStable();
    expect(mockUsersService.getUserById).toHaveBeenCalledWith('user123');
    expect(component.user).toEqual(mockPendingUser);
  });

  it('should redirect to list when no userId provided', async () => {
    mockRoute.snapshot.paramMap.get.and.returnValue(null);
    const newFixture = TestBed.createComponent(AdminAddRolesComponent);
    await newFixture.whenStable();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin']);
  });

  it('should load user even if not pending', async () => {
    const activeUser = { ...mockPendingUser, role: 'Admin' };
    mockUsersService.getUserById.and.returnValue(of(activeUser));
    const newFixture = TestBed.createComponent(AdminAddRolesComponent);
    const newComponent = newFixture.componentInstance;
    await newFixture.whenStable();
    expect(newComponent.user).toEqual(activeUser);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it('should disable selectedRole field during loading', async () => {
    await fixture.whenStable();
    const selectedRoleControl = component.form.get('selectedRole');
    // After loading completes, it should be enabled
    expect(selectedRoleControl?.disabled).toBeFalsy();
  });

  it('should have correct available roles', () => {
    expect(component.availableRoles).toEqual([
      'Admin',
      'LogisticsOperator',
      'PortAuthority',
      'ShippingAgentRepresentative'
    ]);
  });

  it('should submit role assignment successfully', async () => {
    await fixture.whenStable();
    mockUsersService.addRole.and.returnValue(of(mockPendingUser));

    component.form.patchValue({ selectedRole: 'Admin' });
    await component.submit();

    expect(mockUsersService.addRole).toHaveBeenCalledWith('user123', 'Admin');
    expect(mockNotifier.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin']);
  });

  it('should show error when no role selected', async () => {
    await fixture.whenStable();
    component.form.patchValue({ selectedRole: '' });
    await component.submit();

    expect(mockUsersService.addRole).not.toHaveBeenCalled();
    expect(component.error()).toBeTruthy();
  });

  it('should handle server error on role assignment', async () => {
    await fixture.whenStable();
    const errorResponse = new HttpErrorResponse({
      error: { message: 'Server error' },
      status: 500,
      statusText: 'Internal Server Error'
    });
    mockUsersService.addRole.and.returnValue(throwError(() => errorResponse));

    component.form.patchValue({ selectedRole: 'Admin' });
    await component.submit();

    expect(component.error()).toBeTruthy();
    expect(mockNotifier.error).toHaveBeenCalled();
  });

  it('should navigate to list on cancel', () => {
    component.cancel();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin']);
  });

  it('should apply user data to form correctly', async () => {
    await fixture.whenStable();

    expect(component.form.get('userId')?.value).toBe('user123');
    expect(component.form.get('name')?.value).toBe('Test User');
    expect(component.form.get('email')?.value).toBe('test@example.com');
    expect(component.form.get('currentRole')?.value).toBe('Pending');
    expect(component.form.get('selectedRole')?.value).toBe('');
  });

  it('should disable read-only fields', async () => {
    await fixture.whenStable();

    expect(component.form.get('userId')?.disabled).toBeTruthy();
    expect(component.form.get('name')?.disabled).toBeTruthy();
    expect(component.form.get('email')?.disabled).toBeTruthy();
    expect(component.form.get('currentRole')?.disabled).toBeTruthy();
  });

  it('should show loading state during operations', () => {
    component.loadingSignal.set(true);
    expect(component.loading()).toBeTruthy();
    expect(component.submitting()).toBeTruthy();
  });

  it('should clear server errors before submit', async () => {
    await fixture.whenStable();
    const selectedRoleControl = component.form.get('selectedRole');
    selectedRoleControl?.setErrors({ server: 'Previous error' });

    mockUsersService.addRole.and.returnValue(of(mockPendingUser));
    component.form.patchValue({ selectedRole: 'Admin' });
    await component.submit();

    // Server errors should be cleared
    expect(selectedRoleControl?.hasError('server')).toBeFalsy();
  });

  it('should handle user not found error', async () => {
    mockUsersService.getUserById.and.returnValue(of(null as any));
    const newFixture = TestBed.createComponent(AdminAddRolesComponent);
    await newFixture.whenStable();

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin']);
    expect(mockNotifier.error).toHaveBeenCalled();
  });

  it('should handle getUserById error', async () => {
    const errorResponse = new HttpErrorResponse({
      error: 'Not found',
      status: 404,
      statusText: 'Not Found'
    });
    mockUsersService.getUserById.and.returnValue(throwError(() => errorResponse));

    const newFixture = TestBed.createComponent(AdminAddRolesComponent);
    await newFixture.whenStable();

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin']);
  });
});

