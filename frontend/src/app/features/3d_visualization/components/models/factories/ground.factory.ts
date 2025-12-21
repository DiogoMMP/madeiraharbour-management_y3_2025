import * as THREE from 'three';
import { ModelLoaderService } from '../model-loader.service';
import { createGrassPatch } from './grass.factory';

/**
 * Create the ground mesh (extruded shaped ground + optional top-plane overlay).
 * Returns a Group containing the ground geometry and top overlay (if created).
 */
export type GroundExtension = { x?: number; z?: number; width?: number; length?: number; side?: 'left' | 'right' | 'front' | 'back' | number; roads?: number; roadCount?: number };
export async function createGround(gw: number, gl: number, dockObjects?: THREE.Object3D[] | null, models?: ModelLoaderService, extension?: GroundExtension | GroundExtension[]): Promise<THREE.Group> {
   const group = new THREE.Group();

  // Ground configuration (kept consistent with previous implementation)
  const groundThickness = 60;
  const groundShapePoints = [
    [-gw/2, -gl/2],
    [-gw/2 - 1600, -gl/2],
    [-gw/2 - 1600, -gl/2 - 200],
    [-gw/2, -gl/2 - 200],
    [-gw/2, -gl/2 - 700],
    [-gw/2 - 1600, -gl/2 - 700],
    [-gw/2 - 1600, -gl/2 - 900],
    [-gw/2, -gl/2 - 900],
    [gw/2, -gl/2 - 900],
    [gw/2, gl/2],
    [-gw/2, gl/2],
    [-gw/2, -gl/2]
  ];

  const groundTexturePaths = {
    color: '/textures/Floor/Ground021_2K-JPG_Color.jpg',
    roughness: '/textures/Floor/Ground021_2K-JPG_Roughness.jpg',
    normal: '/textures/Floor/Ground021_2K-JPG_NormalGL.jpg'
  };

  const textureRepeatFactor = 100;
  const groundMaterialProps = { roughness: 0.9, metalness: 0.0, color: 0x888888 };

  const repeatX = gw / textureRepeatFactor;
  const repeatZ = gl / textureRepeatFactor;

  let colorTexture: THREE.Texture | undefined;
  let roughnessTexture: THREE.Texture | undefined;
  let normalTexture: THREE.Texture | undefined;

  try {
    if (models) {
      try { colorTexture = await models.getTexture(groundTexturePaths.color); } catch (e) { /* ignore */ }
      try { roughnessTexture = await models.getTexture(groundTexturePaths.roughness); } catch (e) { /* ignore */ }
      try { normalTexture = await models.getTexture(groundTexturePaths.normal); } catch (e) { /* ignore */ }
    }

    const texLoader = new THREE.TextureLoader();
    if (!colorTexture) { try { colorTexture = texLoader.load(groundTexturePaths.color); } catch {} }
    if (!roughnessTexture) { try { roughnessTexture = texLoader.load(groundTexturePaths.roughness); } catch {} }
    if (!normalTexture) { try { normalTexture = texLoader.load(groundTexturePaths.normal); } catch {} }

    const textures = [colorTexture, roughnessTexture, normalTexture];
    textures.forEach(tex => {
      if (!tex) return;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatZ);
      tex.needsUpdate = true;
    });

    // Ensure encoding and anisotropy are set so color maps don't look washed/grey.
    try {
      if (colorTexture) {
        try { (colorTexture as any).encoding = (THREE as any).SRGBColorSpace || (THREE as any).sRGBEncoding || undefined; } catch {}
        try { (colorTexture as any).anisotropy = 16; } catch {}
        colorTexture.needsUpdate = true;
      }
    } catch {}
    try {
      if (normalTexture) { try { (normalTexture as any).encoding = (THREE as any).LinearEncoding || undefined; } catch {} (normalTexture as any).needsUpdate = true; try { (normalTexture as any).anisotropy = 16; } catch {} }
      if (roughnessTexture) { try { (roughnessTexture as any).encoding = (THREE as any).LinearEncoding || undefined; } catch {} (roughnessTexture as any).needsUpdate = true; try { (roughnessTexture as any).anisotropy = 16; } catch {} }
    } catch {}
  } catch (e) {
    console.warn('[3D][ground] failed to load textures', e);
  }

  let groundMaterial: THREE.MeshStandardMaterial;
  if (colorTexture || roughnessTexture || normalTexture) {
    groundMaterial = new THREE.MeshStandardMaterial({
      map: colorTexture,
      roughnessMap: roughnessTexture,
      normalMap: normalTexture,
      normalScale: new THREE.Vector2(1, 1),
      roughness: groundMaterialProps.roughness,
      metalness: groundMaterialProps.metalness,
      side: THREE.DoubleSide
    });
  } else {
    groundMaterial = new THREE.MeshStandardMaterial({
      color: groundMaterialProps.color,
      roughness: groundMaterialProps.roughness,
      metalness: groundMaterialProps.metalness,
      side: THREE.DoubleSide
    });
  }

  // Build shape
  const groundShape = new THREE.Shape();
  groundShape.moveTo(groundShapePoints[0][0], groundShapePoints[0][1]);
  for (let i = 1; i < groundShapePoints.length; i++) {
    groundShape.lineTo(groundShapePoints[i][0], groundShapePoints[i][1]);
  }

  const extrudeSettings = { depth: groundThickness, bevelEnabled: false };
  const groundGeometry: any = new (THREE as any).ExtrudeGeometry(groundShape, extrudeSettings);

  try {
    groundGeometry.computeBoundingBox();
    const bb = groundGeometry.boundingBox;
    const sizeX = (bb.max.x - bb.min.x) || 1;
    const sizeY = (bb.max.y - bb.min.y) || 1;
    const posAttr = groundGeometry.attributes['position'] as THREE.BufferAttribute;
    const uvArray = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const u = ((x - bb.min.x) / sizeX) * repeatX;
      const v = ((y - bb.min.y) / sizeY) * repeatZ;
      uvArray[2 * i] = u;
      uvArray[2 * i + 1] = v;
    }
    groundGeometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  } catch (uvErr) {
    console.warn('[3D][ground] failed to compute UVs', uvErr);
  }

  groundGeometry.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
  groundMesh.position.set(0, -groundThickness, 0);
  groundMesh.receiveShadow = true;
  groundMesh.castShadow = false; // Ground volume doesn't need to cast shadows
  (groundMesh as any).userData = { kind: 'ground' };
  group.add(groundMesh);

  // Top surface overlay disabled: creating an extra near-coplanar top plane can cause z-fighting with
  // grass/road patches. If a smoother top surface is required later, re-enable this block carefully
  // and ensure small vertical offsets or polygonOffset are used consistently.
  const ENABLE_TOP_SURFACE = false;
  if (ENABLE_TOP_SURFACE) {
    // Create a top surface plane that follows the exact ground shape for better shadow receiving
    // This plane sits slightly above the extruded mesh to provide a smooth shadow-receiving surface
    try {
      if (colorTexture) {
        // Clone the ground shape to create a flat top surface
        const topShape = new THREE.Shape();
        topShape.moveTo(groundShapePoints[0][0], groundShapePoints[0][1]);
        for (let i = 1; i < groundShapePoints.length; i++) {
          topShape.lineTo(groundShapePoints[i][0], groundShapePoints[i][1]);
        }

        // Create a thin extruded surface (almost 2D) that matches the exact ground polygon
        const topGeometry = new (THREE as any).ExtrudeGeometry(topShape, {
          depth: 0.1,
          bevelEnabled: false
        });

        // Compute UVs for the top surface matching the ground mesh approach
        try {
          topGeometry.computeBoundingBox();
          const bb = topGeometry.boundingBox;
          const sizeX = (bb.max.x - bb.min.x) || 1;
          const sizeY = (bb.max.y - bb.min.y) || 1;
          const posAttr = topGeometry.attributes['position'] as THREE.BufferAttribute;
          const uvArray = new Float32Array(posAttr.count * 2);
          for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            const y = posAttr.getY(i);
            const u = ((x - bb.min.x) / sizeX) * repeatX;
            const v = ((y - bb.min.y) / sizeY) * repeatZ;
            uvArray[2 * i] = u;
            uvArray[2 * i + 1] = v;
          }
          topGeometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
        } catch (uvErr) {
          console.warn('[3D][ground] failed to compute top surface UVs', uvErr);
        }

        topGeometry.rotateX(-Math.PI / 2);

        // Clone textures for the top surface
        const topColorTex = colorTexture.clone();
        topColorTex.wrapS = topColorTex.wrapT = THREE.RepeatWrapping;
        topColorTex.repeat.set(repeatX, repeatZ);
        topColorTex.needsUpdate = true;

        let topNormalTex: THREE.Texture | undefined;
        let topRoughnessTex: THREE.Texture | undefined;

        if (normalTexture) {
          topNormalTex = normalTexture.clone();
          topNormalTex.wrapS = topNormalTex.wrapT = THREE.RepeatWrapping;
          topNormalTex.repeat.set(repeatX, repeatZ);
          topNormalTex.needsUpdate = true;
        }

        if (roughnessTexture) {
          topRoughnessTex = roughnessTexture.clone();
          topRoughnessTex.wrapS = topRoughnessTex.wrapT = THREE.RepeatWrapping;
          topRoughnessTex.repeat.set(repeatX, repeatZ);
          topRoughnessTex.needsUpdate = true;
        }

        const topMat = new THREE.MeshStandardMaterial({
          map: topColorTex,
          normalMap: topNormalTex || undefined,
          roughnessMap: topRoughnessTex || undefined,
          roughness: groundMaterialProps.roughness,
          metalness: groundMaterialProps.metalness,
          side: THREE.FrontSide,
          depthWrite: true,
          depthTest: true,
          transparent: false
        });

        const topMesh = new THREE.Mesh(topGeometry, topMat);
        topMesh.position.set(0, 0.5, 0);
        topMesh.receiveShadow = true;
        topMesh.castShadow = false;
        // Use default render order and rely on depth buffer for occlusion (removed explicit renderOrder = 950)
        (topMesh as any).userData = { kind: 'groundTop' };
        group.add(topMesh);

        console.log('[3D][ground] Top surface created following exact ground polygon shape');
      }
    } catch (e) {
      console.warn('[3D][ground] failed to add top surface', e);
    }
  }

  // After ground has been created, create one or more extra grass patches if extensions are provided
  try {
    if (extension) {
      const exts = Array.isArray(extension) ? extension : [extension];
      for (const extItem of exts) {
        const grassExt = {
          x: extItem.x,
          y: 0.5, // default top Y
          z: extItem.z,
          width: extItem.width || Math.max(gw, gl) * 0.15,
          length: extItem.length || gl,
          height: groundThickness,
          roads: (extItem as any).roads ?? (extItem as any).roadCount
        } as any;
        try { console.log('[3D][ground] creating grass patch with extension', grassExt); } catch {}
        const patchGroup = await createGrassPatch(grassExt, models);
        group.add(patchGroup);
      }
    }
  } catch (e) {
    console.warn('[3D][ground] failed to create grass patches from extension(s)', e);
  }

  return group;
}
