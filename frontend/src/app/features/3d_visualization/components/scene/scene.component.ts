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

    // Configurar sombras no renderer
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
    this.controls?.dispose();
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

    // DEBUG: Verificar o que está no layout
    console.log('[3D DEBUG] Layout received:', {
      cranes: layout.cranes?.length || 0,
      trucks: layout.trucks?.length || 0,
      vessels: layout.vessels?.length || 0,
      yards: layout.yards?.length || 0,
      warehouses: layout.warehouses?.length || 0
    });

    // ===================================================================
    // CONFIGURAÇÃO DO CHÃO - CUSTOMIZA AQUI
    // ===================================================================

    const gw = (layout.dimensions.width || 1000) * 1.8;
    const gl = (layout.dimensions.length || 1000) * 1.8;

    // 1. ESPESSURA DO CHÃO (em unidades 3D)
    const groundThickness = 20;

    // 2. FORMA CUSTOMIZADA DO CHÃO
    // Define os pontos do polígono do chão (vista de cima, XZ plane)
    // Coordenadas: [x, z] relativas ao centro (0,0)
    const groundShapePoints = [
      // EXEMPLO 1: Retângulo simples (comentado)
      // [-gw/2, -gl/2],   // Canto inferior esquerdo
      // [gw/2, -gl/2],    // Canto inferior direito
      // [gw/2, gl/2],     // Canto superior direito
      // [-gw/2, gl/2],    // Canto superior esquerdo

      // Forma com 2 tiras paralelas para docas - cada tira com espaço para 2 barcos
      [-gw/2, -gl/2],               // Começa no canto inferior esquerdo (corpo principal)
      [-gw/2 - 1600, -gl/2],        // Estende primeira tira (1600 unidades para 2 barcos) - DOCA 1
      [-gw/2 - 1600, -gl/2 - 200],  // Desce a primeira tira (200 unidades de largura)
      [-gw/2, -gl/2 - 200],         // Volta para o corpo principal
      [-gw/2, -gl/2 - 700],         // Folga de 500 unidades entre tiras
      [-gw/2 - 1600, -gl/2 - 700],  // Estende segunda tira (1600 unidades para 2 barcos) - DOCA 2
      [-gw/2 - 1600, -gl/2 - 900],  // Desce a segunda tira (200 unidades de largura)
      [-gw/2, -gl/2 - 900],         // Volta para o corpo principal
      [gw/2, -gl/2 - 900],          // Vai para a direita
      [gw/2, gl/2],                 // Sobe para o canto superior direito
      [-gw/2, gl/2],                // Volta para a esquerda
      [-gw/2, -gl/2]                // Fecha o polígono

      // EXEMPLO 3: Forma em T (comentado)
      // [-gw/2, -gl/2],
      // [gw/2, -gl/2],
      // [gw/2, 0],
      // [gw/2 + 300, 0],       // Extensão direita
      // [gw/2 + 300, gl/2],
      // [-gw/2 - 300, gl/2],   // Extensão esquerda
      // [-gw/2 - 300, 0],
      // [-gw/2, 0]
    ];

    // 3. TEXTURAS DO CHÃO (paths para as texturas)
    const groundTexturePaths = {
      color: '/app/features/3d_visualization/components/textures/files/Ground021_8K-JPG/Ground021_2K-JPG_Color.jpg',
      roughness: '/app/features/3d_visualization/components/textures/files/Ground021_8K-JPG/Ground021_2K-JPG_Roughness.jpg',
      normal: '/app/features/3d_visualization/components/textures/files/Ground021_8K-JPG/Ground021_2K-JPG_NormalGL.jpg'
    };

    // 4. REPEAT DA TEXTURA (quanto maior, mais vezes a textura se repete)
    const textureRepeatFactor = 100;

    // 5. PROPRIEDADES DO MATERIAL
    const groundMaterialProps = {
      roughness: 0.9,
      metalness: 0.0,
      color: 0x888888
    };

    // 6. CONFIGURAÇÃO DO GRID (linhas de grade)
    const gridConfig = {
      enabled: true,
      divisions: 50,
      opacity: 0.2,
      colorCenter: 0x888888,
      colorGrid: 0xaaaaaa,
      heightOffset: 0.1
    };

    // ===================================================================
    // APLICAÇÃO - CRIAÇÃO DO CHÃO COM FORMA CUSTOMIZADA
    // ===================================================================

    let groundMaterial: THREE.MeshStandardMaterial;

    try {
      // Carregar texturas
      const colorTexture = await this.models.getTexture(groundTexturePaths.color);
      const roughnessTexture = await this.models.getTexture(groundTexturePaths.roughness);
      const normalTexture = await this.models.getTexture(groundTexturePaths.normal);

      // Configurar wrapping e repeat
      const textures = [colorTexture, roughnessTexture, normalTexture];
      const repeatX = gw / textureRepeatFactor;
      const repeatZ = gl / textureRepeatFactor;

      textures.forEach(tex => {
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
        side: THREE.DoubleSide // Garantir que é visível de ambos os lados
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

    // Criar forma customizada do chão usando Shape e ExtrudeGeometry
    const groundShape = new THREE.Shape();
    groundShape.moveTo(groundShapePoints[0][0], groundShapePoints[0][1]);
    for (let i = 1; i < groundShapePoints.length; i++) {
      groundShape.lineTo(groundShapePoints[i][0], groundShapePoints[i][1]);
    }

    const extrudeSettings = {
      depth: groundThickness,
      bevelEnabled: false,
      UVGenerator: {
        generateTopUV: function(geometry: any, vertices: any, indexA: number, indexB: number, indexC: number) {
          const a_x = vertices[indexA * 3];
          const a_y = vertices[indexA * 3 + 1];
          const b_x = vertices[indexB * 3];
          const b_y = vertices[indexB * 3 + 1];
          const c_x = vertices[indexC * 3];
          const c_y = vertices[indexC * 3 + 1];

          const scale = 1 / textureRepeatFactor;
          return [
            new THREE.Vector2(a_x * scale, a_y * scale),
            new THREE.Vector2(b_x * scale, b_y * scale),
            new THREE.Vector2(c_x * scale, c_y * scale)
          ];
        },
        generateSideWallUV: function(geometry: any, vertices: any, indexA: number, indexB: number, indexC: number, indexD: number) {
          const a_x = vertices[indexA * 3];
          const a_y = vertices[indexA * 3 + 1];
          const b_x = vertices[indexB * 3];
          const b_y = vertices[indexB * 3 + 1];
          const c_x = vertices[indexC * 3];
          const c_y = vertices[indexC * 3 + 1];
          const d_x = vertices[indexD * 3];
          const d_y = vertices[indexD * 3 + 1];

          const scale = 1 / textureRepeatFactor;
          return [
            new THREE.Vector2(a_x * scale, a_y * scale),
            new THREE.Vector2(b_x * scale, b_y * scale),
            new THREE.Vector2(c_x * scale, c_y * scale),
            new THREE.Vector2(d_x * scale, d_y * scale)
          ];
        }
      }
    };

    const groundGeometry = new THREE.ExtrudeGeometry(groundShape, extrudeSettings);

    // Rotacionar a geometria para que fique na horizontal (XZ plane)
    groundGeometry.rotateX(-Math.PI / 2);

    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.position.set(0, -groundThickness, 0); // Posicionar com o topo em Y=0
    ground.receiveShadow = true;
    ground.castShadow = true;
    (ground as any).userData.kind = 'ground';
    this.rootGroup.add(ground);

    console.log('Ground mesh added to scene with custom shape');

    // Adicionar grid helper (opcional)
    if (gridConfig.enabled) {
      const gridSize = Math.max(gw, gl) + 500; // Aumentar para cobrir extensões
      const gridDivisions = Math.floor(gridSize / gridConfig.divisions);
      const gridHelper = new THREE.GridHelper(
        gridSize,
        gridDivisions,
        gridConfig.colorCenter,
        gridConfig.colorGrid
      );
      gridHelper.position.y = gridConfig.heightOffset;
      gridHelper.material.opacity = gridConfig.opacity;
      gridHelper.material.transparent = true;
      (gridHelper as any).userData.kind = 'grid';
      this.rootGroup.add(gridHelper);
    }

    const all: THREE.Object3D[] = [];
    const docksLoaded: THREE.Object3D[] = [];

    // ===================================================================
    // CRIAÇÃO DAS DOCAS CUSTOMIZADAS NAS TIRAS (GEOMETRIA SIMPLES)
    // ===================================================================
    // Criar 4 docas como geometria simples (metade da largura da tira, lado interior)

    const stripWidth = 200;
    const dockLength = 800;  // Comprimento de cada doca
    const stripSpacing = 500; // Espaçamento entre tiras
    const dockWidth = stripWidth / 2;  // Doca ocupa metade da tira (lado interior)
    const dockHeight = 5;  // Altura da plataforma da doca

    // Helper function para criar doca simples
    const createSimpleDock = (id: string, x: number, z: number) => {
      const group = new THREE.Group();

      // Plataforma da doca (superfície cinza)
      const dockGeometry = new THREE.BoxGeometry(dockLength, dockHeight, dockWidth);
      const dockMaterial = new THREE.MeshStandardMaterial({
        color: 0x808080,
        roughness: 0.8,
        metalness: 0.2
      });
      const dockMesh = new THREE.Mesh(dockGeometry, dockMaterial);
      dockMesh.position.y = dockHeight / 2;
      dockMesh.castShadow = true;
      dockMesh.receiveShadow = true;
      group.add(dockMesh);

      // Bordas da doca (mais escuras)
      const edgeMaterial = new THREE.MeshStandardMaterial({
        color: 0x505050,
        roughness: 0.9,
        metalness: 0.1
      });

      // Borda frontal (lado da água)
      const edgeGeometry = new THREE.BoxGeometry(dockLength, dockHeight * 1.5, 10);
      const frontEdge = new THREE.Mesh(edgeGeometry, edgeMaterial);
      frontEdge.position.set(0, dockHeight * 0.75, -dockWidth/2 - 5);
      frontEdge.castShadow = true;
      group.add(frontEdge);

      // Label da doca
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d')!;
      canvas.width = 512;
      canvas.height = 128;
      context.fillStyle = '#333333';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#FFFFFF';
      context.font = 'bold 60px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(id, canvas.width / 2, canvas.height / 2);

      const texture = new THREE.CanvasTexture(canvas);
      const labelMaterial = new THREE.SpriteMaterial({map: texture});
      const label = new THREE.Sprite(labelMaterial);
      label.scale.set(400, 100, 1);
      label.position.set(0, dockHeight + 50, 0);
      (label as any).userData = {
        isLabel: true,
        parentObject: group,
        baseScale: {x: 400, y: 100}
      };
      group.add(label);

      group.position.set(x, 0, z);
      (group as any).userData = {
        kind: 'dock',
        name: id
      };

      return group;
    };

    // Definir posições das 4 docas (metade interior de cada tira)
    const dockPositions = [
      // TIRA 1 - DOCAS 1 e 2 (lado interior, próximo ao corpo principal)
      {
        id: 'Dock 1',
        x: -gw/2 - 400,
        z: -gl/2 - dockWidth/2  // Metade interior da tira 1
      },
      {
        id: 'Dock 2',
        x: -gw/2 - 1200,
        z: -gl/2 - dockWidth/2
      },
      // TIRA 2 - DOCAS 3 e 4 (lado interior)
      {
        id: 'Dock 3',
        x: -gw/2 - 400,
        z: -gl/2 - stripWidth - stripSpacing - dockWidth/2  // Metade interior da tira 2
      },
      {
        id: 'Dock 4',
        x: -gw/2 - 1200,
        z: -gl/2 - stripWidth - stripSpacing - dockWidth/2
      }
    ];

    // Criar as docas
    for (const pos of dockPositions) {
      try {
        const dockObj = createSimpleDock(pos.id, pos.x, pos.z);
        this.rootGroup.add(dockObj);
        all.push(dockObj);
        docksLoaded.push(dockObj);
        console.log('[3D] ✓ Dock created:', pos.id, 'at position', pos.x, 0, pos.z);
      } catch (e) {
        console.warn('[3D] ✗ Failed to create dock:', pos.id, e);
      }
    }

    // Criar água cobrindo as duas tiras das docas
    if (docksLoaded.length > 0) {
      // Calcular área total das tiras para a água
      const waterWidth = 1600 + 200;  // Comprimento das tiras + margem
      const waterLength = stripWidth * 2 + stripSpacing + 400;  // Largura das 2 tiras + espaçamento + margem

      // Posição central entre as duas tiras
      const waterX = -gw/2 - 800;  // Centro das tiras no eixo X
      const waterZ = -gl/2 - stripWidth - stripSpacing/2 - stripWidth/2;  // Centro entre as duas tiras

      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(waterWidth, waterLength),
        new THREE.MeshStandardMaterial({
          color: 0x0a3d62,
          opacity: 0.85,
          transparent: true,
          metalness: 0.1,
          roughness: 0.3
        })
      );

      water.rotation.x = -Math.PI / 2;
      water.position.set(waterX, -0.5, waterZ);  // Ligeiramente abaixo do chão
      water.receiveShadow = true;
      (water as any).userData.kind = 'water';

      this.rootGroup.add(water);
      console.log('[3D] ✓ Water plane created covering dock areas');
    }

    // Add cranes defined in the layout (placed near docks / yards)
    console.log('[3D] Starting to load cranes, count:', layout.cranes?.length || 0);
    for (const c of layout.cranes || []) {
      try {
        console.log('[3D] Loading crane:', c.id, 'at', c.x, c.y, c.z);
        const obj = await createCrane(c, this.models);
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
        // Update controls for damping
        this.controls?.update();

        // Camera livre - sem restrições de posição
        // this.cameraControl.enforceCameraConstraints(this.camera, -1000);

        this.renderer.render(this.scene, this.camera);
      };
      loop();
    });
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

    // First, check if we clicked on a label
    const labels: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      if ((o as any).userData?.isLabel) {
        labels.push(o);
      }
    });

    const labelIntersects = this.raycaster.intersectObjects(labels, false);
    if (labelIntersects.length > 0) {
      // Clicked on a label - find its parent object
      const clickedLabel = labelIntersects[0].object;
      const parentObject = (clickedLabel as any).userData?.parentObject;

      if (parentObject && this.controls) {
        const objectType = (parentObject as any).userData?.['kind'] || 'default';
        console.log(`Focusing on ${objectType} via label:`, (parentObject as any).userData?.['name'] || 'unnamed');

        // Focus camera on the parent object
        this.cameraControl.focusOnObject(
          this.camera,
          this.controls,
          parentObject,
          objectType
        );
        return;
      }
    }

    // If no label clicked, check for direct object clicks (exclude ground and water)
    const clickableObjects: THREE.Object3D[] = [];
    this.rootGroup.traverse(o => {
      const kind = (o as any).userData?.kind;
      if (kind && kind !== 'ground' && kind !== 'water') {
        clickableObjects.push(o);
      }
    });

    const intersects = this.raycaster.intersectObjects(clickableObjects, true);

    if (intersects.length > 0) {
      // Find the parent object with userData.kind
      let selectedObject: THREE.Object3D | null = intersects[0].object;
      while (selectedObject && !(selectedObject as any).userData?.kind) {
        selectedObject = selectedObject.parent;
      }

      if (selectedObject && (selectedObject as any).userData?.kind && this.controls) {
        const objectType = (selectedObject as any).userData['kind'];
        console.log(`Focusing on ${objectType}:`, (selectedObject as any).userData['name'] || 'unnamed');

        // Focus camera on the selected object with type-specific settings
        this.cameraControl.focusOnObject(
          this.camera,
          this.controls,
          selectedObject,
          objectType
        );
      }
    }
  };

  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    return new THREE.WebGLRenderer({canvas, antialias: true});
  }
}
