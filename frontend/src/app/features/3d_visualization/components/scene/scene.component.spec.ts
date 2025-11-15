import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { SceneComponent } from './scene.component';
import { PLATFORM_ID } from '@angular/core';
import { of, throwError } from 'rxjs';
import * as THREE from 'three';
import { ThreeDataService, PortLayout, PortLayoutMeta } from '../../3d-data.service';
import { ModelLoaderService } from '../models/model-loader.service';
import { LightingService } from '../lights/lighting.service';
import { CameraControlService } from '../camera-control/camera-control.service';
import { TranslationService } from '../../../../services/translation/translation.service';

class MockDataService {
  listLayouts = jasmine.createSpy('listLayouts').and.returnValue(of<PortLayoutMeta[]>([
    { fileName: 'A', displayName: 'A' },
    { fileName: 'B', displayName: 'B' }
  ]));
  getLayout = jasmine.createSpy('getLayout').and.callFake((name: string) => {
    const layout: PortLayout = {
      name,
      dimensions: { width: 100, length: 200, height: 10 },
      docks: [], yards: [], warehouses: []
    };
    return of(layout);
  });
}
class MockLightingService { addDefaultLights(_: THREE.Scene) {} }
class MockCameraControlService {
  createCamera(_: HTMLCanvasElement) { return new THREE.PerspectiveCamera(60, 1, 0.1, 1000); }
  updateOnResize(_: THREE.PerspectiveCamera, __: HTMLCanvasElement) {}
  fitToObjects(_: THREE.PerspectiveCamera, __: THREE.Object3D[]) {
    return { center: new THREE.Vector3(), minDistance: 200 };
  }
  createOrbitControls() {
    return {
      addEventListener: () => {},
      dispose: () => {},
      target: new THREE.Vector3(),
      update: () => {},
      minDistance: 200,
      maxDistance: 4000
    } as any;
  }
  enforceCameraConstraints(_: THREE.PerspectiveCamera, __?: number) {}
  isCameraTooCloseToObjects(_: THREE.PerspectiveCamera, __: THREE.Object3D[], ___?: number) { return false; }
}
class MockTranslationService { translate(key: string) { return key; } }
class MockModelLoaderService extends ModelLoaderService {}

// Fake WebGLRenderer to avoid real WebGL in tests
class FakeRenderer {
  public domElement: HTMLCanvasElement;
  constructor(_: any) {
    this.domElement = document.createElement('canvas');
    // Note: do not assign clientWidth/clientHeight here; they are read-only in JSDOM
  }
  setPixelRatio(_: number) {}
  setSize(_: number, __: number, ___?: boolean) {}
  render(_: THREE.Scene, __: THREE.Camera) {}
  dispose() {}
}

describe('SceneComponent', () => {
  let fixture: ComponentFixture<SceneComponent>;
  let component: SceneComponent;

  function setup(providers?: Partial<MockDataService>) {
    const data = new MockDataService();
    if (providers?.listLayouts) data.listLayouts = providers.listLayouts as any;
    if (providers?.getLayout) data.getLayout = providers.getLayout as any;

    TestBed.configureTestingModule({
      imports: [SceneComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: ThreeDataService, useValue: data },
        { provide: ModelLoaderService, useClass: MockModelLoaderService },
        { provide: LightingService, useClass: MockLightingService },
        { provide: CameraControlService, useClass: MockCameraControlService },
        { provide: TranslationService, useClass: MockTranslationService }
      ]
    });

    fixture = TestBed.createComponent(SceneComponent);
    component = fixture.componentInstance;

    // Spy on createRenderer to inject FakeRenderer per test instance
    spyOn<any>(component as any, 'createRenderer').and.callFake((_: HTMLCanvasElement) => new FakeRenderer({}) as any);

    return { data };
  }

  it('initializes and populates available layouts without auto-select', fakeAsync(() => {
    setup();
    fixture.detectChanges(); // triggers ngOnInit
    tick();

    expect(component.availableLayouts.length).toBe(2);
    expect(component.selectedLayout).toBeNull();
  }));

  it('loads selected layout and creates a ground plane with correct size', fakeAsync(() => {
    const { data } = setup();
    // ensure a known layout is returned
    (data.getLayout as jasmine.Spy).and.returnValue(of<PortLayout>({
      name: 'A', dimensions: { width: 120, length: 240, height: 20 }, docks: [], yards: [], warehouses: []
    }));

    fixture.detectChanges();
    tick();

    const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
    component.onLayoutChange(meta);
    tick();

    // Access private rootGroup for assertions
    const root = (component as any).rootGroup as THREE.Group;
    // find ground plane
    const ground = root.children.find(c => (c as any).geometry instanceof THREE.PlaneGeometry) as THREE.Mesh | undefined;
    expect(ground).toBeTruthy();

    const params = (ground!.geometry as THREE.PlaneGeometry).parameters;
    expect(params.width).toBeCloseTo(120 * 1.8, 6);
    expect(params.height).toBeCloseTo(240 * 1.8, 6);
    expect(ground!.rotation.x).toBeCloseTo(-Math.PI / 2, 6);
  }));

  it('uses fallback list of layouts when service errors', fakeAsync(() => {
    setup({ listLayouts: jasmine.createSpy('listLayouts').and.returnValue(throwError(() => new Error('boom'))) });
    fixture.detectChanges();
    tick();

    expect(component.availableLayouts.length).toBe(1);
    expect(component.availableLayouts[0].fileName).toBe('port_layout_1');
    expect(component.selectedLayout).toBeNull();
  }));

  it('disposes renderer on destroy', fakeAsync(() => {
    setup();
    fixture.detectChanges();
    tick();

    const renderer = (component as any).renderer as FakeRenderer;
    const disposeSpy = spyOn(renderer, 'dispose');

    component.ngOnDestroy();
    expect(disposeSpy).toHaveBeenCalled();
  }));
});
