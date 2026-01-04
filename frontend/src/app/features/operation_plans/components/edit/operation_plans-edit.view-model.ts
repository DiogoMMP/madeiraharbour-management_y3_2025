import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { OperationPlansService } from '../../services/operation_plans.service';
import { IOperationPlanDTO } from '../../dto/operation-plan.dto';
import { NotificationService } from '../../../../services/notification/notification.service';
import { TranslationService } from '../../../../services/translation/translation.service';

/**
 * ViewModel for Operation Plans Edit Component (US 4.1.4)
 * Handles loading, validating, and updating operation plans
 */
@Injectable()
export class OperationPlansEditViewModel {
  private service = inject(OperationPlansService);
  private router = inject(Router);
  private notifier = inject(NotificationService);
  private t = inject(TranslationService);

  // Observable state
  public currentPlan$ = new BehaviorSubject<IOperationPlanDTO | null>(null);
  public loading$ = new BehaviorSubject<boolean>(false);
  public saving$ = new BehaviorSubject<boolean>(false);
  public error$ = new BehaviorSubject<string | null>(null);
  public validationWarnings$ = new BehaviorSubject<string[]>([]);
  public updateSuccess$ = new BehaviorSubject<boolean>(false);

  /**
   * Load an operation plan by ID
   * OPTIMIZED: Faster loading with immediate feedback and proper error handling
   */
  loadOperationPlan(id: string): Observable<IOperationPlanDTO | null> {
    console.log('⏳ Loading operation plan:', id);
    console.log('🔍 Current auth state - checking cookies...');
    console.log('🌐 Request will go to:', `/oem-api/operationplans/${id}`);
    const startTime = Date.now();

    // Set loading state immediately
    this.loading$.next(true);
    this.error$.next(null);
    console.log('🔄 State updated: loading=true, error=null');

    // Warn if loading takes more than 1.5 seconds
    const slowLoadWarning = setTimeout(() => {
      console.warn('⚠️ Operation plan taking longer than expected to load...');
      this.notifier.info(
        this.t.translate('OPERATION_PLANS.EDIT.LOADING_SLOW') ?? 'A carregar... pode demorar alguns segundos',
        5000
      );
    }, 1500);

    console.log('📡 Calling API...');
    return this.service.getOperationPlanById(id).pipe(
      tap((plan) => {
        clearTimeout(slowLoadWarning);
        const loadTime = Date.now() - startTime;
        console.log(`✅ Operation plan loaded successfully in ${loadTime}ms`);
        console.log('📦 Plan data received:', {
          id: plan.id,
          imo: plan.imo,
          operationsCount: plan.operations?.length || 0,
          algorithm: plan.algorithm
        });

        // Update state immediately
        this.currentPlan$.next(plan);
        this.loading$.next(false);
        console.log('🔄 State updated: loading=false, currentPlan set');
      }),
      catchError((error) => {
        clearTimeout(slowLoadWarning);
        const loadTime = Date.now() - startTime;
        console.error(`❌ Error loading operation plan after ${loadTime}ms`);
        console.error('📋 Error status:', error.status);
        console.error('📋 Error statusText:', error.statusText);
        console.error('📋 Error message:', error.message);
        console.error('📋 Error details:', error.error);
        console.error('🔍 Full error:', error);

        // Handle 401 Unauthorized - redirect to login
        if (error.status === 401) {
          console.warn('🔐 Authentication failed - User not logged in or session expired');
          this.error$.next('Não autenticado. A redirecionar para login...');
          this.loading$.next(false);

          this.notifier.error('A sua sessão expirou. Por favor, faça login novamente');

          // Redirect to login after 2 seconds
          console.log('⏰ Redirecting to login in 2 seconds...');
          setTimeout(() => {
            console.log('🔄 Navigating to /login...');
            this.router.navigate(['/login']);
          }, 2000);

          return of(null);
        }

        // Set error and stop loading
        const errorMsg = error.error?.error || error.statusText || error.message || 'Failed to load operation plan';
        this.error$.next(errorMsg);
        this.loading$.next(false);

        // Show error notification
        this.notifier.error(errorMsg + (error.error?.message ? ': ' + error.error.message : ''));

        // Return null instead of throwing to allow component to display error
        return of(null);
      })
    );
  }

  /**
   * Validate the update before submission
   */
  public async validateUpdate(updateDTO: Partial<IOperationPlanDTO>): Promise<string[]> {
    const warnings: string[] = [];

    if (!updateDTO.operations || updateDTO.operations.length === 0) {
      warnings.push('OPERATION_PLANS.EDIT.WARNING_NO_OPERATIONS');
    }

    // Check for time window overlaps
    if (updateDTO.operations) {
      const overlaps = this.checkTimeWindowOverlaps(updateDTO.operations);
      if (overlaps.length > 0) {
        warnings.push('OPERATION_PLANS.EDIT.WARNING_TIME_OVERLAPS');
      }
    }

    // Check if resources are assigned to multiple operations at the same time
    if (updateDTO.operations && updateDTO.resources) {
      const resourceConflicts = this.checkResourceConflicts(updateDTO.operations);
      if (resourceConflicts.length > 0) {
        warnings.push('OPERATION_PLANS.EDIT.WARNING_RESOURCE_CONFLICTS');
      }
    }

    // Check if staff are assigned to multiple operations at the same time
    if (updateDTO.operations && updateDTO.staff) {
      const staffConflicts = this.checkStaffConflicts(updateDTO.operations);
      if (staffConflicts.length > 0) {
        warnings.push('OPERATION_PLANS.EDIT.WARNING_STAFF_CONFLICTS');
      }
    }

    this.validationWarnings$.next(warnings);
    return warnings;
  }

