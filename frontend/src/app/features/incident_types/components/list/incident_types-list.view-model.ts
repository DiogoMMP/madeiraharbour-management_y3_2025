import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import {IncidentTypesService} from '../../services/incident-types.service';
import {NotificationService} from '../../../../services/notification/notification.service';
import {IncidentTypeModel} from '../../models/incident-type.model';
import {IncidentTypeDto} from '../../dto/incident-type.dto';


@Injectable()
export class IncidentTypesListViewModel {
  private service = inject(IncidentTypesService);
  private notification = inject(NotificationService);

  // Estado
  readonly isLoading$ = new BehaviorSubject<boolean>(false);
  readonly rawData$ = new BehaviorSubject<IncidentTypeModel[]>([]);

  // Filtros
  readonly filterName$ = new BehaviorSubject<string>('');
  readonly filterLevel$ = new BehaviorSubject<number | null>(null);
  readonly filterId$ = new BehaviorSubject<string>('');
  readonly filterSeverity$ = new BehaviorSubject<string>('');
  readonly filterParentId$ = new BehaviorSubject<string>('');
  readonly viewMode$ = new BehaviorSubject<'tree' | 'flat'>('tree');

  // Árvore Computada
  readonly tree$ = combineLatest([this.rawData$, this.filterName$, this.filterLevel$, this.filterId$, this.filterSeverity$, this.filterParentId$, this.viewMode$]).pipe(
    map(([data, name, level, id, severity, parentId, viewMode]) => this.buildTree(data, name, level, id, severity, parentId, viewMode))
  );

  loadData(): void {
    this.isLoading$.next(true);
    this.service.getAll().subscribe({
      next: (dtos) => {
        const models = dtos.map(this.mapToModel);
        this.rawData$.next(models);
        this.isLoading$.next(false);
      },
      error: (_err) => {
        this.notification.error('Falha ao carregar Tipos de Incidente');
        this.isLoading$.next(false);
      }
    });
  }

  // Lógica de Delete pedida
  deleteItem(item: IncidentTypeModel): void {
    // rawData$ holds the flat list and is the source of truth for parent relationships.
    const currentData = this.rawData$.value || [];
    const hasChildren = currentData.some(i => i.parentIncidentType && i.parentIncidentType.parentIncidentTypeId === item.id);

    let confirmMsg = `Tem a certeza que deseja eliminar ${item.name}?`;
    let cascade = false;

    if (hasChildren) {
      confirmMsg = `O tipo ${item.name} tem descendentes. Deseja eliminar este tipo E TODOS os seus descendentes (Cascata)?`;
      cascade = true;
    }

    if (!confirm(confirmMsg)) return;

    this.isLoading$.next(true);
    this.service.delete(item.id, cascade).subscribe({
      next: () => {
        this.notification.success('Tipo de Incidente eliminado com sucesso.');
        this.loadData(); // Recarrega a lista
      },
      error: (err) => {
        this.notification.error(err.error?.message || 'Erro ao eliminar.');
        this.isLoading$.next(false);
      }
    });
  }

  private mapToModel(dto: IncidentTypeDto): IncidentTypeModel {
    // Nível = pai.level + 1. Se root, level = 1.
    const level = dto.parentIncidentType ? dto.parentIncidentType.level + 1 : 1;
    return {
      ...dto,
      id: dto.id!,
      level,
      children: [],
      isExpanded: false
    };
  }

