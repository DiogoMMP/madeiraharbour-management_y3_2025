import * as THREE from 'three';
import { LightingService } from './lighting.service';

describe('LightingService', () => {
  let service: LightingService;
  let scene: THREE.Scene;
  let renderer: THREE.WebGLRenderer;

  beforeEach(() => {
    service = new LightingService();
    scene = new THREE.Scene();
    // Use a fake canvas to avoid real WebGL
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({ canvas });
  });

  it('configures renderer for shadows', () => {
    service.configureRenderer(renderer);
    expect(renderer.shadowMap.enabled).toBeTrue();
  });

  it('adds ambient, hemisphere, and one directional light', () => {
    const before = scene.children.length;
    const lights = service.addDefaultLights(scene);

    expect(lights.length).toBe(3);
    const after = scene.children.length;
    expect(after).toBe(before + 3);

    const dirs = lights.filter(l => (l as any).isDirectionalLight) as THREE.DirectionalLight[];
    expect(dirs.length).toBe(1);

    // key light should cast shadow per config
    const key = dirs[0];
    expect(key.castShadow).toBeTrue();
    expect(key.shadow.mapSize.x).toBeGreaterThan(0);
  });
});

