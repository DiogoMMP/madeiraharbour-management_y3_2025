import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { PhysicalResourcesDeactivateComponent } from './physical_resources-deactivate.component';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { ActivatedRoute } from '@angular/router';

describe('PhysicalResourcesDeactivateComponent', () => {
  let fixture: ComponentFixture<PhysicalResourcesDeactivateComponent>;
  let component: PhysicalResourcesDeactivateComponent;
  let mockSvc: jasmine.SpyObj<PhysicalResourcesService>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;

  beforeEach(async () => {
    mockSvc = jasmine.createSpyObj('PhysicalResourcesService', ['get', 'deactivate']);
    mockSvc.get.and.returnValue(Promise.resolve({ PhysicalResourceId: 'PR1' } as any));
    mockSvc.deactivate.and.returnValue(Promise.resolve({ PhysicalResourceId: 'PR1' } as any));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success','error']);
    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    const mockRoute = { snapshot: { paramMap: { get: () => 'PR1' } } } as any;
    await TestBed.configureTestingModule({
      imports: [PhysicalResourcesDeactivateComponent],
      providers: [
        { provide: PhysicalResourcesService, useValue: mockSvc },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT },
        { provide: 'ActivatedRoute', useValue: mockRoute },
        { provide: ActivatedRoute, useValue: mockRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicalResourcesDeactivateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // allow microtasks to settle without using flushMicrotasks outside fakeAsync
    await Promise.resolve();
  });

  it('loads item and deactivates successfully', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.item()?.PhysicalResourceId).toBe('PR1');
    void component.confirm();
    flushMicrotasks();
    tick(50);
    expect(mockNotif.success).toHaveBeenCalled();
  }));
});
