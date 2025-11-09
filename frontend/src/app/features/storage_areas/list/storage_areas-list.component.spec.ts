import { TestBed, ComponentFixture, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { of } from 'rxjs';
import { StorageAreasListComponent} from './storage_areas-list.component';
import { StorageAreasService } from '../data/storage_areas.service';
import { TranslationService } from '../../../services/translation/translation.service';
import { RouterTestingModule } from '@angular/router/testing';

function dto(id: string, type: string, location: string) {
  return { storageId: id, storageType: type, location, ocuppancy: 0, capacity: 0, rows: 0, bays: 0, tiers: 0 } as any;
}

describe('StorageAreasListComponent', () => {
  let fixture: ComponentFixture<StorageAreasListComponent>;
  let component: StorageAreasListComponent;
  let mockService: jasmine.SpyObj<StorageAreasService>;
  let mockT: Partial<TranslationService>;

  beforeEach(async () => {
    mockService = jasmine.createSpyObj('StorageAreasService', ['getAll', 'getByStorageId', 'getByLocation']);
    mockService.getAll.and.returnValue(of([dto('A1', 'Type1', 'Porto'), dto('B2', 'Type2', 'Lisbon'), dto('C3', 'Type1', 'Porto')]));
    mockService.getByStorageId.and.callFake((id: string) => of(dto(id, 'TypeX', 'XLoc')));
    mockService.getByLocation.and.callFake((loc: string) => of(dto('X1', 'TypeZ', loc)));

    mockT = { translate: (k: string) => k, load: () => Promise.resolve(), currentLang: () => 'en' } as any;

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, StorageAreasListComponent],
      providers: [
        { provide: StorageAreasService, useValue: mockService },
        { provide: TranslationService, useValue: mockT },
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(StorageAreasListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads initial list and computes unique types/locations; shows full list with no filters', fakeAsync(() => {
    // ngOnInit already called load(); flush timers & microtasks
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    expect(component.storageAreas.length).toBe(3);
    expect(component.uniqueTypes).toEqual(['Type1', 'Type2']);
    expect(component.uniqueLocations).toEqual(['Lisbon', 'Porto']);
    expect(component.filteredStorageAreas.length).toBe(3);
  }));

  it('filters by storageId using backend when needed', fakeAsync(() => {
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    component.onStorageIdInput('A1');
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    expect(component.filteredStorageAreas.length).toBe(1);
    expect(component.filteredStorageAreas[0]?.storageId).toBe('A1');
  }));

  it('filters by location using backend when not found locally', fakeAsync(() => {
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    component.onLocationChange('Braga');
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    expect(component.filteredStorageAreas.length).toBe(1);
    expect(component.filteredStorageAreas[0]?.location).toBe('Braga');
  }));

  it('filters by type from cached list only', fakeAsync(() => {
    flushMicrotasks();
    tick();
    fixture.detectChanges();
    (mockService.getByStorageId as any).calls.reset?.();
    (mockService.getByLocation as any).calls.reset?.();

    component.onTypeChange('Type1');
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    expect(component.filteredStorageAreas.every(sa => sa.storageType === 'Type1')).toBeTrue();
    expect((mockService.getByStorageId as any).calls.count?.() || 0).toBe(0);
    expect((mockService.getByLocation as any).calls.count?.() || 0).toBe(0);
  }));

  it('clearFilters resets all filters and shows full list', fakeAsync(() => {
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    component.onTypeChange('Type1');
    flushMicrotasks();
    tick();
    fixture.detectChanges();
    expect(component.filteredStorageAreas.length).toBeGreaterThan(0);

    component.clearFilters();
    flushMicrotasks();
    tick();
    fixture.detectChanges();

    expect(component.storageIdFilter).toBe('');
    expect(component.typeFilter).toBe('');
    expect(component.locationFilter).toBe('');
    expect(component.filteredStorageAreas.length).toBe(3);
  }));
});
