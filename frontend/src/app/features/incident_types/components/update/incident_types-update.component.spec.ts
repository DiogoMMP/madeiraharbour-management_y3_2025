import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IncidentTypesUpdateComponent } from './incident_types-update.component';
import { IncidentTypesUpdateViewModel } from './incident_types-update.view-model';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';

describe('IncidentTypesUpdateComponent', () => {
  let component: IncidentTypesUpdateComponent;
  let fixture: ComponentFixture<IncidentTypesUpdateComponent>;
  let vm: MockVM;

  // Provide a lightweight mock VM with the minimal BehaviorSubjects and spies required
  class MockVM {
    // Provide a minimal subject-like object with subscribe and next
    private _subscriber: any = null;
    currentType$ = {
      subscribe: (cb: any) => { this._subscriber = cb; return { unsubscribe: () => { this._subscriber = null; } }; },
      next: (v: any) => { if (this._subscriber) this._subscriber(v); }
    } as any;
    loadData = jasmine.createSpy('loadData');
    onTargetLevelChanged = jasmine.createSpy('onTargetLevelChanged');
    submit = jasmine.createSpy('submit');
  }

  const fakeActivatedRoute = { snapshot: { params: { id: '1' } } } as any;

  beforeEach(async () => {
    vm = new MockVM();

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([]), HttpClientTestingModule, IncidentTypesUpdateComponent],
      providers: [
        FormBuilder,
        { provide: IncidentTypesUpdateViewModel, useValue: vm },
        { provide: ActivatedRoute, useValue: fakeActivatedRoute }
      ]
    });

    TestBed.overrideComponent(IncidentTypesUpdateComponent, {
      set: {
        providers: [
          { provide: IncidentTypesUpdateViewModel, useValue: vm }
        ]
      }
    });

    await TestBed.compileComponents();

    fixture = TestBed.createComponent(IncidentTypesUpdateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should call vm.loadData with route id on init', () => {
    expect(vm.loadData).toHaveBeenCalledWith('1');
  });

  it('vm should expose onTargetLevelChanged spy', () => {
    expect(vm.onTargetLevelChanged).toBeDefined();
  });

  it('should patch form when vm.currentType$ emits', () => {
    const data = { name: 'N', description: 'D', severityLevel: 'Minor', parentIncidentType: null, level: 1 } as any;
    (vm.currentType$ as any).next(data);
    fixture.detectChanges();

    expect(component.form.value.name).toBe('N');
    expect(component.form.value.description).toBe('D');
  });

  it('should call vm.submit when onSubmit and form valid', () => {
    component.form.patchValue({ name: 'X', description: 'd', severityLevel: 'Minor', isChild: false });
    component.onSubmit();
    expect(vm.submit).toHaveBeenCalledWith('1', jasmine.any(Object));
  });

  it('should not call vm.submit when form invalid', () => {
    component.form.patchValue({ name: '', description: '', severityLevel: '' });
    component.onSubmit();
    expect(vm.submit).not.toHaveBeenCalled();
  });
});
