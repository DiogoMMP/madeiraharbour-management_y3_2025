import * as THREE from 'three';
import { LayoutEntity } from '../../3d-data.service';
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

  // Apply rotation if provided
  if (entity.rotationY !== undefined) {
    obj.rotation.y = THREE.MathUtils.degToRad(entity.rotationY);
  }

  obj.updateMatrixWorld(true);
  const newBox = new THREE.Box3().setFromObject(obj);
  const newSize = new THREE.Vector3(); newBox.getSize(newSize);
  const minY = newBox.min.y;

  obj.position.set(entity.x, entity.y - minY, entity.z);

  const group = new THREE.Group();
  group.add(obj);

  const label = createLabelSprite(entity.id);
  label.position.set(entity.x, entity.y + newSize.y + 20, entity.z);
  (label as any).userData.parentObject = group;
  group.add(label);

  // mark userData so scene can identify it
  (group as any).userData = { kind: 'mobileCrane' };

  return group;
}

