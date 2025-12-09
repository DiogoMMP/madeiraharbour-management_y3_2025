import * as THREE from 'three';

/**
 * Create a text label as a THREE.Sprite that always faces the camera.
 * The label is rendered to an offscreen canvas to produce a texture with
 * a rounded-rectangle background and centered text.
 *
 * Parameters:
 * - text: String content to render on the label.
 * - options: Optional rendering options (font, colors, padding, scale).
 *
 * Returns:
 * - THREE.Sprite with transparent background and metadata used by hover effects.
 */
export function createLabelSprite(text: string, options?: { font?: string; fillStyle?: string; bgStyle?: string; padding?: number; scale?: { x: number; y: number } }): THREE.Sprite {
  const font = options?.font ?? 'bold 50px Arial';
  const fillStyle = options?.fillStyle ?? '#ffffff';
  const bgStyle = options?.bgStyle ?? 'rgba(0,0,0,0.65)';
  const padding = options?.padding ?? 12;
  const scale = options?.scale ?? { x: 250, y: 80 };

  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Background rounded rectangle
  const rectW = canvas.width - padding * 2;
  const rectH = canvas.height - padding * 2;
  const x = padding; const y = padding; const r = 28;
  ctx.fillStyle = bgStyle;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + rectW - r, y);
  ctx.quadraticCurveTo(x + rectW, y, x + rectW, y + r);
  ctx.lineTo(x + rectW, y + rectH - r);
  ctx.quadraticCurveTo(x + rectW, y + rectH, x + rectW - r, y + rectH);
  ctx.lineTo(x + r, y + rectH);
  ctx.quadraticCurveTo(x, y + rectH, x, y + rectH - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();

  // Text
  ctx.fillStyle = fillStyle;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scale.x, scale.y, 1);
  (sprite as any).userData = { isLabel: true, baseScale: { x: scale.x, y: scale.y } };
  sprite.renderOrder = 9999;
  sprite.visible = false;
  return sprite;
}
