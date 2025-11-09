import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NotificationsComponent } from './notifications.component';
import { NotificationService } from '../../services/notification/notification.service';
import { signal } from '@angular/core';

/**
 * Unit tests for NotificationsComponent
 */
describe('NotificationsComponent', () => {
  let fixture: ComponentFixture<NotificationsComponent>;
  let component: NotificationsComponent;
  let mockSvc: any;

  /**
   * Setup before each test
   */
  beforeEach(async () => {
    // create a spy service with a notifications signal and a dismiss spy
    mockSvc = {
      notifications: signal<any[]>([]),
      dismiss: jasmine.createSpy('dismiss')
    };

    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [{ provide: NotificationService, useValue: mockSvc }]
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Test: should create the component
   */
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /**
   * Test: renders notifications from the service
   */
  it('renders notifications from the service', () => {
    // push a notification into the service signal
    mockSvc.notifications.set([{ id: 'n1', type: 'info', message: 'Hello' }]);
    fixture.detectChanges();

    const container: HTMLElement = fixture.nativeElement.querySelector('.notifications-container');
    expect(container).toBeTruthy();
    const notes = container.querySelectorAll('.notification');
    expect(notes.length).toBe(1);
    expect(notes[0].textContent).toContain('Hello');
  });

  /**
   * Test: clicking close calls dismiss on the service
   */
  it('clicking close calls dismiss on the service', () => {
    mockSvc.notifications.set([{ id: 'n1', type: 'info', message: 'Bye' }]);
    fixture.detectChanges();

    const btn: HTMLElement | null = fixture.nativeElement.querySelector('.notification .close');
    expect(btn).toBeTruthy();
    btn!.dispatchEvent(new Event('click'));
    fixture.detectChanges();

    expect(mockSvc.dismiss).toHaveBeenCalledWith('n1');
  });

});

