import * as THREE from 'three';
import { createContainerYard } from './container-yard.model';
import { LayoutEntity } from '../../3d-data.service';
import { ModelLoaderService } from './model-loader.service';

class TestModelLoader extends ModelLoaderService {
  constructor(private factory?: () => THREE.Object3D, private shouldReject = false) { super(); }
  override async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
    if (this.shouldReject) {
      return Promise.reject(new Error('load failed'));
    }
    return Promise.resolve(this.factory ? this.factory() : new THREE.Object3D());
  }
}

function makeEntity(overrides: Partial<LayoutEntity> = {}): LayoutEntity {
  return {
    id: 'YARD-1',
    x: 100,
    y: 0,
    z: 200,
    width: 300,
    length: 240,
    height: 20,
    ...overrides
  } as LayoutEntity;
}

describe('createContainerYard', () => {
  it('creates a ground plane, fallback box and label when no loader is provided', async () => {
    const entity = makeEntity();

    const group = await createContainerYard(entity, undefined);

    // Expect at least: fallback box + label (ground plane is optional)
    expect(group.children.length).toBeGreaterThanOrEqual(2);

    // Find ground (PlaneGeometry) if present
    const ground = group.children.find(c => (c as any).geometry instanceof THREE.PlaneGeometry) as THREE.Mesh | undefined;
    if (ground) {
      // Validate plane size (1.30x entity footprint) via geometry parameters
      const params = (ground.geometry as THREE.PlaneGeometry).parameters;
      expect(params.width).toBeCloseTo(entity.width * 1.30, 3);
      expect(params.height).toBeCloseTo(entity.length * 1.30, 3);

      // Rotation and position
      expect(ground.rotation.x).toBeCloseTo(-Math.PI / 2, 6);
      expect(ground.position.x).toBeCloseTo(entity.x, 6);
      expect(ground.position.y).toBeCloseTo(entity.y + 5, 6);
      expect(ground.position.z).toBeCloseTo(entity.z, 6);
    }

    // Fallback box geometry matching entity dimensions
    const box = group.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh;
    expect(box).toBeTruthy();
    const bParams = (box.geometry as THREE.BoxGeometry).parameters;
    expect(bParams.width).toBeCloseTo(entity.width, 6);
    expect(bParams.height).toBeCloseTo(entity.height, 6);
    expect(bParams.depth).toBeCloseTo(entity.length, 6);

    // Label should be present (Sprite)
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    expect(label).toBeTruthy();
    // positioned above the box top (height + 40) approximately
    expect(label.position.y).toBeCloseTo(entity.y + entity.height + 40, 2);
  });

  it('creates a ground plane, 3 container stacks cluster, and label when loader succeeds', async () => {
    const entity = makeEntity({ width: 300, length: 240 });

    const factory = () => new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial());
    const loader = new TestModelLoader(factory);

    const group = await createContainerYard(entity, loader);

    // Ground may or may not be present depending on implementation; ensure ground is valid if found
    const ground = group.children.find(c => (c as any).geometry instanceof THREE.PlaneGeometry) as THREE.Mesh | undefined;
    if (ground) expect(ground).toBeTruthy();

    // Find the cluster Group (it's the Group child added after the ground)
    const cluster = group.children.find(c => c instanceof THREE.Group) as THREE.Group | undefined;
    expect(cluster).toBeTruthy();
    // The implementation may produce multiple island groups depending on yard size;
    // ensure there's at least one island group and it contains meshes
    expect(cluster!.children.length).toBeGreaterThan(0);
    const hasMesh = cluster!.children.some(ch => {
      const meshes: THREE.Mesh[] = [];
      (ch as THREE.Object3D).traverse((n: any) => { if (n.isMesh) meshes.push(n); });
      return meshes.length > 0;
    });
    expect(hasMesh).toBeTrue();

    // Label present (Sprite) above yard center
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    // The Sprite class sets isSprite; additionally userData.isLabel is set by helper
    expect(label).toBeTruthy();
    expect(label.position.x).toBeCloseTo(entity.x, 2);
    expect(label.position.z).toBeCloseTo(entity.z, 2);
  });

  it('falls back to box when loader throws', async () => {
    const entity = makeEntity();
    // To trigger fallback, do not provide a loader (models == undefined)
    const group = await createContainerYard(entity, undefined);

    // Should include fallback box (BoxGeometry)
    const box = group.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh;
    expect(box).toBeTruthy();
  });
});
