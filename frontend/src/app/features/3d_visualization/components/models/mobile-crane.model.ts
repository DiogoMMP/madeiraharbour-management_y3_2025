import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Mobile crane factory — loads a smaller mobile crane GLB and fits it into the
 * entity footprint. Mirrors behaviour of createCrane but uses the Mobile Crane GLB
 * and tighter footprint scaling.
 */
export async function createMobileCrane(entity: LayoutEntity, models: ModelLoaderService): Promise<THREE.Object3D> {
  const path = '/glb/Mobile Crane.glb';

  const obj = await models.loadModel(path, 1);

  // Enable shadows
  obj.traverse((n: any) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
    }
  });

  // Scale to footprint — mobile cranes are smaller so we clamp target sizes
  const targetW = Math.max(5, Math.min(entity.width, 200));
  const targetL = Math.max(5, Math.min(entity.length, 200));

  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3(); box.getSize(size);
  const sx = size.x ? targetW / size.x : 1;
  const sz = size.z ? targetL / size.z : 1;
  const s = Math.min(sx, sz);
  obj.scale.setScalar(s);

  // Do not rotate the child model in world-space; rotate the group later so
  // label and other children stay in sync with object transforms.

  obj.updateMatrixWorld(true);
  const newBox = new THREE.Box3().setFromObject(obj);
  const newSize = new THREE.Vector3(); newBox.getSize(newSize);
  const minY = newBox.min.y;

  // Position the model relative to its group so the group can be placed/rotated
  // as a single entity at the layout coordinates.
  obj.position.set(0, -minY, 0);

  const group = new THREE.Group();
  group.add(obj);

  // Place and rotate the group in world coordinates (entity-provided)
  group.position.set(entity.x || 0, entity.y || 0, entity.z || 0);
  if (entity.rotationY !== undefined) {
    group.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);
  }

  // Create label after the group's world transform is set so bbox is correct
  try {
    const label = createLabelSprite(entity.id);
    group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(group);
    const center = bbox.getCenter(new THREE.Vector3());
    const topY = bbox.max.y;
    // Center the label horizontally above the crane
    const worldLabelPos = new THREE.Vector3(center.x, topY + 20, center.z);
    const localLabelPos = group.worldToLocal(worldLabelPos.clone());
    label.position.copy(localLabelPos);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) { console.warn('[3D] failed to create mobile crane label', e); }

  // mark userData so scene can identify it - BEFORE returning
  (group as any).userData = { kind: 'mobileCrane', name: entity.id };

  return group;
}
