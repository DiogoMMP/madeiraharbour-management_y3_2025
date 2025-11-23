import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync } from '@angular/core/testing';
import { of } from 'rxjs';
import { VesselSchedulingSingleCraneComponent } from './vessel_scheduling-single-crane.component';
import { VesselVisitNotificationsService } from '../../vessel_visit_notification/data/vessel_visit_notifications.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { VesselSchedulingService } from '../data/vessel_scheduling.service';
import { DocksService } from '../../docks/data/docks.service';
import { PhysicalResourcesService } from '../../physical_resources/data/physical_resources.service';
import { StaffService } from '../data/staff.service';
import { TranslationService } from '../../../services/translation/translation.service';

describe('VesselSchedulingSingleCraneComponent', () => {
  let component: VesselSchedulingSingleCraneComponent;
  let fixture: ComponentFixture<VesselSchedulingSingleCraneComponent>;

  // service spies / stubs
  let vvnServiceSpy: any;
  let notificationSpy: any;
  let dockingSpy: any;
  let docksSpy: any;
  let physResSpy: any;
  let staffSpy: any;
  let translationSpy: any;

  beforeEach(waitForAsync(() => {
    vvnServiceSpy = {
      getBySubmissionDateRange: jasmine.createSpy('getBySubmissionDateRange')
    };
    notificationSpy = {
      info: jasmine.createSpy('info'),
      error: jasmine.createSpy('error'),
      success: jasmine.createSpy('success')
    };
    dockingSpy = {
      run: jasmine.createSpy('run').and.returnValue(of({})),
      runBruteforce: jasmine.createSpy('runBruteforce').and.returnValue(of({}))
    };
    docksSpy = {
      getAll: jasmine.createSpy('getAll').and.returnValue(of([]))
    };
    physResSpy = {
      list: jasmine.createSpy('list').and.returnValue(of([])),
      getCranesByAssignedDock: jasmine.createSpy('getCranesByAssignedDock').and.returnValue(Promise.resolve([]))
    };
    staffSpy = {
      getStaffAssignedToPhysicalResource: jasmine.createSpy('getStaffAssignedToPhysicalResource').and.returnValue(of([]))
    };
    translationSpy = {
      translate: (k: string) => k
    };

    TestBed.configureTestingModule({
      imports: [VesselSchedulingSingleCraneComponent],
      providers: [
        { provide: VesselVisitNotificationsService, useValue: vvnServiceSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: VesselSchedulingService, useValue: dockingSpy },
        { provide: DocksService, useValue: docksSpy },
        { provide: PhysicalResourcesService, useValue: physResSpy },
        { provide: StaffService, useValue: staffSpy },
        { provide: TranslationService, useValue: translationSpy }
      ]
    }).compileComponents().then(() => {
      fixture = TestBed.createComponent(VesselSchedulingSingleCraneComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });
  }));

  it('should format hours into HH:00', () => {
    expect(component.formatHour(null)).toBe('-');
    expect(component.formatHour(undefined)).toBe('-');
    expect(component.formatHour(2)).toBe('02:00');
    expect(component.formatHour(0)).toBe('00:00');
    expect(component.formatHour(23)).toBe('23:00');
    expect(component.formatHour(24)).toBe('00:00');
  });

  it('isScheduleComplete returns true only when all numeric fields present', () => {
    const s = { vesselIMO: '1', requestedArrivalHour: 1, latestDepartureHour: 2, unloadHours: 3, loadHours: 4 } as any;
    expect(component.isScheduleComplete(s)).toBeTrue();
    const s2 = { vesselIMO: '2', requestedArrivalHour: null, latestDepartureHour: 2, unloadHours: 3, loadHours: 4 } as any;
    expect(component.isScheduleComplete(s2)).toBeFalse();
  });

  it('configuredCount counts configured schedules', () => {
    component.vvnKeys = ['a', 'b', 'c'];
    component.schedules = {
      a: { vesselIMO: 'a', requestedArrivalHour: 1, latestDepartureHour: 2, unloadHours: 1, loadHours: 1 },
      b: { vesselIMO: 'b', requestedArrivalHour: null, latestDepartureHour: null, unloadHours: null, loadHours: null },
      c: { vesselIMO: 'c', requestedArrivalHour: 5, latestDepartureHour: 6, unloadHours: 1, loadHours: 1 }
    } as any;
    expect(component.configuredCount).toBe(2);
  });

  it('toggleStaff toggles membership', () => {
    component.filterStaff = [];
    component.toggleStaff('X');
    expect(component.filterStaff).toContain('X');
    component.toggleStaff('X');
    expect(component.filterStaff).not.toContain('X');
  });

  it('fetchVvnsForDate populates vvnKeys and notifies when not all configured', fakeAsync(() => {
    // prepare VVN list with two entries (one with IMO, one without)
    const vvns = [ { vesselIMO: '100', vesselVisitNotificationId: 'id1' }, { vesselIMO: '200', vesselVisitNotificationId: 'id2' } ];
    vvnServiceSpy.getBySubmissionDateRange.and.returnValue(of(vvns));
    component.selectedDate = '2025-11-21';
    component.vvnKeys = [];
    component.schedules = {} as any;

    component.fetchVvnsForDate();
    tick();

    expect(component.vvnKeys.length).toBe(2);
    // since schedules are created but not configured, notificationService.info should be called
    expect(notificationSpy.info).toHaveBeenCalled();
  }));

  it('runScheduling aborts when not all VVNs configured and shows PLEASE_CONFIGURE', async () => {
    component.vvnKeys = ['a', 'b'];
    component.schedules = {
      a: { vesselIMO: 'a', requestedArrivalHour: 1, latestDepartureHour: 2, unloadHours: 1, loadHours: 1 },
      b: { vesselIMO: 'b', requestedArrivalHour: null, latestDepartureHour: null, unloadHours: null, loadHours: null }
    } as any;
    component.selectedDate = '2025-11-21';

    await component.runScheduling();
    // docking service should not be called
    expect(dockingSpy.run).not.toHaveBeenCalled();
    // notification shown
    expect(notificationSpy.info).toHaveBeenCalled();
  });

  it('saveConfigFromModal creates a new schedule when showConfigModalFor starts with new-', () => {
    component.showConfigModalFor = 'new-1';
    component.editedSchedule = { vesselIMO: '999', requestedArrivalHour: 1, latestDepartureHour: 5, unloadHours: 2, loadHours: 1 };
    component.vvnKeys = [];
    component.saveConfigFromModal();

    expect(component.schedules['999']).toBeDefined();
    expect(component.vvnKeys).toContain('999');
  });

});
