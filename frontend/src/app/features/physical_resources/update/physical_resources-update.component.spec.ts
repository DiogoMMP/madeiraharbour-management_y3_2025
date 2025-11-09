import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of } from 'rxjs';
import { PhysicalResourcesUpdateComponent } from './physical_resources-update.component';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

function dto(id: string) { return { PhysicalResourceId: id, Description: 'd', Qualifications: ['Q1'] } as any; }

describe('PhysicalResourcesUpdateComponent', () => {
  let fixture: ComponentFixture<PhysicalResourcesUpdateComponent>;
  let component: PhysicalResourcesUpdateComponent;
  let mockSvc: jasmine.SpyObj<PhysicalResourcesService>;
  let mockHttp: jasmine.SpyObj<HttpClient>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotif: jasmine.SpyObj<NotificationService>;
  let mockT: Partial<TranslationService>;

  beforeEach(async () => {
    mockSvc = jasmine.createSpyObj('PhysicalResourcesService', ['get', 'list', 'getTypes', 'update']);
    mockSvc.get.and.returnValue(Promise.resolve(dto('PR1')));
    mockSvc.list.and.returnValue(Promise.resolve([dto('PR1')]));
    mockHttp = jasmine.createSpyObj('HttpClient', ['get']);
    mockHttp.get.and.returnValue(of([{ qualificationName: 'Q1' }]));
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockNotif = jasmine.createSpyObj('NotificationService', ['success','error']);
    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    const mockRoute = { snapshot: { paramMap: { get: () => 'PR1' } } } as any;

    await TestBed.configureTestingModule({
      imports: [PhysicalResourcesUpdateComponent],
      providers: [
        { provide: PhysicalResourcesService, useValue: mockSvc },
        { provide: HttpClient, useValue: mockHttp },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: NotificationService, useValue: mockNotif },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicalResourcesUpdateComponent);
    component = fixture.componentInstance;
    // explicitly initialize
    await component.init();
    fixture.detectChanges();
  });

  it('initializes with item when id present', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.item()).toBeTruthy();
    expect(component.form.get('Description')?.value).toBe('d');
  }));

  it('submit() calls update and navigates on success', fakeAsync(() => {
    mockSvc.update.and.returnValue(Promise.resolve(dto('PR1')));
    // make sure form is valid: set Description and a type-specific required field
    component.form.get('Description')?.setValue('upd');
    component.form.get('PhysicalResourceType')?.setValue('Truck');
    // when type is Truck, the component sets validators for ContainersPerTrip and AverageSpeed
    component.form.get('OperationalCapacity_ContainersPerTrip')?.setValue(1 as any);
    component.form.get('OperationalCapacity_AverageSpeedKmph')?.setValue(1 as any);

    // call submit (returns a Promise) and flush microtasks
    void component.submit();
    flushMicrotasks();
    tick(50);
    expect(mockSvc.update).toHaveBeenCalled();
    expect(mockNotif.success).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/physical-resources']);
  }));

  it('loadList handles failure by setting error', async () => {
    mockSvc.list.and.returnValue(Promise.reject({ message: 'boom' }));
    await component.loadList();
    expect(component.items()).toEqual([]);
    expect(component.loading()).toBeFalse();
  });
});
