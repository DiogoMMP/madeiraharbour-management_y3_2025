import { Injectable } from '@angular/core';
import * as THREE from 'three';

/**
 * Service responsible for object picking (selection) with visual feedback.
 * Handles mouse interaction, raycasting, and highlighting selected objects.
 */
@Injectable({ providedIn: 'root' })
export class ObjectPickerService {

  /** Currently selected object */
  private selectedObject: THREE.Object3D | null = null;

  /** Currently hovered object (for preview highlighting) */
  private hoveredObject: THREE.Object3D | null = null;

  /** Original materials of selected object for restoration */
  private originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]> = new Map();

  /** Original materials of hovered object for restoration */
  private hoveredMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]> = new Map();

  /** Highlight material for selected objects */
  private highlightMaterial: THREE.MeshStandardMaterial;

  /** Outline pass material for edge glow effect */
  private outlineMaterial: THREE.LineBasicMaterial;

  constructor() {
    // Create highlight material with increased emissive color
    this.highlightMaterial = new THREE.MeshStandardMaterial({
      emissive: new THREE.Color(0x4488ff),
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.8
    });

    // Create outline material for edge highlighting
    this.outlineMaterial = new THREE.LineBasicMaterial({
      color: 0x4488ff,
      linewidth: 2
    });
  }

  /**
   * Get the currently selected object.
   */
  getSelectedObject(): THREE.Object3D | null {
    return this.selectedObject;
  }

  /**
   * Clear the current selection and restore original materials.
   */
  clearSelection(): void {
    if (!this.selectedObject) return;

    // Restore original materials
    this.selectedObject.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const originalMaterial = this.originalMaterials.get(mesh);
        if (originalMaterial) {
          mesh.material = originalMaterial;
        }
      }

      // Remove outline edges if they exist
      if ((child as any).userData?.isOutline) {
        try {
          child.parent?.remove(child);
        } catch (e) {
          // ignore
        }
      }
    });

    this.originalMaterials.clear();
    this.selectedObject = null;
  }

  /**
   * Select an object and apply visual feedback (highlighting).
   *
   * @param object - The object to select
   * @param highlightType - Type of highlight: 'emissive' (brighter) or 'outline' (edge glow)
   */
  selectObject(object: THREE.Object3D, highlightType: 'emissive' | 'outline' = 'emissive'): void {
    // Clear previous selection
    this.clearSelection();

    this.selectedObject = object;

    if (highlightType === 'emissive') {
      this.applyEmissiveHighlight(object);
    } else {
      this.applyOutlineHighlight(object);
    }
  }

  /**
   * Apply emissive (glow) highlighting to an object.
   * Makes the object appear brighter/more illuminated.
   */
  private applyEmissiveHighlight(object: THREE.Object3D): void {
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;

        // Store original material
        this.originalMaterials.set(mesh, mesh.material);

        // Clone original material and enhance emissive properties
        if (Array.isArray(mesh.material)) {
          const enhancedMaterials = mesh.material.map(mat => {
            if (mat instanceof THREE.MeshStandardMaterial) {
              return this.enhanceMaterial(mat);
            } else if (mat instanceof THREE.MeshPhongMaterial || mat instanceof THREE.MeshLambertMaterial) {
              return this.enhancePhongMaterial(mat);
            } else if (mat instanceof THREE.MeshBasicMaterial) {
              return this.enhanceBasicMaterial(mat);
            }
            return mat;
          });
          mesh.material = enhancedMaterials;
        } else if (mesh.material instanceof THREE.MeshStandardMaterial) {
          mesh.material = this.enhanceMaterial(mesh.material);
        } else if (mesh.material instanceof THREE.MeshPhongMaterial || mesh.material instanceof THREE.MeshLambertMaterial) {
          mesh.material = this.enhancePhongMaterial(mesh.material);
        } else if (mesh.material instanceof THREE.MeshBasicMaterial) {
          mesh.material = this.enhanceBasicMaterial(mesh.material);
        }
      }
    });
  }

  /**
   * Enhance a MeshStandardMaterial by making it appear more illuminated.
   * Increases emissive intensity to brighten the object.
   */
  private enhanceMaterial(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    const enhanced = material.clone();

    // Use emissive to brighten without changing color
    // Add the base color as emissive for uniform illumination
    if (enhanced.color) {
      enhanced.emissive = enhanced.color.clone();
      enhanced.emissiveIntensity = 0.02;
    }

    // Reduce roughness slightly for better light reflection
    enhanced.roughness = Math.max(0.2, enhanced.roughness * 0.8);

    return enhanced;
  }

  /**
   * Enhance a Phong/Lambert material by making it appear more illuminated.
   */
  private enhancePhongMaterial(material: THREE.MeshPhongMaterial | THREE.MeshLambertMaterial): THREE.MeshPhongMaterial | THREE.MeshLambertMaterial {
    const enhanced = material.clone();

    // Add emissive to brighten the object
    if ((enhanced as any).color) {
      (enhanced as any).emissive = ((enhanced as any).color as THREE.Color).clone();
      (enhanced as any).emissiveIntensity = 0.02;
    }

    // Reduce roughness for better light reflection
    if ((enhanced as any).roughness) {
      (enhanced as any).roughness = (enhanced as any).roughness * 0.8;
    }

    return enhanced;
  }

  /**
   * Enhance a BasicMaterial by brightening its colors.
   */
  private enhanceBasicMaterial(material: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
    const enhanced = material.clone();

    // Brighten by blending with white
    if (enhanced.color) {
      enhanced.color.lerp(new THREE.Color(0xffffff), 0.2);
    }

    return enhanced;
  }

  /**
   * Apply outline highlighting - currently not used, keeping for API completeness.
   */
  private applyOutlineHighlight(object: THREE.Object3D): void {
    // Outline highlighting not used in current implementation
    // Color saturation method is used instead for more natural look
  }

  /**
   * Check if an object is currently selected.
   */
  isSelected(object: THREE.Object3D): boolean {
    return this.selectedObject === object;
  }

  /**
   * Perform raycasting to find intersected objects from a mouse position.
   *
   * @param mouse - Normalized mouse coordinates (-1 to 1)
   * @param camera - Camera for raycasting
   * @param objects - Array of objects to test against
   * @param recursive - Whether to test children recursively
   * @returns The first intersected object or null
   */
  raycastObjects(
    mouse: THREE.Vector2,
    camera: THREE.Camera,
    objects: THREE.Object3D[],
    recursive: boolean = true
  ): THREE.Object3D | null {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);

    const intersects = raycaster.intersectObjects(objects, recursive);

    if (intersects.length === 0) {
      return null;
    }

    // Return the first intersected object
    return intersects[0].object;
  }

  /**
   * Find the top-level selectable parent of an intersected object.
   *
   * @param object - The intersected object
   * @param selectableObjects - Array of top-level selectable objects
   * @returns The top-level parent or null
   */
  findSelectableParent(
    object: THREE.Object3D,
    selectableObjects: THREE.Object3D[]
  ): THREE.Object3D | null {
    let current: THREE.Object3D | null = object;

    while (current) {
      if (selectableObjects.includes(current)) {
        return current;
      }
      current = current.parent;
    }

    return null;
  }

  /**
   * Dispose of resources used by this service.
   */
  dispose(): void {
    this.clearSelection();
    this.clearHover();
    this.highlightMaterial.dispose();
    this.outlineMaterial.dispose();
  }

  /**
   * Apply hover highlighting to an object (temporary preview, not selection).
   * This provides visual feedback when mouse hovers over selectable objects.
   *
   * @param object - The object to hover-highlight
   */
  hoverObject(object: THREE.Object3D | null): void {
    // If hovering the same object, do nothing
    if (this.hoveredObject === object) return;

    // Clear previous hover
    this.clearHover();

    // Don't hover if object is already selected
    if (!object || this.selectedObject === object) return;

    this.hoveredObject = object;

    // Apply lighter hover highlighting (less intense than selection)
    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;

        // Store original material
        this.hoveredMaterials.set(mesh, mesh.material);

        // Clone and enhance with subtle hover effect
        if (Array.isArray(mesh.material)) {
          const enhancedMaterials = mesh.material.map(mat => {
            if (mat instanceof THREE.MeshStandardMaterial) {
              return this.enhanceHoverMaterial(mat);
            }
            return mat;
          });
          mesh.material = enhancedMaterials;
        } else if (mesh.material instanceof THREE.MeshStandardMaterial) {
          mesh.material = this.enhanceHoverMaterial(mesh.material);
        }
      }
    });
  }

  /**
   * Clear hover highlighting and restore original materials.
   */
  clearHover(): void {
    if (!this.hoveredObject) return;

    // Restore original materials
    this.hoveredObject.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const originalMaterial = this.hoveredMaterials.get(mesh);
        if (originalMaterial) {
          mesh.material = originalMaterial;
        }
      }
    });

    this.hoveredMaterials.clear();
    this.hoveredObject = null;
  }

  /**
   * Get the currently hovered object.
   */
  getHoveredObject(): THREE.Object3D | null {
    return this.hoveredObject;
  }

  /**
   * Enhance a material with subtle hover effect (lighter than selection).
   */
  private enhanceHoverMaterial(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    const enhanced = material.clone();

    // Subtle emissive glow for hover (less intense than selection)
    if (!enhanced.emissive) {
      enhanced.emissive = new THREE.Color(0x6699ff);
    } else {
      // Blend with lighter hover color
      enhanced.emissive.lerp(new THREE.Color(0x6699ff), 0.3);
    }

    // Lower intensity for hover preview
    enhanced.emissiveIntensity = (enhanced.emissiveIntensity || 0) + 0.2;

    // Slightly reduce roughness
    enhanced.roughness = Math.max(0.4, (enhanced.roughness || 0.5) - 0.1);

    return enhanced;
  }
}
