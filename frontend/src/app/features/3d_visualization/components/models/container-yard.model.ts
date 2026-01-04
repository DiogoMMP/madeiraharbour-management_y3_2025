import * as THREE from 'three';
import { LayoutEntity } from '../../services/3d-data.service';
import { ModelLoaderService } from './model-loader.service';
import { createLabelSprite } from '../../three-helpers';

/**
 * Create a container yard group using THREE.InstancedMesh for high performance.
 *
 * Parameters:
 * - entity: LayoutEntity containing yard position and footprint.
 * - models: Optional ModelLoaderService to load the containers GLB (Note: we use generated geometry here).
 *
 * Returns:
 * - Promise resolving to a THREE.Object3D group representing the yard.
 */
export async function createContainerYard(entity: LayoutEntity, models?: ModelLoaderService): Promise<THREE.Object3D> {
  const group = new THREE.Group();
  (group as any).userData = { kind: 'yard', name: entity.id };

  // Helper variables for positioning instances
  const tempMatrix = new THREE.Matrix4();
  const tempColor = new THREE.Color();

  if (models) {
    try {
      // --- CONSTANTS ---
      const colors = [0xff6b6b, 0x4dabf7, 0xffc857, 0x9b5de5, 0x00bb8f];
      const CONTAINER_WIDTH = 2.34;   // m (across X)
      const CONTAINER_HEIGHT = 2.39;  // m (vertical)
      const CONTAINER_LENGTH_20 = 5.88; // m (20ft-ish)
      const VISUAL_SCALE = 6.0; // Uniform scale to make containers visible

      const containerW = CONTAINER_WIDTH;
      const containerH = CONTAINER_HEIGHT;
      const containerL = CONTAINER_LENGTH_20;

      // Effective (visual) sizes used for spacing calculations
      const effW = containerW * VISUAL_SCALE;
      const effH = containerH * VISUAL_SCALE;
      const effL = containerL * VISUAL_SCALE;

      // Compute placement grid based on yard footprint
      const footprintW = Math.max(1e-3, entity.width * 0.9);
      const footprintL = Math.max(1e-3, entity.length * 0.9);
      const desiredGap = Math.max(effW * 0.25, entity.width * 0.02);

      const MAX_COLS = 20;
      const MAX_ROWS = 20;
      const MAX_STACK_LAYERS = 5;

      const cols = Math.min(Math.max(1, Math.floor(footprintW / (effW + desiredGap))), MAX_COLS);
      const rows = Math.min(Math.max(1, Math.floor(footprintL / (effL + desiredGap))), MAX_ROWS);
      const stackLayers = Math.min(3, MAX_STACK_LAYERS);

      // actual spacing to center the grid
      const spacingX = footprintW / cols;
      const spacingZ = footprintL / rows;
      const startX = -footprintW / 2 + spacingX / 2;
      const startZ = -footprintL / 2 + spacingZ / 2;

      const totalInstances = cols * rows * stackLayers;
      console.log(`[Container Yard] Creating ${totalInstances} instances.`);

      // --- TEXTURE SETUP (Remains the same, but now used by one InstancedMesh) ---
      const loader = new THREE.TextureLoader();
      const colorTex = loader.load('/textures/Containers/Concrete045_2K-JPG_Color.jpg');
      const normalTex = loader.load('/textures/Containers/Concrete045_2K-JPG_NormalGL.jpg');
      const roughnessTex = loader.load('/textures/Containers/Concrete045_2K-JPG_Roughness.jpg');
      const aoTex = loader.load('/textures/Containers/Concrete045_2K-JPG_AmbientOcclusion.jpg');
      const dispTex = loader.load('/textures/Containers/Concrete045_2K-JPG_Displacement.jpg');

      [colorTex, normalTex, roughnessTex, aoTex, dispTex].forEach(t => {
        if (t) {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(1, 1);
          t.anisotropy = Math.min(16, 8);
        }
      });
      // End Texture Setup

      // --- GEOMETRY AND MATERIAL SETUP ---
      // Use segments for displacement mapping (corrugation effect)
      const containerGeo = new THREE.BoxGeometry(
        effW,
        effH,
        effL,
        8,  // width segments
        4,  // height segments
        24  // depth segments (along length for corrugation effect)
      );
      // Add uv2 attribute for ambient occlusion map
      if (!containerGeo.attributes['uv2']) {
        containerGeo.setAttribute('uv2', new THREE.BufferAttribute((containerGeo.attributes['uv'] as THREE.BufferAttribute).array, 2));
      }

      // Material for all instances
      const baseMat = new THREE.MeshStandardMaterial({
        map: colorTex,
        normalMap: normalTex,
        roughnessMap: roughnessTex,
        aoMap: aoTex,
        displacementMap: dispTex,
        displacementScale: 0.3,
        displacementBias: -0.12,
        roughness: 1.0,
        metalness: 0.0,
        normalScale: new THREE.Vector2(1.2, 1.2),
        side: THREE.DoubleSide
      });

      // CORE OPTIMIZATION: Create one InstancedMesh for all containers
      const instancedMesh = new THREE.InstancedMesh(containerGeo, baseMat, totalInstances);
      instancedMesh.castShadow = true;
      instancedMesh.receiveShadow = true;

      let instanceCount = 0;

      // --- ITERATE AND SET INSTANCE DATA ---
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const islandCenterX = startX + ix * spacingX;
          const islandCenterZ = startZ + iz * spacingZ;

          // Create a stack at this grid point
          for (let h = 0; h < stackLayers; h++) {
            if (instanceCount >= totalInstances) continue; // Safety check

            // Calculate position Y
            const containerCenterY = effH / 2 + h * (effH + 0.2);

            // Calculate final position (X, Y, Z) and set matrix
            tempMatrix.makeTranslation(islandCenterX, containerCenterY, islandCenterZ);
            instancedMesh.setMatrixAt(instanceCount, tempMatrix);

            // Set Color/Tint
            const tint = colors[(ix + iz + h) % colors.length];
            tempColor.setHex(tint);
            instancedMesh.setColorAt(instanceCount, tempColor);

            instanceCount++;
          }
        }
      }

      // Important: Tell Three.js to update the geometry data
      instancedMesh.instanceMatrix.needsUpdate = true;
      if (instancedMesh.instanceColor) instancedMesh.instanceColor.needsUpdate = true;

      // Add the single InstancedMesh to the group
      group.add(instancedMesh);

      // Center the whole group on the entity's position
      // This step is simpler now as we only position one InstancedMesh object.
      group.position.set(entity.x, entity.y, entity.z);

      // --- LABEL CREATION (Remains the same) ---
      try {
        const label = createLabelSprite(entity.id);
        group.updateMatrixWorld(true);
        // Calculate max Y position dynamically based on the tallest stack
        const maxStackY = effH / 2 + (stackLayers - 1) * (effH + 0.2) + effH / 2;
        const worldLabelPos = new THREE.Vector3(entity.x, entity.y + maxStackY + 40, entity.z);
        const localLabelPos = group.worldToLocal(worldLabelPos.clone());
        label.position.copy(localLabelPos);
        (label as any).userData.parentObject = group;
        group.add(label);
      } catch (e) { console.warn('[3D] failed to create yard label', e); }

      return group;
    } catch (e) {
      console.error('[Container Yard] Failed to create instanced containers:', e);
      // Fall through to simple mesh fallback below if Instancing fails
    }
  }

  // --- SIMPLE MESH FALLBACK (Original logic, simplified) ---
  const fallbackSize = 10;
  const fallbackGeo = new THREE.BoxGeometry(fallbackSize, fallbackSize, fallbackSize);
  const fallbackMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });
  const fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
  fallbackMesh.position.set(entity.x, entity.y + fallbackSize / 2, entity.z);
  group.add(fallbackMesh);

  try {
    const label = createLabelSprite(entity.id);
    group.updateMatrixWorld(true);
    const bboxF = new THREE.Box3().setFromObject(group);
    const centerF = bboxF.getCenter(new THREE.Vector3());
    const topYF = bboxF.max.y;
    const worldLabelPosF = new THREE.Vector3(centerF.x, topYF + 40, centerF.z);
    const localLabelPosF = group.worldToLocal(worldLabelPosF.clone());
    label.position.copy(localLabelPosF);
    (label as any).userData.parentObject = group;
    group.add(label);
  } catch (e) { console.warn('[3D] failed to create yard fallback label', e); }

  return group;
}
