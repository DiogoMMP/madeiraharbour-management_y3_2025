import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IncidentsUpdateViewModel } from './incidents-update.view-model';
import { SeverityLevel, IncidentStatus } from '../../models/incident.model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-incidents-update',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './incidents-update.component.html',
  styleUrls: ['./incidents-update.component.css'],
  providers: [IncidentsUpdateViewModel]
})
export class IncidentsUpdateComponent implements OnInit {
  public vm = inject(IncidentsUpdateViewModel);
  public t: TranslationService = inject(TranslationService);

  public severities = Object.values(SeverityLevel);
  public statuses = Object.values(IncidentStatus);

  ngOnInit() {
    this.vm.loadData();
  }
}

