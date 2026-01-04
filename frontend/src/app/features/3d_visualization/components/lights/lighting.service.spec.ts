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

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});

