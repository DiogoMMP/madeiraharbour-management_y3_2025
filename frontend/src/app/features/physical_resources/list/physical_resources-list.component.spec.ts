import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
// no rxjs helpers required in this spec
import { PhysicalResourcesListComponent } from './physical_resources-list.component';
import { PhysicalResourcesService } from '../data/physical_resources.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { RouterTestingModule } from '@angular/router/testing';

function dto(id: string, desc: string, type = 'FixedCrane', status = 'Active') {
  return { PhysicalResourceId: id, Description: desc, PhysicalResourceType: type, PhysicalResourceStatus: status } as any;
}

describe('PhysicalResourcesListComponent', () => {
  let fixture: ComponentFixture<PhysicalResourcesListComponent>;
  let component: PhysicalResourcesListComponent;
  let mockSvc: jasmine.SpyObj<PhysicalResourcesService>;
  let mockT: Partial<TranslationService>;
  let mockNotif: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    mockSvc = jasmine.createSpyObj('PhysicalResourcesService', ['list', 'getTypes', 'search', 'get', 'deactivate', 'activate']);
    mockSvc.list.and.returnValue(Promise.resolve([dto('PR1','A'), dto('PR2','B'), dto('PR3','C')]));
    mockSvc.getTypes.and.returnValue(Promise.resolve(['FixedCrane','Truck']));

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;
    mockNotif = jasmine.createSpyObj('NotificationService', ['success','error']);

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, PhysicalResourcesListComponent],
      providers: [
        { provide: PhysicalResourcesService, useValue: mockSvc },
        { provide: TranslationService, useValue: mockT },
        { provide: NotificationService, useValue: mockNotif }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PhysicalResourcesListComponent);
    component = fixture.componentInstance;
    // initialization invoked in constructor; wait for asynchronous loads
    await component.load();
    await component.loadTypes();
    fixture.detectChanges();
  });

  it('loads initial list and types', fakeAsync(() => {
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.items().length).toBe(3);
    expect(component.typesOptions()).toContain('FixedCrane');
  }));

  it('search() uses service and updates items', fakeAsync(() => {
    mockSvc.search.and.returnValue(Promise.resolve([dto('PRX','Found')]));
    component.filterDescription = 'Found';
    void component.search();
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.items().length).toBe(1);
    expect(component.items()[0].PhysicalResourceId).toBe('PRX');
  }));

  it('deactivate() calls service and reloads on success', fakeAsync(() => {
    mockSvc.deactivate.and.returnValue(Promise.resolve(dto('PR1','A')));
    spyOn(component, 'load').and.returnValue(Promise.resolve());

    void component.deactivate('PR1');
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(mockNotif.success).toHaveBeenCalled();
    expect(component.load).toHaveBeenCalled();
  }));

  it('openView() loads full item', fakeAsync(() => {
    mockSvc.get.and.returnValue(Promise.resolve(dto('PR1','Full')));
    void component.openView('PR1');
    flushMicrotasks();
    tick(50);
    fixture.detectChanges();

    expect(component.selectedItem()).toBeTruthy();
    expect(component.selectedItem()?.PhysicalResourceId).toBe('PR1');
  }));

  it('handles load failure gracefully', fakeAsync(() => {
    mockSvc.list.and.returnValue(Promise.reject({ message: 'boom' }));
    const comp = TestBed.createComponent(PhysicalResourcesListComponent).componentInstance;
    // call load and await
    void comp.load();
    flushMicrotasks();
    tick(50);
    expect(comp.error()).toBeTruthy();
  }));
});
