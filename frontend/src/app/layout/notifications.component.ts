import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService } from '../services/notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="notifications-container" aria-live="polite">
      <div *ngFor="let n of svc.notifications()" class="notification" [attr.data-type]="n.type">
        <div class="message">{{ n.message }}</div>
        <button class="close" (click)="svc.dismiss(n.id)">×</button>
      </div>
    </div>
  `,
  styles: [`
    /* Keep the notifications visually on top of everything */
    .notifications-container {
      position: fixed;
      top: 1rem;
      right: 1rem;
      display:flex;
      flex-direction: column;
      gap:0.5rem;
      z-index: 100000; /* very high to ensure visibility above other layers */
      max-width: 360px;
      pointer-events: none; /* allow clicks to pass through container background */
      transform: translateZ(0); /* create its own stacking context */
    }
    .notification {
      display:flex;
      align-items:center;
      justify-content:space-between;
      padding:0.6rem 0.75rem;
      border-radius:6px;
      color: #fff;
      box-shadow: 0 2px 12px rgba(0,0,0,0.22);
      font-size:0.95rem;
      pointer-events: auto; /* make the toast itself interactive */
      min-width: 220px;
    }
    .notification[data-type="success"] { background: #2e7d32; }
    .notification[data-type="error"] { background: #c62828; }
    .notification[data-type="info"] { background: #1565c0; }
    .notification[data-type="warning"] { background: #ff8f00; color: #111; }
    .notification .close { background: transparent; border: none; color:inherit; font-size:1.1rem; cursor:pointer; margin-left:0.5rem; }
    .notification .message { padding-right:0.5rem; flex:1; word-break:break-word }
  `]
})
export class NotificationsComponent {
  constructor(public svc: NotificationService) { }
}
