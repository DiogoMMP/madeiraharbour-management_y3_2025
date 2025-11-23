import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of } from 'rxjs';
import { SharedFolderComponent } from './shared-folder.component';
import { SharedFolderService } from './shared-folder.service';
import { AuthService } from '../../services/auth/auth.service';
import { TranslationService } from '../../services/translation/translation.service';

class SharedFolderServiceStub {
  listFiles = jasmine.createSpy('listFiles').and.returnValue(of([]));
  uploadFile = jasmine.createSpy('uploadFile').and.callFake((file: File) => of({ saved: file.name }));
  downloadFile = jasmine.createSpy('downloadFile');
  deleteFile = jasmine.createSpy('deleteFile');
}

class AuthServiceAdminStub {
  role: 'Admin' = 'Admin';
}

class TranslationServiceStub {
  translate(key: string): string {
    if (key === 'SHARED.SUCCESS_UPLOAD') {
      return 'Uploaded {file}';
    }
    return key;
  }
}

describe('SharedFolderComponent (admin uploads)', () => {
  let fixture: ComponentFixture<SharedFolderComponent>;
  let component: SharedFolderComponent;
  let service: SharedFolderServiceStub;

  beforeEach(async () => {
    service = new SharedFolderServiceStub();

    await TestBed.configureTestingModule({
      imports: [SharedFolderComponent],
      providers: [
        { provide: SharedFolderService, useValue: service },
        { provide: AuthService, useClass: AuthServiceAdminStub },
        { provide: TranslationService, useClass: TranslationServiceStub }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SharedFolderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('invokes upload service when admin selects a file', fakeAsync(() => {
    const payload = new File(['admin payload'], 'admin.txt', { type: 'text/plain' });
    const mockEvent = { target: { files: [payload] } } as unknown as Event;

    component.onUpload(mockEvent);
    tick();

    expect(service.uploadFile).toHaveBeenCalledWith(payload);
    expect(component.toast()).toContain('admin.txt');
    expect(service.listFiles).toHaveBeenCalledTimes(2);
  }));
});
