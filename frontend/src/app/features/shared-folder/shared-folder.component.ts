import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedFolderService, SharedFileDto } from './shared-folder.service';
import { TranslationService } from '../../services/translation/translation.service';
import { AuthService } from '../../services/auth/auth.service';

interface SharedFolderViewModel extends SharedFileDto {
  key: string;
}

@Component({
  selector: 'app-shared-folder',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shared-folder.component.html',
  styleUrls: ['./shared-folder.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SharedFolderComponent {
  private svc = inject(SharedFolderService);
  readonly t = inject(TranslationService);
  private auth = inject(AuthService);

  readonly files = signal<SharedFolderViewModel[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly toast = signal<string | null>(null);

  readonly canManage = computed(() => this.auth.role === 'Admin');

  trackByKey = (_: number, item: SharedFolderViewModel) => item.key;

  constructor() {
    effect(() => {
      void this.loadFiles();
    });
  }

  async loadFiles(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await this.svc.listFiles().toPromise();
      const mapped = (list ?? []).map((f, idx) => ({...f, key: `${f.name}-${idx}`}));
      this.files.set(mapped);
    } catch (err) {
      console.error('[SharedFolder] load failed', err);
      this.error.set(this.t.translate('SHARED.ERROR_LOAD'));
    } finally {
      this.loading.set(false);
    }
  }

  download(file: SharedFolderViewModel): void {
    this.svc.downloadFile(file.name).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        console.error('[SharedFolder] download failed', err);
        this.error.set(this.t.translate('SHARED.ERROR_DOWNLOAD'));
      }
    });
  }

  onUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.loading.set(true);
    this.error.set(null);

    this.svc.uploadFile(file).subscribe({
      next: res => {
        this.toast.set(this.t.translate('SHARED.SUCCESS_UPLOAD').replace('{file}', res.saved));
        void this.loadFiles();
        if (input) input.value = '';
      },
      error: err => {
        console.error('[SharedFolder] upload failed', err);
        this.error.set(this.t.translate('SHARED.ERROR_UPLOAD'));
        this.loading.set(false);
      }
    });
  }

  delete(file: SharedFolderViewModel): void {
    if (!this.canManage()) {
      return;
    }
    const confirmed = window.confirm(this.t.translate('SHARED.CONFIRM_DELETE').replace('{file}', file.name));
    if (!confirmed) return;

    this.loading.set(true);
    this.error.set(null);

    this.svc.deleteFile(file.name).subscribe({
      next: res => {
        this.toast.set(this.t.translate('SHARED.SUCCESS_DELETE').replace('{file}', res.deleted));
        void this.loadFiles();
      },
      error: err => {
        console.error('[SharedFolder] delete failed', err);
        this.error.set(this.t.translate('SHARED.ERROR_DELETE'));
        this.loading.set(false);
      }
    });
  }
}
