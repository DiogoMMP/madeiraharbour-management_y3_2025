import * as THREE from 'three';
import { createWarehouse } from './warehouse.model';
import { LayoutEntity } from '../../3d-data.service';
import { ModelLoaderService } from './model-loader.service';

class TestModelLoader extends ModelLoaderService {
  constructor(private factory?: () => THREE.Object3D, private shouldReject = false) { super(); }
  override async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
    if (this.shouldReject) return Promise.reject(new Error('load failed'));
    return Promise.resolve(this.factory ? this.factory() : new THREE.Object3D());
  }
}

function makeEntity(overrides: Partial<LayoutEntity> = {}): LayoutEntity {
  return {
    id: 'WH-1', x: 120, y: 0, z: -80, width: 300, length: 500, height: 80,
    ...overrides
  } as LayoutEntity;
}

describe('createWarehouse', () => {
  it('loads model, scales to footprint, aligns base to Y plane, applies rotation and adds label above top', async () => {
    const entity = makeEntity({ rotationY: 90 });
    // Model box 10x20x20 -> with width=300 length=500, s=min(300/10=30, 500/20=25)=25
    // Resulting size should be x=250 (<=300), z=500 (==length)
    const factory = () => new THREE.Mesh(new THREE.BoxGeometry(10, 20, 20), new THREE.MeshBasicMaterial());
    const loader = new TestModelLoader(factory);

    const group = await createWarehouse(entity, loader);

    // Expect object + label
    expect(group.children.length).toBeGreaterThanOrEqual(2);

    const model = group.children.find(c => !(c as any).isSprite) as THREE.Object3D;
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    expect(model).toBeTruthy();
    expect(label).toBeTruthy();

    // RotationY applied (90 deg)
    expect(model.rotation.y).toBeCloseTo(THREE.MathUtils.degToRad(90), 6);

    // Base aligns with entity.y
    const bbox = new THREE.Box3().setFromObject(model);
    const minY = bbox.min.y;
    expect(minY).toBeCloseTo(entity.y, 3);

    // Size must fit footprint even after rotation (compare to the larger side)
    const size = new THREE.Vector3(); bbox.getSize(size);
    const maxFoot = Math.max(entity.width, entity.length);
    expect(size.x).toBeLessThanOrEqual(maxFoot + 1e-3);
    expect(size.z).toBeLessThanOrEqual(maxFoot + 1e-3);
    // At least one of the axes should approximately equal one of the target sides
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-2;
    const oneMatches = close(size.x, entity.width) || close(size.x, entity.length) || close(size.z, entity.width) || close(size.z, entity.length);
    expect(oneMatches).toBeTrue();

    // Positioned at entity center in X/Z
    expect(model.position.x).toBeCloseTo(entity.x, 3);
    expect(model.position.z).toBeCloseTo(entity.z, 3);

    // Label sits above the top of the model by ~40 units
    expect(label.position.x).toBeCloseTo(entity.x, 3);
    expect(label.position.z).toBeCloseTo(entity.z, 3);
    expect(label.position.y).toBeCloseTo(entity.y + size.y + 40, 2);
  });

  it('falls back to box with rotation and label when loader fails', async () => {
    const entity = makeEntity({ rotationY: 180 });
    const loader = new TestModelLoader(undefined, true);

    const group = await createWarehouse(entity, loader as unknown as ModelLoaderService);

    const box = group.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh;
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;

    expect(box).toBeTruthy();
    expect(label).toBeTruthy();

    // Geometry params match entity footprint
    const params = (box.geometry as THREE.BoxGeometry).parameters;
    expect(params.width).toBeCloseTo(entity.width, 6);
    expect(params.height).toBeCloseTo(entity.height, 6);
    expect(params.depth).toBeCloseTo(entity.length, 6);

    // Base on ground (entity.y + height/2)
    expect(box.position.y).toBeCloseTo(entity.y + entity.height / 2, 6);

    // Rotation applied
    expect(box.rotation.y).toBeCloseTo(THREE.MathUtils.degToRad(180), 6);

    // Label above top of box
    expect(label.position.y).toBeCloseTo(entity.y + entity.height + 40, 3);
    expect(label.position.x).toBeCloseTo(entity.x, 3);
    expect(label.position.z).toBeCloseTo(entity.z, 3);
  });
});
