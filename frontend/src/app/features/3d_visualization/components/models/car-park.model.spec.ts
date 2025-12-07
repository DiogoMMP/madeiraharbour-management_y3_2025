import * as THREE from 'three';
import { createCarPark } from './car-park.model';
import { LayoutEntity } from '../../services/3d-data.service';

class TestModelLoaderSuccess {
  constructor(private factory?: () => THREE.Object3D) {}
  async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
    if (this.factory) return Promise.resolve(this.factory());
    // default: return an Object3D with a single centered box mesh of size 10x10x10
    const obj = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial());
    obj.add(mesh);
    return Promise.resolve(obj);
  }
}

class TestModelLoaderReject {
  async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
    return Promise.reject(new Error('load failed'));
  }
}

function makeEntity(overrides: Partial<LayoutEntity> = {}): LayoutEntity {
  return {
    id: 'PARK-1',
    x: 50,
    y: 0,
    z: -30,
    width: 100,
    length: 80,
    height: 10,
    ...overrides
  } as LayoutEntity;
}

describe('createCarPark', () => {
  it('uses the loader model, scales it to footprint and aligns base to entity.y', async () => {
    const entity = makeEntity({ width: 100, length: 80 });

    // Model has a box 10x10x10 centered at origin -> size.x=10,size.z=10 -> scale: min(100/10=10,80/10=8)=8
    const loader = new TestModelLoaderSuccess(() => {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshStandardMaterial());
      group.add(mesh);
      return group;
    });

    const group = await createCarPark(entity, loader as any);
    expect(group).toBeTruthy();
    expect((group as any).userData && (group as any).userData.kind).toBe('carPark');

    // The loaded object should be the child of the returned group
    const obj = group.children.find(c => c instanceof THREE.Object3D && !(c instanceof THREE.Mesh)) as THREE.Object3D | undefined || group.children[0] as THREE.Object3D;
    expect(obj).toBeTruthy();

    // Check scale applied on the root loaded object
    // expecting scale scalar ~8
    expect((obj as any).scale).toBeTruthy();
    expect((obj as any).scale.x).toBeCloseTo(8, 6);

    // After alignment, the bottom of the object bounding box should equal entity.y
    const worldGroup = group as THREE.Object3D;
    worldGroup.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(worldGroup);
    expect(bbox.min.y).toBeCloseTo(entity.y, 6);

    // Position should be centered on entity.x/z
    expect(group.position.x).toBeCloseTo(0, 6); // group kept at origin, loaded obj is positioned
    // The loaded object was positioned to entity.x/entity.z
    // find world position of loaded object
    const objWorldPos = new THREE.Vector3();
    (obj as THREE.Object3D).getWorldPosition(objWorldPos);
    expect(objWorldPos.x).toBeCloseTo(entity.x, 6);
    expect(objWorldPos.z).toBeCloseTo(entity.z, 6);
  });

  it('applies rotationY from entity when provided', async () => {
    const entity = makeEntity({ rotationY: 90 });
    const loader = new TestModelLoaderSuccess();
    const group = await createCarPark(entity, loader as any);
    // loaded object should be child
    const obj = group.children.find(c => !(c as any).isMesh) as THREE.Object3D | undefined || group.children[0] as THREE.Object3D;
    expect(obj).toBeTruthy();
    // rotation applied on the loaded object (in radians)
    expect((obj as any).rotation.y).toBeCloseTo(THREE.MathUtils.degToRad(90), 6);
  });

  it('falls back to a simple box when loader is missing or fails', async () => {
    const entity = makeEntity({ width: 40, length: 30, height: 6 });
    // No loader -> fallback
    const group1 = await createCarPark(entity, undefined);
    const fallbackMesh1 = group1.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh | undefined;
    expect(fallbackMesh1).toBeTruthy();
    if (fallbackMesh1) {
      // position.y should be entity.y + height/2
      expect(fallbackMesh1.position.x).toBeCloseTo(entity.x, 6);
      expect(fallbackMesh1.position.z).toBeCloseTo(entity.z, 6);
      expect(fallbackMesh1.position.y).toBeCloseTo((entity.y || 0) + (entity.height || 6) / 2, 6);
    }

    // Loader that rejects
    const badLoader = new TestModelLoaderReject();
    const group2 = await createCarPark(entity, badLoader as any);
    const fallbackMesh2 = group2.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh | undefined;
    expect(fallbackMesh2).toBeTruthy();
  });
});

