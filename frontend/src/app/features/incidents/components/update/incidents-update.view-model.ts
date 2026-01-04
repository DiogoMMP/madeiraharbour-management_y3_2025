import { Injectable, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { IncidentsService } from '../../services/incidents.service';
import { IncidentTypesService } from '../../../incident_types/services/incident-types.service';
import { VesselVisitExecutionService } from '../../../vessel_visit_execution/services/vessel_visit_execution.service';
import { NotificationService } from '../../../../services/notification/notification.service';
import { IncidentInputDto, IncidentDto } from '../../dto/incident.dto';
import { SeverityLevel, IncidentStatus } from '../../models/incident.model';
import { IncidentTypeDto } from '../../../incident_types/dto/incident-type.dto';
import { VesselVisitExecutionDTO } from '../../../vessel_visit_execution/models/vessel_visit_execution.model';

@Injectable()
export class IncidentsUpdateViewModel {
  private service = inject(IncidentsService);
  private incidentTypesService = inject(IncidentTypesService);
  private vveService = inject(VesselVisitExecutionService);
  private notification = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly isLoading$ = new BehaviorSubject<boolean>(false);
  readonly isSaving$ = new BehaviorSubject<boolean>(false);
  readonly incidentTypes$ = new BehaviorSubject<IncidentTypeDto[]>([]);
  readonly availableVves$ = new BehaviorSubject<VesselVisitExecutionDTO[]>([]);
  readonly incidentId$ = new BehaviorSubject<string>('');

  // Form fields
  readonly incidentTypeId$ = new BehaviorSubject<string>('');
  readonly startTime$ = new BehaviorSubject<string>('');
  readonly endTime$ = new BehaviorSubject<string>('');
  readonly severity$ = new BehaviorSubject<SeverityLevel>(SeverityLevel.MINOR);
  readonly description$ = new BehaviorSubject<string>('');
  readonly affectedVves$ = new BehaviorSubject<string[]>([]);
  readonly status$ = new BehaviorSubject<IncidentStatus>(IncidentStatus.ACTIVE);

  loadData(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.notification.error('Incident ID not provided');
      this.router.navigate(['/incidents']);
      return;
    }

    this.incidentId$.next(id);
    this.isLoading$.next(true);

    // Load incident types
    this.incidentTypesService.getAll().subscribe({
      next: (types) => {
        this.incidentTypes$.next(types);
      },
      error: (err) => {
        console.error('Error loading incident types:', err);
        this.notification.error('Failed to load incident types');
      }
    });

    // Load available VVEs
    this.vveService.getAllVves().subscribe({
      next: (response) => {
        this.availableVves$.next(response.data || []);
      },
      error: (err) => {
        console.error('Error loading VVEs:', err);
        this.notification.error('Failed to load VVEs');
      }
    });

    // Load incident data
    this.service.getById(id).subscribe({
      next: (incident) => {
        this.populateForm(incident);
        this.isLoading$.next(false);
      },
      error: (err) => {
        const message = err.error?.error || err.error?.message || 'Error loading incident';
        this.notification.error(message);
        this.router.navigate(['/incidents']);
      }
    });
  }

  private populateForm(incident: IncidentDto): void {
    this.incidentTypeId$.next(incident.incidentTypeId);

    // Convert ISO strings to datetime-local format (YYYY-MM-DDTHH:mm)
    this.startTime$.next(this.toDateTimeLocal(incident.startTime));
    if (incident.endTime) {
      this.endTime$.next(this.toDateTimeLocal(incident.endTime));
    }

    this.severity$.next(incident.severity as SeverityLevel);
    this.description$.next(incident.description);
    this.affectedVves$.next(incident.affectedVves);
    this.status$.next(incident.status as IncidentStatus);
  }

  private toDateTimeLocal(isoString: string): string {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  submit(): void {
    // Validation
    if (!this.incidentTypeId$.value) {
      this.notification.error('Incident Type is required');
      return;
    }

    if (!this.startTime$.value) {
      this.notification.error('Start Time is required');
      return;
    }

    const dto: IncidentInputDto = {
      incidentTypeId: this.incidentTypeId$.value,
      startTime: new Date(this.startTime$.value).toISOString(),
      endTime: this.endTime$.value ? new Date(this.endTime$.value).toISOString() : undefined,
      severity: this.severity$.value,
      description: this.description$.value,
      affectedVves: this.affectedVves$.value,
      status: this.status$.value
    };

    this.isSaving$.next(true);
    this.service.update(this.incidentId$.value, dto).subscribe({
      next: (response) => {
        this.notification.success('Incident updated successfully');
        this.router.navigate(['/incidents']);
      },
      error: (err) => {
        const message = err.error?.error || err.error?.message || 'Error updating incident';
        this.notification.error(message);
        this.isSaving$.next(false);
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/incidents']);
  }

  toggleVve(vveId: string): void {
    const current = this.affectedVves$.value;
    const index = current.indexOf(vveId);
    if (index > -1) {
      current.splice(index, 1);
    } else {
      current.push(vveId);
    }
    this.affectedVves$.next([...current]);
  }

  isVveSelected(vveId: string): boolean {
    return this.affectedVves$.value.includes(vveId);
  }
}

