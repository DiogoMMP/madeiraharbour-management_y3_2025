# US 3.3.6

## 1. Context

The purpose of this task is to provide an appropriate lighting setup in the 3D scene so that objects are clearly visible and realistically rendered across camera angles and zoom levels, while keeping performance costs under control. This capability is part of the 3D visualization feature set in Sprint B.

### 1.1 List of issues

Analysis: ✅ Done

Design: ✅ Done

Implement: ✅ Done

Test: ✅ Done

## 2. Requirements

**As** a System User,

**I want** the 3D scene to have appropriate lighting,

**So that** objects are clearly visible and realistically rendered.

### Acceptance Criteria

- AC01: The scene must include at least ambient and directional lighting to ensure visibility of all 3D objects.
- AC02: Lighting should enhance depth perception and object contours without causing overexposure or darkness.
- AC03: Shadows or highlights must be used without causing significant performance degradation.
- AC04: The illumination setup must work consistently across zoom levels and camera angles.

### Dependencies

- Three.js (Renderer, Lights, Helpers, Materials)
- Angular (Scene lifecycle; DI for services)

## 3. Analysis

To satisfy the requirements:

- Use a minimal, robust light rig that balances realism and performance.
- Provide a single shadow-casting directional key light to deliver readable forms and contact shadows.
- Complement with non-shadow-casting hemispheric/ambient illumination to avoid dark areas and preserve contours.
- Allow toggling of visual helpers for debugging without affecting production builds.
- Ensure the solution remains consistent during camera orbit/zoom by sizing the shadow camera and ground plane adequately.

Design goals and constraints:
- Visibility and readability first; avoid over-exposed or overly dark results.
- Keep performance stable on mid-range hardware and CI test runners.
- Make lighting configurable (helpers, shadows) without requiring code changes across the app.

## 4. Design

### Level 1 – Process View (High-Level)

1. Scene initializes renderer and camera.
2. Lighting service configures the renderer for shadows (when enabled) and adds lights to the scene.
3. Scene loads layout objects and a ground plane that can receive shadows.
4. Optional: developer enables visual helpers to inspect light direction.

### Level 2 – Process View (UI ↔ Services)

1. SceneComponent boots and creates the WebGLRenderer.
2. SceneComponent calls `LightingService.configureRenderer(renderer)`.
3. SceneComponent calls `LightingService.addDefaultLights(scene)`.
4. When needed, developer may toggle `showDirectionalHelper` at runtime via `LightingService.setConfig(...)` and call `removeHelper(scene)` to clean up helpers.

### Level 3 – Component/Sequence View

- Lighting rig:
  - AmbientLight: global base illumination (no shadows).
  - HemisphereLight: sky/ground tinting for depth and readability (no shadows).
  - DirectionalLight (key): single key light that casts shadows; configured with bias and shadow camera bounds for stable results.
- Helpers:
  - Optional `DirectionalLightHelper` for the key light (debug-only, toggleable by config).
- Ground plane:
  - Receives shadows to anchor objects visually; sized proportionally to layout.

### Level 4 – Runtime/Deployment View

- Runs in the browser via Angular + Three.js.
- Tested headlessly via Karma + ChromeHeadless.
- No external runtime services required; only static assets and local JSON layouts.

## 5. Implementation

Key artifacts and changes:

- Lighting configuration: `frontend/src/app/features/3d_visualization/config/lighting-config.ts`
  - `LightingConfig` with `ambient`, `hemisphere`, `directionalKey`, `shadows`, and `showDirectionalHelper` (default false).
  - Removed secondary directional fill light to reduce complexity and performance cost.
  - Default shadow setup uses `THREE.PCFSoftShadowMap` for a good quality/performance balance.

- Lighting service: `frontend/src/app/features/3d_visualization/components/lights/lighting.service.ts`
  - `configureRenderer(renderer)`: enables shadows and sets shadow map type.
  - `addDefaultLights(scene)`: adds Ambient, Hemisphere, and a single shadow-casting Directional light (key).
  - Optional key `DirectionalLightHelper` when `showDirectionalHelper` is true.
  - `setConfig(...)` to tweak runtime flags and `removeHelper(scene)` for cleanup.

- Scene configuration (environment): `frontend/src/app/features/3d_visualization/config/scene-config.ts`
  - `SceneConfig` with `groundPlaneScale`, `groundColor`, `waterColor`, `waterOpacity`.
  - `DEFAULT_SCENE_CONFIG` used by the scene to size the ground plane proportionally to layout dimensions.

- Scene usage: `frontend/src/app/features/3d_visualization/components/scene/scene.component.ts`
  - Calls `LightingService.configureRenderer` and `addDefaultLights` during scene setup.
  - Creates a ground plane (`receiveShadow = true`) and loads docks/yards/warehouses.
  - Exposes `setGroundPlaneScale(scale, reload = false)` for runtime adjustments.

- Tests:
  - Updated: `lighting.service.spec.ts` now expects Ambient + Hemisphere + 1 Directional (shadow-casting) light; helper disabled by default.
  - Full suite green: 332/332 tests successful.

## 6. Integration / Demonstration

How to verify locally:

- Default (production-like) lighting is already wired; simply run the UI and load a layout.
- To enable the directional light helper (debug view):

```ts
// Example (within a dev-only block)
lightingService.setConfig({ showDirectionalHelper: true });
lightingService.addDefaultLights(scene);
```

Suggested shadow configuration (balanced):

- `mapSize = 1024`
- `mapType = THREE.PCFSoftShadowMap`
- `bias ≈ -0.0005 ~ -0.001`, `normalBias ≈ 0.02 ~ 0.03`
- Shadow camera `near/far` sized to the scene; keep reasonable to retain resolution.

Try different ground sizes:

```ts
// Make the ground bigger and reload the layout
sceneComponent.setGroundPlaneScale(2.0, true);
```

## 7. Observations

- The single shadow-casting key light plus ambient/hemisphere provides depth and readability without the performance hit of multiple shadow maps.
- The optional helper is intentionally off by default to avoid polluting the scene in production builds.
- Performance tips:
  - Prefer `PCFSoftShadowMap` with 1024 map size as a default; lower on mobile (512 + `BasicShadowMap`).
  - Keep the shadow camera bounds tight to the area of interest.
- Future improvements:
  - Dynamic key light direction per layout, day/night presets.
  - GUI toggle in a dev toolbar for helper/shadow configuration.

---

Requirements coverage:
- AC01: Ambient + Directional lights included by default; Hemisphere adds readability.
- AC02: Balanced intensities and hemisphere gradients improve contours without over/under exposure.
- AC03: Single shadow caster + tuned map size/type avoids heavy performance cost.
- AC04: Camera-agnostic lighting and adequately sized ground/shadow camera ensure consistency across zoom/angles.

