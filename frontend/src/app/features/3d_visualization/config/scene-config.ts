/**
 * Scene environment configuration for the 3D visualization.
 * Controls visual properties like ground plane size, colors, and materials.
 */

/**
 * Scene environment configuration (ground plane, water, etc.)
 */
export interface SceneConfig {
  /**
   * Multiplier for ground plane size relative to layout dimensions.
   * For example, 2.0 means the ground plane is 2x bigger than the layout.
   */
  groundPlaneScale: number;

  /**
   * Ground plane material color (default: white)
   */
  groundColor?: number;

  /**
   * Water plane material color (default: dark blue)
   */
  waterColor?: number;

  /**
   * Water plane opacity (0.0 to 1.0)
   */
  waterOpacity?: number;
}

export const DEFAULT_SCENE_CONFIG: SceneConfig = {
  groundPlaneScale: 2.0, // Ground is 1.8x the layout size
  groundColor: 0xffffff, // White
  waterColor: 0x0a3d62,  // Dark blue
  waterOpacity: 0.9
};

