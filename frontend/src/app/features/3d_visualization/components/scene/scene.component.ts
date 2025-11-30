import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  Inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ThreeDataService, PortLayout, PortLayoutMeta } from '../../3d-data.service';
import { FormsModule } from '@angular/forms';
import { ModelLoaderService } from '../models/model-loader.service';
import { createDock } from '../models/dock.model';
import { createContainerYard } from '../models/container-yard.model';
import { createWarehouse } from '../models/warehouse.model';
import { createCrane } from '../models/crane.model';
import { createTruck } from '../models/truck.model';
import { LightingService } from '../lights/lighting.service';
import { CameraControlService } from '../camera-control/camera-control.service';
import {TranslationService} from '../../../../services/translation/translation.service';
import { AuthService } from '../../../../services/auth/auth.service';
import { firstValueFrom } from 'rxjs';
import { createVessel } from '../models/vessel.model';
import { createMobileCrane } from '../models/mobile-crane.model';


/**
 * Component that sets up a Three.js scene to visualize port layouts in 3D.
 * It includes a canvas for rendering, a camera, lighting, and user interaction
 * for selecting different layouts and hovering over labels.
 */
@Component({
  selector: 'app-scene',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './scene.component.html',
  styleUrls: ['./scene.component.css']
})

/**
 * SceneComponent class that manages the Three.js scene for port layout visualization.
 * It handles initialization, layout loading, rendering, and user interactions.
 */
export class SceneComponent implements OnInit, OnDestroy {

  /**
   * Reference to the canvas element where Three.js will render the scene.
   */
  @ViewChild('canvas', {static: true}) canvasRef!: ElementRef<HTMLCanvasElement>;

  /**
   * Three.js renderer for rendering the scene.
   * @private
   */
  private renderer!: THREE.WebGLRenderer;

  /**
   * Three.js perspective camera for viewing the scene.
   * @private
   */
  private camera!: THREE.PerspectiveCamera;

  /**
   * Three.js scene containing all 3D objects.
   * @private
   */
  private scene!: THREE.Scene;

  /**
   * ID of the requestAnimationFrame loop for rendering.
   * @private
   */
  private animationId: number | null = null;

  /**
   * Root group containing all layout objects.
   * @private
   */
  private rootGroup = new THREE.Group();

  /**
   * Array of water materials for animating normal map offset (waves).
   * @private
   */
  private waterMaterials: THREE.MeshStandardMaterial[] = [];

  /**
   * Raycaster for detecting mouse interactions with labels.
   * @private
   */
  private raycaster = new THREE.Raycaster();

  /**
   * Normalized mouse coordinates for raycasting.
   * @private
   */
  private mouse = new THREE.Vector2();

  /**
   * Currently hovered label sprite.
   * @private
   */
  private hoveredLabel: THREE.Sprite | null = null;
  /**
   * Currently visible label (only shown after a click). We ensure only one label
   * is visible at a time — clicking an object will show its label, clicking
   * elsewhere hides it.
   */
  private visibleLabel: THREE.Sprite | null = null;
  /** Currently focused top-level object (when a label is visible) */
  private focusedObject: THREE.Object3D | null = null;

  /**
   * OrbitControls for camera interaction.
   * @private
   */
  private controls: OrbitControls | null = null;

  /**
   * Cached global overview state (camera position/target/minDistance) to enable a reliable reset.
   * @private
   */
  private overviewState: { position: THREE.Vector3; target: THREE.Vector3; minDistance: number } | null = null;

  /**
   * Flag to track if user is currently dragging with controls.
   * @private
   */
  private controlsDragging = false;

  /**
   * List of available port layout metadata for selection.
   */
  availableLayouts: PortLayoutMeta[] = [];

  /**
   * Currently selected port layout metadata.
   */
  selectedLayout: PortLayoutMeta | null = null;

  /**
   * Constructor that injects necessary services and initializes the component.
   * @param zone - NgZone for running rendering outside Angular's zone.
   * @param data - ThreeDataService for fetching layout data.
   * @param platformId - Platform ID for checking if running in browser.
   * @param cdr - ChangeDetectorRef for triggering change detection.
   * @param models - ModelLoaderService for loading 3D models.
   * @param lighting - LightingService for adding lights to the scene.
   * @param cameraControl - CameraControlService for managing camera behavior.
   */
  constructor(
    private zone: NgZone,
    private data: ThreeDataService,
    @Inject(PLATFORM_ID) platformId: Object,
    private cdr: ChangeDetectorRef,
    private models: ModelLoaderService,
    private lighting: LightingService,
    private cameraControl: CameraControlService
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  // inject auth via signal inside class (avoid changing constructor signature)
  private auth = inject(AuthService);

  /**
   * Flag indicating if the code is running in a browser environment.
   * @private
   */
  private isBrowser: boolean;

  /**
   * Translation service for internationalization.
   * @private
   */
  private tService = inject(TranslationService);
  t = this.tService;

  /**
   * Initialize renderer, scene, camera and subscribe to layout metadata.
   * When the list of layouts arrives, automatically load the first layout.
   */
  ngOnInit(): void {
    if (!this.isBrowser) return;

    const canvas = this.canvasRef.nativeElement;

    this.renderer = this.createRenderer(canvas);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    // Configure shadows on the renderer
    this.lighting.configureRenderer(this.renderer);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x81979E);

    this.camera = this.cameraControl.createCamera(canvas);

    // Initialize OrbitControls for camera interaction
    const initialFit = this.cameraControl.fitToObjects(this.camera, []);
    this.controls = this.cameraControl.createOrbitControls(
      this.camera,
      this.renderer.domElement,
      {
        target: initialFit?.center || new THREE.Vector3(),
        minDistance: initialFit?.minDistance || 200
      }
    );

    // Track dragging state to pause label hover during interaction
    this.controls.addEventListener('start', () => (this.controlsDragging = true));
    this.controls.addEventListener('end', () => (this.controlsDragging = false));

    this.lighting.addDefaultLights(this.scene);

    this.scene.add(this.rootGroup);

    this.data.listLayouts().subscribe({
      next: metas => {
        this.availableLayouts = metas;
        // Do not auto-select or auto-load; wait for user selection
        this.selectedLayout = null;
        this.cdr.markForCheck();
      },
      error: _ => {
        const fallback: PortLayoutMeta = {fileName: 'port_layout_1', displayName: 'port_layout_1'};
        this.availableLayouts = [fallback];
        // Do not auto-select on failure either; still let user choose
        this.selectedLayout = null;
        this.cdr.markForCheck();
      }
    });

    this.startLoop();
    window.addEventListener('resize', this.handleResize);

    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('click', this.onCanvasClick);
  }

