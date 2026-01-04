import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { OperationPlansListComponent } from './operation_plans-list.component';
import { OperationPlansListViewModel } from './operation_plans-list.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { NotificationService } from '../../../../services/notification/notification.service';

describe('OperationPlansListComponent', () => {
  let component: OperationPlansListComponent;
  let fixture: ComponentFixture<OperationPlansListComponent>;
  let viewModel: OperationPlansListViewModel;
  let translationService: jasmine.SpyObj<TranslationService>;

  beforeEach(async () => {
    const translationSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    translationSpy.translate.and.returnValue('Translated text');

    const notificationSpy = jasmine.createSpyObj('NotificationService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [
        OperationPlansListComponent,
        RouterTestingModule,
        HttpClientTestingModule
      ],
      providers: [
        OperationPlansListViewModel,
        { provide: TranslationService, useValue: translationSpy },
        { provide: NotificationService, useValue: notificationSpy }
      ]
    }).compileComponents();

    translationService = TestBed.inject(TranslationService) as jasmine.SpyObj<TranslationService>;
    fixture = TestBed.createComponent(OperationPlansListComponent);
    component = fixture.componentInstance;
    viewModel = TestBed.inject(OperationPlansListViewModel);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize filters as null', () => {
    expect(component.startDateFilter).toBeNull();
    expect(component.endDateFilter).toBeNull();
    expect(component.vesselImoFilter).toBeNull();
  });

  it('clearFilters should reset local filters and call vm.clearSearch', () => {
    spyOn(component.vm, 'clearSearch');
    component.startDateFilter = '2026-01-01';
    component.endDateFilter = '2026-01-02';
    component.vesselImoFilter = '1234567';

    component.clearFilters();

    expect(component.startDateFilter).toBeNull();
    expect(component.endDateFilter).toBeNull();
    expect(component.vesselImoFilter).toBeNull();
    expect(component.vm.clearSearch).toHaveBeenCalled();
  });


  it('should toggle advanced filters flag', () => {
    expect(component.showAdvancedFilters()).toBe(false);

    component.toggleAdvancedFilters();
    expect(component.showAdvancedFilters()).toBe(true);

    component.toggleAdvancedFilters();
    expect(component.showAdvancedFilters()).toBe(false);
  });


  it('should return empty string for unsorted field', () => {
    viewModel.sortField$.next('vesselImo');

    const indicator = component.getSortIndicator('date');
    expect(indicator).toBe('');
  });


  it('should have ViewModel injected', () => {
    expect(component.vm).toBeDefined();
    expect(component.vm).toBeTruthy();
  });

  it('should have TranslationService injected', () => {
    expect(component.t).toEqual(translationService);
  });

  it('should navigate to edit page when editPlan is called', () => {
    const navigateSpy = spyOn(component['router'], 'navigate');
    const planId = 'OP-2026-00001';

    component.editPlan(planId);

    expect(navigateSpy).toHaveBeenCalledWith(['/operation-plans/edit', planId]);
  });
});