  private buildTree(items: IncidentTypeModel[], nameFilter: string, levelFilter: number | null, idFilter: string, severityFilter: string, parentIdFilter: string, viewMode: 'tree' | 'flat'): IncidentTypeModel[] {
    // Build a map of nodes (clone) and hook up children
    const nodeMap = new Map<string, IncidentTypeModel>();
    items.forEach(i => nodeMap.set(i.id, { ...i, children: [] }));

    const roots: IncidentTypeModel[] = [];
    nodeMap.forEach(node => {
      if (node.parentIncidentType) {
        const parent = nodeMap.get(node.parentIncidentType.parentIncidentTypeId);
        if (parent) {
          parent.children?.push(node);
        } else {
          roots.push(node);
        }
      } else {
        roots.push(node);
      }
    });

    // If explicit flat view requested, return a filtered flat list
    if (viewMode === 'flat') {
      let filtered = Array.from(nodeMap.values());
      if (nameFilter) filtered = filtered.filter(i => i.name.toLowerCase().includes(nameFilter.toLowerCase()));
      if (levelFilter !== null && levelFilter !== undefined) filtered = filtered.filter(i => i.level === levelFilter);
      if (idFilter) filtered = filtered.filter(i => i.id.toLowerCase().includes(idFilter.toLowerCase()));
      if (severityFilter) filtered = filtered.filter(i => (i.severityLevel || '').toLowerCase() === severityFilter.toLowerCase());
      if (parentIdFilter) filtered = filtered.filter(i => i.parentIncidentType && i.parentIncidentType.parentIncidentTypeId === parentIdFilter);
      return filtered;
    }

    // Priority for tree mode filters:
    // 1) nameFilter or severityFilter => return flat list (user asked these to list normally)
    if (nameFilter || severityFilter) {
      let filtered = Array.from(nodeMap.values());
      if (nameFilter) filtered = filtered.filter(i => i.name.toLowerCase().includes(nameFilter.toLowerCase()));
      if (severityFilter) filtered = filtered.filter(i => (i.severityLevel || '').toLowerCase() === severityFilter.toLowerCase());
      if (idFilter) filtered = filtered.filter(i => i.id.toLowerCase().includes(idFilter.toLowerCase()));
      if (parentIdFilter) filtered = filtered.filter(i => i.parentIncidentType && i.parentIncidentType.parentIncidentTypeId === parentIdFilter);
      // Note: do NOT apply levelFilter here — name/severity should list normally (flat)
      return filtered;
    }

    // 2) levelFilter => return nodes at this level as roots, each with their full descendant subtree
    if (levelFilter !== null && levelFilter !== undefined) {
      const nodesAtLevel = Array.from(nodeMap.values()).filter(i => i.level === levelFilter);
      // ensure returned subtrees are expanded so children are visible
      const expandAll = (n: IncidentTypeModel) => {
        n.isExpanded = true;
        for (const c of n.children || []) expandAll(c);
      };
      nodesAtLevel.forEach(n => expandAll(n));
      return nodesAtLevel;
    }

    // 3) parentIdFilter => return the subtree rooted at that parent (preserve hierarchy)
    if (parentIdFilter) {
      const parentNode = nodeMap.get(parentIdFilter);
      if (parentNode) {
        // expand the subtree so children are visible
        const expandAll = (n: IncidentTypeModel) => {
          n.isExpanded = true;
          for (const c of n.children || []) expandAll(c);
        };
        expandAll(parentNode);
        return [parentNode];
      }
      return [];
    }

    // 4) Default: if an idFilter is provided, return the matched node(s) and their full subtree (auto-expanded).
    if (idFilter) {
      const allNodes = Array.from(nodeMap.values());
      const exact = allNodes.find(n => n.id.toLowerCase() === idFilter.toLowerCase());
      const expandAll = (n: IncidentTypeModel) => {
        n.isExpanded = true;
        for (const c of n.children || []) expandAll(c);
      };
      if (exact) {
        expandAll(exact);
        return [exact];
      }
      // substring matches -> get matched nodes but filter out those that are descendants of another matched node
      const matched = allNodes.filter(n => n.id.toLowerCase().includes(idFilter.toLowerCase()));
      const matchedIds = new Set(matched.map(m => m.id));
      const isDescendantOfMatched = (node: IncidentTypeModel): boolean => {
        let pid = node.parentIncidentType?.parentIncidentTypeId;
        while (pid) {
          if (matchedIds.has(pid)) return true;
          const parent = nodeMap.get(pid);
          pid = parent?.parentIncidentType?.parentIncidentTypeId;
        }
        return false;
      };
      const roots = matched.filter(m => !isDescendantOfMatched(m));
      roots.forEach(r => expandAll(r));
      return roots;
    }

    // No filters remaining — return full tree roots
    return roots;
  }

  clearFilters() {
    this.filterName$.next('');
    this.filterLevel$.next(null);
    this.filterId$.next('');
    this.filterSeverity$.next('');
    this.filterParentId$.next('');
  }

  // Ensure level filter from the UI never goes below 1. Empty or invalid input clears the filter (null).
  setFilterLevel(value: any): void {
    if (value === null || value === undefined || value === '') {
      // user cleared the field -> no filter
      this.filterLevel$.next(null);
      return;
    }

    // Parse numeric input. If not a number, clear filter.
    const n = Number(value);
    if (Number.isNaN(n)) {
      this.filterLevel$.next(null);
      return;
    }

    // Use integer truncation and clamp to minimum 1
    const intVal = Math.trunc(n);
    this.filterLevel$.next(intVal < 1 ? 1 : intVal);
  }
}
