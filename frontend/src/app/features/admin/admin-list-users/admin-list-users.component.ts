import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { UsersService } from '../data/users.service';
import { UserDTO } from '../data/users.model';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';

@Component({
  selector: 'app-admin-list-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-list-users.component.html',
  styleUrl: './admin-list-users.component.css',
})
export class AdminListUsersComponent implements OnInit {
  private usersService = inject(UsersService);
  public t = inject(TranslationService);
  private notifier = inject(NotificationService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  users: UserDTO[] = [];
  filteredUsers: UserDTO[] = [];
  loading = false;
  error: string | null = null;

  // Filters
  nameFilter = '';
  emailFilter = '';
  roleFilter = '';
  statusFilter = '';

  uniqueRoles: string[] = [];
  uniqueStatuses: string[] = [];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.usersService.getAll().subscribe({
      next: data => {
        this.users = data || [];
        this.filteredUsers = [...this.users];
        this.extractUniqueValues();
        this.loading = false;
        try { this.cdr.detectChanges(); } catch {}
      },
      error: err => {
        console.error('Failed to load users', err);
        this.loading = false;
        this.error = this.t.translate('ERRORS.FAILED_TO_LOAD');
        try { this.notifier.error(this.error || ''); } catch {}
        try { this.cdr.detectChanges(); } catch {}
      }
    });
  }

  extractUniqueValues(): void {
    this.uniqueRoles = [...new Set(this.users.map(u => u.role))].sort();
    this.uniqueStatuses = [...new Set(this.users.map(u => u.status))].sort();
  }

  applyFilters(): void {
    this.filteredUsers = this.users.filter(u => {
      const matchesName = !this.nameFilter || u.name.toLowerCase().includes(this.nameFilter.toLowerCase());
      const matchesEmail = !this.emailFilter || u.email.toLowerCase().includes(this.emailFilter.toLowerCase());
      const matchesRole = !this.roleFilter || u.role === this.roleFilter;
      const matchesStatus = !this.statusFilter || u.status === this.statusFilter;
      return matchesName && matchesEmail && matchesRole && matchesStatus;
    });
  }

  onNameInput(value: string): void {
    this.nameFilter = value;
    this.applyFilters();
  }

  onEmailInput(value: string): void {
    this.emailFilter = value;
    this.applyFilters();
  }

  onRoleChange(value: string): void {
    this.roleFilter = value;
    this.applyFilters();
  }

  onStatusChange(value: string): void {
    this.statusFilter = value;
    this.applyFilters();
  }

  clearFilters(): void {
    this.nameFilter = '';
    this.emailFilter = '';
    this.roleFilter = '';
    this.statusFilter = '';
    this.filteredUsers = [...this.users];
  }

  getStatusLabel(isActive: boolean): string {
    return isActive ? this.t.translate('ADMIN_USERS.STATUS_ACTIVE') : this.t.translate('ADMIN_USERS.STATUS_INACTIVE');
  }

  canAssignRole(user: UserDTO): boolean {
    return user.role.toLowerCase() === 'pending';
  }

  public async goToAssignRole(user: UserDTO): Promise<void> {
    if (!this.canAssignRole(user)) {
      this.notifier.error(this.t.translate('ADMIN_USERS.ONLY_PENDING_CAN_ASSIGN_ROLE'));
      return;
    }

    try {
      console.debug('Navigating to assign role for user', user.userId);
      const url = `/admin/add-roles/${encodeURIComponent(String(user.userId))}`;
      const ok = await this.router.navigateByUrl(url);
      if (!ok) {
        const msg = this.t.translate('ERRORS.NAVIGATION_BLOCKED') || 'Navigation blocked';
        console.warn('Navigation returned false for user', user.userId);
        this.notifier.error(msg);
      }
    } catch (e) {
      console.error('Navigation error to assign role', e);
      const msg = this.t.translate('ERRORS.NAVIGATION_FAILED') || 'Navigation failed';
      this.notifier.error(msg);
    } finally {
      try { this.cdr.detectChanges(); } catch {}
    }
  }

  goToCreateUser(): void {
    this.router.navigate(['/admin/create-user']);
  }
}
