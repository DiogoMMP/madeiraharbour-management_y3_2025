import { TestBed } from '@angular/core/testing';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CameraControlService } from './camera-control.service';
import { DEFAULT_CAMERA_CONFIG, OBJECT_CAMERA_CONFIGS } from '../../config/camera-config';

describe('CameraControlService', () => {
  let service: CameraControlService;
  let canvas: HTMLCanvasElement;
  let camera: THREE.PerspectiveCamera;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CameraControlService]
    });
    service = TestBed.inject(CameraControlService);

    // Create a mock canvas
    canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    Object.defineProperty(canvas, 'clientWidth', { value: 800, writable: true });
    Object.defineProperty(canvas, 'clientHeight', { value: 600, writable: true });
  });

  describe('getConfig', () => {
    it('should return the default camera configuration', () => {
      const config = service.getConfig();
      expect(config).toEqual(DEFAULT_CAMERA_CONFIG);
    });
  });

  describe('createCamera', () => {
    it('should create a PerspectiveCamera with correct parameters', () => {
      camera = service.createCamera(canvas);

      expect(camera).toBeInstanceOf(THREE.PerspectiveCamera);
      expect(camera.fov).toBe(DEFAULT_CAMERA_CONFIG.fov);
      expect(camera.aspect).toBeCloseTo(800 / 600, 5);
      expect(camera.near).toBe(DEFAULT_CAMERA_CONFIG.near);
      expect(camera.far).toBe(DEFAULT_CAMERA_CONFIG.far);
    });

    it('should handle different canvas aspect ratios', () => {
      Object.defineProperty(canvas, 'clientWidth', { value: 1920, writable: true });
      Object.defineProperty(canvas, 'clientHeight', { value: 1080, writable: true });

      camera = service.createCamera(canvas);

      expect(camera.aspect).toBeCloseTo(1920 / 1080, 5);
    });
  });

  describe('updateOnResize', () => {
    beforeEach(() => {
      camera = service.createCamera(canvas);
    });

    it('should update camera aspect ratio when canvas is resized', () => {
      Object.defineProperty(canvas, 'clientWidth', { value: 1024, writable: true });
      Object.defineProperty(canvas, 'clientHeight', { value: 768, writable: true });

      service.updateOnResize(camera, canvas);

      expect(camera.aspect).toBeCloseTo(1024 / 768, 5);
    });

    it('should update projection matrix after resize', () => {
      spyOn(camera, 'updateProjectionMatrix');

      service.updateOnResize(camera, canvas);

      expect(camera.updateProjectionMatrix).toHaveBeenCalled();
    });
  });

  describe('fitToObjects', () => {
    beforeEach(() => {
      camera = service.createCamera(canvas);
    });

    it('should return null for empty object array', () => {
      const result = service.fitToObjects(camera, []);
      expect(result).toBeNull();
    });

    it('should return null for null/undefined input', () => {
      const result = service.fitToObjects(camera, null as any);
      expect(result).toBeNull();
    });

    it('should position camera to fit single object', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(0, 0, 0);

      const result = service.fitToObjects(camera, [mesh]);

      expect(result).toBeTruthy();
      expect(result!.center).toBeInstanceOf(THREE.Vector3);
      expect(result!.minDistance).toBeGreaterThan(0);
    });

    it('should calculate correct bounding box for multiple objects', () => {
      const mesh1 = new THREE.Mesh(
        new THREE.BoxGeometry(50, 50, 50),
        new THREE.MeshBasicMaterial()
      );
      mesh1.position.set(-100, 0, 0);

      const mesh2 = new THREE.Mesh(
        new THREE.BoxGeometry(50, 50, 50),
        new THREE.MeshBasicMaterial()
      );
      mesh2.position.set(100, 0, 0);

      const result = service.fitToObjects(camera, [mesh1, mesh2]);

      expect(result).toBeTruthy();
      // Center should be approximately at origin
      expect(result!.center.x).toBeCloseTo(0, 1);
      expect(result!.center.y).toBeCloseTo(0, 1);
      expect(result!.center.z).toBeCloseTo(0, 1);
    });

    it('should set minimum distance with buffer to prevent clipping', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(200, 200, 200),
        new THREE.MeshBasicMaterial()
      );

      const result = service.fitToObjects(camera, [mesh]);

      expect(result).toBeTruthy();
      // minDistance should be larger than object size with 20% buffer
      const size = new THREE.Vector3();
      new THREE.Box3().setFromObject(mesh).getSize(size);
      const halfSize = size.clone().multiplyScalar(0.5);
      const radius = halfSize.length();
      const expectedMinDistance = Math.max(radius * 1.2, 150);

      expect(result!.minDistance).toBeCloseTo(expectedMinDistance, 1);
    });

    it('should position camera looking at the center', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(50, 50, 50);

      const result = service.fitToObjects(camera, [mesh]);

      expect(result).toBeTruthy();
      // Camera should be positioned away from the center
      expect(camera.position.distanceTo(result!.center)).toBeGreaterThan(100);
    });
  });

  describe('createOrbitControls', () => {
    beforeEach(() => {
      camera = service.createCamera(canvas);
      document.body.appendChild(canvas);
    });

    afterEach(() => {
      document.body.removeChild(canvas);
    });

    it('should create OrbitControls with default configuration', () => {
      const controls = service.createOrbitControls(camera, canvas);

      expect(controls).toBeInstanceOf(OrbitControls);
      expect(controls.enableDamping).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.enableDamping);
      expect(controls.dampingFactor).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.dampingFactor);
      expect(controls.enablePan).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.enablePan);
      expect(controls.minDistance).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.minDistance);
      expect(controls.maxDistance).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.maxDistance);
      expect(controls.rotateSpeed).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.rotateSpeed);
      expect(controls.zoomSpeed).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.zoomSpeed);
    });

    it('should override default settings with provided options', () => {
      const options = {
        minDistance: 500,
        maxDistance: 3000,
        rotateSpeed: 1.5,
        zoomSpeed: 1.2,
        enableDamping: false,
        dampingFactor: 0.1
      };

      const controls = service.createOrbitControls(camera, canvas, options);

      expect(controls.minDistance).toBe(500);
      expect(controls.maxDistance).toBe(3000);
      expect(controls.rotateSpeed).toBe(1.5);
      expect(controls.zoomSpeed).toBe(1.2);
      expect(controls.enableDamping).toBe(false);
      expect(controls.dampingFactor).toBe(0.1);
    });

    it('should set custom target if provided', () => {
      const target = new THREE.Vector3(100, 50, 200);
      const controls = service.createOrbitControls(camera, canvas, { target });

      expect(controls.target.x).toBeCloseTo(100, 5);
      expect(controls.target.y).toBeCloseTo(50, 5);
      expect(controls.target.z).toBeCloseTo(200, 5);
    });

    it('should configure mouse buttons correctly', () => {
      const controls = service.createOrbitControls(camera, canvas);

      expect(controls.mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
      expect(controls.mouseButtons.MIDDLE).toBe(THREE.MOUSE.DOLLY);
      expect(controls.mouseButtons.RIGHT).toBe(THREE.MOUSE.ROTATE);
    });

    it('should set maxPolarAngle to prevent camera from going below horizon', () => {
      const controls = service.createOrbitControls(camera, canvas);

      expect(controls.maxPolarAngle).toBe(DEFAULT_CAMERA_CONFIG.orbitControls.maxPolarAngle);
      expect(controls.maxPolarAngle).toBeLessThan(Math.PI / 2);
    });
  });

  describe('enforceCameraConstraints', () => {
    beforeEach(() => {
      camera = service.createCamera(canvas);
    });

    it('should not modify camera position if Y is above minY', () => {
      camera.position.set(100, 50, 100);

      service.enforceCameraConstraints(camera, 0);

      expect(camera.position.y).toBe(50);
    });

    it('should clamp camera Y position to minY if below', () => {
      camera.position.set(100, -20, 100);

      service.enforceCameraConstraints(camera, 0);

      expect(camera.position.y).toBe(0);
    });

    it('should respect custom minY value', () => {
      camera.position.set(100, 5, 100);

      service.enforceCameraConstraints(camera, 10);

      expect(camera.position.y).toBe(10);
    });

    it('should not affect X and Z positions', () => {
      camera.position.set(123, -10, 456);

      service.enforceCameraConstraints(camera, 0);

      expect(camera.position.x).toBe(123);
      expect(camera.position.z).toBe(456);
    });
  });

  describe('focusOnObject', () => {
    let controls: OrbitControls;

    beforeEach(() => {
      camera = service.createCamera(canvas);
      document.body.appendChild(canvas);
      controls = service.createOrbitControls(camera, canvas);
    });

    afterEach(() => {
      document.body.removeChild(canvas);
      controls.dispose();
    });

    it('should focus on object with default configuration', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(200, 50, 300);

      const target = service.focusOnObject(camera, controls, mesh);

      expect(target).toBeInstanceOf(THREE.Vector3);
      expect(target.x).toBeCloseTo(200, 1);
      expect(target.y).toBeCloseTo(50, 1);
      expect(target.z).toBeCloseTo(300, 1);
    });

    it('should apply warehouse-specific configuration', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(200, 100, 300),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(0, 0, 0);

      service.focusOnObject(camera, controls, mesh, 'warehouse');

      expect(controls.minDistance).toBe(OBJECT_CAMERA_CONFIGS['warehouse'].minDistance);
      expect(controls.maxDistance).toBe(OBJECT_CAMERA_CONFIGS['warehouse'].maxDistance);
      expect(controls.rotateSpeed).toBe(OBJECT_CAMERA_CONFIGS['warehouse'].rotateSpeed);
      expect(controls.zoomSpeed).toBe(OBJECT_CAMERA_CONFIGS['warehouse'].zoomSpeed);
    });

    it('should apply dock-specific configuration', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(150, 50, 200),
        new THREE.MeshBasicMaterial()
      );

      service.focusOnObject(camera, controls, mesh, 'dock');

      expect(controls.minDistance).toBe(OBJECT_CAMERA_CONFIGS['dock'].minDistance);
      expect(controls.maxDistance).toBe(OBJECT_CAMERA_CONFIGS['dock'].maxDistance);
      expect(controls.rotateSpeed).toBe(OBJECT_CAMERA_CONFIGS['dock'].rotateSpeed);
      expect(controls.zoomSpeed).toBe(OBJECT_CAMERA_CONFIGS['dock'].zoomSpeed);
    });

    it('should apply containerYard-specific configuration', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(250, 60, 250),
        new THREE.MeshBasicMaterial()
      );

      service.focusOnObject(camera, controls, mesh, 'containerYard');

      expect(controls.minDistance).toBe(OBJECT_CAMERA_CONFIGS['containerYard'].minDistance);
      expect(controls.maxDistance).toBe(OBJECT_CAMERA_CONFIGS['containerYard'].maxDistance);
    });

    it('should use default configuration for unknown object type', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );

      service.focusOnObject(camera, controls, mesh, 'unknownType');

      expect(controls.minDistance).toBe(OBJECT_CAMERA_CONFIGS['default'].minDistance);
      expect(controls.maxDistance).toBe(OBJECT_CAMERA_CONFIGS['default'].maxDistance);
    });

    it('should position camera at correct distance based on object size', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(400, 200, 300),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(0, 0, 0);

      const initialPos = camera.position.clone();
      service.focusOnObject(camera, controls, mesh, 'warehouse');

      // Camera should have moved
      expect(camera.position.equals(initialPos)).toBe(false);

      // Camera should be at a reasonable distance
      const box = new THREE.Box3().setFromObject(mesh);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const distance = camera.position.distanceTo(center);

      expect(distance).toBeGreaterThan(OBJECT_CAMERA_CONFIGS['warehouse'].minDistance);
      expect(distance).toBeLessThan(OBJECT_CAMERA_CONFIGS['warehouse'].maxDistance);
    });

    it('should respect minDistance constraint for small objects', () => {
      const smallMesh = new THREE.Mesh(
        new THREE.BoxGeometry(10, 10, 10),
        new THREE.MeshBasicMaterial()
      );
      smallMesh.position.set(0, 0, 0);

      service.focusOnObject(camera, controls, smallMesh, 'warehouse');

      const box = new THREE.Box3().setFromObject(smallMesh);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const distance = camera.position.distanceTo(center);

      // Camera should not be too close even for small objects
      expect(distance).toBeGreaterThanOrEqual(OBJECT_CAMERA_CONFIGS['warehouse'].minDistance);
    });

    it('should update controls target to object center', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(150, 75, 225);

      service.focusOnObject(camera, controls, mesh);

      expect(controls.target.x).toBeCloseTo(150, 1);
      expect(controls.target.y).toBeCloseTo(75, 1);
      expect(controls.target.z).toBeCloseTo(225, 1);
    });

    it('should position camera at an angle above the object', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh.position.set(0, 0, 0);

      service.focusOnObject(camera, controls, mesh);

      // Camera should be above the object center (positive Y offset)
      expect(camera.position.y).toBeGreaterThan(0);
    });

    it('should handle objects at different positions', () => {
      const mesh1 = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh1.position.set(-500, 0, -500);

      const mesh2 = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );
      mesh2.position.set(500, 100, 500);

      const target1 = service.focusOnObject(camera, controls, mesh1);
      const target2 = service.focusOnObject(camera, controls, mesh2);

      expect(target1.equals(target2)).toBe(false);
      expect(target1.distanceTo(mesh1.position)).toBeLessThan(100);
      expect(target2.distanceTo(mesh2.position)).toBeLessThan(100);
    });

    it('should return a clone of the target position', () => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(100, 100, 100),
        new THREE.MeshBasicMaterial()
      );

      const target = service.focusOnObject(camera, controls, mesh);

      // Modify the returned target
      target.x += 1000;

      // Controls target should not be affected
      expect(controls.target.x).not.toBe(target.x);
    });
  });
});

