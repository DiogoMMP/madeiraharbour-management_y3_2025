# US 3.3.6 - Camera Control in 3D Visualization

## 1. Context

The purpose of this task is to enable System Users to interactively explore the 3D port visualization by controlling
a perspective camera using mouse inputs. This functionality provides intuitive navigation through the scene, allowing
users to orbit around objects, zoom in and out, and inspect port infrastructure from different angles. This task is
part of Sprint B and implements essential 3D interaction capabilities for the port management system.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As** a System User,

**I want** to control a perspective camera using the mouse,

**So that** I can freely explore the scene and inspect objects from different angles.

### Acceptance Criteria

* **AC01**: Mouse right-click-and-drag allows orbiting the camera around the scene's current target.
* **AC02**: Mouse wheel allows dollying-in and -out within safe limits.
* **AC03**: Movements must feel responsive and smooth, without jitter or excessive sensitivity.
* **AC04**: Camera must not go below ground level (Y >= 0) or clip through objects.
* **AC05**: Different object types (warehouses, docks, container yards) should have optimized camera settings.

### Dependencies

- US3.3.1: 3D Scene Setup and Layout Rendering
- US3.3.2: Object Selection and Highlighting
- Three.js library for 3D rendering
- OrbitControls from three/examples/jsm/controls

## 3. Analysis

In the scope of US3.3.6, this functionality provides interactive camera control for the 3D port visualization,
enabling users to navigate and explore the scene naturally using mouse inputs. The implementation uses Three.js
OrbitControls for smooth, damped camera movement while enforcing constraints to prevent navigation issues.

### Key Components

1. **Camera Control Service**: Centralized service managing camera creation, configuration, and behavior
2. **OrbitControls Integration**: Leverages Three.js OrbitControls for orbit, zoom, and pan functionality
3. **Configuration System**: Flexible camera settings with object-specific configurations
4. **Constraint Enforcement**: Prevents camera from clipping through objects or going below ground

### Camera Behavior

The camera system provides three primary interactions:

1. **Orbiting (Right-Click Drag)**: Rotate camera around a target point
    - Mouse right button activates orbit mode
    - Camera maintains constant distance from target
    - Smooth damping for natural feel
    - Constrained to prevent going below horizon

2. **Zooming (Mouse Wheel)**: Move camera closer or further from target
    - Mouse wheel forward zooms in (dolly in)
    - Mouse wheel backward zooms out (dolly out)
    - Min/max distance limits prevent clipping and losing context
    - Object-specific zoom ranges for optimal viewing

3. **Automatic Focus**: Click objects to focus camera on them
    - Calculates optimal viewing distance based on object size
    - Positions camera at appropriate angle above object
    - Applies object-specific camera settings (warehouses, docks, yards)

### Configuration Architecture

The system uses a two-tier configuration approach:

1. **Global Configuration** (`DEFAULT_CAMERA_CONFIG`):
    - Field of view, clipping planes
    - Default orbit control settings
    - Base sensitivity and damping values
    - Ground constraint (minY = 0)

2. **Object-Specific Configuration** (`OBJECT_CAMERA_CONFIGS`):
    - Per-type settings for warehouses, docks, container yards
    - Custom min/max distances for appropriate scale
    - Tuned rotation and zoom speeds
    - Vertical offset for optimal viewing angle

## 4. Design

### Level 1 – Process View

This section describes the high-level interaction flow for camera control in the 3D visualization.

The process begins when the System User loads the 3D scene through the web interface. The Scene Component
initializes the Three.js scene, creates a perspective camera using the Camera Control Service, and sets up
OrbitControls for interactive camera manipulation.

Once the scene is rendered, the user can interact with the camera using mouse inputs:

1. **Scene Exploration Flow**:
    - User right-clicks and drags → OrbitControls rotates camera around target
    - User scrolls mouse wheel → OrbitControls adjusts camera distance
    - Camera Control Service enforces constraints in every frame
    - Renderer updates the view continuously

