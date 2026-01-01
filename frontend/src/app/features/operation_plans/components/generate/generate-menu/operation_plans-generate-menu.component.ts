import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslationService } from '../../../../../services/translation/translation.service';

@Component({
  selector: 'app-operation-plans-generate-menu',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './operation_plans-generate-menu.component.html',
  styleUrls: ['./operation_plans-generate-menu.component.css']
})
export class OperationPlansGenerateMenuComponent {
  public t = inject(TranslationService);

  // Menu items - route paths must match operation_plans.routes.ts
  readonly items = [
    {
      id: 'list',
      titleKey: 'MENU.OPERATION_PLAN_LIST',
      svgId: 'svg-list'
    },
    {
      id: 'single-crane',
      titleKey: 'MENU.OPERATION_PLAN_SINGLE_CRANE',
      svgId: 'svg-single-crane'
    },
    {
      id: 'multi-crane',
      titleKey: 'MENU.OPERATION_PLAN_MULTI_CRANE',
      svgId: 'svg-multi-crane'
    },
    {
      id: 'adaptive-schedule',
      titleKey: 'MENU.OPERATION_PLAN_ADAPTIVE',
      svgId: 'svg-adaptive'
    },
    {
      id: 'automatic-schedule',
      titleKey: 'MENU.OPERATION_PLAN_AUTOMATIC',
      svgId: 'svg-automatic'
    },
    {
      id: 'missing-plans',
      titleKey: 'MENU.OPERATION_PLAN_MISSING',
      svgId: 'svg-missing'
    }
  ];
}

