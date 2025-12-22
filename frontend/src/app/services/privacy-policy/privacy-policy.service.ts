import { Injectable, signal } from '@angular/core';

/**
 * Interface representing a privacy policy version
 */
export interface PrivacyPolicyVersion {
  version: number;
  filename: string;
  path: string;
  timestamp: Date;
}

/**
 * Service to manage privacy policy versions.
 * Handles retrieval of current and historical privacy policy documents.
 * Automatically detects PDF files in the /politicas folder.
 */
@Injectable({
  providedIn: 'root'
})
export class PrivacyPolicyService {
  private readonly POLICY_BASE_PATH = '/politicas/';
  private readonly MANIFEST_PATH = `${this.POLICY_BASE_PATH}policies.json`;
  private readonly FILENAME_REGEX = /Pol[íi]tica de Privacidade_MadeiraHarbour_v(\d+)\.pdf/i;

  private policiesCache = signal<PrivacyPolicyVersion[]>([]);
  private initialized = false;

  /**
   * Initialize and scan the politicas folder for PDF files.
   * Tries manifest first, then falls back to discovery.
   */
  private async initializePolicies(): Promise<void> {
    if (this.initialized) return;

    try {
      // Strict: load from manifest only. If manifest missing or invalid, return empty list.
      const policies = await this.loadFromManifest();
      this.policiesCache.set(policies || []);
    } catch (err) {
      console.error('[PrivacyPolicyService] initializePolicies error', err);
      this.policiesCache.set([]);
    } finally {
      this.initialized = true;
    }
  }

  /**
   * Load list of policy filenames from a manifest JSON in /politicas/policies.json
   * The manifest must be an array of filenames (strings). Example:
   * ["Política de Privacidade_MadeiraHarbour_v1.pdf"]
   */
  private async loadFromManifest(): Promise<PrivacyPolicyVersion[] | null> {
    try {
      const res = await fetch(this.MANIFEST_PATH, { cache: 'no-cache' });
      if (!res.ok) return null;

      const listUnknown: unknown = await res.json();
      if (!Array.isArray(listUnknown)) return null;

      const list = listUnknown as string[];
      const policies: PrivacyPolicyVersion[] = [];
      for (const filenameRaw of list) {
        if (!filenameRaw) continue;
        const filename = filenameRaw.trim();
        const m = filename.match(this.FILENAME_REGEX);
        if (!m) continue;
        const version = parseInt(m[1], 10);
        const path = `${this.POLICY_BASE_PATH}${filename}`;

        // Verify file exists via HEAD; if not present skip this manifest entry
        try {
          const head = await fetch(path, { method: 'HEAD' });
          if (!head.ok) {
            // file not found or inaccessible - skip
            continue;
          }

          // Try to get Last-Modified for accurate timestamp; fallback to current date
          let timestamp = new Date();
          const lm = head.headers.get('Last-Modified');
          if (lm) timestamp = new Date(lm);

          policies.push({ version, filename, path, timestamp });
        } catch (err) {
          // network or other error - skip this entry
          continue;
        }
      }

      return policies.sort((a, b) => b.version - a.version);
    } catch (err) {
      // manifest not present or unreadable
      return null;
    }
  }

  /**
   * Get all available privacy policy versions.
   */
  async getAllPolicies(): Promise<PrivacyPolicyVersion[]> {
    await this.initializePolicies();
    return this.policiesCache();
  }

  /**
   * Synchronous cached getter
   */
  getAllPoliciesSync(): PrivacyPolicyVersion[] {
    return this.policiesCache();
  }

  /**
   * Force refresh
   */
  async refresh(): Promise<void> {
    this.initialized = false;
    await this.initializePolicies();
  }

  /**
   * Current policy getters
   */
  async getCurrentPolicy(): Promise<PrivacyPolicyVersion | null> {
    const policies = await this.getAllPolicies();
    return policies.length ? policies[0] : null;
  }

  getCurrentPolicySync(): PrivacyPolicyVersion | null {
    const policies = this.getAllPoliciesSync();
    return policies.length ? policies[0] : null;
  }

  /**
   * Archived
   */
  async getArchivedPolicies(): Promise<PrivacyPolicyVersion[]> {
    const policies = await this.getAllPolicies();
    return policies.slice(1);
  }

  getArchivedPoliciesSync(): PrivacyPolicyVersion[] {
    return this.getAllPoliciesSync().slice(1);
  }

  /**
   * User visibility helpers (localStorage)
   */
  markPolicyAsSeen(userId: string, version: number): void {
    const key = `privacy_policy_seen_${userId}`;
    const data = { version, timestamp: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify(data));
  }

  getLastSeenVersion(userId: string): number | null {
    const key = `privacy_policy_seen_${userId}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed?.version ?? null;
    } catch {
      return null;
    }
  }
}
