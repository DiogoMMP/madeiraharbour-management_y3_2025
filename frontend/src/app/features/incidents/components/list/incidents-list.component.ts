import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IncidentsListViewModel } from './incidents-list.view-model';
import { IncidentModel, SeverityLevel, IncidentStatus } from '../../models/incident.model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-incidents-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './incidents-list.component.html',
  styleUrls: ['./incidents-list.component.css'],
  providers: [IncidentsListViewModel]
})
export class IncidentsListComponent implements OnInit {
  public vm = inject(IncidentsListViewModel);
  public t: TranslationService = inject(TranslationService);

  public severities = Object.values(SeverityLevel);
  public statuses = Object.values(IncidentStatus);

  ngOnInit() {
    this.vm.loadData();
  }

  formatDate(isoString?: string): string {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return date.toLocaleString();
  }

  isActive(incident: IncidentModel): boolean {
    return incident.status === IncidentStatus.ACTIVE;
  }

  getSeverityClass(severity: SeverityLevel): string {
    switch (severity) {
      case SeverityLevel.CRITICAL:
        return 'severity-critical';
      case SeverityLevel.MAJOR:
        return 'severity-major';
      case SeverityLevel.MINOR:
        return 'severity-minor';
      default:
        return '';
    }
  }

  getStatusClass(status: IncidentStatus): string {
    return status === IncidentStatus.ACTIVE ? 'status-active' : 'status-resolved';
  }
}

