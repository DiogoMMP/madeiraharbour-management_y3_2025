import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminListUsersComponent } from './admin-list-users.component';
import { UsersService } from '../../../services/user/users.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { UserDTO } from '../data/users.model';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('AdminListUsersComponent', () => {
  let component: AdminListUsersComponent;
  let fixture: ComponentFixture<AdminListUsersComponent>;
  let mockUsersService: jasmine.SpyObj<UsersService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotifier: jasmine.SpyObj<NotificationService>;
  let mockTranslation: jasmine.SpyObj<TranslationService>;

  const mockUsers: UserDTO[] = [
    {
      userId: 'user1',
      email: 'pending@test.com',
      name: 'Pending User',
      role: 'Pending',
      status: 'Inactive',
      isActive: false
    },
    {
      userId: 'user2',
      email: 'admin@test.com',
      name: 'Admin User',
      role: 'Admin',
      status: 'Active',
      isActive: true
    },
    {
      userId: 'user3',
      email: 'operator@test.com',
      name: 'Operator User',
      role: 'LogisticsOperator',
      status: 'Active',
      isActive: true
    }
  ];

  beforeEach(async () => {
    mockUsersService = jasmine.createSpyObj('UsersService', ['getAll']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
    mockNotifier = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    mockTranslation = jasmine.createSpyObj('TranslationService', ['translate']);
    mockTranslation.translate.and.returnValue('translated');

    await TestBed.configureTestingModule({
      imports: [AdminListUsersComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UsersService, useValue: mockUsersService },
        { provide: Router, useValue: mockRouter },
        { provide: NotificationService, useValue: mockNotifier },
        { provide: TranslationService, useValue: mockTranslation }
      ]
    }).compileComponents();

    mockUsersService.getAll.and.returnValue(of(mockUsers));
    fixture = TestBed.createComponent(AdminListUsersComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load users on init', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(mockUsersService.getAll).toHaveBeenCalled();
    expect(component.users.length).toBe(3);
    expect(component.filteredUsers.length).toBe(3);
  });

  it('should extract unique roles and statuses', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.uniqueRoles).toContain('Pending');
    expect(component.uniqueRoles).toContain('Admin');
    expect(component.uniqueRoles).toContain('LogisticsOperator');
    expect(component.uniqueStatuses).toContain('Active');
    expect(component.uniqueStatuses).toContain('Inactive');
  });

  it('should filter by name', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onNameInput('Admin');
    expect(component.filteredUsers.length).toBe(1);
    expect(component.filteredUsers[0].name).toBe('Admin User');
  });

  it('should filter by email', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onEmailInput('pending@');
    expect(component.filteredUsers.length).toBe(1);
    expect(component.filteredUsers[0].email).toBe('pending@test.com');
  });

  it('should filter by role', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onRoleChange('Admin');
    expect(component.filteredUsers.length).toBe(1);
    expect(component.filteredUsers[0].role).toBe('Admin');
  });

  it('should filter by status', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onStatusChange('Active');
    expect(component.filteredUsers.length).toBe(2);
    expect(component.filteredUsers.every(u => u.isActive)).toBeTruthy();
  });

  it('should clear all filters', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.nameFilter = 'test';
    component.emailFilter = 'test';
    component.roleFilter = 'Admin';
    component.statusFilter = 'Active';

    component.clearFilters();

    expect(component.nameFilter).toBe('');
    expect(component.emailFilter).toBe('');
    expect(component.roleFilter).toBe('');
    expect(component.statusFilter).toBe('');
    expect(component.filteredUsers.length).toBe(3);
  });

  it('should return correct status label', () => {
    expect(component.getStatusLabel(true)).toBe('translated');
    expect(component.getStatusLabel(false)).toBe('translated');
  });

  it('should determine if user can be assigned role', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const pendingUser = component.users.find(u => u.role === 'Pending')!;
    const adminUser = component.users.find(u => u.role === 'Admin')!;

    expect(component.canAssignRole(pendingUser)).toBeTruthy();
    expect(component.canAssignRole(adminUser)).toBeFalsy();
  });

  it('should navigate to assign role for pending user', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    mockRouter.navigateByUrl.and.returnValue(Promise.resolve(true));

    const pendingUser = component.users.find(u => u.role === 'Pending')!;
    await component.goToAssignRole(pendingUser);

    expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/admin/add-roles/user1');
  });

  it('should show error when trying to assign role to non-pending user', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const adminUser = component.users.find(u => u.role === 'Admin')!;
    await component.goToAssignRole(adminUser);

    expect(mockNotifier.error).toHaveBeenCalled();
    expect(mockRouter.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should handle navigation error', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    mockRouter.navigateByUrl.and.returnValue(Promise.reject('Navigation error'));

    const pendingUser = component.users.find(u => u.role === 'Pending')!;
    await component.goToAssignRole(pendingUser);

    expect(mockNotifier.error).toHaveBeenCalled();
  });

  it('should handle navigation blocked by guard', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    mockRouter.navigateByUrl.and.returnValue(Promise.resolve(false));

    const pendingUser = component.users.find(u => u.role === 'Pending')!;
    await component.goToAssignRole(pendingUser);

    expect(mockNotifier.error).toHaveBeenCalled();
  });

  it('should navigate to create user', () => {
    component.goToCreateUser();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/create-user']);
  });

  it('should handle load error', async () => {
    mockUsersService.getAll.and.returnValue(throwError(() => new Error('Load failed')));

    const newFixture = TestBed.createComponent(AdminListUsersComponent);
    newFixture.detectChanges();
    await newFixture.whenStable();

    expect(newFixture.componentInstance.error).toBeTruthy();
    expect(mockNotifier.error).toHaveBeenCalled();
  });

  it('should show loading state', () => {
    component.loading = true;
    expect(component.loading).toBeTruthy();
  });

  it('should apply multiple filters together', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onRoleChange('Admin');
    component.onStatusChange('Active');

    expect(component.filteredUsers.length).toBe(1);
    expect(component.filteredUsers[0].role).toBe('Admin');
    expect(component.filteredUsers[0].isActive).toBeTruthy();
  });

  it('should be case insensitive when filtering by name', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onNameInput('ADMIN');
    expect(component.filteredUsers.length).toBe(1);
    expect(component.filteredUsers[0].name).toBe('Admin User');
  });

  it('should be case insensitive when filtering by email', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    component.onEmailInput('PENDING@');
    expect(component.filteredUsers.length).toBe(1);
    expect(component.filteredUsers[0].email).toBe('pending@test.com');
  });
});

