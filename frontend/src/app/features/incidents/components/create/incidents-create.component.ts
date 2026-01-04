import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IncidentsCreateViewModel } from './incidents-create.view-model';
import { SeverityLevel, IncidentStatus } from '../../models/incident.model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-incidents-create',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './incidents-create.component.html',
  styleUrls: ['./incidents-create.component.css'],
  providers: [IncidentsCreateViewModel]
})
export class IncidentsCreateComponent implements OnInit {
  public vm = inject(IncidentsCreateViewModel);
  public t: TranslationService = inject(TranslationService);

  public severities = Object.values(SeverityLevel);
  public statuses = Object.values(IncidentStatus);

  ngOnInit() {
    this.vm.loadData();
  }
}

