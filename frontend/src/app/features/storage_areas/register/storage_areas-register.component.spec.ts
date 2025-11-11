import { TestBed, ComponentFixture } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { StorageAreasRegisterComponent } from './storage_areas-register.component';
import { StorageAreasService } from '../data/storage_areas.service';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslationService } from '../../../services/translation/translation.service';
import { NotificationService } from '../../../services/notification/notification.service';
import { HttpErrorResponse } from '@angular/common/http';

describe('StorageAreasRegisterComponent', () => {
  let fixture: ComponentFixture<StorageAreasRegisterComponent>;
  let component: StorageAreasRegisterComponent;
  let mockService: jasmine.SpyObj<StorageAreasService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockT: Partial<TranslationService>;
  let mockNotif: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    mockService = jasmine.createSpyObj('StorageAreasService', ['getAll', 'create']);
    mockService.getAll.and.returnValue(of([]));
    mockService.create.and.returnValue(of({ storageId: 'X', ocuppancy: 0, storageType: 'T', capacity: 8, location: 'L', rows: 2, bays: 2, tiers: 2 } as any));

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    mockT = { translate: (k: string) => k, currentLang: () => 'en', load: () => Promise.resolve() } as any;
    mockNotif = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([]), StorageAreasRegisterComponent],
      providers: [
        { provide: StorageAreasService, useValue: mockService },
        { provide: TranslationService, useValue: mockT },
        { provide: NotificationService, useValue: mockNotif }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(StorageAreasRegisterComponent);
    component = fixture.componentInstance;
    // acquire real router from testing module and spy navigate
    const realRouter = TestBed.inject(Router);
    spyOn(realRouter, 'navigate').and.returnValue(Promise.resolve(true));
    fixture.detectChanges();
  });

  it('initializes form with disabled capacity and computes capacity from rows*bays*tiers', () => {
    const capacityCtrl = component.form.get('capacity');
    expect(capacityCtrl?.disabled).toBeTrue();
    component.form.patchValue({ rows: 2, bays: 3, tiers: 4 });
    // simulate recompute manually (component uses combineLatest subscriptions which already run)
    const cap = (2 * 3 * 4);
    expect(component.form.get('capacity')?.value).toBe(cap);
  });

  it('computes capacity to 0 if any dimension is 0', () => {
    component.form.patchValue({ rows: 2, bays: 3, tiers: 0 });
    expect(component.form.get('capacity')?.value).toBe(0);
    component.form.patchValue({ rows: 0, bays: 3, tiers: 4 });
    expect(component.form.get('capacity')?.value).toBe(0);
    component.form.patchValue({ rows: 2, bays: 0, tiers: 4 });
    expect(component.form.get('capacity')?.value).toBe(0);
  });

  it('fills uniqueTypes from getAll (deduped and sorted)', async () => {
    // reconfigure getAll to return types
    mockService.getAll.and.returnValue(of([
      { storageType: 'Yard' },
      { storageType: 'Cold' },
      { storageType: 'Yard' },
      { storageType: 'Ambient' }
    ] as any));

    // recreate component to trigger ngOnInit subscriptions again
    fixture = TestBed.createComponent(StorageAreasRegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.uniqueTypes).toEqual(['Ambient', 'Cold', 'Yard']);
  });

  it('submit with invalid form sets errorMessage and triggers notification.error', () => {
    component.form.patchValue({ storageId: '', storageType: '', location: '' });
    component.submit();
    expect(mockService.create).not.toHaveBeenCalled();
    expect(component.error()).toBeTruthy();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  it('successful submit calls service.create and navigates', () => {
    component.form.patchValue({ storageId: 'S1', storageType: 'TypeA', location: 'Loc', rows: 2, bays: 2, tiers: 2 });
    component.submit();
    expect(mockService.create).toHaveBeenCalled();
    // router navigate should have been called
    const realRouter = TestBed.inject(Router);
    expect(realRouter.navigate).toHaveBeenCalledWith(['/storage-areas/list']);
    expect(mockNotif.success).toHaveBeenCalled();
  });

  it('server validation errors (object model state) map to form controls', () => {
    component.form.patchValue({ storageId: 'S2', storageType: 'TypeA', location: 'Loc', rows: 1, bays: 1, tiers: 1 });
    const serverErr = {
      error: {
        errors: {
          storageId: ['Already exists'],
          tiers: ['Too low']
        }
      }
    };
    mockService.create.and.returnValue(throwError(() => serverErr));

    component.submit();

    const storageIdCtrl = component.form.get('storageId');
    const tiersCtrl = component.form.get('tiers');
    expect(storageIdCtrl?.errors?.['server']).toBeTruthy();
    expect(tiersCtrl?.errors?.['server']).toBeTruthy();
    expect(mockNotif.error).toHaveBeenCalled();
  });

  it('maps duplicate StorageId from string HttpErrorResponse to storageId control and friendly message', () => {
    component.form.patchValue({ storageId: 'SA00001', storageType: 'TypeA', location: 'Loc', rows: 1, bays: 1, tiers: 1 });

    const httpErr = new HttpErrorResponse({
      status: 400,
      statusText: 'Bad Request',
      error: "A storage area with the StorageId 'SA00001' already exists."
    });

    mockService.create.and.returnValue(throwError(() => httpErr));

    component.submit();

    const storageIdCtrl = component.form.get('storageId');
    expect(storageIdCtrl?.errors?.['server']).toBeTruthy();
    // Notification shown with aggregated message; ensure friendly part is included
    expect(component.error() || '').toContain('Storage ID SA00001 already exists.');
    expect(mockNotif.error).toHaveBeenCalled();
  });

  it('clears previous server errors on next submit and succeeds', () => {
    component.form.patchValue({ storageId: 'SA00002', storageType: 'TypeA', location: 'Loc', rows: 1, bays: 1, tiers: 1 });

    const httpErr = new HttpErrorResponse({
      status: 400,
      statusText: 'Bad Request',
      error: "A storage area with the StorageId 'SA00002' already exists."
    });

    // first attempt fails with duplicate
    mockService.create.and.returnValue(throwError(() => httpErr));
    component.submit();
    const storageIdCtrl = component.form.get('storageId');
    expect(storageIdCtrl?.errors?.['server']).toBeTruthy();

    // next attempt should clear server errors and call success
    mockService.create.and.returnValue(of({} as any));
    component.submit();

    expect(storageIdCtrl?.errors?.['server']).toBeUndefined();
    const realRouter = TestBed.inject(Router);
    expect(realRouter.navigate).toHaveBeenCalledWith(['/storage-areas/list']);
    expect(mockNotif.success).toHaveBeenCalled();
  });
});
