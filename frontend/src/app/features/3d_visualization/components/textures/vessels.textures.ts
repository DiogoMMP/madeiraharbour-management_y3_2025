import { CanvasTexture, RepeatWrapping, LinearFilter } from 'three';

function createHullTexture(color = '#2c3e50', width = 1024, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // base
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);

  // horizontal stripe
  ctx.fillStyle = '#ecf0f1';
  ctx.fillRect(0, Math.floor(height * 0.6), width, Math.floor(height * 0.12));

  // rust spots
  ctx.fillStyle = 'rgba(120,40,20,0.3)';
  for (let i = 0; i < 30; i++) {
    ctx.beginPath();
    ctx.ellipse(Math.random() * width, Math.random() * height, 6 + Math.random() * 20, 3 + Math.random() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 4;
  tex.minFilter = LinearFilter;
  return tex;
}

function createDeckTexture(width = 1024, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7f8c8d';
  ctx.fillRect(0, 0, width, height);

  // painted lines
  ctx.strokeStyle = '#f1c40f';
  ctx.lineWidth = 6;
  for (let y = 40; y < height; y += 120) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(width - 20, y);
    ctx.stroke();
  }

  const img = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() - 0.5) * 6;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + v));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + v));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + v));
  }
  ctx.putImageData(img, 0, 0);

  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function createVesselTextures() {
  return {
    hull: createHullTexture('#2c3e50', 1024, 256),
    deck: createDeckTexture(1024, 512)
  };
}

export default createVesselTextures;