2. **Object Focus Flow**:
    - User clicks on an object (warehouse, dock, or container yard)
    - Scene Component identifies the object and its type
    - Camera Control Service calculates optimal viewing position
    - Camera smoothly transitions to focus on selected object
    - Object-specific settings are applied (zoom limits, speeds)

3. **Constraint Enforcement**:
    - Every render frame, Camera Control Service checks camera position
    - If camera Y < 0, it's clamped to ground level (Y = 0)
    - OrbitControls respects min/max polar angles
    - Distance limits prevent extreme zoom


### Level 2 – Component Interaction

This section details the interaction between Angular components and Three.js objects for camera control.

**Component Responsibilities**:

1. **Scene Component** (`scene.component.ts`):
    - Creates and manages the Three.js scene
    - Initializes camera via Camera Control Service
    - Sets up OrbitControls for user interaction
    - Handles object selection and focus requests
    - Runs render loop with constraint enforcement

2. **Camera Control Service** (`camera-control.service.ts`):
    - `createCamera(canvas)`: Creates PerspectiveCamera with proper aspect ratio
    - `createOrbitControls(camera, canvas, options?)`: Configures OrbitControls with damping and limits
    - `fitToObjects(camera, objects)`: Positions camera to view all objects in scene
    - `focusOnObject(camera, controls, object, objectType)`: Focuses camera on specific object with type-specific settings
    - `enforceCameraConstraints(camera, minY)`: Prevents camera from going below ground
    - `updateOnResize(camera, canvas)`: Updates camera aspect ratio on window resize

3. **Camera Configuration** (`camera-config.ts`):
    - Defines `CameraConfig` interface with all camera parameters
    - Provides `DEFAULT_CAMERA_CONFIG` for global settings
    - Defines `ObjectCameraConfig` for per-type configurations
    - Maps object types to specific camera behaviors

**Interaction Flow**:

```
User Input → OrbitControls → Camera Position Update → Constraint Check → Render
                                                              ↓
                                                    Camera Control Service
                                                              ↓
                                                    enforceCameraConstraints()
```

**Object Selection Flow**:

```
User Click → Raycaster → Object Detection → Extract Type → focusOnObject()
                                                                   ↓
                                                    Apply Type-Specific Config
                                                                   ↓
                                                    Calculate Position → Animate
```

### Level 3 – Technical Implementation

This level describes the detailed technical implementation of camera control.

**Camera Initialization** (Scene Component `ngAfterViewInit`):

1. Get canvas element from ElementRef
2. Create camera with `cameraControl.createCamera(canvas)` - returns PerspectiveCamera with FOV=60, near=0.1, far=5000
3. Create controls with `cameraControl.createOrbitControls(camera, canvas)` - configures damping, distance limits, and mouse buttons
4. Position camera using `fitToObjects(camera, allSceneObjects)` to view entire scene
5. Store overview state for reset functionality

**Render Loop** (runs continuously via `requestAnimationFrame`):

1. Apply damping via `controls.update()`
2. Enforce constraints via `cameraControl.enforceCameraConstraints(camera, 0)` - prevents Y < 0
3. Render frame via `renderer.render(scene, camera)`

**Object Focus** (triggered by user click):

1. Raycaster detects clicked object
2. Traverse up scene graph to find object with `userData.kind`
3. Extract objectType (warehouse, dock, containerYard)
4. Call `cameraControl.focusOnObject(camera, controls, object, objectType)`:
    - Loads type-specific config from `OBJECT_CAMERA_CONFIGS`
    - Calculates bounding box and optimal viewing distance
    - Positions camera at 45° angle above object
    - Updates controls with type-specific settings (minDistance, maxDistance, speeds)

**Configuration Values** - Object-specific settings optimize viewing for each type:

- **Warehouse**: minDistance=1200, maxDistance=2500 (large buildings need more distance)
- **Dock**: minDistance=200, maxDistance=400 (closer view for waterfront inspection)
- **Container Yard**: minDistance=200, maxDistance=400 (tight view for dense stacks)
- Each type has tuned rotation/zoom speeds and vertical offset angles

