import * as THREE from 'three';
import { createDock } from './dock.model';
import { LayoutEntity } from '../../3d-data.service';
import { ModelLoaderService } from './model-loader.service';

class TestModelLoader extends ModelLoaderService {
  constructor(private factory?: () => THREE.Object3D, private shouldReject = false) { super(); }
  override async loadModel(_path: string, _scale = 1): Promise<THREE.Object3D> {
    if (this.shouldReject) return Promise.reject(new Error('fail'));
    return Promise.resolve(this.factory ? this.factory() : new THREE.Object3D());
  }
}

function makeEntity(overrides: Partial<LayoutEntity> = {}): LayoutEntity {
  return {
    id: 'DOCK-1', x: 50, y: 0, z: -25, width: 300, length: 240, height: 22,
    ...overrides
  } as LayoutEntity;
}

describe('createDock', () => {
  it('loads model, scales to footprint, aligns base to Y plane, and adds label', async () => {
    const entity = makeEntity();
    // Non-square footprint model (x=10, z=20) so scaling fits length exactly
    const factory = () => new THREE.Mesh(new THREE.BoxGeometry(10, 10, 20), new THREE.MeshBasicMaterial());
    const loader = new TestModelLoader(factory);

    const group = await createDock(entity, loader);

    // Expect two children: model object and label sprite
    expect(group.children.length).toBeGreaterThanOrEqual(2);

    const model = group.children.find(c => !(c as any).isSprite) as THREE.Object3D;
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    expect(model).toBeTruthy();
    expect(label).toBeTruthy();

    // Label Y is entity.y + 50
    expect(label.position.y).toBeCloseTo(entity.y + 50, 3);

    // After placement, the group's minY (considering the model) should align at entity.y
    const bbox = new THREE.Box3().setFromObject(model);
    // Because we positioned model at (x, y - minY, z), the resulting world-space box min.y should be ~ entity.y
    const minY = bbox.min.y;
    expect(minY).toBeCloseTo(entity.y, 3);

    // Validate scaling: final X/Z sizes should not exceed target footprint;
    const size = new THREE.Vector3(); bbox.getSize(size);
    expect(size.x).toBeLessThanOrEqual(entity.width + 1e-3);
    expect(size.z).toBeLessThanOrEqual(entity.length + 1e-3);
    // With our factory (10x10x20) and width=300 length=240, Z should fit exactly to length
    expect(size.z).toBeCloseTo(entity.length, 3);

    // Position X/Z should match entity center
    expect(model.position.x).toBeCloseTo(entity.x, 3);
    expect(model.position.z).toBeCloseTo(entity.z, 3);
  });

  it('falls back to a simple box mesh and label when loading fails', async () => {
    const entity = makeEntity();
    const loader = new TestModelLoader(undefined, true);

    const group = await createDock(entity, loader as unknown as ModelLoaderService);

    // Fallback geometry present
    const box = group.children.find(c => (c as any).geometry instanceof THREE.BoxGeometry) as THREE.Mesh;
    expect(box).toBeTruthy();

    // Box geometry parameters match entity footprint
    const params = (box.geometry as THREE.BoxGeometry).parameters;
    expect(params.width).toBeCloseTo(entity.width, 6);
    expect(params.height).toBeCloseTo(entity.height, 6);
    expect(params.depth).toBeCloseTo(entity.length, 6);

    // Box positioned so base sits on entity.y (centered by height/2)
    expect(box.position.y).toBeCloseTo(entity.y + entity.height / 2, 6);

    // Label sprite present at entity.y + height + 40
    const label = group.children.find(c => (c as any).isSprite) as THREE.Sprite;
    expect(label).toBeTruthy();
    expect(label.position.y).toBeCloseTo(entity.y + entity.height + 40, 3);

    // Mesh shadow flags enabled in fallback
    expect((box as any).castShadow).toBeTrue();
    expect((box as any).receiveShadow).toBeTrue();
  });
});

