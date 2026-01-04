import * as THREE from 'three';
import { ModelLoaderService } from './model-loader.service';
import { LayoutEntity } from '../../services/3d-data.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Scales an object uniformly so that it fits within a given footprint.
 */
function scaleToFootprint(obj: THREE.Object3D, targetW: number, targetL: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const sx = size.x ? targetW / size.x : 1;
  const sz = size.z ? targetL / size.z : 1;
  obj.scale.setScalar(Math.min(sx, sz));
}

/**
 * Creates a dock element using geometric components and optional GLB models.
 * All components are placed in local coordinates relative to the dock center.
 */
export async function createDock(entity: LayoutEntity, models: ModelLoaderService): Promise<THREE.Object3D> {
  const group = new THREE.Group();
  (group as any).userData = { kind: 'dock', name: entity.id };

  const baseY = entity.y;

  // Safety stripe block
  try {
    const stripeWidth = Math.max(1, entity.width);
    const stripeDepth = Math.max(1, Math.floor(entity.length * 0.08));
    const stripeHeight = Math.max(2, Math.floor((entity.height || 20) * 0.6));

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const stripes = 6;
    const sw = Math.ceil(canvas.width / stripes);

    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#FFD400' : '#111111';
      ctx.fillRect(i * sw, 0, sw, canvas.height);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -canvas.width; x < canvas.width * 2; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 20, 0);
      ctx.lineTo(x - canvas.width, canvas.height);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;

    const stripeMat = new THREE.MeshStandardMaterial({
      map: tex,
      side: THREE.DoubleSide,
      roughness: 0.8,
      metalness: 0.1
    });
    const stripeGeom = new THREE.BoxGeometry(stripeWidth, stripeHeight, stripeDepth);
    const stripe = new THREE.Mesh(stripeGeom, stripeMat);

    const stripeLocalZ = -(entity.length / 2) + stripeDepth / 2 + 1;
    stripe.position.set(0, stripeHeight / 2, stripeLocalZ);

    stripe.castShadow = true;
    stripe.receiveShadow = true;
    group.add(stripe);
  } catch (e) {
    console.warn('[3D] stripe creation failed', e);
  }

  try {
    const quay = await models.loadModel('/glb/quay.glb', 1);

    quay.rotation.set(0, 0, 0);

    const scaleFactor = 0.6;
    const targetW = Math.max(10, entity.width * scaleFactor);
    const targetL = Math.max(10, entity.length * scaleFactor);
    scaleToFootprint(quay, targetW, targetL);

    const qb = new THREE.Box3().setFromObject(quay);
    const minY = qb.min.y;
    const size = new THREE.Vector3();
    qb.getSize(size);

    const offsetX = entity.width / 2 - size.x / 2 + 1;
    const offsetZ = -(entity.length / 2) + size.z / 2 + 10;

    quay.position.set(offsetX, -minY, offsetZ);

    quay.traverse((n: any) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;

        // Preserve original textures while adjusting material properties for better lighting
        const mats = Array.isArray(n.material) ? n.material : [n.material];
        for (const m of mats) {
          if (!m) continue;
          // Only apply color if there's no texture map
          if (!m.map) {
            m.color.setHex(0x888888);
          }
          m.roughness = 0.7;
          m.metalness = 0.1;
          m.needsUpdate = true;
        }
      }
    });

    group.add(quay);
  } catch (e) {
    console.warn('[3D] quay load failed', e);
  }

  // World placement
  group.position.set(entity.x, baseY, entity.z);

  if ((entity as any).rotationY !== undefined) {
    group.rotation.y = THREE.MathUtils.degToRad((entity as any).rotationY);
  }

  // Label: compute bbox after the group is positioned in world and place label above it
  try {
    const label = createLabelSprite(entity.id);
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
    console.warn('[3D] failed to create dock label', e);
  }

  return group;
}
