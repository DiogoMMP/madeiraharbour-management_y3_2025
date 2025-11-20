import * as THREE from 'three';
import { ModelLoaderService } from './model-loader.service';
import { LayoutEntity } from '../../3d-data.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scale the given object uniformly so that it fits within the target width and length footprint.
 * @param obj - THREE.Object3D to scale
 * @param targetW - target width
 * @param targetL - target length
 */
function scaleToFootprint(obj: THREE.Object3D, targetW: number, targetL: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3(); box.getSize(size);
  const sx = size.x ? targetW / size.x : 1;
  const sz = size.z ? targetL / size.z : 1;
  const s = Math.min(sx, sz);
  obj.scale.setScalar(s);
}

/**
 * Create a dock as a THREE.Group positioned by the layout entity.
 * The function loads a GLB dock model, scales it to the requested footprint,
 * aligns its base with the Y plane, places it by (x, y, z), and adds a text label above.
 * If loading fails, a simple box mesh is used as a fallback.
 *
 * Parameters:
 * - entity: LayoutEntity with x, y, z, width, length, height and id.
 * - models: ModelLoaderService to load the GLB model.
 *
 * Returns:
 * - Promise resolving to a THREE.Object3D containing the dock and its label.
 */
export async function createDock(entity: LayoutEntity, models: ModelLoaderService): Promise<THREE.Object3D> {
  const group = new THREE.Group();
  (group as any).userData = { kind: 'dock', name: entity.id };

  // Dock model (GLB) with footprint scale and base alignment
  const path = '/glb/dock.glb';

  try {
    const obj = await models.loadModel(path, 1);
    scaleToFootprint(obj, entity.width, entity.length);
    const box = new THREE.Box3().setFromObject(obj);
    const minY = box.min.y;
    obj.position.set(entity.x, entity.y - minY, entity.z);
    // Enable shadow casting/receiving on all descendant meshes
    obj.traverse((n: any) => {
      if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; }
    });
    group.add(obj);

    // Label above dock
    const label = createLabelSprite(entity.id);
    label.position.set(entity.x, entity.y + 50, entity.z);
    (label as any).userData.parentObject = group; // Store reference to parent for click handling
    group.add(label);

  } catch {
    const geom = new THREE.BoxGeometry(entity.width, entity.height, entity.length);
    const mat = new THREE.MeshStandardMaterial({ color: 0x556677 });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.position.set(entity.x, entity.y + entity.height / 2, entity.z);
    group.add(mesh);

    const label = createLabelSprite(entity.id);
    label.position.set(entity.x, entity.y + entity.height + 40, entity.z);
    (label as any).userData.parentObject = group; // Store reference to parent for click handling
    group.add(label);
  }

  return group;
}