**Constraint Enforcement**:

- **Ground constraint**: Camera Y position clamped to >= 0 every frame
- **Distance constraints**: OrbitControls enforces min/max zoom limits
- **Angle constraints**: maxPolarAngle prevents camera from going below horizon

### Level 4 – Runtime and Deployment

This level describes the runtime environment and deployment considerations for camera control.

**Runtime Environment**:

- **Browser**: Modern browsers with WebGL support (Chrome, Firefox, Edge, Safari)
- **Three.js Version**: r150+ (included in package.json)
- **Angular**: v19+ (Angular SSR-compatible)
- **Memory**: Camera and controls are lightweight; main memory usage from scene geometry
- **Performance**: 60 FPS target; camera calculations are minimal overhead

**Component Lifecycle**:

```
Scene Component Lifecycle:
1. constructor: Inject services (CameraControlService, ThreeDataService, etc.)
2. ngAfterViewInit: 
   - Get canvas from ElementRef
   - Create renderer, camera, controls
   - Load layout and build scene
   - Start render loop (outside Angular zone)
3. Render Loop (requestAnimationFrame):
   - Update controls (damping)
   - Enforce constraints
   - Render frame
4. ngOnDestroy:
   - Cancel animation frame
   - Dispose controls
   - Dispose renderer
```

**Event Handling**:

- Mouse events captured by OrbitControls automatically
- Canvas click events handled by Scene Component (raycasting)
- Window resize handled via HostListener → cameraControl.updateOnResize()
- All rendering runs outside Angular zone (performance optimization)

**Configuration Management**:

- Camera configs loaded from `camera-config.ts` at import time
- Service injectable as singleton (`providedIn: 'root'`)
- Type-safe configuration via TypeScript interfaces
- No runtime configuration changes (all compile-time)

**Deployment Considerations**:

1. **Bundle Size**: Three.js OrbitControls adds ~10KB to bundle (tree-shakeable)
2. **Browser Compatibility**: Requires WebGL; fallback message for unsupported browsers
3. **Touch Support**: OrbitControls supports touch gestures on mobile/tablet
4. **Performance**: Camera updates run at native refresh rate (typically 60Hz)
5. **Accessibility**: Keyboard controls can be added via OrbitControls configuration

**Integration Points**:

```
Frontend Application
├── Scene Component (manages 3D scene)
│   ├── Camera Control Service (camera logic)
│   ├── Three.js (rendering)
│   └── OrbitControls (user input)
├── 3D Data Service (loads layouts via API)
│   └── Backend API (GET /api/3d-layouts/{name})
└── Camera Configuration (static configs)
```

**Testing Strategy**:

- Unit tests: Camera Control Service methods (31 tests)
- Component tests: Scene Component camera integration (16 tests)
- E2E tests: User interactions via Cypress
- Manual testing: Visual verification of smooth movement

## 5. Implementation

The implementation of **US3.3.6** follows Angular best practices and integrates Three.js camera controls into the
existing 3D visualization architecture.

### Key Implementation Files

**1. Camera Control Service** (`camera-control.service.ts`):

```
@Injectable({ providedIn: 'root' })
export class CameraControlService {
  // Core camera operations
  createCamera(canvas: HTMLCanvasElement): THREE.PerspectiveCamera
  createOrbitControls(camera, canvas, options?): OrbitControls
  
  // Scene fitting and focusing
  fitToObjects(camera, objects): { center, minDistance } | null
  focusOnObject(camera, controls, object, objectType): Vector3
  
  // Maintenance operations
  updateOnResize(camera, canvas): void
  enforceCameraConstraints(camera, minY): void
  getConfig(): CameraConfig
}
```

**Key Methods**:

