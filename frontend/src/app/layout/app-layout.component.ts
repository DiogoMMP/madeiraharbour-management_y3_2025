import { Component, ChangeDetectionStrategy, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { HeaderComponent } from './header/header.component';
import { NavComponent } from './nav/nav.component';
import { FooterComponent } from './footer/footer.component';

@Component({
  selector: 'app-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, HeaderComponent, NavComponent, FooterComponent],
  templateUrl: "app-layout.component.html",
  styleUrl: "app-layout.component.css",
  host: { class: 'app-layout' }
})
export class AppLayoutComponent implements OnInit {
  private auth = inject(AuthService);
  ngOnInit(): void {
    this.auth.loadCurrentUser();
  }
}
