import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of } from 'rxjs';
import { DocksListComponent } from './docks-list.component';
import { DocksService } from '../data/docks.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { RouterTestingModule } from '@angular/router/testing';

/**
 * Helper to create a DockDTO
 * @param id id
 * @param name name
 * @param location location
 * @param vesselTypes vessel types
 */
function dto(id: string, name: string, location: string, vesselTypes: string[] = []) {
  return { dockId: id, dockName: name, location, vesselTypes } as any;
}

/**
 * Tests for DocksListComponent
 */
describe('DocksListComponent', () => {
  let fixture: ComponentFixture<DocksListComponent>;
  let component: DocksListComponent;
  let mockService: jasmine.SpyObj<DocksService>;
  let mockT: Partial<TranslationService>;

  /**
   * Setup before each test
   */
  beforeEach(async () => {
    mockService = jasmine.createSpyObj('DocksService', ['getAll', 'getById', 'getByName', 'getByVesselType', 'getByLocation']);
    mockService.getAll.and.returnValue(of([
      dto('D00001', 'Dock A', 'North', ['TypeA']),
      dto('D00002', 'Dock B', 'South', ['TypeB']),
      dto('D00003', 'Alpha Dock', 'West', ['TypeA'])
    ]));
    mockService.getById.and.callFake((id: string) => of(dto(id, `Dock ${id}`, 'XLoc', [])));
    mockService.getByName.and.callFake((name: string) => of(dto('X1', name + ' match', 'XLoc', [])));
    mockService.getByVesselType.and.callFake((vt: string) => of([
      dto('V1', 'VT Dock 1', 'Loc1', [vt]),
      dto('V2', 'VT Dock 2', 'Loc2', [vt])
    ]));
    mockService.getByLocation.and.callFake((loc: string) => of([dto('L1', 'Loc Dock', loc, [])]));

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, DocksListComponent],
      providers: [
        { provide: DocksService, useValue: mockService },
        { provide: TranslationService, useValue: mockT }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DocksListComponent);
    component = fixture.componentInstance;
    // Trigger component lifecycle: ngOnInit sets up subscriptions and then calls load()
    component.ngOnInit();
    fixture.detectChanges();
  });

  /**
   * Verifies initial load and unique value computations
   */
  it('loads initial list and computes unique vessel types/locations; shows full list with no filters', fakeAsync(() => {
    // ngOnInit already called load(); flush timers & microtasks
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    expect(component.docks.length).toBe(3);
    expect(component.uniqueVesselTypes).toEqual(['TypeA', 'TypeB']);
    expect(component.uniqueLocations).toEqual(['North', 'South', 'West']);
    expect(component.filteredDocks.length).toBe(3);
  }));

  /**
   * Verifies filtering by id using backend when needed
   */
  it('filters by id using backend when needed', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onIdInput('D00001');
    // apply synchronously for test determinism
    component.applyFiltersNow();
    fixture.detectChanges();

    expect(component.filteredDocks.length).toBe(1);
    expect(component.filteredDocks[0]?.dockId).toBe('D00001');
  }));

  /**
   * Verifies filtering by location using backend when needed
   */
  it('filters by location using backend when not found locally', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onLocationChange('East');
    component.applyFiltersNow();
    fixture.detectChanges();

    expect(component.filteredDocks.length).toBe(1);
    expect(component.filteredDocks[0]?.location).toBe('East');
  }));

  /**
   * Verifies filtering by name using backend when needed
   */
  it('filters by name using backend when not found locally', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onNameInput('Gamma');
    component.applyFiltersNow();
    fixture.detectChanges();

    expect(component.filteredDocks.length).toBe(1);
    expect(component.filteredDocks[0]?.dockName).toContain('Gamma');
  }));

  /**
   * Verifies filtering by vessel type from cached list only
   */
  it('filters by vessel type from cached list only', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    // reset spy counts
    (mockService.getById as any).calls.reset?.();
    (mockService.getByName as any).calls.reset?.();
    (mockService.getByVesselType as any).calls.reset?.();

    component.onVesselTypeChange('TypeA');
    component.applyFiltersNow();
    fixture.detectChanges();

    expect(component.filteredDocks.every(d => d.vesselTypes.includes('TypeA'))).toBeTrue();
    // Should not call backend when filtering by cached type
    expect((mockService.getById as any).calls.count?.() || 0).toBe(0);
    expect((mockService.getByName as any).calls.count?.() || 0).toBe(0);
  }));

  /**
   * Verifies that clearFilters resets all filters and shows full list
   */
  it('clearFilters resets all filters and shows full list', fakeAsync(() => {
    flushMicrotasks();
    tick(300);
    fixture.detectChanges();

    component.onVesselTypeChange('TypeA');
    component.applyFiltersNow();
    fixture.detectChanges();
    expect(component.filteredDocks.length).toBeGreaterThan(0);

    component.clearFilters();
    component.applyFiltersNow();
    fixture.detectChanges();

    expect(component.nameFilter).toBe('');
    expect(component.vesselTypeFilter).toBe('');
    expect(component.locationFilter).toBe('');
    expect(component.filteredDocks.length).toBe(3);
  }));
});
