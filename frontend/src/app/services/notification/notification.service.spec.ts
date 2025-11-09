import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NotificationService } from './notification.service';

/**
 * Unit tests for NotificationService.
 */
describe('NotificationService', () => {
  let service: NotificationService;

  /**
   * Setup before each test case.
   */
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [NotificationService] });
    service = TestBed.inject(NotificationService);
  });

  /**
   * Test case: Service should be created.
   */
  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  /**
   * Test case: show() should add a notification and return an id.
   */
  it('show() should add a notification and return an id', () => {
    const before = service.notifications().length;
    const id = service.show('Hello', 'info', 0);
    const after = service.notifications().length;
    expect(typeof id).toBe('string');
    expect(after).toBe(before + 1);
    const added = service.notifications().find(n => n.id === id);
    expect(added).toBeTruthy();
    expect(added?.message).toBe('Hello');
    expect(added?.type).toBe('info');
  });

  /**
   * Test case: success/error/info helpers should create notifications with correct type.
   */
  it('success/error/info helpers should create notifications with correct type', () => {
    service.clear();
    const id1 = service.success('S1', 0);
    const id2 = service.error('E1', 0);
    const id3 = service.info('I1', 0);

    const list = service.notifications();
    const s = list.find(n => n.id === id1);
    const e = list.find(n => n.id === id2);
    const i = list.find(n => n.id === id3);
    expect(s?.type).toBe('success');
    expect(e?.type).toBe('error');
    expect(i?.type).toBe('info');
  });

  /**
   * Test case: dismiss() should remove a notification by id.
   */
  it('dismiss() should remove a notification by id', () => {
    service.clear();
    const id = service.show('ToRemove', 'info', 0);
    expect(service.notifications().some(n => n.id === id)).toBeTrue();
    service.dismiss(id);
    expect(service.notifications().some(n => n.id === id)).toBeFalse();
  });

  /**
   * Test case: clear() should remove all notifications.
   */
  it('clear() should remove all notifications', () => {
    service.clear();
    service.show('A', 'info', 0);
    service.show('B', 'info', 0);
    expect(service.notifications().length).toBeGreaterThan(0);
    service.clear();
    expect(service.notifications().length).toBe(0);
  });

  /**
   * Test case: show() should auto-dismiss after timeout > 0.
   */
  it('show() should auto-dismiss after timeout > 0', fakeAsync(() => {
    service.clear();
    const id = service.show('Auto', 'info', 500);
    expect(service.notifications().some(n => n.id === id)).toBeTrue();
    tick(499);
    // still present
    expect(service.notifications().some(n => n.id === id)).toBeTrue();
    tick(2);
    // after timeout
    expect(service.notifications().some(n => n.id === id)).toBeFalse();
  }));

  /**
   * Test case: show() with timeout 0 should not auto-dismiss.
   */
  it('show() with timeout 0 should not auto-dismiss', fakeAsync(() => {
    service.clear();
    const id = service.show('NoAuto', 'info', 0);
    tick(10000);
    expect(service.notifications().some(n => n.id === id)).toBeTrue();
  }));

});

