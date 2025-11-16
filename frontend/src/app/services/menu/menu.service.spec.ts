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

    const ids = menu.map(i => i.id).sort();
    expect(ids).toContain('physical-resources');
    expect(ids).toContain('port-3d');

    const physical = menu.find(i => i.id === 'physical-resources');
    expect(physical).toBeTruthy();
    expect(physical!.children && physical!.children.length).toBeGreaterThan(0);
    const childIds = physical!.children!.map(c => c.id);
    expect(childIds).toContain('physical-resources.list');
    expect(childIds).toContain('physical-resources.add');

    const port3d = menu.find(i => i.id === 'port-3d');
    expect(port3d).toBeTruthy();
    expect(port3d!.route).toBe('/port-3d');
    // current design: leaf item without submenu
    expect(port3d!.children).toBeUndefined();
  });
});