- `createCamera()`: Instantiates PerspectiveCamera with FOV, aspect ratio, and clipping planes from config
- `createOrbitControls()`: Sets up OrbitControls with damping, button mapping, and distance/angle limits
- `fitToObjects()`: Calculates bounding box of all objects and positions camera to view entire scene
- `focusOnObject()`: Focuses camera on specific object with type-specific settings (warehouse/dock/yard)
- `enforceCameraConstraints()`: Called every frame to prevent camera from going below ground (Y < 0)
- `updateOnResize()`: Updates camera aspect ratio and projection matrix when canvas resizes

**2. Camera Configuration** (`camera-config.ts`):

```typescript
// Global configuration
export const DEFAULT_CAMERA_CONFIG: CameraConfig = {
  fov: 60,
  near: 0.1,
  far: 5000,
  orbitControls: {
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 3500,
    maxDistance: 4000,
    rotateSpeed: 0.9,
    zoomSpeed: 0.8,
    maxPolarAngle: Math.PI / 2 - 0.01
  },
  groundConstraint: { minY: 0 }
};

// Object-specific configurations
export const OBJECT_CAMERA_CONFIGS: Record<string, ObjectCameraConfig> = {
  warehouse: { minDistance: 1200, maxDistance: 2500, ... },
  dock: { minDistance: 200, maxDistance: 400, ... },
  containerYard: { minDistance: 200, maxDistance: 400, ... },
  default: { minDistance: 800, maxDistance: 1000, ... }
};
```

**Configuration Design**:

- Two-tier system: global defaults + object-specific overrides
- Type-safe interfaces (`CameraConfig`, `ObjectCameraConfig`)
- Easy to tune values without touching service code
- Extensible for new object types

**3. Scene Component Integration** (`scene.component.ts`):

The Scene Component manages the complete 3D visualization lifecycle:
- Camera and controls created in `ngAfterViewInit` after canvas is available
- Render loop runs outside Angular zone for 60 FPS performance
- Controls dragging state tracked to prevent conflicts with hover effects
- Click handling uses raycaster to detect objects and trigger camera focus
- Object type (warehouse/dock/yard) extracted from `userData.kind` for type-specific camera behavior

**4. Object Metadata Setup**:

Objects are tagged with `userData.kind` and `userData.name` when created in the scene component. This metadata enables the camera system to apply appropriate settings when focusing on different object types (warehouses, docks, container yards).

**5. Constraint Enforcement**:

- Ground constraint enforced every frame: `if (camera.position.y < minY) camera.position.y = minY`
- OrbitControls enforces distance limits (minDistance/maxDistance) and angle limits (maxPolarAngle)

**6. Responsive Handling**:

Window resize events trigger camera aspect ratio updates via `cameraControl.updateOnResize()` to maintain correct projection.

### Testing Implementation

**Unit Tests** (`camera-control.service.spec.ts`): 31 tests covering:
- Camera creation with correct parameters
- OrbitControls configuration
- Object fitting calculations
- Focus behavior with different object types
- Constraint enforcement
- Resize handling

**Component Tests** (`scene.component.spec.ts`): 16 tests covering:
- Camera initialization in scene
- Object metadata assignment
- Camera-scene integration
- Controls setup and configuration

**E2E Tests** (`scene.e2e.cy.ts`): Cypress tests for:
- Scene loading and camera initialization
- Mouse interaction (orbit, zoom)
- Object selection and focus
- Visual verification

## 6. Integration / Demonstration

The camera control functionality is fully integrated into the 3D visualization module and accessible through the
web interface.

### How to Run and Test

**1. Start the Application**:

```powershell
# From project root
cd frontend
npm install
npm start
```

**2. Access 3D Visualization**:

- Open browser: `https://localhost:4200`
- Navigate to 3D Visualization section
- Scene loads with port layout

**3. Test Camera Controls**:

**Orbiting** (Right-Click + Drag):
- Right-click and hold on canvas
- Drag mouse to rotate camera around scene
- Camera orbits smoothly around center point
- Cannot rotate below horizon (ground level)

