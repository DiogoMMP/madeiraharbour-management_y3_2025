import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scale a 3D object uniformly so that it fits within the target width and length footprint.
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
 * Create a crane representation placed at the layout entity position.
  * - Loads a GLB model from the provided models service and uses it.
 * - Scales the model to fit the footprint, aligns its base with entity.y and applies optional Y rotation.
 * - Adds a label above the crane.
 *
 * Parameters:
 * - entity: LayoutEntity with x,y,z,width,length,height,id and optional rotationY (degrees)
 * - models: ModelLoaderService to load GLB (required)
 *
 * Returns: Promise resolving to a THREE.Object3D group containing the crane and its label.
 */
export async function createCrane(entity: LayoutEntity, models: ModelLoaderService): Promise<THREE.Object3D> {
  // Prefer an explicit model provided by the layout entity when present
  // If the entity specifies a mobile crane GLB, use that; otherwise fall back to harbor_crane
  let path = '/glb/harbor_crane.glb';
  const emodel = (entity as any).model;
  if (emodel && typeof emodel === 'string') {
    const m = emodel.trim();
  }

  // Load the GLB model; let errors propagate to caller if loading fails
  const obj = await models.loadModel(path, 1);

  // Enable shadows for all meshes in the crane model
  obj.traverse((n: any) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
    }
  });

  // Scale to footprint (use a somewhat narrow target for cranes)
  const targetW = Math.max(10, entity.width);
  const targetL = Math.max(10, entity.length);
  scaleToFootprint(obj, targetW, targetL);

  // Apply rotation BEFORE calculating bounding box
  if (entity.rotationY !== undefined) {
    obj.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);
  }

  // IMPORTANT: Recalculate bounding box AFTER scaling AND rotation to get correct minY
  obj.updateMatrixWorld(true); // Force update of world matrix
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3(); box.getSize(size);
  const minY = box.min.y;

  // Position crane with base at ground level (entity.y = 0 usually)
  obj.position.set(entity.x, entity.y - minY, entity.z);


  const group = new THREE.Group();
  group.add(obj);

  // Set userData for object picking
  (group as any).userData = { kind: 'crane', name: entity.id };

  // Create label and position it above the group using its world bounding box
  try {
    const label = createLabelSprite(entity.id);
    // Ensure matrices are up-to-date before computing bbox
    group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(group);
    const center = bbox.getCenter(new THREE.Vector3());
    const topY = bbox.max.y;
    const worldLabelPos = new THREE.Vector3(center.x, topY + 40, center.z);
    const localLabelPos = group.worldToLocal(worldLabelPos.clone());
    label.position.copy(localLabelPos);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) {
    console.warn('[3D] failed to create crane label', e);
  }

  return group;
}
