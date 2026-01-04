import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IncidentTypesCreateComponent } from './incident_types-create.component';
import { IncidentTypesCreateViewModel } from './incident_types-create.view-model';
import { FormBuilder } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import {TranslationService} from '../../../../services/translation/translation.service';

class MockVM {
  loadInitialData = jasmine.createSpy('loadInitialData');
  onTargetLevelChanged = jasmine.createSpy('onTargetLevelChanged');
  submit = jasmine.createSpy('submit');
}
class MockRouter { navigate = jasmine.createSpy('navigate'); }
class MockTranslation { translate = (k: string) => k; }

describe('IncidentTypesCreateComponent', () => {
  let component: IncidentTypesCreateComponent;
  let fixture: ComponentFixture<IncidentTypesCreateComponent>;
  let vm: MockVM;

  beforeEach(async () => {
    vm = new MockVM();

    TestBed.configureTestingModule({
      // ensure RouterTestingModule is available before the standalone component
      imports: [RouterTestingModule.withRoutes([]), HttpClientTestingModule, IncidentTypesCreateComponent],
      providers: [
        FormBuilder,
        { provide: IncidentTypesCreateViewModel, useValue: vm },
        { provide: TranslationService, useClass: MockTranslation }
      ]
    });

    // Override component providers so the standalone component uses our mocks
    TestBed.overrideComponent(IncidentTypesCreateComponent, {
      set: {
        providers: [
          { provide: IncidentTypesCreateViewModel, useValue: vm },
          { provide: TranslationService, useClass: MockTranslation }
        ]
      }
    });

    await TestBed.compileComponents();

    fixture = TestBed.createComponent(IncidentTypesCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should call vm.loadInitialData on init', () => {
    expect(vm.loadInitialData).toHaveBeenCalled();
  });

  it('should require name/description/severity controls', () => {
    const name = component.form.get('name');
    name?.setValue('');
    expect(name?.valid).toBeFalse();

    const desc = component.form.get('description');
    desc?.setValue('');
    expect(desc?.valid).toBeFalse();

    const sev = component.form.get('severityLevel');
    sev?.setValue('');
    expect(sev?.valid).toBeFalse();
  });

  it('should call vm.submit when form valid on submit', () => {
    component.form.patchValue({ name: 'X', description: 'd', severityLevel: 'Minor', isChild: false });
    component.onSubmit();
    expect(vm.submit).toHaveBeenCalled();
  });

  it('should not call vm.submit when form invalid', () => {
    component.form.patchValue({ name: '', description: '', severityLevel: '' });
    component.onSubmit();
    expect(vm.submit).not.toHaveBeenCalled();
  });

  it('should set parent control validators when isChild toggled and call vm.onTargetLevelChanged on targetLevel change', () => {
    const parentCtrl = component.form.get('parentIncidentTypeId');
    const isChildCtrl = component.form.get('isChild');
    const targetLevelCtrl = component.form.get('targetLevel');

    // Initially not child
    expect(parentCtrl?.validator).toBeNull();

    // Toggle to child
    isChildCtrl?.setValue(true);
    fixture.detectChanges();

    // parent should now have validators
    expect(parentCtrl?.validator).toBeTruthy();
    // vm.onTargetLevelChanged should have been called at least once from init or toggle logic
    expect(vm.onTargetLevelChanged).toHaveBeenCalled();

    // change targetLevel -> should call vm.onTargetLevelChanged again
    vm.onTargetLevelChanged.calls.reset();
    targetLevelCtrl?.setValue(4);
    expect(vm.onTargetLevelChanged).toHaveBeenCalled();
  });
});