**Zooming** (Mouse Wheel):
- Scroll wheel forward → camera moves closer
- Scroll wheel backward → camera moves away
- Zoom respects min/max distance limits
- Movement is smooth with damping

**Object Focus** (Click):
- Click on a warehouse → camera focuses on warehouse with warehouse settings
- Click on a dock → camera focuses on dock with dock settings
- Click on container yard → camera focuses on yard with yard settings
- Click on ground/water → no focus (these are excluded)

**4. Verify Constraints**:

- Try to rotate camera below ground → camera stops at horizon
- Try to zoom very close to large warehouse → stops at minDistance (1200 units)
- Try to zoom very far → stops at maxDistance (varies by object type)
- Observe smooth, damped movement (no jitter)

**5. Test Resize**:

- Resize browser window
- Camera aspect ratio updates automatically
- Scene remains properly framed

### Running Tests

**Unit and Component Tests**:

```powershell
cd frontend
npm test -- --include='**/camera-control.service.spec.ts' --include='**/scene.component.spec.ts'
```

Expected: 47 tests pass (31 camera control + 16 scene component)

**E2E Tests**:

```powershell
npm run cypress:open
# Select scene.e2e.cy.ts
```

### Configuration Tuning

To adjust camera behavior, edit `camera-config.ts`. For example, to make the warehouse camera closer, reduce minDistance and maxDistance values. To make rotation faster globally, increase the rotateSpeed in DEFAULT_CAMERA_CONFIG.

### Common Issues and Solutions

**Issue**: Camera moves through objects
- **Solution**: Increase `minDistance` for that object type in `OBJECT_CAMERA_CONFIGS`

**Issue**: Camera movement feels sluggish
- **Solution**: Decrease `dampingFactor` (try 0.05) or increase `rotateSpeed`/`zoomSpeed`

**Issue**: Camera movement feels jittery
- **Solution**: Increase `dampingFactor` (try 0.12) or decrease `rotateSpeed`/`zoomSpeed`

**Issue**: Can't see entire scene
- **Solution**: Increase `maxDistance` in global config or for specific object type

**Issue**: Camera goes below ground
- **Solution**: Verify `enforceCameraConstraints()` is called every frame in render loop

### API Endpoints

Camera control is client-side only. It depends on 3D layout data from:

- `GET /api/3d-layouts` - List available layouts
- `GET /api/3d-layouts/{name}` - Get layout geometry

These are provided by `ThreeDataService` and consumed by `SceneComponent`.

## 7. Observations

### Implementation Notes

**Frameworks and Libraries**:
- Three.js (r150+): 3D rendering engine
- OrbitControls: Mouse-based camera control
- Angular 19: Component framework
- TypeScript: Type safety for configurations

**Architecture**:
- Service-based design for reusability
- Configuration-driven behavior
- Separation of concerns (camera logic vs scene management)
- Performance optimization (render loop outside Angular zone)

**Key Design Decisions**:

1. **OrbitControls Choice**: Used Three.js OrbitControls instead of custom implementation
    - Pro: Battle-tested, feature-rich, touch support
    - Pro: Smooth damping out of the box
    - Con: Requires custom button mapping for right-click orbit

2. **Two-Tier Configuration**: Global + object-specific configs
    - Pro: Easy to tune per object type
    - Pro: Centralized configuration
    - Pro: Type-safe via interfaces

3. **Frame-Based Constraint Enforcement**: Check constraints every render frame
    - Pro: Simple and reliable
    - Pro: Handles all edge cases
    - Con: Tiny performance overhead (negligible)

4. **Right-Click for Orbit**: Non-standard but intuitive for 3D apps
    - Pro: Familiar to CAD/3D tool users
    - Pro: Leaves left-click for selection
    - Note: Overrides browser context menu (acceptable for web app)

### References

- Three.js Documentation: https://threejs.org/docs/
- OrbitControls: https://threejs.org/docs/#examples/en/controls/OrbitControls
- Angular Performance: https://angular.io/guide/zone
- Testing Strategy: Jasmine + Karma + Cypress