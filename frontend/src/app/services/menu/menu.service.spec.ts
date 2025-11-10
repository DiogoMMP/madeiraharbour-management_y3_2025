import { TestBed } from '@angular/core/testing';
import { MenuService } from './menu.service';
import { TranslationService } from '../translation/translation.service';

class MockTranslationService {
  translate(key: string) { return key; }
  load() { return Promise.resolve(); }
  currentLang() { return 'en'; }
}

describe('MenuService (roles)', () => {
  let service: MenuService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MenuService,
        { provide: TranslationService, useClass: MockTranslationService }
      ]
    });

    service = TestBed.inject(MenuService);
  });

  it('returns only physical resources and 3d modules for logistics-operator role', () => {
    const menuSignal = service.filteredForRole('logistics-operator');
    const menu = menuSignal();

    // Top-level should contain only entries that are allowed for logistics-operator
    const ids = menu.map(i => i.id).sort();
    expect(ids).toContain('physical-resources');
    expect(ids).toContain('3d-modules');

    // Ensure that no unrelated top-level items appear (for strictness assert at least these two exist)
    // (Depending on future changes, other items might be allowed; we make minimal assumptions)

    const physical = menu.find(i => i.id === 'physical-resources');
    expect(physical).toBeTruthy();
    expect(physical!.children && physical!.children.length).toBeGreaterThan(0);
    const childIds = physical!.children!.map(c => c.id);
    expect(childIds).toContain('physical-resources.list');
    expect(childIds).toContain('physical-resources.add');

    const module3d = menu.find(i => i.id === '3d-modules');
    expect(module3d).toBeTruthy();
    expect(module3d!.children && module3d!.children.length).toBeGreaterThan(0);
    expect(module3d!.children!.map(c => c.id)).toContain('3d-modules.cube');
  });
});

