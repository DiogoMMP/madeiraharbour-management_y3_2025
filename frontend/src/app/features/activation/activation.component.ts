import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-activation',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="activation-container">
      <div class="activation-card" [ngClass]="statusClass">
        <div class="icon-container">
          <svg *ngIf="status === 'success'" class="icon success-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
          <svg *ngIf="status === 'expired'" class="icon warning-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <svg *ngIf="status === 'failed'" class="icon error-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>

        <h1 class="title">{{ title }}</h1>
        <p class="message">{{ message }}</p>

        <div class="actions">
          <button *ngIf="status === 'success'" class="btn btn-primary" (click)="goToHome()">
            Ir para a página inicial
          </button>
          <button *ngIf="status !== 'success'" class="btn btn-secondary" (click)="goToLogin()">
            Ir para o login
          </button>
        </div>
      </div>
    </div>
  `
})
export class ActivationComponent implements OnInit {
  status: 'success' | 'expired' | 'failed' = 'success';
  message: string = '';
  title: string = '';
  statusClass: string = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.status = params['status'] || 'success';
      this.message = params['message'] || this.getDefaultMessage();
      this.title = this.getTitle();
      this.statusClass = this.status;
    });
  }

  getTitle(): string {
    switch (this.status) {
      case 'success':
        return 'Conta Ativada!';
      case 'expired':
        return 'Link Expirado';
      case 'failed':
        return 'Erro na Ativação';
      default:
        return 'Ativação de Conta';
    }
  }

  getDefaultMessage(): string {
    switch (this.status) {
      case 'success':
        return 'A sua conta foi ativada com sucesso! Já pode aceder à aplicação.';
      case 'expired':
        return 'O link de ativação expirou. Por favor, tente fazer login novamente para receber um novo link.';
      case 'failed':
        return 'Não foi possível ativar a sua conta. Por favor, contacte o administrador.';
      default:
        return '';
    }
  }

  goToHome(): void {
    this.router.navigate(['/']);
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}

