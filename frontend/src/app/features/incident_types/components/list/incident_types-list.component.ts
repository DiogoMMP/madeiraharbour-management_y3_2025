import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IncidentTypesListViewModel } from './incident_types-list.view-model';
import { IncidentTypeModel, SeverityLevel } from '../../models/incident-type.model';
import { TranslationService } from '../../../../services/translation/translation.service';

@Component({
  selector: 'app-incident-types-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './incident_types-list.component.html',
  styleUrls: ['./incident_types-list.component.css'],
  providers: [IncidentTypesListViewModel]
})
export class IncidentTypesListComponent implements OnInit {
  public vm = inject(IncidentTypesListViewModel);
  public t: TranslationService = inject(TranslationService);
  public severities = Object.values(SeverityLevel);

  ngOnInit() {
    this.vm.loadData();
  }

  toggleExpand(item: IncidentTypeModel) {
    item.isExpanded = !item.isExpanded;
  }

  setFilterLevel(value: any) {
    this.vm.setFilterLevel(value);
  }
}
