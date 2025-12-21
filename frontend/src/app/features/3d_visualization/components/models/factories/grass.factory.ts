import * as THREE from 'three';
import { ModelLoaderService } from '../model-loader.service';
import { createRoadBand } from '../road.model';

/**
 * Create a grass patch plane. This is intended to be called by ground.factory to
 * place extra grass beyond the provided layout ground area.
 * - width/length: size of the patch
 * - x/z: center position on XZ plane
 */
export type GrassExtension = { x?: number; y?: number; z?: number; width?: number; length?: number; height?: number; // new: number of centered roads to draw (0/1/2)
  roads?: number; roadCount?: number };

export async function createGrassPatch(ext: GrassExtension, models?: ModelLoaderService): Promise<THREE.Group> {
  // FIX 1: Declare all essential variables in the outer scope so they are visible everywhere.
  const width = typeof ext.width === 'number' ? ext.width : 100;
  const length = typeof ext.length === 'number' ? ext.length : 100;
  const x = typeof ext.x === 'number' ? ext.x : 0;
  const z = typeof ext.z === 'number' ? ext.z : 0;
  const topY = typeof ext.y === 'number' ? ext.y : 0.5;
  const extHeight = typeof ext.height === 'number' ? ext.height : 60;

  const group = new THREE.Group();

  // declare meshes and material references in outer scope
  let planeMesh: THREE.Mesh | undefined = undefined;
  let fallbackMesh: THREE.Mesh | undefined = undefined;
  let grassMaterial: THREE.MeshStandardMaterial | undefined;
  let surfaceY = Math.max(topY, 0.5);

  // Load textures
  const grassTexturePaths = {
    color: '/textures/Grass/Grass004_2K-JPG_Color.jpg',
    normal: '/textures/Grass/Grass004_2K-JPG_NormalGL.jpg',
    roughness: '/textures/Grass/Grass004_2K-JPG_Roughness.jpg'
  };

  // Match ground.factory repeat logic so grass texture tiles identically
  const textureRepeatFactor = 100;
  const grassMaterialProps = { roughness: 0.9, metalness: 0.0, color: 0x648B2F };

  const repeatX = width / textureRepeatFactor;
  const repeatZ = length / textureRepeatFactor;

  let colorTexture: THREE.Texture | undefined;
  let roughnessTexture: THREE.Texture | undefined;
  let normalTexture: THREE.Texture | undefined;

  try {
    if (models) {
      try { colorTexture = await models.getTexture(grassTexturePaths.color); } catch (e) { /* ignore */ }
      try { roughnessTexture = await models.getTexture(grassTexturePaths.roughness); } catch (e) { /* ignore */ }
      try { normalTexture = await models.getTexture(grassTexturePaths.normal); } catch (e) { /* ignore */ }
    }

    const texLoader = new THREE.TextureLoader();
    if (!colorTexture) { try { colorTexture = await texLoader.loadAsync(grassTexturePaths.color); } catch (e) { console.warn('[3D][grass] color loadAsync failed', e); } }
    if (!roughnessTexture) { try { roughnessTexture = await texLoader.loadAsync(grassTexturePaths.roughness); } catch (e) { console.warn('[3D][grass] roughness loadAsync failed', e); } }
    if (!normalTexture) { try { normalTexture = await texLoader.loadAsync(grassTexturePaths.normal); } catch (e) { console.warn('[3D][grass] normal loadAsync failed', e); } }

    const textures = [colorTexture, roughnessTexture, normalTexture];
    textures.forEach(tex => {
      if (!tex) return;
      try { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; } catch {}
      try { tex.repeat.set(repeatX, repeatZ); } catch {}
      // increase anisotropy and make sure mipmaps/filters preserve detail
      try { (tex as any).anisotropy = 32; } catch {}
      try { tex.minFilter = (THREE as any).LinearMipmapLinearFilter || THREE.LinearMipMapLinearFilter || tex.minFilter; } catch {}
      // FIX 2: Corrected the syntax error (extra curly brace)
      try { tex.magFilter = THREE.LinearFilter; } catch {}
      try { tex.generateMipmaps = true; } catch {}
      try { tex.needsUpdate = true; } catch {}
    });

    // Debug: report texture load status so we can inspect in browser console
    try {
      console.log('[3D][grass] texture load status', {
        colorTexture: !!colorTexture,
        colorImageSrc: colorTexture && (colorTexture as any).image ? ((colorTexture as any).image.src || (colorTexture as any).image.currentSrc || null) : null,
        roughnessTexture: !!roughnessTexture,
        roughnessImageSrc: roughnessTexture && (roughnessTexture as any).image ? ((roughnessTexture as any).image.src || (roughnessTexture as any).image.currentSrc || null) : null,
        normalTexture: !!normalTexture,
        normalImageSrc: normalTexture && (normalTexture as any).image ? ((normalTexture as any).image.src || (normalTexture as any).image.currentSrc || null) : null
      });
    } catch {}
    // Ensure encoding and anisotropy are set so color maps don't look washed/grey.
    try {
      if (colorTexture) {
        // REVERT COLOR FIX: Use the original logic, excluding LinearEncoding which caused issues.
        // We will try to rely on sRGBEncoding (deprecated but compatible) or SRGBColorSpace (new).
        try { (colorTexture as any).encoding = (THREE as any).SRGBColorSpace || (THREE as any).sRGBEncoding || undefined; } catch {}
        try { (colorTexture as any).anisotropy = 16; } catch {}
        colorTexture.needsUpdate = true;
      }
    } catch {}
    try {
      if (normalTexture) {
        // REVERT COLOR FIX: Use the original logic, excluding LinearEncoding which caused issues.
        try { (normalTexture as any).encoding = (THREE as any).LinearEncoding || undefined; } catch {}
        (normalTexture as any).needsUpdate = true; try { (normalTexture as any).anisotropy = 16; } catch {}
      }
      if (roughnessTexture) {
        // REVERT COLOR FIX: Use the original logic, excluding LinearEncoding which caused issues.
        try { (roughnessTexture as any).encoding = (THREE as any).LinearEncoding || undefined; } catch {}
        (roughnessTexture as any).needsUpdate = true; try { (roughnessTexture as any).anisotropy = 16; } catch {}
      }
    } catch {}
  } catch (e) {
    console.warn('[3D][grass] failed to load textures', e);
  }

  // FIX 1: The 'if' block below uses variables declared outside its scope (which is correct now)
  if (colorTexture || roughnessTexture || normalTexture) {
    grassMaterial = new THREE.MeshStandardMaterial({
      map: colorTexture,
      roughnessMap: roughnessTexture,
      normalMap: normalTexture,
      // slightly increase normal scale for more visible microbump
      normalScale: new THREE.Vector2(1.6, 1.6),
      // make glossier so texture details pop
      roughness: 0.6,
      metalness: grassMaterialProps.metalness,
      side: THREE.DoubleSide
    });
    // Ensure the material's base color is neutral so the texture color is shown exactly like ground
    try { (grassMaterial as any).color = new THREE.Color(0xffffff); } catch {}
    // Ensure the assigned map uses sRGB encoding and update material so it renders correctly
    try {
      if ((grassMaterial as any).map) {
        // REVERT COLOR FIX: Use the original logic, excluding LinearEncoding which caused issues.
        try { (grassMaterial as any).map.encoding = (THREE as any).SRGBColorSpace || (THREE as any).sRGBEncoding || undefined; } catch {}
        try { (grassMaterial as any).map.needsUpdate = true; } catch {}
        try { (grassMaterial as any).map.anisotropy = 32; } catch {}
      }
      try { (grassMaterial as any).needsUpdate = true; } catch {}
      // If the color map contains alpha (e.g., PNG), use alphaTest (cutout) to discard transparent pixels
      try {
        const map: any = (grassMaterial as any).map;
        let hasAlpha = false;
        if (map && map.image) {
          const src = String(map.image.currentSrc || map.image.src || '');
          if (src.toLowerCase().endsWith('.png')) hasAlpha = true;
        }
        if (hasAlpha) {
          // Use alphaTest for cutout transparency; keep depthWrite=true so shadows/occlusion remain correct
          (grassMaterial as any).alphaTest = 0.5;
          (grassMaterial as any).transparent = false; // keep as cutout, not blended
        } else {
          (grassMaterial as any).alphaTest = 0.0;
          (grassMaterial as any).transparent = false;
        }
      } catch (e) { /* ignore */ }
       // FIX 3: Reverted logging property back to .encoding for compatibility with the block above
       try { console.log('[3D][grass] grassMaterial.map.encoding applied', (grassMaterial as any).map && (grassMaterial as any).map.encoding); } catch {}
    } catch {}
  } else {
    // Fallback material if no textures load
    grassMaterial = new THREE.MeshStandardMaterial({
      color: grassMaterialProps.color,
      roughness: grassMaterialProps.roughness,
      metalness: grassMaterialProps.metalness,
      side: THREE.DoubleSide
    });
  }

  // Use a second try-catch block for geometry and mesh creation,
  // ensuring mesh variables are set within a scope that can be returned.
  try {
    // Ensure the grass plane can receive shadows correctly: make the material opaque and write depth.
    // We keep polygonOffset on the plane to avoid z-fighting with the underlying box but enable depthWrite
    // so shadows are rendered onto the grass surface.
    try {
      (grassMaterial as any).depthWrite = true;
      (grassMaterial as any).transparent = false;
      (grassMaterial as any).alphaTest = 0.0;
    } catch {}
    (grassMaterial as any).needsUpdate = true;

    const segX = Math.min(200, Math.max(16, Math.floor(width / 50)));
    const segZ = Math.min(200, Math.max(16, Math.floor(length / 50)));
    const planeGeo = new THREE.PlaneGeometry(width, length, segX, segZ);
    planeGeo.rotateX(-Math.PI / 2);

    planeMesh = new THREE.Mesh(planeGeo, grassMaterial);
    // Allow the grass plane to receive shadows cast by other objects (e.g., trees, buildings)
    planeMesh.receiveShadow = true;
    planeMesh.castShadow = false;
    // Use default render ordering (do not force renderOrder) so the depth buffer determines occlusion
    // (previously set to 951 which could cause the grass plane to render after roads and create visual glitches)

    // position the patch slightly above the surface to avoid z-fighting
    // Position the grass plane slightly above the ground top surface to avoid exact coplanar z-fighting
    const offset = 0.002; // 2 mm above the ground top
    planeMesh.position.set(x, surfaceY + offset, z);

    // Avoid using polygonOffset which can artificially bias depth and cause the grass plane to render over nearby geometry.
    // Rely on the small positional offset instead.
    try {
      (planeMesh.material as any).polygonOffset = false;
    } catch {}
    (planeMesh as any).userData = { kind: 'grass' };

    // Underlying box to give volume similar to ground factory
    // Use the same material as the grass texture to avoid green line appearance
    // If grassMaterial exists clone it; otherwise fall back to a solid fallback material.
    const groundMat = grassMaterial ? (grassMaterial.clone() as THREE.MeshStandardMaterial) : new THREE.MeshStandardMaterial({ color: 0x648B2F, roughness: 0.9, metalness: 0 });
    // Force the cloned or fallback material to be fully opaque and write into the depth buffer.
    // This prevents any accidental transparency coming from cloned properties (maps, alpha, etc.).
    try {
      groundMat.depthWrite = true;       // write to depth buffer
      groundMat.depthTest = true;        // test against depth buffer
      // Preserve alphaTest from cloned grassMaterial when present (for PNG cutouts)
      try { if ((groundMat as any).alphaTest === undefined) (groundMat as any).alphaTest = 0.0; } catch {}
      // If cloned material had alphaTest > 0, keep it as cutout behavior; otherwise ensure opaque
      try {
        const aTest = (groundMat as any).alphaTest || 0.0;
        if (aTest > 0) {
          groundMat.transparent = false; // cutout
        } else {
          groundMat.transparent = false;
          groundMat.opacity = 1.0; // fully opaque
        }
      } catch {}
       (groundMat as any).premultipliedAlpha = false; // defensive
       // Render both sides to avoid missing faces due to winding when clustered geometry
       groundMat.side = THREE.DoubleSide;
       groundMat.needsUpdate = true;
    } catch {}
    const box = new THREE.Mesh(new THREE.BoxGeometry(width, extHeight, length), groundMat);
    box.position.set(x, surfaceY - extHeight / 2, z);
    box.receiveShadow = true;
    box.castShadow = true;
    // Use default render order to let depth buffer decide occlusion

    group.add(box);
    group.add(planeMesh);
    // Add a thin overlay plane that uses ShadowMaterial to render shadows on top of the grass texture.
    try {
      const shadowMat = new (THREE as any).ShadowMaterial({ opacity: 0.65 });
      // Use a fresh geometry so polygonOffset or other flags won't interfere
      const shadowGeo = new THREE.PlaneGeometry(width, length, Math.max(1, segX), Math.max(1, segZ));
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.receiveShadow = true;
      shadowPlane.castShadow = false;
      // Avoid forcing renderOrder; set a very small epsilon so shadow plane sits just above the grass plane
      shadowPlane.position.set(x, surfaceY + offset + 0.0001, z);
       group.add(shadowPlane);
     } catch (e) { /* ShadowMaterial may not be available in some builds; ignore if fails */ }

    try {
      const mat = planeMesh.material as any;
      console.log('[3D][grass] plane material map present?', !!mat.map);
      // FIX 3: Reverted logging property back to .encoding for compatibility with the block above
      if (mat.map) console.log('[3D][grass] plane material.map.encoding, image.src', (mat.map.encoding || null), (mat.map.image && (mat.map.image.src || mat.map.image.currentSrc)));
    } catch {}
    try { console.log('[3D][grass] grass patch added to group', { x, z, width, length }); } catch {}
  } catch (e) {
    console.warn('[3D][grass] failed to create grass plane mesh or materials', e);
    // fallback: add a simple flat mesh so function still returns a populated group
    const fallbackGeo = new THREE.PlaneGeometry(width, length, 4, 4);
    fallbackGeo.rotateX(-Math.PI / 2);
    const fallbackMat = new THREE.MeshStandardMaterial({ color: 0x648B2F, roughness: 0.9, metalness: 0 });
    fallbackMesh = new THREE.Mesh(fallbackGeo, fallbackMat);
    fallbackMesh.position.set(x, Math.max(topY, 0.5) + 0.05, z);
    group.add(fallbackMesh);
  }

  // Roads: optionally create 1 or 2 road strips centered within the grass patch.
  try {
    const roads = typeof ext.roads === 'number' ? ext.roads : (typeof ext.roadCount === 'number' ? ext.roadCount : 0);
    if (roads && roads > 0) {
      const roadsGroup = new THREE.Group();
      (roadsGroup as any).userData = { kind: 'roads' };

      const spanX = Math.max(width, 1);
      const MIN_BAND = 100;
      const DEFAULT_BAND = 200;

      const topYRefGlobal = () => planeMesh?.position.y ?? fallbackMesh?.position.y ?? (surfaceY + 0.5);

      const createSingleRoadAt = (centerZ: number) => {
        const top = topYRefGlobal();
        const band = createRoadBand({ centerX: x, centerZ, spanX: spanX, topY: top, addTrees: true, treeSpacing: Math.max(8, Math.floor(spanX / 12)) });
        roadsGroup.add(band);
      };

      if (roads === 1) {
        createSingleRoadAt(z);
      } else {
        let spacingZ = Math.max(12, Math.floor(length * 0.18));
        spacingZ = Math.min(spacingZ, Math.floor(length * 0.4));
        let thicknessZ = Math.max(MIN_BAND, Math.floor((length - spacingZ) / 2));
        thicknessZ = Math.min(thicknessZ, DEFAULT_BAND);
        if (2 * thicknessZ + spacingZ > length) thicknessZ = Math.max(MIN_BAND, Math.floor((length - spacingZ) / 2));
        const delta = spacingZ / 2 + thicknessZ / 2;
        createSingleRoadAt(z - delta);
        createSingleRoadAt(z + delta);
      }

      group.add(roadsGroup);

      // Diagnostics: check proximity and nudge bands if necessary
      try {
        if (!planeMesh) {
          console.warn('[3D][diag] planeMesh is undefined - skipping diagnostics');
        } else {
          const planeBox = new THREE.Box3().setFromObject(planeMesh as THREE.Object3D);
          for (const band of (roadsGroup.children || [])) {
            try {
              const bandBox = new THREE.Box3().setFromObject(band as THREE.Object3D);
              const yGap = bandBox.min.y - planeBox.max.y;
              if (yGap < 0.005) {
                const desiredClearance = 0.01;
                const delta = (planeBox.max.y + desiredClearance) - bandBox.min.y;
                if (delta > 0) {
                  band.position.y += delta;
                  band.updateMatrixWorld(true);
                  console.log('[3D][diag] nudged road band upward by', delta, 'm to avoid z-fighting');
                }
              }
            } catch (bandErr) { /* ignore per-band errors */ }
          }
        }
      } catch (diagErr) { console.warn('[3D][diag] failed to run grass/roads diagnostics', diagErr); }
    }
  } catch (routesErr) {
    console.warn('[3D][grass] failed to add roads to grass patch', routesErr);
  }

  return group;
}
