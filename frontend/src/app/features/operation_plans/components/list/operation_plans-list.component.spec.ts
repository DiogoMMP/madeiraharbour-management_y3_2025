import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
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
        ReactiveFormsModule,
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

  it('should initialize search form with correct controls', () => {
    expect(component.searchForm).toBeDefined();
    expect(component.searchForm.get('startDate')).toBeDefined();
    expect(component.searchForm.get('endDate')).toBeDefined();
    expect(component.searchForm.get('vesselImo')).toBeDefined();
  });

  it('should have all form controls initially null', () => {
    expect(component.searchForm.value.startDate).toBeNull();
    expect(component.searchForm.value.endDate).toBeNull();
    expect(component.searchForm.value.vesselImo).toBeNull();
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
});






