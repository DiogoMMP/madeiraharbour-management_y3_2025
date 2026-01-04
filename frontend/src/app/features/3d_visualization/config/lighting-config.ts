/**
 * Lighting configuration for the 3D visualization scene.
 * Controls colors, intensities, and shadow settings for lights and renderer.
 */
import * as THREE from 'three';

export interface ShadowConfig {
  enabled: boolean;
  mapSize: number; // 1024 or 2048 typically
  bias: number; // negative to reduce shadow acne
  normalBias: number; // small positive value to push receiver
  cameraBounds: number; // half-size for directional light shadow camera frustum
  near: number;
  far: number;
  mapType?: THREE.ShadowMapType;
}

export interface AmbientConfig {
  color: number;
  intensity: number;
}

export interface HemisphereConfig {
  skyColor: number;
  groundColor: number;
  intensity: number;
}

export interface DirectionalConfig {
  color: number;
  intensity: number;
  position: { x: number; y: number; z: number };
}

export interface LightingConfig {
  ambient: AmbientConfig;
  hemisphere: HemisphereConfig;
  directionalKey: DirectionalConfig;
  shadows: ShadowConfig;
  showDirectionalHelper?: boolean; // when true, add DirectionalLightHelper for the key light
}

export const DEFAULT_LIGHTING_CONFIG: LightingConfig = {
  ambient: { color: 0xffffff, intensity: 0.35 },
  hemisphere: { skyColor: 0xb1e1ff, groundColor: 0x515151, intensity: 0.45 },
  directionalKey: { color: 0xffffff, intensity: 1.2, position: { x: 400, y: 1000, z: 300 } },
  shadows: {
    enabled: true,
    mapSize: 8192,
    bias: -0.0003,
    normalBias: 0.08,
    cameraBounds: 3500,
    near: 0.5,
    far: 6000,
    mapType: THREE.PCFSoftShadowMap
  },
  showDirectionalHelper: false
};
