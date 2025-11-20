import { CanvasTexture, RepeatWrapping, LinearFilter, NearestFilter } from 'three';

function clamp(v: number) {
  return Math.max(0, Math.min(255, v | 0));
}

function addNoise(img: ImageData, intensity = 15) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * intensity;
    d[i] = clamp(d[i] + n);
    d[i + 1] = clamp(d[i + 1] + n);
    d[i + 2] = clamp(d[i + 2] + n);
  }
}

/* ---------------------------------------------------
   REALISTIC ASPHALT / YARD FLOOR
---------------------------------------------------- */
function createAsphaltTexture(
  baseColor = '#555a5e',
  size = 1024,
  gridSize = 64
) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base asphalt color
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Asphalt grain noise
  const img = ctx.getImageData(0, 0, size, size);
  addNoise(img, 25);
  ctx.putImageData(img, 0, 0);

  // Fine grain using small dots
  ctx.fillStyle = 'rgba(20,20,20,0.35)';
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, 1, 1);
  }

  // Rubber tire marks (soft strokes)
  ctx.save();
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 30; i++) {
    const x = (Math.random() * size) - size * 0.2;
    const y = Math.random() * size;
    const w = size * (0.3 + Math.random() * 0.4);
    const h = 8 + Math.random() * 14;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y - h / 2, w, h);
  }
  ctx.restore();

  // Oil stains randomly scattered
  ctx.save();
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 20; i++) {
    const r = 30 + Math.random() * 60;
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(10,10,10,0.7)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();

  // Yard grid lines (painted markings)
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;

  for (let x = 0; x <= size; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(size, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Wear on grid lines
  const wear = ctx.getImageData(0, 0, size, size);
  addNoise(wear, 8);
  ctx.putImageData(wear, 0, 0);

  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearFilter;
  tex.anisotropy = 4;

  return tex;
}

/* ---------------------------------------------------
   HIGH-DETAIL CONTAINER COLOR STRIPES
---------------------------------------------------- */
function createContainerStripeTexture(
  colors: string[] = ['#b33a2b', '#225f9b', '#207a52'],
  width = 1024,
  height = 96
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const seg = width / colors.length;

  // Painted stripes
  for (let i = 0; i < colors.length; i++) {
    const base = colors[i];
    const darker = '#00000022';

    // gradient for paint depth
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, base);
    grad.addColorStop(1, darker);

    ctx.fillStyle = grad;
    ctx.fillRect(i * seg, 0, seg, height);
  }

  // Add subtle horizontal brushing (paint texture)
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#000';
  for (let i = 0; i < 60; i++) {
    const y = Math.random() * height;
    const w = 50 + Math.random() * width * 0.7;
    const h = 1 + Math.random() * 2;
    const x = Math.random() * width;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // Add vertical dirt streaks
  ctx.save();
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * width;
    const h = height * (0.3 + Math.random() * 0.7);
    const w = 1 + Math.random() * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x, Math.random() * (height - h), w, h);
  }
  ctx.restore();

  // Add noise for physical paint roughness
  const img = ctx.getImageData(0, 0, width, height);
  addNoise(img, 15);
  ctx.putImageData(img, 0, 0);

  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.minFilter = LinearFilter;
  tex.anisotropy = 4;

  return tex;
}

/* ---------------------------------------------------
   EXPORT
---------------------------------------------------- */
export function createContainerYardTextures() {
  return {
    ground: createAsphaltTexture('#5e6469', 1024, 64),
    containerStripe: createContainerStripeTexture(
      ['#b33a2b', '#225f9b', '#207a52'],
      1024,
      96
    )
  };
}

export default createContainerYardTextures;
