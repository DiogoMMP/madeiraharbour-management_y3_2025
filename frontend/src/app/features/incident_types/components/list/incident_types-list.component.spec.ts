import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IncidentTypesListComponent } from './incident_types-list.component';
import { IncidentTypesListViewModel } from './incident_types-list.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';

class MockVM {
  loadData = jasmine.createSpy('loadData');
  setFilterLevel = jasmine.createSpy('setFilterLevel');
}
class MockTranslation {
  t = (k: string) => k;
  translate = (k: string) => k;
}

describe('IncidentTypesListComponent', () => {
  let component: IncidentTypesListComponent;
  let fixture: ComponentFixture<IncidentTypesListComponent>;
  let vm: MockVM;

  beforeEach(async () => {
    vm = new MockVM();

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([]), HttpClientTestingModule, IncidentTypesListComponent],
      providers: [
        { provide: IncidentTypesListViewModel, useValue: vm },
        { provide: TranslationService, useClass: MockTranslation }
      ]
    });

    // Override the component providers so the component uses our mocks
    TestBed.overrideComponent(IncidentTypesListComponent, {
      set: {
        providers: [
          { provide: IncidentTypesListViewModel, useValue: vm },
          { provide: TranslationService, useClass: MockTranslation }
        ]
      }
    });

    await TestBed.compileComponents();

    fixture = TestBed.createComponent(IncidentTypesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should call vm.loadData on init', () => {
    expect(vm.loadData).toHaveBeenCalled();
  });

  it('toggleExpand should flip isExpanded', () => {
    const item: any = { id: '1', isExpanded: false };
    component.toggleExpand(item);
    expect(item.isExpanded).toBeTrue();
    component.toggleExpand(item);
    expect(item.isExpanded).toBeFalse();
  });

  it('setFilterLevel should call vm.setFilterLevel', () => {
    component.setFilterLevel(3);
    expect(vm.setFilterLevel).toHaveBeenCalledWith(3);
  });
});
