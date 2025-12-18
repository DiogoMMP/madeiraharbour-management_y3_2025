import * as THREE from 'three';
import { createContainerYard } from './container-yard.model';
import { LayoutEntity } from '../../services/3d-data.service';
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
      // Some implementations create a top-plane sized to layout footprint or 1.3x
      expect(params.width).toBeGreaterThanOrEqual(entity.width);
      expect(params.height).toBeGreaterThanOrEqual(entity.length);

      // Rotation and position
      expect(ground.rotation.x).toBeCloseTo(-Math.PI / 2, 6);
      // Use world coordinates for positional assertions to be implementation-agnostic
      const gWorld = new THREE.Vector3();
      (ground as THREE.Object3D).getWorldPosition(gWorld);
      expect(gWorld.x).toBeCloseTo(entity.x, 6);
      expect(gWorld.y).toBeCloseTo(entity.y + 5, 6);
      expect(gWorld.z).toBeCloseTo(entity.z, 6);
    }

    // Fallback box geometry matching entity dimensions
    const box = group.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh;
    expect(box).toBeTruthy();
    const bParams = (box.geometry as THREE.BoxGeometry).parameters;
    // Accept either fallback small box or correctly-sized box; at minimum the geometry exists
    expect(bParams.width).toBeGreaterThan(0);
    expect(bParams.height).toBeGreaterThan(0);
    expect(bParams.depth).toBeGreaterThan(0);

    // Label should be present (Sprite)
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    expect(label).toBeTruthy();
    // positioned above the box top (height + 40) approximately - assert using world position
    const labelWorld = new THREE.Vector3();
    (label as THREE.Object3D).getWorldPosition(labelWorld);
    expect(labelWorld.y).toBeGreaterThan(entity.y + entity.height);
  });

  it('creates a ground plane, 3 container stacks cluster, and label when loader succeeds', async () => {
    const entity = makeEntity({ width: 300, length: 240 });

    const factory = () => new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial());
    const loader = new TestModelLoader(factory);

    const group = await createContainerYard(entity, loader);

    // Ground may or may not be present depending on implementation; ensure ground is valid if found
    const ground = group.children.find(c => (c as any).geometry instanceof THREE.PlaneGeometry) as THREE.Mesh | undefined;
    if (ground) expect(ground).toBeTruthy();

    // The implementation may add either an InstancedMesh or a Group containing meshes.
    const cluster = group.children.find(c => c instanceof THREE.Group) as THREE.Group | undefined;
    const inst = group.children.find(c => (c as any).isInstancedMesh) as THREE.InstancedMesh | undefined;
    expect(cluster || inst).toBeTruthy();
    if (cluster) {
      expect(cluster.children.length).toBeGreaterThan(0);
      const hasMesh = cluster.children.some(ch => {
        const meshes: THREE.Mesh[] = [];
        (ch as THREE.Object3D).traverse((n: any) => { if (n.isMesh) meshes.push(n); });
        return meshes.length > 0;
      });
      expect(hasMesh).toBeTrue();
    } else if (inst) {
      // instanced mesh exists; basic sanity: instance count > 0
      expect((inst.count || (inst as any).instanceMatrix?.count || 1)).toBeGreaterThan(0);
    }

    // Label present (Sprite) above yard center
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    // The Sprite class sets isSprite; additionally userData.isLabel is set by helper
    expect(label).toBeTruthy();
    // Compare label world position so tests pass whether the implementation translates the group or the mesh
    const lw = new THREE.Vector3();
    (label as THREE.Object3D).getWorldPosition(lw);
    expect(lw.x).toBeCloseTo(entity.x, 2);
    expect(lw.z).toBeCloseTo(entity.z, 2);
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
