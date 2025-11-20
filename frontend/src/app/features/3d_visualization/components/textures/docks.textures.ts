import { CanvasTexture, RepeatWrapping, LinearFilter } from 'three';

function createPlankTexture(width = 1024, height = 256, plankCount = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // base wood color
  ctx.fillStyle = '#8b6a4f';
  ctx.fillRect(0, 0, width, height);

  const plankW = Math.floor(width / plankCount);
  for (let i = 0; i < plankCount; i++) {
    const x = i * plankW;
    // darker stripe
    ctx.fillStyle = i % 2 === 0 ? '#7a553c' : '#8f6f55';
    ctx.fillRect(x, 0, plankW, height);
    // knots
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let k = 0; k < 3; k++) {
      const ky = Math.random() * height;
      ctx.beginPath();
      ctx.ellipse(x + Math.random() * plankW, ky, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // seams
  ctx.strokeStyle = '#5a3f2e';
  ctx.lineWidth = 2;
  for (let i = 1; i < plankCount; i++) {
    const x = i * plankW + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.minFilter = LinearFilter;
  return tex;
}

function createConcreteTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9aa0a3';
  ctx.fillRect(0, 0, size, size);

  // speckles
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() - 0.5) * 40;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + v));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + v));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + v));
  }
  ctx.putImageData(img, 0, 0);

  // stains
  ctx.fillStyle = 'rgba(30,30,30,0.06)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(Math.random() * size, Math.random() * size, 20 + Math.random() * 40, 10 + Math.random() * 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function createDockTextures() {
  return {
    planks: createPlankTexture(1024, 256, 12),
    concrete: createConcreteTexture(512)
  };
}

export default createDockTextures;
