import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { IncidentsService } from '../../services/incidents.service';
import { IncidentModel, SeverityLevel, IncidentStatus } from '../../models/incident.model';
import { IncidentDto } from '../../dto/incident.dto';

/**
 * View Model for Incidents List Component
 * Handles filtering, loading, and displaying incidents
 */
@Injectable()
export class IncidentsListViewModel {
  private incidentsService = inject(IncidentsService);

  // State
  public allData$ = new BehaviorSubject<IncidentModel[]>([]);
  public isLoading$ = new BehaviorSubject<boolean>(false);
  public error$ = new BehaviorSubject<string | null>(null);

  // Filters
  public filterVveId$ = new BehaviorSubject<string>('');
  public filterStartDate$ = new BehaviorSubject<string>('');
  public filterEndDate$ = new BehaviorSubject<string>('');
  public filterSeverity$ = new BehaviorSubject<string>('');
  public filterStatus$ = new BehaviorSubject<string>('');
  public filterIncidentTypeId$ = new BehaviorSubject<string>('');

  // Filtered data
  public filteredData$: Observable<IncidentModel[]> = combineLatest([
    this.allData$,
    this.filterVveId$,
    this.filterStartDate$,
    this.filterEndDate$,
    this.filterSeverity$,
    this.filterStatus$,
    this.filterIncidentTypeId$
  ]).pipe(
    map(([data, vveId, startDate, endDate, severity, status, typeId]) => {
      return data.filter(incident => {
        // Filter by VVE ID
        if (vveId && !incident.affectedVves.some(v => v.toLowerCase().includes(vveId.toLowerCase()))) {
          return false;
        }

        // Filter by date range
        if (startDate) {
          const incidentStart = new Date(incident.startTime);
          const filterStart = new Date(startDate);
          if (incidentStart < filterStart) return false;
        }
        if (endDate) {
          const incidentStart = new Date(incident.startTime);
          const filterEnd = new Date(endDate);
          filterEnd.setHours(23, 59, 59, 999); // End of day
          if (incidentStart > filterEnd) return false;
        }

        // Filter by severity
        if (severity && incident.severity !== severity) {
          return false;
        }

        // Filter by status
        if (status && incident.status !== status) {
          return false;
        }

        // Filter by incident type
        return !(typeId && !incident.incidentTypeId.toLowerCase().includes(typeId.toLowerCase()));


      });
    })
  );

  /**
   * Load all incidents from the API
   */
  loadData(): void {
    this.isLoading$.next(true);
    this.error$.next(null);

    this.incidentsService.getAll().pipe(
      tap(response => {
        const incidents = response.data.map(dto => this.mapDtoToModel(dto));
        this.allData$.next(incidents);
        this.isLoading$.next(false);
      }),
      catchError(err => {
        console.error('Error loading incidents:', err);
        this.error$.next('Failed to load incidents');
        this.isLoading$.next(false);
        return [];
      })
    ).subscribe();
  }

  /**
   * Clear all filters
   */
  clearFilters(): void {
    this.filterVveId$.next('');
    this.filterStartDate$.next('');
    this.filterEndDate$.next('');
    this.filterSeverity$.next('');
    this.filterStatus$.next('');
    this.filterIncidentTypeId$.next('');
  }

  /**
   * Delete an incident
   */
  deleteItem(incident: IncidentModel): void {
    if (!confirm(`Are you sure you want to delete incident ${incident.id}?`)) {
      return;
    }

    this.isLoading$.next(true);
    this.incidentsService.delete(incident.id).pipe(
      tap(() => {
        // Remove from local state
        const current = this.allData$.value;
        const updated = current.filter(i => i.id !== incident.id);
        this.allData$.next(updated);
        this.isLoading$.next(false);
      }),
      catchError(err => {
        console.error('Error deleting incident:', err);
        this.error$.next('Failed to delete incident');
        this.isLoading$.next(false);
        return [];
      })
    ).subscribe();
  }

  /**
   * Map DTO to Model
   */
  private mapDtoToModel(dto: IncidentDto): IncidentModel {
    return {
      id: dto.id,
      incidentTypeId: dto.incidentTypeId,
      startTime: dto.startTime,
      endTime: dto.endTime,
      severity: dto.severity as SeverityLevel,
      description: dto.description,
      creatorId: dto.creatorId,
      affectedVves: dto.affectedVves || [],
      duration: dto.duration,
      status: dto.status as IncidentStatus
    };
  }
}

