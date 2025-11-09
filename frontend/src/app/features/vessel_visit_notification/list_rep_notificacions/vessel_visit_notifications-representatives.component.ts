import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslationService } from '../../../services/translation/translation.service';

@Component({
  selector: 'app-vvn-representatives',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section style="padding:1rem;max-width:680px;margin:0 auto;">
      <h2>{{ t.translate('MENU.VESSEL_VISIT_NOTIFICATIONS') }}</h2>
      <p>{{ t.translate('VESSEL_VISIT_NOTIFICATIONS.BY_REPRESENTATIVE') }}</p>

      <div style="display:flex;gap:0.5rem;align-items:center">
        <input [(ngModel)]="representativeId" placeholder="{{ t.translate('VESSEL_VISIT_NOTIFICATIONS.REPRESENTATIVE_ID_PLACEHOLDER') }}" style="flex:1;padding:0.5rem" />
        <button (click)="go()" style="padding:0.5rem 0.75rem">{{ t.translate('COMMON.VIEW') }}</button>
      </div>

      <p style="margin-top:1rem;color:#666;font-size:0.9rem">{{ t.translate('VESSEL_VISIT_NOTIFICATIONS.ENTER_REP_ID_HELP') }}</p>
    </section>
  `
})
export class VesselVisitNotificationsRepresentativesComponent {
  representativeId = '';

  constructor(private router: Router, public t: TranslationService) {}

  go() {
    const id = (this.representativeId || '').trim();
    if (!id) return;
    void this.router.navigate([`/vessel-visit-notifications/representatives/${encodeURIComponent(id)}/notifications`]);
  }
}
