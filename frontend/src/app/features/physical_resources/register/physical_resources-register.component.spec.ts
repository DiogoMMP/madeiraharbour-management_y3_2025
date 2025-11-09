import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of } from 'rxjs';
import { PhysicalResourcesRegisterComponent } from './physical_resources-register.component';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';

function dto(id: string) { return { PhysicalResourceId: id, Description: 'd' } as any; }

describe('PhysicalResourcesRegisterComponent', () => {
  let fixture: ComponentFixture<PhysicalResourcesRegisterComponent>;
  let component: PhysicalResourcesRegisterComponent;
  let mockSvc: jasmine.SpyObj<PhysicalResourcesService>;
  let mockHttp: jasmine.SpyObj<HttpClient>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;

  beforeEach(async () => {
    mockSvc = jasmine.createSpyObj('PhysicalResourcesService', ['create']);
    mockSvc.create.and.returnValue(Promise.resolve(dto('PR1')));
    mockHttp = jasmine.createSpyObj('HttpClient', ['get']);
    mockHttp.get.and.returnValue(of([{ qualificationName: 'Q1' }]));
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success','error']);
    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;
    const mockRoute = { snapshot: { paramMap: { get: (_key?: string) => null } } } as any;

    await TestBed.configureTestingModule({
      imports: [PhysicalResourcesRegisterComponent],
      providers: [
        { provide: PhysicalResourcesService, useValue: mockSvc },
        { provide: HttpClient, useValue: mockHttp },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicalResourcesRegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // allow microtasks (avoid flushMicrotasks outside fakeAsync)
    await Promise.resolve();
  });

  it('loads qualifications and initializes form', fakeAsync(() => {
    flushMicrotasks();
    tick(10);
    fixture.detectChanges();
    expect(component.resourceTypes().length).toBeGreaterThan(0);
    expect(component.qualificationsOptions().length).toBeGreaterThan(0);
  }));

  it('submit() displays validation error when form invalid', async () => {
    component.form.get('PhysicalResourceId')?.setValue('');
    await component.submit();
    expect(component.error()).toBeTruthy();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  it('submit() calls service and navigates on success', async () => {
    component.form.get('PhysicalResourceId')?.setValue('PR1');
    component.form.get('Description')?.setValue('desc');
    await component.submit();
    expect(mockSvc.create).toHaveBeenCalled();
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/physical-resources']);
  });

  it('handles server error with Errors array', async () => {
    const err = { error: { Errors: ['bad'] } } as any;
    mockSvc.create.and.returnValue(Promise.reject(err));
    component.form.get('PhysicalResourceId')?.setValue('PRX');
    await component.submit();
    expect(component.error()).toContain('bad');
    expect(mockNotif.error).toHaveBeenCalled();
  });
});
