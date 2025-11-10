import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { VesselVisitNotificationsReviewComponent } from './vessel_visit_notifications-review.component';
import { VesselVisitNotificationsService } from '../data/vessel_visit_notifications.service';
import { DocksService } from '../../docks/data/docks.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { ChangeDetectorRef } from '@angular/core';

describe('VesselVisitNotificationsReviewComponent', () => {
  let fixture: ComponentFixture<VesselVisitNotificationsReviewComponent>;
  let component: VesselVisitNotificationsReviewComponent;

  // Spies / mocks
  let vvnService: jasmine.SpyObj<VesselVisitNotificationsService>;
  let docksService: jasmine.SpyObj<DocksService>;
  let translationService: any;
  let notifier: jasmine.SpyObj<NotificationService>;
  let cdrStub: ChangeDetectorRef;

  beforeEach(async () => {
    vvnService = jasmine.createSpyObj('VesselVisitNotificationsService', ['getByStatus', 'approve', 'reject']);
    docksService = jasmine.createSpyObj('DocksService', ['getAll']);
    notifier = jasmine.createSpyObj('NotificationService', ['error', 'success']);
    translationService = {
      load: jasmine.createSpy('load').and.returnValue(Promise.resolve()),
      currentLang: jasmine.createSpy('currentLang').and.returnValue('en'),
      translate: jasmine.createSpy('translate').and.callFake((k: string) => k)
    };
    cdrStub = { detectChanges: () => {} } as unknown as ChangeDetectorRef;

    await TestBed.configureTestingModule({
      imports: [VesselVisitNotificationsReviewComponent],
      providers: [
        { provide: VesselVisitNotificationsService, useValue: vvnService },
        { provide: DocksService, useValue: docksService },
        { provide: TranslationService, useValue: translationService },
        { provide: NotificationService, useValue: notifier },
        { provide: ChangeDetectorRef, useValue: cdrStub }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselVisitNotificationsReviewComponent);
    component = fixture.componentInstance;
  });

  it('ngOnInit should load submitted notifications and docks (happy path)', async () => {
    const items = [
      { vesselVisitNotificationId: 'V1', vvnStatus: 'Submitted' },
      { vesselVisitNotificationId: 'V2', vvnStatus: 'submitted' },
      { vesselVisitNotificationId: 'V3', vvnStatus: 'Other' }
    ];
    vvnService.getByStatus.and.returnValue(of(items));
    // return a complete DockDTO-shaped object to satisfy strict typing
    docksService.getAll.and.returnValue(of([{ dockId: 'D1', dockName: 'D1', location: 'Loc1', length: 100, depth: 10, maxDraft: 5, vesselTypes: [] }]));

    fixture.detectChanges(); // triggers ngOnInit

    expect(vvnService.getByStatus).toHaveBeenCalledWith('Submitted');
    expect(docksService.getAll).toHaveBeenCalled();
    // notifications should only include the two submitted ones
    expect(component.notifications.length).toBe(2);
    expect(component.filtered.length).toBe(2);
    expect(component.docks.length).toBe(1);
    expect(component.loading).toBeFalse();
  });

  it('ngOnInit should handle error from getByStatus and notify', () => {
    vvnService.getByStatus.and.returnValue(throwError(() => ({ status: 500, error: 'boom' })));
    docksService.getAll.and.returnValue(of([]));

    fixture.detectChanges();

    expect(component.loading).toBeFalse();
    expect(component.error).toContain('ERRORS.FAILED_LOAD');
    expect(notifier.error).toHaveBeenCalled();
  });

  it('confirmApprove requires officerId and selectedDockId', () => {
    component.selectedItem = { vesselVisitNotificationId: 'VX' } as any;
    component.officerId = '';
    component.selectedDockId = 'D1';

    component.confirmApprove();
    expect(notifier.error).toHaveBeenCalled();
    expect(vvnService.approve).not.toHaveBeenCalled();

    notifier.error.calls.reset();
    component.officerId = 'OFF1';
    component.selectedDockId = '';
    component.confirmApprove();
    expect(notifier.error).toHaveBeenCalled();
    expect(vvnService.approve).not.toHaveBeenCalled();
  });

  it('confirmApprove should call approve and remove notification on success', () => {
    const item = { vesselVisitNotificationId: 'V-REMOVE', vvnStatus: 'Submitted' } as any;
    component.notifications = [item];
    component.filtered = [item];
    component.selectedItem = item;
    component.officerId = 'OFF#12';
    component.selectedDockId = 'D-A';

    vvnService.approve.and.returnValue(of({}));

    component.confirmApprove();

    expect(vvnService.approve).toHaveBeenCalledWith('V-REMOVE', 'D-A', 'OFF12', undefined);
    // After successful approve, the item should be removed
    expect(component.notifications.find((x: any) => x.vesselVisitNotificationId === 'V-REMOVE')).toBeUndefined();
    expect(component.filtered.find((x: any) => x.vesselVisitNotificationId === 'V-REMOVE')).toBeUndefined();
    expect(notifier.success).toHaveBeenCalled();
  });

  it('confirmReject requires officerId', () => {
    component.selectedItem = { vesselVisitNotificationId: 'R1' } as any;
    component.officerId = '';

    component.confirmReject();
    expect(notifier.error).toHaveBeenCalled();
    expect(vvnService.reject).not.toHaveBeenCalled();
  });

  it('confirmReject should call reject and remove notification on success', () => {
    const item = { vesselVisitNotificationId: 'R-REMOVE', vvnStatus: 'Submitted' } as any;
    component.notifications = [item];
    component.filtered = [item];
    component.selectedItem = item;
    component.officerId = 'OF#1';
    component.rejectReason = 'Nope\\/reason';

    vvnService.reject.and.returnValue(of({}));

    component.confirmReject();

    expect(vvnService.reject).toHaveBeenCalledWith('R-REMOVE', 'OF1', 'Nope--reason');
    expect(component.notifications.find((x: any) => x.vesselVisitNotificationId === 'R-REMOVE')).toBeUndefined();
    expect(component.filtered.find((x: any) => x.vesselVisitNotificationId === 'R-REMOVE')).toBeUndefined();
    expect(notifier.success).toHaveBeenCalled();
  });

  it('formatBayRowTier and isModalOpen behave as expected', () => {
    expect(component.formatBayRowTier(1, null, 3)).toBe('1 / - / 3');
    expect(component.isModalOpen).toBeFalse();
    component.selectedItem = { vesselVisitNotificationId: 'X' } as any;
    expect(component.isModalOpen).toBeTrue();
  });

});
