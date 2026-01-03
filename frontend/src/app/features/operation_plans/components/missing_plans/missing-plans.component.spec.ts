import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { MissingPlansComponent } from './missing-plans.component';
import { MissingPlansViewModel } from './missing-plans.view-model';
import { TranslationService } from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';

describe('MissingPlansComponent', () => {
  let component: MissingPlansComponent;
  let fixture: ComponentFixture<MissingPlansComponent>;
  let vm: jasmine.SpyObj<MissingPlansViewModel>;
  let t: jasmine.SpyObj<TranslationService>;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    vm = jasmine.createSpyObj<MissingPlansViewModel>('MissingPlansViewModel', [
      'init',
      'clearAll',
      'generateAndSaveAndNotifyAllCheck',
      'loadAllVvnsWithoutPlans'
    ]);

    // loadAllVvnsWithoutPlans is called using void; keep it resolved.
    vm.loadAllVvnsWithoutPlans.and.returnValue(Promise.resolve());

    t = jasmine.createSpyObj<TranslationService>('TranslationService', ['load', 'currentLang', 'translate']);
    t.currentLang.and.returnValue('en');
    t.load.and.returnValue(Promise.resolve());
    (t as any).translate.and.callFake((k: string) => k);

    auth = jasmine.createSpyObj<AuthService>('AuthService', ['user']);
    auth.user.and.returnValue({ name: 'Test User' } as any);

    await TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([]), MissingPlansComponent],
      providers: [
        { provide: MissingPlansViewModel, useValue: vm },
        { provide: TranslationService, useValue: t },
        { provide: AuthService, useValue: auth }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MissingPlansComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should load translations and init view-model', () => {
      fixture.detectChanges();
      expect(t.currentLang).toHaveBeenCalled();
      expect(t.load).toHaveBeenCalled();
      expect(vm.init).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should clear view-model state', () => {
      component.ngOnDestroy();
      expect(vm.clearAll).toHaveBeenCalled();
    });
  });

  describe('getVesselKey', () => {
    it('should return vesselIMO when present', () => {
      expect(component.getVesselKey({ vesselIMO: '123' })).toBe('123');
    });

    it('should fall back to imo', () => {
      expect(component.getVesselKey({ imo: '999' })).toBe('999');
    });

    it('should return empty string when missing', () => {
      expect(component.getVesselKey(null as any)).toBe('');
    });
  });

  describe('onGenerateAndSave', () => {
    it('should call vm.generateAndSaveAndNotifyAllCheck with author and algorithm and refresh list', async () => {
      component.onGenerateAndSave('Heuristic');

      expect(vm.generateAndSaveAndNotifyAllCheck).toHaveBeenCalledWith('Test User', 'Heuristic');
      expect(vm.loadAllVvnsWithoutPlans).toHaveBeenCalled();
    });

    it('should default author when no user', () => {
      auth.user.and.returnValue(null);

      component.onGenerateAndSave('Bruteforce');

      expect(vm.generateAndSaveAndNotifyAllCheck).toHaveBeenCalledWith('unknown-user', 'Bruteforce');
    });
  });

  describe('input handlers', () => {
    it('onUnloadHoursChange should set unloadHours number or null', () => {
      const edited: any = { unloadHours: null };
      component.onUnloadHoursChange({ target: { value: '5' } } as any, edited);
      expect(edited.unloadHours).toBe(5);

      component.onUnloadHoursChange({ target: { value: '' } } as any, edited);
      expect(edited.unloadHours).toBeNull();
    });

    it('onLoadHoursChange should set loadHours number or null', () => {
      const edited: any = { loadHours: null };
      component.onLoadHoursChange({ target: { value: '7' } } as any, edited);
      expect(edited.loadHours).toBe(7);

      component.onLoadHoursChange({ target: { value: '' } } as any, edited);
      expect(edited.loadHours).toBeNull();
    });
  });
});
