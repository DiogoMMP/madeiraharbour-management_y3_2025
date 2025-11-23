import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminAccessLogListComponent } from './admin-access-log-list.component';
import { AccessLogService } from '../data/access_log.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { of, throwError } from 'rxjs';
import { PagedResult, AccessLogItem } from '../data/access_log.model';

describe('AdminAccessLogListComponent', () => {
  let component: AdminAccessLogListComponent;
  let fixture: ComponentFixture<AdminAccessLogListComponent>;
  let mockSvc: jasmine.SpyObj<AccessLogService>;
  let mockT: jasmine.SpyObj<TranslationService>;
  let mockNotifier: jasmine.SpyObj<NotificationService>;

  const sampleItems: AccessLogItem[] = [
    { id: 1, timestamp: '2025-01-01T00:00:00Z', userName: 'admin', role: 'Admin', method: 'GET', path: '/x', statusCode: 200, remoteIp: '::1' }
  ];

  beforeEach(async () => {
    mockSvc = jasmine.createSpyObj('AccessLogService', ['get']);
    mockT = jasmine.createSpyObj('TranslationService', ['translate']);
    mockNotifier = jasmine.createSpyObj('NotificationService', ['error']);

    // default get response
    const defaultPaged: PagedResult<AccessLogItem> = { total: 1, page: 1, pageSize: 50, items: sampleItems };
    mockSvc.get.and.returnValue(of(defaultPaged));
    mockT.translate.and.returnValue('translated');

    await TestBed.configureTestingModule({
      imports: [AdminAccessLogListComponent],
      providers: [
        { provide: AccessLogService, useValue: mockSvc },
        { provide: TranslationService, useValue: mockT },
        { provide: NotificationService, useValue: mockNotifier }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAccessLogListComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load data on init with default page and pageSize', async () => {
    // constructor already invoked reload; ensure stable state
    await fixture.whenStable();
    expect(mockSvc.get).toHaveBeenCalledWith(1, 50);
    expect(component.items().length).toBe(1);
    expect(component.total()).toBe(1);
  });

  it('should handle empty results', async () => {
    mockSvc.get.and.returnValue(of({ total: 0, page: 1, pageSize: 50, items: [] }));
    // trigger reload
    await component.reload();

    expect(component.items().length).toBe(0);
    expect(component.total()).toBe(0);
  });

  it('should handle service error and notify', async () => {
    const err = { status: 500 } as any;
    mockSvc.get.and.returnValue(throwError(() => err));

    await component.reload();

    expect(mockNotifier.error).toHaveBeenCalled();
    expect(component.items().length).toBe(0);
    expect(component.total()).toBe(0);
  });

  it('should increment page on next when possible and call reload', async () => {
    // make total large so multiple pages exist
    mockSvc.get.and.returnValue(of({ total: 200, page: 1, pageSize: 50, items: sampleItems }));
    await component.reload();
    expect(component.total()).toBe(200);

    mockSvc.get.calls.reset();
    component.next();
    // wait for reload to finish
    await fixture.whenStable();

    expect(component.page()).toBe(2);
    expect(mockSvc.get).toHaveBeenCalledWith(2, 50);
  });

  it('should decrement page on prev when possible and call reload', async () => {
    mockSvc.get.and.returnValue(of({ total: 200, page: 2, pageSize: 50, items: sampleItems }));
    component.page.set(2);
    await component.reload();

    mockSvc.get.calls.reset();
    component.prev();
    await fixture.whenStable();

    expect(component.page()).toBe(1);
    expect(mockSvc.get).toHaveBeenCalledWith(1, 50);
  });

  it('onPageSizeChange should reset page and reload with new pageSize', async () => {
    mockSvc.get.calls.reset();
    component.onPageSizeChange(25);
    await fixture.whenStable();

    expect(component.page()).toBe(1);
    // pageSize is a signal; call it to get the current numeric value
    expect(component.pageSize()).toBe(25);
    expect(mockSvc.get).toHaveBeenCalledWith(1, 25);
  });

  it('formatTime should return dash for missing timestamp', () => {
    const itm = { timestamp: '' } as AccessLogItem;
    expect(component.formatTime(itm)).toBe('-');
  });

  it('formatTime should format valid date string', () => {
    const itm = { timestamp: '2025-03-03T12:00:00Z' } as AccessLogItem;
    const out = component.formatTime(itm);
    expect(typeof out).toBe('string');
  });

  it('trackByIndex should return the index', () => {
    expect(component.trackByIndex(5, {} as AccessLogItem)).toBe(5);
  });
});
