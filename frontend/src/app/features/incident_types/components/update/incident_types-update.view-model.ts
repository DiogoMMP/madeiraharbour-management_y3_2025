import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, forkJoin } from 'rxjs';
import { Router } from '@angular/router';
import {IncidentTypesService} from '../../services/incident-types.service';
import {NotificationService} from '../../../../services/notification/notification.service';
import {IncidentTypeModel} from '../../models/incident-type.model';
import {IncidentTypeInputDTO} from '../../dto/incident-type.dto';


@Injectable()
export class IncidentTypesUpdateViewModel {
  private service = inject(IncidentTypesService);
  private notification = inject(NotificationService);
  private router = inject(Router);

  readonly isLoading$ = new BehaviorSubject<boolean>(false);
  readonly allTypes$ = new BehaviorSubject<IncidentTypeModel[]>([]);
  readonly currentType$ = new BehaviorSubject<IncidentTypeModel | null>(null);
  readonly availableParents$ = new BehaviorSubject<IncidentTypeModel[]>([]);

  loadData(id: string): void {
    this.isLoading$.next(true);

    forkJoin({
      all: this.service.getAll(),
      current: this.service.getById(id)
    }).subscribe({
      next: ({ all, current }) => {
        const allModels = all.map(d => ({
          ...d, id: d.id!, level: d.parentIncidentType ? d.parentIncidentType.level + 1 : 1
        } as IncidentTypeModel));
        this.allTypes$.next(allModels);

        const currentModel = {
          ...current,
          id: current.id!,
          level: current.parentIncidentType ? current.parentIncidentType.level + 1 : 1
        } as IncidentTypeModel;
        this.currentType$.next(currentModel);

        this.isLoading$.next(false);
      },
      error: () => {
        this.notification.error('Erro ao carregar dados.');
        this.router.navigate(['/incident-types']);
      }
    });
  }

  onTargetLevelChanged(level: number, currentId: string): void {
    if (level <= 1) {
      this.availableParents$.next([]);
      return;
    }
    const requiredParentLevel = level - 1;
    // Filtra: nível correto E não é o próprio ID (evitar ciclo direto)
    // Além disso exclui qualquer descendente do currentId para evitar ciclos indiretos (pais -> filho -> ... -> pai)
    const all = this.allTypes$.getValue();

    // Build parent -> children map
    const childrenMap = new Map<string, string[]>();
    all.forEach(t => {
      const pid = t.parentIncidentType?.parentIncidentTypeId;
      if (pid) {
        const arr = childrenMap.get(pid) || [];
        arr.push(t.id);
        childrenMap.set(pid, arr);
      }
    });

    // Collect all descendants of currentId using DFS
    const descendants = new Set<string>();
    const stack = [currentId];
    while (stack.length) {
      const nodeId = stack.pop()!;
      const kids = childrenMap.get(nodeId) || [];
      for (const k of kids) {
        if (!descendants.has(k)) {
          descendants.add(k);
          stack.push(k);
        }
      }
    }

    const parents = all
      .filter(t => t.level === requiredParentLevel && t.id !== currentId && !descendants.has(t.id));

    this.availableParents$.next(parents);
  }

  submit(id: string, data: any): void {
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

    // Keep snapshot of current types to compare levels after update
    const beforeAll = this.allTypes$.getValue();

    this.service.update(id, payload).subscribe({
      next: () => {
        // After updating the current type, refresh all types to get server-calculated levels
        this.service.getAll().subscribe({
          next: (allDtos) => {
            const allModels = allDtos.map(d => ({ ...d, id: d.id!, level: d.parentIncidentType ? d.parentIncidentType.level + 1 : 1 } as IncidentTypeModel));
            this.allTypes$.next(allModels);

            // Compare previous level of updated item to new level
            const beforeCurrent = beforeAll.find(x => x.id === id);
            const afterCurrent = allModels.find(x => x.id === id);

            const levelChanged = beforeCurrent && afterCurrent && beforeCurrent.level !== afterCurrent.level;

            if (levelChanged) {
              // Build parent->children map from latest data
              const childrenMap = new Map<string, string[]>();
              allModels.forEach(t => {
                const pid = t.parentIncidentType?.parentIncidentTypeId;
                if (pid) {
                  const arr = childrenMap.get(pid) || [];
                  arr.push(t.id);
                  childrenMap.set(pid, arr);
                }
              });

              // collect all descendant IDs
              const descendants: string[] = [];
              const stack = [id];
              while (stack.length) {
                const nodeId = stack.pop()!;
                const kids = childrenMap.get(nodeId) || [];
                for (const k of kids) {
                  if (!descendants.includes(k)) {
                    descendants.push(k);
                    stack.push(k);
                  }
                }
              }

              if (descendants.length > 0) {
                // Prepare update calls for each descendant to force server recalculation (use same data)
                const updates = descendants.map(did => {
                  const model = allModels.find(m => m.id === did)!;
                  const dto: IncidentTypeInputDTO = {
                    name: model.name,
                    description: model.description,
                    severityLevel: model.severityLevel,
                    parentIncidentType: model.parentIncidentType ? { parentIncidentTypeId: model.parentIncidentType.parentIncidentTypeId } : null
                  };
                  return this.service.update(did, dto);
                });

                // Execute updates in parallel, then refresh and navigate
                forkJoin(updates).subscribe({
                  next: () => {
                    // final refresh
                    this.service.getAll().subscribe({
                      next: (finalDtos) => {
                        const finalModels = finalDtos.map(d => ({ ...d, id: d.id!, level: d.parentIncidentType ? d.parentIncidentType.level + 1 : 1 } as IncidentTypeModel));
                        this.allTypes$.next(finalModels);
                        this.notification.success('Atualizado com sucesso!');
                        this.router.navigate(['/incident-types']);
                      },
                      error: () => {
                        this.notification.success('Atualizado com sucesso!');
                        this.router.navigate(['/incident-types']);
                      }
                    });
                  },
                  error: () => {
                    // Even if descendants updates fail, proceed with navigation but notify user
                    this.notification.show('Atualizado, mas alguns descendentes não puderam ser atualizados.', 'warning', 7000);
                    this.router.navigate(['/incident-types']);
                  }
                });
                return;
              }
            }

            // No descendants or no level change — success
            this.notification.success('Atualizado com sucesso!');
            this.router.navigate(['/incident-types']);
          },
          error: () => {
            this.notification.success('Atualizado com sucesso!');
            this.router.navigate(['/incident-types']);
          }
        });
      },
      error: (err) => {
        this.notification.error(err.error?.message || 'Erro ao atualizar.');
        this.isLoading$.next(false);
      }
    });
  }
}