  /**
   * Clean up listeners and GPU resources (renderer) when the component is destroyed.
   */
  ngOnDestroy(): void {
    if (!this.isBrowser) return;

    window.removeEventListener('resize', this.handleResize);
    this.canvasRef?.nativeElement?.removeEventListener('mousemove', this.onMouseMove);
    this.canvasRef?.nativeElement?.removeEventListener('click', this.onCanvasClick);
    if (this.animationId) cancelAnimationFrame(this.animationId);
    this.renderer.dispose();

    // Dispose orbit controls
    try { this.controls?.dispose(); } catch {}
  }

  /**
   * Trigger a layout reload when the selected layout changes in the UI.
   */
  onLayoutChange(meta: PortLayoutMeta | null) {
    this.selectedLayout = meta;
    if (meta) this.loadSelectedLayout();
  }

  /**
   * Reset camera to global overview showing all objects in the scene.
   */
  resetToGlobalView(): void {
    if (!this.controls) return;

    // Prefer stored overview state, if available
    if (this.overviewState) {
      const cfg = this.cameraControl.getConfig();

      // Restore position and target
      this.camera.position.copy(this.overviewState.position);
      this.controls.target.copy(this.overviewState.target);

      // Restore distances and speeds to defaults/global
      this.controls.minDistance = this.overviewState.minDistance;
      this.controls.maxDistance = cfg.orbitControls.maxDistance;
      this.controls.rotateSpeed = cfg.orbitControls.rotateSpeed;
      this.controls.zoomSpeed = cfg.orbitControls.zoomSpeed;

      // Ensure orientation is consistent and apply
      this.camera.lookAt(this.controls.target);
      this.controls.update();
      this.clearVisibleLabel();
      return;
    }

    // Fallback: compute from current scene if overviewState is not set yet
    const allObjects: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      const kind = (o as any).userData?.kind;
      if (kind && kind !== 'ground' && kind !== 'water' && kind !== 'label') {
        allObjects.push(o);
      }
    });

    if (allObjects.length === 0) return;

    const fitResult = this.cameraControl.fitToObjects(this.camera, allObjects);
    if (fitResult) {
      const cfg = this.cameraControl.getConfig();
      this.controls.target.copy(fitResult.center);
      this.controls.minDistance = fitResult.minDistance;
      this.controls.maxDistance = cfg.orbitControls.maxDistance;
      this.controls.rotateSpeed = cfg.orbitControls.rotateSpeed;
      this.controls.zoomSpeed = cfg.orbitControls.zoomSpeed;
      this.controls.update();

      // Save snapshot now that we have one
      this.overviewState = {
        position: this.camera.position.clone(),
        target: fitResult.center.clone(),
        minDistance: fitResult.minDistance
      };
    }
  }

  /**
   * Request the full layout JSON for the currently selected layout and render it.
   */
  private loadSelectedLayout() {
    if (!this.selectedLayout) return;
    // Fetch static layout first
    this.data.getLayout(this.selectedLayout.fileName).subscribe(async layout => {
      console.log('[3D] Static layout loaded:', {
        cranes: layout.cranes?.length || 0,
        trucks: layout.trucks?.length || 0,
        vessels: layout.vessels?.length || 0
      });

      // Guests and other users can always see the static layout (docks/yards/warehouses).
      // If the current user is authorized to see resource layouts, fetch resources and merge them into the layout
      const role = this.auth.role;
      console.log('[3D] Current user role:', role);

      // Guests should also have access to the full layout resources per request
      if (role === 'LogisticsOperator' || role === 'PortAuthority' || role === 'Guest' || role === 'Admin') {
        console.log('[3D] Role authorized, fetching resources...');
        try {
          const res = await firstValueFrom(this.data.getLayoutResources(this.selectedLayout!.fileName));
          console.log('[3D] resources response:', res);

          if (res && res.cranes && Array.isArray(res.cranes)) {
            console.log('[3D] Merging', res.cranes.length, 'cranes from resources');
            layout.cranes = (layout.cranes || []).concat(res.cranes);
          } else {
            console.warn('[3D] No cranes in resources response');
          }

          if (res && res.trucks && Array.isArray(res.trucks)) {
            console.log('[3D] Merging', res.trucks.length, 'trucks from resources');
            layout.trucks = (layout.trucks || []).concat(res.trucks);
          } else {
            console.warn('[3D] No trucks in resources response');
          }

          // Merge vessels from resources so renderLayout can instantiate them
          if (res && res.vessels && Array.isArray(res.vessels)) {
            console.log('[3D] Merging', res.vessels.length, 'vessels from resources');
            layout.vessels = (layout.vessels || []).concat(res.vessels);
          } else {
            console.warn('[3D] No vessels in resources response');
          }

          console.log('[3D] Layout after merging resources:', {
            cranes: layout.cranes?.length || 0,
            trucks: layout.trucks?.length || 0,
            vessels: layout.vessels?.length || 0
          });
        } catch (err) {
          console.error('[3D] ERROR fetching layout resources:', err);
          console.warn('[3D] failed to fetch layout resources', this.selectedLayout?.fileName, err);
        }
      } else {
        console.warn('[3D] Role not authorized to fetch resources:', role);
      }

      // Render using the (possibly merged) layout object
      this.renderLayout(layout);
    });
  }

  /**
   * Clear previous objects and build the scene for the provided layout JSON.
   * Steps:
   * - Create a ground plane sized relative to the layout dimensions.
   * - Load docks first and compute a single water plane covering the docks area.
   * - Load yards and warehouses.
   * - Frame the camera to include all objects.
   */
  private async renderLayout(layout: PortLayout) {
    this.rootGroup.clear();
    this.waterMaterials = []; // clear water materials for new layout

    // Log layout contents for debugging purposes
    console.log('[3D DEBUG] Layout received:', {
      cranes: layout.cranes?.length || 0,
      trucks: layout.trucks?.length || 0,
      vessels: layout.vessels?.length || 0,
      yards: layout.yards?.length || 0,
      warehouses: layout.warehouses?.length || 0
    });

    // ===================================================================
    // GROUND CONFIGURATION PARAMETERS
    // ===================================================================

    const gw = (layout.dimensions.width || 1000) * 1.8;
    const gl = (layout.dimensions.length || 1000) * 1.8;

    // 1. GROUND THICKNESS (in 3D units)
    const groundThickness = 60;

    // 2. UNIFIED GROUND SHAPE - Single polygon with dock extensions
    const groundShapePoints = [
      // two parallel strips for docks
      [-gw/2, -gl/2],                // start at bottom-left of main area
      [-gw/2 - 1600, -gl/2],         // extend first strip (1600 units for 2 vessels) - DOCK 1
      [-gw/2 - 1600, -gl/2 - 200],   // lower the first strip (200 units width)
      [-gw/2, -gl/2 - 200],          // back to main area
      [-gw/2, -gl/2 - 700],          // gap between strips (500 units)
      [-gw/2 - 1600, -gl/2 - 700],   // extend second strip (1600 units for 2 vessels) - DOCK 2
      [-gw/2 - 1600, -gl/2 - 900],   // lower the second strip (200 units width)
      [-gw/2, -gl/2 - 900],          // back to main area
      [gw/2, -gl/2 - 900],           // move to right edge
      [gw/2, gl/2],                  // top-right corner
      [-gw/2, gl/2],                 // top-left corner
      [-gw/2, -gl/2]                 // close polygon
    ];


    // 3. GROUND TEXTURE PATHS
    const groundTexturePaths = {
      // Use absolute paths into the `public/textures` folder so the dev server serves them reliably
      color: '/textures/Floor/Ground021_2K-JPG_Color.jpg',
      roughness: '/textures/Floor/Ground021_2K-JPG_Roughness.jpg',
      normal: '/textures/Floor/Ground021_2K-JPG_NormalGL.jpg'
    };

    // 4. TEXTURE REPEAT FACTOR (bigger -> more repeats)
    const textureRepeatFactor = 100;

    // 5. MATERIAL PROPERTIES
    const groundMaterialProps = {
      roughness: 0.9,
      metalness: 0.0,
      color: 0x888888
    };

    // APPLICATION - CREATE CUSTOM SHAPED GROUND
    let groundMaterial: THREE.MeshStandardMaterial;
    // expose textures and repeat factors to the outer scope so UV computation and overlay can use them
    let colorTexture: THREE.Texture | undefined;
    let roughnessTexture: THREE.Texture | undefined;
    let normalTexture: THREE.Texture | undefined;
    const repeatX = gw / textureRepeatFactor;
    const repeatZ = gl / textureRepeatFactor;

    try {
      // Load ground textures from public/textures via ModelLoaderService (async) when available
      if (this.models) {
        try { colorTexture = await this.models.getTexture(groundTexturePaths.color); } catch (e) { /* ignore */ }
        try { roughnessTexture = await this.models.getTexture(groundTexturePaths.roughness); } catch (e) { /* ignore */ }
        try { normalTexture = await this.models.getTexture(groundTexturePaths.normal); } catch (e) { /* ignore */ }
      }

      // Final synchronous fallback via THREE.TextureLoader (browser)
      const texLoader = new THREE.TextureLoader();
      if (!colorTexture) {
        try { colorTexture = texLoader.load(groundTexturePaths.color); } catch {}
      }
      if (!roughnessTexture) {
        try { roughnessTexture = texLoader.load(groundTexturePaths.roughness); } catch {}
      }
      if (!normalTexture) {
        try { normalTexture = texLoader.load(groundTexturePaths.normal); } catch {}
      }

      // Configure wrapping and repeat
      const textures = [colorTexture, roughnessTexture, normalTexture];
      textures.forEach(tex => {
        if (!tex) return;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatZ);
        tex.needsUpdate = true;
      });

      groundMaterial = new THREE.MeshStandardMaterial({
        map: colorTexture,
        roughnessMap: roughnessTexture,
        normalMap: normalTexture,
        normalScale: new THREE.Vector2(1, 1),
        roughness: groundMaterialProps.roughness,
        metalness: groundMaterialProps.metalness,
        side: THREE.DoubleSide // Ensure the material is visible from both sides
      });
      console.log('Ground texture loaded successfully');
    } catch (e) {
      console.warn('Failed to load ground texture, using solid color:', e);
      groundMaterial = new THREE.MeshStandardMaterial({
        color: groundMaterialProps.color,
        roughness: groundMaterialProps.roughness,
        metalness: groundMaterialProps.metalness,
        side: THREE.DoubleSide
      });
    }

    // Create unified ground shape with dock extensions
    const groundShape = new THREE.Shape();
    groundShape.moveTo(groundShapePoints[0][0], groundShapePoints[0][1]);
    for (let i = 1; i < groundShapePoints.length; i++) {
      groundShape.lineTo(groundShapePoints[i][0], groundShapePoints[i][1]);
    }


    const extrudeSettings = {
      depth: groundThickness,
      bevelEnabled: false
    };

    const groundGeometry = new THREE.ExtrudeGeometry(groundShape, extrudeSettings);

    // Compute UVs so the texture maps correctly across the top surface.
    // Use the geometry's XY bounding box (before rotating to XZ) to generate
    // planar UVs and apply the same repeat factors used for the texture.
    try {
      groundGeometry.computeBoundingBox();
      const bb = groundGeometry.boundingBox!;
      const sizeX = (bb.max.x - bb.min.x) || 1;
      const sizeY = (bb.max.y - bb.min.y) || 1;
      const posAttr = groundGeometry.attributes['position'] as THREE.BufferAttribute;
      const uvArray = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        // Map XY -> UV and scale by repeat factors so the texture tiles
        const u = ((x - bb.min.x) / sizeX) * repeatX;
        const v = ((y - bb.min.y) / sizeY) * repeatZ;
        uvArray[2 * i] = u;
        uvArray[2 * i + 1] = v;
      }
      groundGeometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
    } catch (uvErr) {
      console.warn('[3D] failed to compute UVs for ground geometry', uvErr);
    }

    // Rotate geometry to lie on the horizontal XZ plane
    groundGeometry.rotateX(-Math.PI / 2);

    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.position.set(0, -groundThickness, 0); // Position so top sits at Y=0
    ground.receiveShadow = true;
    ground.castShadow = true;
    (ground as any).userData.kind = 'ground';
    this.rootGroup.add(ground);

    // Add a textured top-plane overlay slightly above the extruded ground top
    // This ensures the floor texture is visible even if the extrude geometry
    // UVs or material behave unexpectedly across complex shapes.
    try {
      if (colorTexture) {
        // Make sure repeats are set on the texture used by the plane
        colorTexture.wrapS = colorTexture.wrapT = THREE.RepeatWrapping;
        colorTexture.repeat.set(repeatX, repeatZ);
        colorTexture.needsUpdate = true;

        // Create a top-plane overlay without displacement — only map/normal/roughness
        // Use moderate subdivisions primarily for vertex density but avoid heavy displacement costs
        const segX = Math.min(120, Math.max(16, Math.floor(gw / 50)));
        const segZ = Math.min(120, Math.max(16, Math.floor(gl / 50)));

        const planeGeo = new THREE.PlaneGeometry(gw, gl, segX, segZ);
        planeGeo.rotateX(-Math.PI / 2);

        const topMat = new THREE.MeshStandardMaterial({
          map: colorTexture,
          normalMap: normalTexture || undefined,
          roughnessMap: roughnessTexture || undefined,
          roughness: groundMaterialProps.roughness,
          metalness: groundMaterialProps.metalness,
          side: THREE.DoubleSide,
          depthWrite: false
        });

        // Create overlay mesh and place just above the extruded ground top to avoid z-fighting
        const planeMesh = new THREE.Mesh(planeGeo, topMat);
        planeMesh.position.set(0, 0.5, 0);
        planeMesh.receiveShadow = false;
        planeMesh.castShadow = false;
        planeMesh.renderOrder = 950;
        this.rootGroup.add(planeMesh);
      }
    } catch (e) {
      // non-fatal if overlay fails
      console.warn('[3D] failed to add top-plane overlay for ground texture', e);
    }

    console.log('Ground mesh added to scene with custom shape');


    // ===================================================================
    // INFINITE OCEAN WATER PLANE (surrounding the port in the void)
    // ===================================================================
    try {
      const oceanTexturePaths = {
        color: '/textures/Water/Ice004_2K-JPG_Color.jpg',
        normal: '/textures/Water/Ice004_2K-JPG_NormalGL.jpg',
        roughness: '/textures/Water/Ice004_2K-JPG_Roughness.jpg',
        displacement: '/textures/Water/Ice004_2K-JPG_Displacement.jpg'
      };

      const texLoader = new THREE.TextureLoader();
      let oceanColorTex: THREE.Texture | undefined;
      let oceanNormalTex: THREE.Texture | undefined;
      let oceanRoughnessTex: THREE.Texture | undefined;
      let oceanDispTex: THREE.Texture | undefined;

      // Load ocean textures
      try {
        if (this.models) {
          try { oceanColorTex = await this.models.getTexture(oceanTexturePaths.color); } catch (e) { /* ignore */ }
          try { oceanNormalTex = await this.models.getTexture(oceanTexturePaths.normal); } catch (e) { /* ignore */ }
          try { oceanRoughnessTex = await this.models.getTexture(oceanTexturePaths.roughness); } catch (e) { /* ignore */ }
          try { oceanDispTex = await this.models.getTexture(oceanTexturePaths.displacement); } catch (e) { /* ignore */ }
        }

        // Fallback to direct loading
        if (!oceanColorTex) { try { oceanColorTex = texLoader.load(oceanTexturePaths.color); } catch {} }
        if (!oceanNormalTex) { try { oceanNormalTex = texLoader.load(oceanTexturePaths.normal); } catch {} }
        if (!oceanRoughnessTex) { try { oceanRoughnessTex = texLoader.load(oceanTexturePaths.roughness); } catch {} }
        if (!oceanDispTex) { try { oceanDispTex = texLoader.load(oceanTexturePaths.displacement); } catch {} }

        // Configure ocean texture tiling (larger repeat for vast ocean)
        const oceanRepeat = new THREE.Vector2(50, 50);
        [oceanColorTex, oceanNormalTex, oceanRoughnessTex, oceanDispTex].forEach(t => {
          if (!t) return;
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.copy(oceanRepeat);
          t.needsUpdate = true;
        });

        console.log('[3D] Ocean textures loaded successfully');
      } catch (e) {
        console.warn('[3D] Failed to load ocean textures:', e);
      }

      // Create massive ocean plane surrounding the port
      // SAFETY LIMITS: Cap ocean size and subdivisions to prevent crashes
      const MAX_OCEAN_SIZE = 50000; // max 50k units
      const MAX_OCEAN_SUBDIVISIONS = 50; // max 50x50 segments (2500 faces)

      let oceanSize = Math.max(gw, gl) * 10; // 10x the layout size for infinite feel
      oceanSize = Math.min(oceanSize, MAX_OCEAN_SIZE); // cap to prevent extreme sizes

      // Reduce subdivisions if size is very large to maintain performance
      const subdivisions = oceanSize > 20000 ? 30 : MAX_OCEAN_SUBDIVISIONS;

      console.log(`[3D] Creating ocean plane: ${oceanSize.toFixed(0)} units, ${subdivisions}x${subdivisions} segments`);

      const oceanGeometry = new THREE.PlaneGeometry(oceanSize, oceanSize, subdivisions, subdivisions);

      const oceanMaterial = new THREE.MeshStandardMaterial({
        map: oceanColorTex,
        normalMap: oceanNormalTex,
        roughnessMap: oceanRoughnessTex,
        displacementMap: oceanDispTex,
        displacementScale: 0.0, // flat ocean (only visual waves via normal)
        color: 0x1e5a8a, // deep ocean blue tint
        opacity: 0.9,
        transparent: true,
        metalness: 0.3,
        roughness: 0.1, // very smooth/reflective ocean
        side: THREE.DoubleSide,
        normalScale: new THREE.Vector2(0.8, 0.8), // stronger wave normals for ocean
        depthWrite: false
      });

      const oceanMesh = new THREE.Mesh(oceanGeometry, oceanMaterial);
      oceanMesh.rotation.x = -Math.PI / 2; // lay flat on XZ plane
      oceanMesh.position.set(0, -50, 0); // LOWERED: below ground level (was -5, now -20)
      oceanMesh.receiveShadow = true;
      oceanMesh.renderOrder = 900; // render before ground
      (oceanMesh as any).userData = { kind: 'ocean' };
      this.rootGroup.add(oceanMesh);

      // Store ocean material for animation (safety limit)
      if (this.waterMaterials.length < 50) {
        this.waterMaterials.push(oceanMaterial);
      }

      console.log('[3D] ✓ Infinite ocean plane added around port');
    } catch (e) {
      console.warn('[3D] failed to create infinite ocean', e);
    }

    const all: THREE.Object3D[] = [];

    // ===================================================================
    // DOCK CREATION
    // ===================================================================
    // Prefer docks provided by the loaded layout (HTTP resources). Instantiate
    // each dock using the GLB-based factory `createDock`.

    if (layout.docks && layout.docks.length > 0) {
      for (const d of layout.docks) {
        try {
          const dockObj = await createDock(d as any, this.models);
          this.rootGroup.add(dockObj);
          all.push(dockObj);
          console.log('[3D] ✓ Dock created from layout:', (d as any).id || (d as any).name || 'unknown');
        } catch (e) {
          console.warn('[3D] ✗ failed to create dock from layout', (d as any).id, e);
        }
      }
    } else {
      // No procedural fallback: this scene expects docks to come from layout resources.
      console.warn('[3D] No layout.docks found — no docks will be created.');
    }

    // Add cranes defined in the layout (placed near docks / yards)
    console.log('[3D] Starting to load cranes, count:', layout.cranes?.length || 0);
    for (const c of layout.cranes || []) {
      try {
        console.log('[3D] Loading crane:', c.id, 'at', c.x, c.y, c.z);
        // If a specific model is provided and matches Mobile Crane, use that factory
        let obj: THREE.Object3D;
        const modelName = (c as any).model;
        if (modelName && typeof modelName === 'string' && modelName.toLowerCase().includes('mobile')) {
          obj = await this.createMobileCraneObj(c);
        } else {
          obj = await this.createHarborCraneObj(c);
        }
        this.rootGroup.add(obj);
        all.push(obj);
        console.log('[3D] ✓ Crane loaded successfully:', c.id);
      } catch (e) {
        console.warn('[3D] ✗ failed to load crane model for', c.id, e);
      }
    }
    console.log('[3D] Finished loading cranes. Total objects in all:', all.length);

    // Add trucks defined in the layout
    console.log('[3D] Starting to load trucks, count:', layout.trucks?.length || 0);
    for (const t of layout.trucks || []) {
      try {
        console.log('[3D] Loading truck:', t.id, 'at', t.x, t.y, t.z);
        const obj = await createTruck(t, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
        console.log('[3D] ✓ Truck loaded successfully:', t.id);
      } catch (e) {
        console.warn('[3D] ✗ failed to load truck model for', t.id, e);
      }
    }
    console.log('[3D] Finished loading trucks. Total objects in all:', all.length);

    // Add vessels defined in the layout
    for (const v of layout.vessels || []) {
      try {
        const obj = await createVessel(v, this.models);
        this.rootGroup.add(obj);
        all.push(obj);
      } catch (e) {
        console.warn('[3D] failed to load vessel model for', v.id, e);
      }
    }

    for (const y of layout.yards || []) {
      const obj = await createContainerYard(y, this.models);
      (obj as any).userData.kind = 'containerYard';
      (obj as any).userData.name = y.id;
      this.rootGroup.add(obj);
      all.push(obj);
    }

    for (const w of layout.warehouses || []) {
      const obj = await createWarehouse(w, this.models);
      (obj as any).userData.kind = 'warehouse';
      (obj as any).userData.name = w.id;
      this.rootGroup.add(obj);
      all.push(obj);
    }

    const fitResult = this.fitCamera(all);
    if (fitResult && this.controls) {
      this.controls.target.copy(fitResult.center);
      this.controls.minDistance = fitResult.minDistance;
      this.controls.update();

      // Save an overview snapshot to use when resetting the view later
      this.overviewState = {
        position: this.camera.position.clone(),
        target: fitResult.center.clone(),
        minDistance: fitResult.minDistance
      };
    }

    // Note: resources are fetched and merged before calling renderLayout in `loadSelectedLayout`.
    // Do not load resources here to avoid double-fetching and ensure authorization check happens once.

    // Expose minimal stats for e2e tests (safe in browser only)
    try {
      const w = (window as any);
      const stats = {objectCount: this.rootGroup.children.length} as any;
      let groundCount = 0, waterCount = 0;
      this.rootGroup.traverse(o => {
        const k = (o as any).userData?.kind;
        if (k === 'ground') groundCount++;
        if (k === 'water') waterCount++;
      });
      stats.groundCount = groundCount;
      stats.waterCount = waterCount;
      w.__sceneStats = stats;
    } catch {
    }
  }

  /**
   * Position the camera to fit all provided objects inside the view frustum.
   * Returns the center point and recommended minDistance.
   */
  private fitCamera(objs: THREE.Object3D[]): { center: THREE.Vector3; minDistance: number } | null {
    return this.cameraControl.fitToObjects(this.camera, objs);
  }

  /**
   * Start the requestAnimationFrame loop that renders the scene every frame.
   */
  private startLoop() {
    this.zone.runOutsideAngular(() => {
      const loop = () => {
        this.animationId = requestAnimationFrame(loop);

        // Update orbit controls
        this.controls?.update();

        // Ensure focused object's label remains visible (defensive against accidental hides)
        try { this.ensureFocusedLabelVisible(); } catch (e) { /* ignore */ }

        // Animate water waves by shifting normal map offset over time
        // SAFETY: Add error handling and null checks
        try {
          if (this.waterMaterials && this.waterMaterials.length > 0 && this.waterMaterials.length < 100) {
            const waveSpeed = 0.02; // speed of wave movement
            const time = performance.now() * 0.0001; // slow time factor
            this.waterMaterials.forEach(mat => {
              if (mat && mat.normalMap && mat.normalMap.offset) {
                mat.normalMap.offset.x = Math.sin(time * waveSpeed) * 0.05;
                mat.normalMap.offset.y = time * waveSpeed * 0.5; // continuous flow
              }
            });
          }
        } catch (e) {
          // Silently catch animation errors to prevent render loop crash
          console.warn('[3D] Water animation error:', e);
        }

        this.renderer.render(this.scene, this.camera);
      };
      loop();
    });
  }

  /**
   * Ensure the focused object's label sprite remains visible. If the focused
   * object has no label, clear the focus to avoid stale locks.
   */
  private ensureFocusedLabelVisible() {
    if (!this.focusedObject) return;
    try {
      // Traverse and pick the first object that claims to be a label. Use
      // a wider Object3D type during traversal to avoid narrow-type inference
      // issues; cast to Sprite only when we need to access sprite properties.
      let foundObj: THREE.Object3D | null = null;
      this.focusedObject.traverse(o => {
        if (!foundObj && (o as any).userData?.isLabel) foundObj = o;
      });
      if (foundObj && (foundObj as any).isSprite) {
        const sprite = foundObj as THREE.Sprite;
        try { if (!sprite.visible) sprite.visible = true; } catch {}
        this.visibleLabel = sprite;
      } else {
        // no label present on focused object -> clear focus
        this.focusedObject = null;
        this.visibleLabel = null;
      }
    } catch (e) {
      // swallow errors
    }
  }

  /**
   * Resize handler that updates renderer size and camera projection.
   */
  private handleResize = () => {
    const canvas = this.renderer.domElement;
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  };

  /**
   * Mouse-move handler used for label hover effects (enlarges the label under the cursor).
   * Pauses during camera control dragging to avoid conflicts.
   */
  private onMouseMove = (event: MouseEvent) => {
    if (this.controlsDragging) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    const labels: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      if ((o as any).userData?.isLabel) labels.push(o);
    });

    const intersects = this.raycaster.intersectObjects(labels, false);
    const hit = (intersects[0]?.object as THREE.Sprite) || null;

    if (this.hoveredLabel && this.hoveredLabel !== hit) {
      const base = (this.hoveredLabel as any).userData?.baseScale || {x: 360, y: 120};
      this.hoveredLabel.scale.set(base.x, base.y, 1);
      this.hoveredLabel = null;
    }

    if (hit) {
      this.hoveredLabel = hit;
      const base = (this.hoveredLabel as any).userData?.baseScale || {x: 360, y: 120};
      this.hoveredLabel.scale.set(base.x * 1.25, base.y * 1.25, 1);
    }
  };

  /**
   * Click handler for selecting and focusing on objects.
   */
  private onCanvasClick = (event: MouseEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // 1) Check if user clicked a label sprite directly
    const labels: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => { if ((o as any).userData?.isLabel) labels.push(o); });
    const labelIntersects = this.raycaster.intersectObjects(labels, false);
    // Determine label clicked (if any).
    const clickedLabel = labelIntersects.length > 0 ? (labelIntersects[0].object as THREE.Sprite) : null;
    const parentObject = clickedLabel ? (clickedLabel as any).userData?.parentObject : null;

    // If a label is visible anywhere in the scene, only allow interaction
    // when the user clicks that same visible label (to toggle/clear it).
    if (this.isAnyLabelVisible()) {
      if (clickedLabel && this.visibleLabel === clickedLabel) {
        // Clicked the already-visible label: just re-focus the camera on its parent
        // but do NOT clear or toggle the label. This preserves the focus lock.
        if (parentObject && this.controls) {
          try {
            const objectType = (parentObject as any).userData?.['kind'] || 'default';
            this.cameraControl.focusOnObject(this.camera, this.controls, parentObject, objectType);
          } catch (e) { /* ignore */ }
        }
        return;
      }

      // Clicking anywhere else is ignored while a label is visible (focus locked).
      console.debug('[3D] Focus locked on an object; ignoring click while focused (label visible)');
      return;
    }

    // If no global focus-lock is active and user clicked a label directly,
    // focus on its parent and show the label.
    if (clickedLabel && parentObject && this.controls) {
      const objectType = (parentObject as any).userData?.['kind'] || 'default';
      this.cameraControl.focusOnObject(this.camera, this.controls, parentObject, objectType);
      clickedLabel.visible = true;
      this.setVisibleLabel(clickedLabel);
      return;
    }

    // 2) Raycast against selectable top-level objects
    const clickableObjects: THREE.Object3D[] = [];
    const allowedKinds = new Set(['containerYard', 'dock', 'warehouse', 'crane', 'truck', 'vessel']);
    for (const child of this.rootGroup.children) {
      const ud = (child as any).userData || {};
      const kind = ud.kind as string | undefined;
      if (ud.selectable === true || (kind && allowedKinds.has(kind))) clickableObjects.push(child);
    }

    const intersects = this.raycaster.intersectObjects(clickableObjects, true);

    if (!intersects || intersects.length === 0) {
      // Clicked empty space - hide any visible label
      this.clearVisibleLabel();
      return;
    }

    // Proximity check (screen-space)
    const nearest = intersects[0];
    try {
      const rect2 = this.renderer.domElement.getBoundingClientRect();
      const p = nearest.point.clone().project(this.camera);
      const px = rect2.left + (p.x * 0.5 + 0.5) * rect2.width;
      const py = rect2.top + (-p.y * 0.5 + 0.5) * rect2.height;
      const dx = px - event.clientX;
      const dy = py - event.clientY;
      const pixelDist = Math.sqrt(dx * dx + dy * dy);
      const PIXEL_THRESHOLD = 8;
      if (pixelDist > PIXEL_THRESHOLD) {
        // ignore accidental distant hits
        return;
      }
    } catch (e) {
      // ignore and continue
    }

    // Walk up to top-level selectable object
    let selectedObject: THREE.Object3D | null = intersects[0].object as THREE.Object3D | null;
    while (selectedObject && !clickableObjects.includes(selectedObject) && selectedObject.parent) {
      selectedObject = selectedObject.parent;
    }

    if (!selectedObject || !(selectedObject as any).userData?.kind || !clickableObjects.includes(selectedObject) || !this.controls) {
      // No valid selection -> hide labels and return
      this.clearVisibleLabel();
      return;
    }

    const objectType = (selectedObject as any).userData['kind'];

    // Bounding sphere / screen-bounds acceptance checks
    try {
      const firstIntersectDistance = intersects[0].distance ?? Infinity;
      const bboxForSphere = new THREE.Box3().setFromObject(selectedObject);
      const sphereForHit = new THREE.Sphere();
      bboxForSphere.getBoundingSphere(sphereForHit);
      const hitPointOnSphere = this.raycaster.ray.intersectSphere(sphereForHit, new THREE.Vector3());
      if (!hitPointOnSphere) {
        return;
      }
      const sphereDist = hitPointOnSphere.distanceTo(this.camera.position);
      const EPS = 1e-3;
      if (sphereDist > firstIntersectDistance + EPS) {
        return;
      }

      const bbox = new THREE.Box3().setFromObject(selectedObject);
      if (!bbox.isEmpty()) {
        const points = [
          new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.min.z),
          new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.max.z),
          new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.min.z),
          new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.max.z),
          new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.min.z),
          new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.max.z),
          new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.min.z),
          new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.max.z)
        ];

        const ndcXs: number[] = [];
        const ndcYs: number[] = [];
        for (const p of points) {
          const proj = p.clone().project(this.camera);
          ndcXs.push(proj.x);
          ndcYs.push(proj.y);
        }
        const minX = Math.min(...ndcXs);
        const maxX = Math.max(...ndcXs);
        const minY = Math.min(...ndcYs);
        const maxY = Math.max(...ndcYs);

        const margin = 0.01;
        if (this.mouse.x >= (minX - margin) && this.mouse.x <= (maxX + margin) &&
          this.mouse.y >= (minY - margin) && this.mouse.y <= (maxY + margin)) {
          // Accept selection: focus and show label
          // Only allow focusing a different object when the camera is at the global overview
          if (!this.isAtOverview()) {
            console.debug('[3D] Focus action blocked: camera not at overview position');
            return;
          }
          this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType);
          this.showLabelForObject(selectedObject);
        } else {
          // Click outside projected bounds - ignore
          return;
        }
      } else {
        // Empty bbox: fallback to focusing and showing label
        if (!this.isAtOverview()) {
          console.debug('[3D] Focus action blocked: camera not at overview position (empty bbox)');
          return;
        }
        this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType);
        this.showLabelForObject(selectedObject);
      }
    } catch (e) {
      // On error, fallback to focus and try to show label
      try {
        this.cameraControl.focusOnObject(this.camera, this.controls, selectedObject, objectType);
        this.showLabelForObject(selectedObject);
      } catch {}
    }
  };

  private setVisibleLabel(sprite: THREE.Sprite | null) {
    // set visibleLabel while ensuring others are hidden
    if (this.visibleLabel && this.visibleLabel !== sprite) {
      try { this.visibleLabel.visible = false; } catch {}
    }
    this.visibleLabel = sprite;
    try {
      // keep focusedObject in sync with the visible label's parent so focus-locks persist
      if (sprite) {
        const parentObj = (sprite as any).userData?.parentObject as THREE.Object3D | undefined;
        if (parentObj) this.focusedObject = parentObj;
      } else {
        this.focusedObject = null;
      }
    } catch (e) {
      // ignore
    }
  }

  private clearVisibleLabel() {
    if (this.visibleLabel) {
      try { this.visibleLabel.visible = false; } catch {}
      this.visibleLabel = null;
    }
    // clear focusedObject when label is cleared
    this.focusedObject = null;
  }

  private showLabelForObject(obj: THREE.Object3D) {
    // Search descendants for a label sprite and show the first found.
    let found: THREE.Sprite | null = null;
    obj.traverse(o => {
      if (!found && (o as any).userData?.isLabel && (o as THREE.Sprite).isSprite) {
        found = o as THREE.Sprite;
      }
    });
    if (found) {
      // Hide previous
      if (this.visibleLabel && this.visibleLabel !== found) {
        try { this.visibleLabel.visible = false; } catch {}
      }
      (found as THREE.Sprite).visible = true;
      this.visibleLabel = found as THREE.Sprite;
      // remember focused object so we keep the focus lock
      this.focusedObject = obj;
    } else {
      // If object has no label, clear any existing visible label
      this.clearVisibleLabel();
    }
  }

  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    return new THREE.WebGLRenderer({canvas, antialias: true});
  }
  /**
   * Create a harbor (quay) crane using the standard crane factory.
   * Kept as a method so callers can explicitly request harbor cranes
   * and for future per-type customisation.
   */
  private async createHarborCraneObj(entity: any): Promise<THREE.Object3D> {
    // delegate to the shared factory which respects entity.model fallback
    return await createCrane(entity, this.models);
  }

  /**
   * Create a mobile crane using a specialised factory. If the specialised
   * loader fails, fall back to the default harbor crane model to avoid blocking.
   */
  private async createMobileCraneObj(entity: any): Promise<THREE.Object3D> {
    try {
      return await createMobileCrane(entity, this.models);
    } catch (err) {
      console.warn('[3D] mobile crane factory failed for', entity.id, 'falling back to harbor crane', err);
      return await createCrane(entity, this.models);
    }
  }

  private isAtOverview(tolerance = 0.5): boolean {
    if (!this.overviewState) return false;
    try {
      const posDiff = this.camera.position.distanceTo(this.overviewState.position);
      const target = this.controls?.target || new THREE.Vector3();
      const targetDiff = target.distanceTo(this.overviewState.target);
      return posDiff <= tolerance && targetDiff <= tolerance;
    } catch (e) {
      return false;
    }
  }

  private isAnyLabelVisible(): boolean {
    let found = false;
    try {
      this.rootGroup.traverse(o => {
        if (found) return;
        if ((o as any).userData?.isLabel && (o as THREE.Sprite).isSprite) {
          try { if ((o as THREE.Sprite).visible) found = true; } catch {}
        }
      });
    } catch (e) {
      // ignore
    }
    return found;
  }
}
