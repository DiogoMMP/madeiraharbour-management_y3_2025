import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-activation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './activation.component.html'
  // using global styles.css (no local styleUrls)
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