  /**
   * Check for time window overlaps
   */
  private checkTimeWindowOverlaps(operations: any[]): any[] {
    const overlaps: any[] = [];
    const byDock = new Map<string, any[]>();
    operations.forEach(op => {
      if (!byDock.has(op.dockId)) {
        byDock.set(op.dockId, []);
      }
      byDock.get(op.dockId)!.push(op);
    });

    byDock.forEach((dockOps) => {
      for (let i = 0; i < dockOps.length; i++) {
        for (let j = i + 1; j < dockOps.length; j++) {
          if (this.timeWindowsOverlap(dockOps[i].timeWindow, dockOps[j].timeWindow)) {
            overlaps.push({ op1: dockOps[i], op2: dockOps[j] });
          }
        }
      }
    });
    return overlaps;
  }

  /**
   * Check if two time windows overlap
   */
  private timeWindowsOverlap(tw1: any, tw2: any): boolean {
    return tw1.startHour < tw2.endHour && tw2.startHour < tw1.endHour;
  }

  /**
   * Check for resource conflicts
   */
  private checkResourceConflicts(operations: any[]): any[] {
    const conflicts: any[] = [];
    const byResource = new Map<string, any[]>();
    operations.forEach(op => {
      if (!byResource.has(op.assignedResourceId)) {
        byResource.set(op.assignedResourceId, []);
      }
      byResource.get(op.assignedResourceId)!.push(op);
    });

    byResource.forEach((resOps) => {
      for (let i = 0; i < resOps.length; i++) {
        for (let j = i + 1; j < resOps.length; j++) {
          if (this.timeWindowsOverlap(resOps[i].timeWindow, resOps[j].timeWindow)) {
            conflicts.push({ op1: resOps[i], op2: resOps[j] });
          }
        }
      }
    });
    return conflicts;
  }

  /**
   * Check for staff conflicts
   */
  private checkStaffConflicts(operations: any[]): any[] {
    const conflicts: any[] = [];
    const byStaff = new Map<string, any[]>();
    operations.forEach(op => {
      if (!byStaff.has(op.assignedStaffId)) {
        byStaff.set(op.assignedStaffId, []);
      }
      byStaff.get(op.assignedStaffId)!.push(op);
    });

    byStaff.forEach((staffOps) => {
      for (let i = 0; i < staffOps.length; i++) {
        for (let j = i + 1; j < staffOps.length; j++) {
          if (this.timeWindowsOverlap(staffOps[i].timeWindow, staffOps[j].timeWindow)) {
            conflicts.push({ op1: staffOps[i], op2: staffOps[j] });
          }
        }
      }
    });
    return conflicts;
  }

  /**
   * Update an operation plan
   */
  updateOperationPlan(id: string, updateDTO: Partial<IOperationPlanDTO>, changeReason: string): void {
    console.log('🔵 ViewModel updateOperationPlan called');
    console.log('📋 ID:', id);
    console.log('📦 UpdateDTO:', updateDTO);
    console.log('📝 Change Reason:', changeReason);
    console.log('🌐 URL will be:', `/oem-api/operationplans/update/${id}`);

    this.saving$.next(true);
    this.error$.next(null);
    this.updateSuccess$.next(false);

    console.log('📡 Calling service.updateOperationPlan...');
    this.service.updateOperationPlan(id, updateDTO, changeReason).subscribe({
      next: (updatedPlan) => {
        console.log('✅ Update successful!');
        console.log('📦 Updated plan:', updatedPlan);
        this.saving$.next(false);
        this.updateSuccess$.next(true);
        this.currentPlan$.next(updatedPlan);

        this.notifier.success(
          this.t.translate('OPERATION_PLANS.EDIT.SUCCESS') ?? 'Operation plan updated successfully'
        );

        console.log('🔄 Navigating to list in 500ms...');
        setTimeout(() => {
          this.router.navigate(['/operation-plans']);
        }, 500);
      },
      error: (error) => {
        console.error('❌ Error updating operation plan');
        console.error('📋 Error details:', {
          status: error.status,
          statusText: error.statusText,
          message: error.message,
          error: error.error
        });
        console.error('🔍 Full error object:', error);

        // Handle 401 Unauthorized - redirect to login
        if (error.status === 401) {
          console.warn('🔐 Not authenticated - redirecting to login');
          this.error$.next('Não autenticado. A redirecionar para login...');
          this.saving$.next(false);
          this.updateSuccess$.next(false);

          this.notifier.error('Sessão expirada. Por favor, faça login novamente');

          // Redirect to login after 1 second
          setTimeout(() => {
            this.router.navigate(['/login']);
          }, 1000);

          return;
        }

        const errorMessage = error.error?.error || error.error?.message || error.statusText || 'Failed to update operation plan';
        this.error$.next(errorMessage);
        this.saving$.next(false);
        this.updateSuccess$.next(false);

        this.notifier.error(
          this.t.translate('OPERATION_PLANS.EDIT.ERROR') ?? errorMessage
        );
      }
    });
  }

  /**
   * Format date for display
   */
  formatDate(date: { day: number; month: number; year: number }): string {
    return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
  }
}

