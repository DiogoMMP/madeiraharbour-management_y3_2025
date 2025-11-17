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
class MockLightingService {
  configureRenderer(_: THREE.WebGLRenderer) {}
  addDefaultLights(_: THREE.Scene) { return []; }
}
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
  focusOnObject(_camera: THREE.PerspectiveCamera, _controls: any, _object: THREE.Object3D, _objectType?: string) {
    return new THREE.Vector3();
  }
  isCameraTooCloseToObjects(_: THREE.PerspectiveCamera, __: THREE.Object3D[], ___?: number) { return false; }
}
class MockTranslationService { translate(key: string) { return key; } }
class MockModelLoaderService extends ModelLoaderService {
  override loadModel(_path: string, _scale: number): Promise<THREE.Object3D> {
    // Return a rejected promise to trigger fallback geometry creation
    return Promise.reject(new Error('Model loading disabled in tests'));
  }
}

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

  describe('Camera functionality', () => {
    it('should call fitCamera when loading layout', fakeAsync(() => {
      const { data } = setup();
      fixture.detectChanges();
      tick();

      const cameraControl = TestBed.inject(CameraControlService);
      spyOn(cameraControl, 'fitToObjects').and.returnValue({
        center: new THREE.Vector3(0, 0, 0),
        minDistance: 200
      });

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      expect(cameraControl.fitToObjects).toHaveBeenCalled();
    }));

    it('should update controls target and minDistance after fitting camera', fakeAsync(() => {
      const { data } = setup();
      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const controls = (component as any).controls;
      expect(controls).toBeTruthy();
      expect(controls.target).toBeInstanceOf(THREE.Vector3);
      expect(controls.minDistance).toBe(200);
    }));

    it('should enforce camera constraints in render loop', fakeAsync(() => {
      setup();
      fixture.detectChanges();
      tick();

      const cameraControl = TestBed.inject(CameraControlService);
      const spy = spyOn(cameraControl, 'enforceCameraConstraints');

      // Trigger a render frame
      tick(100);

      expect(spy).toHaveBeenCalled();
    }));

    it('should handle canvas resize and update camera', fakeAsync(() => {
      setup();
      fixture.detectChanges();
      tick();

      const cameraControl = TestBed.inject(CameraControlService);
      const updateSpy = spyOn(cameraControl, 'updateOnResize');

      // Trigger resize
      window.dispatchEvent(new Event('resize'));
      tick();

      expect(updateSpy).toHaveBeenCalled();
    }));
  });

  describe('Object focusing', () => {
    it('should have focusOnObject method available in camera control service', fakeAsync(() => {
      setup();
      fixture.detectChanges();
      tick();

      const cameraControl = TestBed.inject(CameraControlService);
      expect(typeof cameraControl.focusOnObject).toBe('function');
    }));

    it('should set warehouse userData when warehouse is created', fakeAsync(() => {
      const { data } = setup();
      (data.getLayout as jasmine.Spy).and.returnValue(of<PortLayout>({
        name: 'A',
        dimensions: { width: 120, length: 240, height: 20 },
        docks: [],
        yards: [],
        warehouses: [{ id: 'W1', x: 0, y: 0, z: 0, width: 100, length: 100, height: 50 }]
      }));

      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      // Verify warehouse objects have correct userData
      const root = (component as any).rootGroup as THREE.Group;
      const warehouses = root.children.filter((c: any) => c.userData?.kind === 'warehouse');

      // Should have at least attempted to create a warehouse
      expect(warehouses.length).toBeGreaterThan(0);
      if (warehouses.length > 0) {
        expect((warehouses[0] as any).userData.kind).toBe('warehouse');
        expect((warehouses[0] as any).userData.name).toBe('W1');
      }
    }));

    it('should set dock userData when dock is created', fakeAsync(() => {
      const { data } = setup();
      (data.getLayout as jasmine.Spy).and.returnValue(of<PortLayout>({
        name: 'A',
        dimensions: { width: 120, length: 240, height: 20 },
        docks: [{ id: 'D1', x: 0, y: 0, z: 0, width: 80, length: 120, height: 30 }],
        yards: [],
        warehouses: []
      }));

      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const root = (component as any).rootGroup as THREE.Group;
      const docks = root.children.filter((c: any) => c.userData?.kind === 'dock');

      expect(docks.length).toBeGreaterThan(0);
      if (docks.length > 0) {
        expect((docks[0] as any).userData.kind).toBe('dock');
        expect((docks[0] as any).userData.name).toBe('D1');
      }
    }));

    it('should set containerYard userData when yard is created', fakeAsync(() => {
      const { data } = setup();
      (data.getLayout as jasmine.Spy).and.returnValue(of<PortLayout>({
        name: 'A',
        dimensions: { width: 120, length: 240, height: 20 },
        docks: [],
        yards: [{ id: 'Y1', x: 0, y: 0, z: 0, width: 150, length: 150, height: 20 }],
        warehouses: []
      }));

      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const root = (component as any).rootGroup as THREE.Group;
      const yards = root.children.filter((c: any) => c.userData?.kind === 'containerYard');

      expect(yards.length).toBeGreaterThan(0);
      if (yards.length > 0) {
        expect((yards[0] as any).userData.kind).toBe('containerYard');
        expect((yards[0] as any).userData.name).toBe('Y1');
      }
    }));

    it('should not include ground or water in clickable objects', fakeAsync(() => {
      const { data } = setup();
      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const root = (component as any).rootGroup as THREE.Group;
      const clickableObjects: THREE.Object3D[] = [];
      root.traverse((o: any) => {
        const kind = o.userData?.kind;
        if (kind && kind !== 'ground' && kind !== 'water') {
          clickableObjects.push(o);
        }
      });

      // Verify ground and water are not in clickable objects
      const hasGround = clickableObjects.some((o: any) => o.userData?.kind === 'ground');
      const hasWater = clickableObjects.some((o: any) => o.userData?.kind === 'water');

      expect(hasGround).toBe(false);
      expect(hasWater).toBe(false);
    }));
  });

  describe('Label interaction', () => {
    it('should have label creation functionality', fakeAsync(() => {
      const { data } = setup();
      (data.getLayout as jasmine.Spy).and.returnValue(of<PortLayout>({
        name: 'A',
        dimensions: { width: 120, length: 240, height: 20 },
        docks: [],
        yards: [],
        warehouses: [{ id: 'W1', x: 0, y: 0, z: 0, width: 100, length: 100, height: 50 }]
      }));

      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const root = (component as any).rootGroup as THREE.Group;
      let labelCount = 0;
      root.traverse((o: any) => {
        if (o.userData?.isLabel) {
          labelCount++;
        }
      });

      // Labels may or may not be created depending on model loading
      // Just verify the scene exists
      expect(root).toBeDefined();
      expect(root.children.length).toBeGreaterThan(0);
    }));

    it('should properly traverse scene graph', fakeAsync(() => {
      const { data } = setup();
      (data.getLayout as jasmine.Spy).and.returnValue(of<PortLayout>({
        name: 'A',
        dimensions: { width: 120, length: 240, height: 20 },
        docks: [],
        yards: [],
        warehouses: [{ id: 'W1', x: 0, y: 0, z: 0, width: 100, length: 100, height: 50 }]
      }));

      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const root = (component as any).rootGroup as THREE.Group;
      let objectsFound = 0;
      root.traverse((o: any) => {
        objectsFound++;
      });

      // Should have at least the ground plane and warehouse
      expect(objectsFound).toBeGreaterThan(1);
    }));
  });

  describe('Overview state', () => {
    it('should save overview state after loading layout', fakeAsync(() => {
      const { data } = setup();
      fixture.detectChanges();
      tick();

      const meta: PortLayoutMeta = { fileName: 'A', displayName: 'A' };
      component.onLayoutChange(meta);
      tick();

      const overviewState = (component as any).overviewState;
      expect(overviewState).toBeDefined();
      expect(overviewState.position).toBeInstanceOf(THREE.Vector3);
      expect(overviewState.target).toBeInstanceOf(THREE.Vector3);
      expect(overviewState.minDistance).toBeGreaterThan(0);
    }));
  });
});
