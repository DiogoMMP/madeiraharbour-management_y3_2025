import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {RouterModule, Router, Routes} from '@angular/router';
import { TranslationService } from '../../services/translation/translation.service';
import { PrivacyPolicyService, PrivacyPolicyVersion } from '../../services/privacy-policy/privacy-policy.service';

/**
 * Privacy Policy component for displaying and managing privacy policy documents.
 * Accessible to all users (registered and non-registered).
 * Complies with GDPR requirements (Articles 13 and 14).
 */
@Component({
  selector: 'app-privacy-policy',
  imports: [CommonModule, RouterModule],
  templateUrl: './privacy-policy.component.html',
  styleUrls: ['./privacy-policy.component.css']
})
export class PrivacyPolicyComponent implements OnInit {
  public t = inject(TranslationService);
  private sanitizer = inject(DomSanitizer);
  private privacyPolicyService = inject(PrivacyPolicyService);
  private router = inject(Router);

  // Signals for reactive state management
  translationsReady = signal<boolean>(false);
  currentPolicy = signal<PrivacyPolicyVersion | null>(null);
  allPolicies = signal<PrivacyPolicyVersion[]>([]);
  selectedPolicy = signal<PrivacyPolicyVersion | null>(null);
  pdfUrl = signal<SafeResourceUrl | null>(null);
  showViewer = signal<boolean>(false);
  showHistory = signal<boolean>(false);

  async ngOnInit(): Promise<void> {
    // Ensure translations for current language are loaded before rendering
    try {
      await this.t.load(this.t.currentLang());
    } catch (err) {
      console.warn('[PrivacyPolicyComponent] failed to load translations', err);
    }
    this.translationsReady.set(true);

    await this.loadPolicies();
  }

  goHome(): void {
    void this.router.navigate(['/home']);
  }

  /**
   * Load all privacy policy versions and set the current one
   */
  private async loadPolicies(): Promise<void> {
    try {
      const policies = await this.privacyPolicyService.getAllPolicies();
      this.allPolicies.set(policies);

      const current = await this.privacyPolicyService.getCurrentPolicy();
      this.currentPolicy.set(current);
      this.selectedPolicy.set(current);
    } catch (error) {
      console.error('[PrivacyPolicyComponent] Failed to load policies:', error);
      // Use cached/fallback data
      const policies = this.privacyPolicyService.getAllPoliciesSync();
      this.allPolicies.set(policies);

      const current = this.privacyPolicyService.getCurrentPolicySync();
      this.currentPolicy.set(current);
      this.selectedPolicy.set(current);
    }
  }

  /**
   * View a specific policy version in the PDF viewer
   */
  viewPolicy(policy: PrivacyPolicyVersion): void {
    this.selectedPolicy.set(policy);
    const url = this.sanitizer.bypassSecurityTrustResourceUrl(policy.path);
    this.pdfUrl.set(url);
    this.showViewer.set(true);
  }

  /**
   * Download a specific policy version
   */
  downloadPolicy(policy: PrivacyPolicyVersion): void {
    const link = document.createElement('a');
    link.href = policy.path;
    link.download = policy.filename;
    link.click();
  }

  /**
   * Close the PDF viewer
   */
  closeViewer(): void {
    this.showViewer.set(false);
    this.pdfUrl.set(null);
  }

  /**
   * Toggle the history panel
   */
  toggleHistory(): void {
    this.showHistory.set(!this.showHistory());
  }

  /**
   * Get archived policies (all except current)
   */
  getArchivedPolicies(): PrivacyPolicyVersion[] {
    const current = this.currentPolicy();
    return this.allPolicies().filter(p => p.version !== current?.version);
  }

  /**
   * Format date for display
   */
  formatDate(timestamp: Date): string {
    return new Date(timestamp).toLocaleDateString(this.t.currentLang(), {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

/**
 * Routes for the Privacy Policy feature module.
 */
export const routes: Routes = [
  { path: '', component: PrivacyPolicyComponent }
];
