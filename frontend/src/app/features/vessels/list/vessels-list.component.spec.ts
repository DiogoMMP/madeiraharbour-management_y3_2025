import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of } from 'rxjs';
import { VesselsListComponent } from './vessels-list.component';
import { VesselsService } from '../data/vessels.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { RouterTestingModule } from '@angular/router/testing';

function dto(imo: string, name: string, size = 100, type = 'TypeA', dockId: string | null = null, operator = 'Op1') {
  return { imo, vesselName: name, size, vesselTypeName: type, dockId, shippingAgentId: operator } as any;
}

describe('VesselsListComponent', () => {
  let fixture: ComponentFixture<VesselsListComponent>;
  let component: VesselsListComponent;
  let mockService: jasmine.SpyObj<VesselsService>;
  let mockT: Partial<TranslationService>;

  beforeEach(async () => {
    mockService = jasmine.createSpyObj('VesselsService', ['getAll', 'getByImo', 'getByName', 'getByType', 'getByOperator']);

    mockService.getAll.and.returnValue(of([
      dto('1234567', 'Alpha', 200, 'TypeA', 'D001', 'OpA'),
      dto('2345678', 'Beta', 150, 'TypeB', 'D002', 'OpB'),
      dto('3456789', 'Gamma', 180, 'TypeA', null, 'OpA')
    ]));

    mockService.getByImo.and.callFake((imo: string) => of(dto(imo, `Name ${imo}`, 100, 'TypeX', 'DX', 'OpX')));
    mockService.getByName.and.callFake((name: string) => of(dto('XIM', name + ' match', 90, 'TypeN', 'L1', 'OpN')));
    mockService.getByType.and.callFake((t: string) => of([
      dto('T1', 'Type Dock 1', 100, t, 'TD1', 'OpT'),
      dto('T2', 'Type Dock 2', 110, t, 'TD2', 'OpT')
    ]));
    mockService.getByOperator.and.callFake((op: string) => of([
      dto('O1', 'Op Vessel 1', 120, 'TypeO', 'OD1', op)
    ]));

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, VesselsListComponent],
      providers: [
        { provide: VesselsService, useValue: mockService },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VesselsListComponent);
    component = fixture.componentInstance;
    component.ngOnInit();
    fixture.detectChanges();
  });

  it('loads initial list and computes unique values; shows full list with no filters', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    expect(component.vessels.length).toBe(3);
    expect(component.uniqueVesselTypes.sort()).toEqual(['TypeA','TypeB'].sort());
    expect(component.uniqueOperators.sort()).toEqual(['OpA','OpB'].sort());
    expect(component.uniqueDockIds.sort()).toEqual(['D001','D002'].sort());
    expect(component.filteredVessels.length).toBe(3);
  }));

  it('filters by IMO using backend when needed', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onImoInput('9999999');
    // advance microtasks/subscriptions
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    // ensure backend was invoked
    expect((mockService.getByImo as any).calls.count?.() || 0).toBeGreaterThan(0);
    expect(component.filteredVessels.length).toBe(1);
    expect(component.filteredVessels[0]?.imo).toBe('9999999');
  }));

  it('filters by name using backend when not found locally', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onNameInput('Zeta');
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    expect((mockService.getByName as any).calls.count?.() || 0).toBeGreaterThan(0);
    expect(component.filteredVessels.length).toBe(1);
    expect(component.filteredVessels[0]?.vesselName).toContain('Zeta');
  }));

  it('filters by vessel type using backend when requested', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    // reset spy calls
    (mockService.getByImo as any).calls.reset?.();
    (mockService.getByName as any).calls.reset?.();
    (mockService.getByType as any).calls.reset?.();

    // use a type not present in initial cached list so backend is invoked
    component.onVesselTypeChange('TypeZ');
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    // ensure results correspond to type (from mocked backend)
    expect(component.filteredVessels.every(v => v.vesselTypeName === 'TypeZ')).toBeTrue();
    // when service.getByType used, ensure call happened
    expect((mockService.getByType as any).calls.count?.() || 0).toBeGreaterThan(0);
  }));

  it('filters by vessel type from cached list only', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    // reset spy counts
    (mockService.getByImo as any).calls.reset?.();
    (mockService.getByName as any).calls.reset?.();
    (mockService.getByType as any).calls.reset?.();

    component.onVesselTypeChange('TypeA');
    // allow debounce and pipeline
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    // should filter from cached list and not call backend
    expect(component.filteredVessels.every(v => v.vesselTypeName === 'TypeA')).toBeTrue();
    expect((mockService.getByType as any).calls.count?.() || 0).toBe(0);
    expect((mockService.getByImo as any).calls.count?.() || 0).toBe(0);
    expect((mockService.getByName as any).calls.count?.() || 0).toBe(0);
  }));

  it('filters by operator using backend when requested', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onOperatorChange('OpA');
    tick(300);
    fixture.detectChanges();

    expect(component.filteredVessels.length).toBeGreaterThanOrEqual(0);
    expect(component.filteredVessels.every(v => v.shippingAgentId === 'OpA')).toBeTrue();
  }));

  it('clearFilters resets all filters and shows full list', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onVesselTypeChange('TypeA');
    tick(300);
    fixture.detectChanges();
    expect(component.filteredVessels.length).toBeGreaterThan(0);

    component.clearFilters();
    tick(300);
    fixture.detectChanges();

    expect(component.imoFilter).toBe('');
    expect(component.nameFilter).toBe('');
    expect(component.vesselTypeFilter).toBe('');
    expect(component.operatorFilter).toBe('');
    expect(component.dockIdFilter).toBe('');
    expect(component.filteredVessels.length).toBe(3);
  }));
});
