import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Router } from '@angular/router';
import {IncidentTypesService} from '../../services/incident-types.service';
import {NotificationService} from '../../../../services/notification/notification.service';
import {IncidentTypeModel} from '../../models/incident-type.model';
import {IncidentTypeInputDTO} from '../../dto/incident-type.dto';

@Injectable()
export class IncidentTypesCreateViewModel {
  private service = inject(IncidentTypesService);
  private notification = inject(NotificationService);
  private router = inject(Router);

  // Estado
  readonly isLoading$ = new BehaviorSubject<boolean>(false);
  readonly allTypes$ = new BehaviorSubject<IncidentTypeModel[]>([]);

  // Opções para o dropdown de pais (filtrado)
  readonly availableParents$ = new BehaviorSubject<IncidentTypeModel[]>([]);

  loadInitialData(): void {
    this.isLoading$.next(true);
    this.service.getAll().subscribe({
      next: (dtos) => {
        const models = dtos.map(d => ({
          ...d,
          id: d.id!,
          level: d.parentIncidentType ? d.parentIncidentType.level + 1 : 1
        } as IncidentTypeModel));
        this.allTypes$.next(models);
        this.isLoading$.next(false);
      },
      error: () => {
        this.notification.error('Erro ao carregar tipos existentes.');
        this.isLoading$.next(false);
      }
    });
  }

  // Chamado quando o utilizador muda o "Target Level" no formulário
  onTargetLevelChanged(level: number): void {
    if (level <= 1) {
      this.availableParents$.next([]);
      return;
    }
    const requiredParentLevel = level - 1;
    const parents = this.allTypes$.getValue().filter(t => t.level === requiredParentLevel);
    this.availableParents$.next(parents);
  }

  submit(data: any): void {
    this.isLoading$.next(true);

    const payload: IncidentTypeInputDTO = {
      name: data.name,
      description: data.description,
      severityLevel: data.severityLevel,
      parentIncidentType: null
    };

    if (data.isChild && data.parentIncidentTypeId) {
      payload.parentIncidentType = { parentIncidentTypeId: data.parentIncidentTypeId };
    }

    this.service.create(payload).subscribe({
      next: () => {
        this.notification.success('Tipo de Incidente criado!');
        this.router.navigate(['/incident-types']);
      },
      error: (err) => {
        this.notification.error(err.error?.message || 'Erro ao criar.');
        this.isLoading$.next(false);
      }
    });
  }
}
