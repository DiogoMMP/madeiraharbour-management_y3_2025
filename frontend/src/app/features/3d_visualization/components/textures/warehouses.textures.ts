import {
  CanvasTexture,
  RepeatWrapping,
  LinearFilter,
  NearestFilter,
  TextureLoader
} from 'three';

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v | 0));
}

function addMonochromeNoise(
  img: ImageData,
  strength = 10
) {
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.random() - 0.5) * strength;
    data[i] = clampByte(data[i] + n);
    data[i + 1] = clampByte(data[i + 1] + n);
    data[i + 2] = clampByte(data[i + 2] + n);
  }
}

function createCorrugatedMetalMaps(
  width = 1024,
  height = 256,
  ribs = 24
) {
  // COLOR MAP
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cctx = colorCanvas.getContext('2d')!;

  // base metal
  cctx.fillStyle = '#b5babf';
  cctx.fillRect(0, 0, width, height);

  const ribW = Math.max(3, Math.floor(width / (ribs * 2)));

  // ribs com gradiente para dar volume
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW * 2;
    const ribGrad = cctx.createLinearGradient(x, 0, x + ribW, 0);
    ribGrad.addColorStop(0.0, '#8e9498');
    ribGrad.addColorStop(0.35, '#caced2');
    ribGrad.addColorStop(0.65, '#f2f3f4');
    ribGrad.addColorStop(1.0, '#949aa0');
    cctx.fillStyle = ribGrad;
    cctx.fillRect(x, 0, ribW, height);
  }

  // sombra vertical suave (top/bottom)
  const vGrad = cctx.createLinearGradient(0, 0, 0, height);
  vGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
  vGrad.addColorStop(0.4, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.6, 'rgba(0,0,0,0)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
  cctx.fillStyle = vGrad;
  cctx.fillRect(0, 0, width, height);

  // ligeiras manchas horizontais (tipo sujidade da chuva)
  cctx.save();
  cctx.globalAlpha = 0.08;
  cctx.fillStyle = '#6d7378';
  for (let i = 0; i < 35; i++) {
    const y = Math.random() * height;
    const w = width * (0.3 + Math.random() * 0.7);
    const h = 2 + Math.random() * 3;
    const x = Math.random() * (width - w);
    cctx.fillRect(x, y, w, h);
  }
  cctx.restore();

  // manchas de ferrugem suaves perto da parte inferior
  cctx.save();
  cctx.globalAlpha = 0.12;
  for (let i = 0; i < 18; i++) {
    const baseY = height * (0.6 + Math.random() * 0.4);
    const baseX = Math.random() * width;
    const w = 20 + Math.random() * 80;
    const h = 10 + Math.random() * 40;
    const grad = cctx.createRadialGradient(
      baseX,
      baseY,
      0,
      baseX,
      baseY,
      Math.max(w, h)
    );
    grad.addColorStop(0, '#a55a2f');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cctx.fillStyle = grad;
    cctx.fillRect(baseX - w, baseY - h, w * 2, h * 2);
  }
  cctx.restore();

  // noise subtil
  const cImg = cctx.getImageData(0, 0, width, height);
  addMonochromeNoise(cImg, 8);
  cctx.putImageData(cImg, 0, 0);

  // ROUGHNESS MAP (branco = mais liso, escuro = mais rugoso)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = width;
  rCanvas.height = height;
  const rctx = rCanvas.getContext('2d')!;

  const baseRough = 210; // quase liso
  rctx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rctx.fillRect(0, 0, width, height);

  // zonas mais rugosas onde há ferrugem / sujidade
  rctx.save();
  rctx.globalAlpha = 1.0;
  for (let i = 0; i < 26; i++) {
    const baseY = height * (0.4 + Math.random() * 0.6);
    const baseX = Math.random() * width;
    const w = 20 + Math.random() * 90;
    const h = 15 + Math.random() * 60;
    const grad = rctx.createRadialGradient(
      baseX,
      baseY,
      0,
      baseX,
      baseY,
      Math.max(w, h)
    );
    grad.addColorStop(0, 'rgb(120,120,120)');
    grad.addColorStop(1, 'rgb(200,200,200)');
    rctx.fillStyle = grad;
    rctx.fillRect(baseX - w, baseY - h, w * 2, h * 2);
  }
  rctx.restore();

  // vertical streaks de roughness
  rctx.save();
  rctx.globalAlpha = 0.35;
  rctx.fillStyle = 'rgb(150,150,150)';
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * width;
    const w = 1 + Math.random() * 3;
    rctx.fillRect(x, 0, w, height);
  }
  rctx.restore();

  const rImg = rctx.getImageData(0, 0, width, height);
  addMonochromeNoise(rImg, 18);
  rctx.putImageData(rImg, 0, 0);

  // BUMP MAP (height map simples dos ribs)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bctx = bCanvas.getContext('2d')!;

  const baseHeight = 140;
  bctx.fillStyle = `rgb(${baseHeight},${baseHeight},${baseHeight})`;
  bctx.fillRect(0, 0, width, height);

  for (let i = 0; i < ribs; i++) {
    const x = i * ribW * 2;
    const ribGrad = bctx.createLinearGradient(x, 0, x + ribW, 0);
    ribGrad.addColorStop(0.0, 'rgb(100,100,100)');
    ribGrad.addColorStop(0.5, 'rgb(220,220,220)');
    ribGrad.addColorStop(1.0, 'rgb(100,100,100)');
    bctx.fillStyle = ribGrad;
    bctx.fillRect(x, 0, ribW, height);
  }

  const bImg = bctx.getImageData(0, 0, width, height);
  addMonochromeNoise(bImg, 6);
  bctx.putImageData(bImg, 0, 0);

  // Criar textures THREE
  const colorTex = new CanvasTexture(colorCanvas);
  colorTex.wrapS = colorTex.wrapT = RepeatWrapping;
  colorTex.minFilter = LinearFilter;
  colorTex.magFilter = LinearFilter;
  colorTex.anisotropy = 16; // High anisotropy for better detail at angles (roof view)

  const roughTex = new CanvasTexture(rCanvas);
  roughTex.wrapS = roughTex.wrapT = RepeatWrapping;
  roughTex.minFilter = LinearFilter;
  roughTex.magFilter = LinearFilter;
  roughTex.anisotropy = 16;

  const bumpTex = new CanvasTexture(bCanvas);
  bumpTex.wrapS = bumpTex.wrapT = RepeatWrapping;
  bumpTex.minFilter = LinearFilter;
  bumpTex.magFilter = NearestFilter; // Sharper bump details
  bumpTex.anisotropy = 16;

  return {
    color: colorTex,
    roughness: roughTex,
    bump: bumpTex
  };
}

function createPaintedWallMaps(
  color = '#f2f2f2',
  size = 1024
) {
  // COLOR MAP
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  // leve variação de tom
  const baseImg = ctx.getImageData(0, 0, size, size);
  addMonochromeNoise(baseImg, 10);
  ctx.putImageData(baseImg, 0, 0);

  // linhas de "placas" horizontais
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  const rows = 4;
  for (let i = 1; i < rows; i++) {
    const y = (size / rows) * i + (Math.random() - 0.5) * 6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.restore();

  // manchas verticais tipo escorridos / sujidade
  ctx.save();
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * size;
    const h = size * (0.2 + Math.random() * 0.6);
    const y = Math.random() * (size - h);
    const w = 2 + Math.random() * 6;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.3, 'rgba(140,140,140,0.4)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - w * 0.5, y, w, h);
  }
  ctx.restore();

  // sujidade mais forte perto do chão
  const bottomGrad = ctx.createLinearGradient(0, size * 0.6, 0, size);
  bottomGrad.addColorStop(0, 'rgba(0,0,0,0)');
  bottomGrad.addColorStop(1, 'rgba(70,70,70,0.22)');
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, size * 0.6, size, size * 0.4);

  const cTex = new CanvasTexture(canvas);
  cTex.wrapS = cTex.wrapT = RepeatWrapping;
  cTex.minFilter = LinearFilter;
  cTex.anisotropy = 4;

  // ROUGHNESS MAP
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;

  const baseR = 220; // liso
  rctx.fillStyle = `rgb(${baseR},${baseR},${baseR})`;
  rctx.fillRect(0, 0, size, size);

  // rugosidade extra perto do chão / manchas
  rctx.save();
  const rGrad = rctx.createLinearGradient(0, size * 0.55, 0, size);
  rGrad.addColorStop(0, 'rgb(210,210,210)');
  rGrad.addColorStop(1, 'rgb(150,150,150)');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, size * 0.55, size, size * 0.45);
  rctx.restore();

  // manchas irregulares
  rctx.save();
  rctx.globalAlpha = 0.9;
  rctx.fillStyle = 'rgb(165,165,165)';
  for (let i = 0; i < 30; i++) {
    const x = Math.random() * size;
    const y = size * (0.3 + Math.random() * 0.7);
    const w = 20 + Math.random() * 80;
    const h = 10 + Math.random() * 50;
    const g = rctx.createRadialGradient(
      x,
      y,
      0,
      x,
      y,
      Math.max(w, h)
    );
    g.addColorStop(0, 'rgb(140,140,140)');
    g.addColorStop(1, 'rgb(210,210,210)');
    rctx.fillStyle = g;
    rctx.fillRect(x - w, y - h, w * 2, h * 2);
  }
  rctx.restore();

  const rImg = rctx.getImageData(0, 0, size, size);
  addMonochromeNoise(rImg, 15);
  rctx.putImageData(rImg, 0, 0);

  const rTex = new CanvasTexture(rCanvas);
  rTex.wrapS = rTex.wrapT = RepeatWrapping;
  rTex.minFilter = LinearFilter;

  return {
    color: cTex,
    roughness: rTex
  };
}

export function createWarehouseTextures() {
  const textureLoader = new TextureLoader();

  // Carregar texturas de metal corrugado importadas
  const metalColorTexture = textureLoader.load('/textures/files/Metal_Corrugated_Color.jpg');
  metalColorTexture.wrapS = metalColorTexture.wrapT = RepeatWrapping;
  metalColorTexture.minFilter = LinearFilter;
  metalColorTexture.magFilter = LinearFilter;
  metalColorTexture.anisotropy = 16;

  const metalRoughnessTexture = textureLoader.load('/textures/files/Metal_Corrugated_Roughness.jpg');
  metalRoughnessTexture.wrapS = metalRoughnessTexture.wrapT = RepeatWrapping;
  metalRoughnessTexture.minFilter = LinearFilter;
  metalRoughnessTexture.magFilter = LinearFilter;
  metalRoughnessTexture.anisotropy = 16;

  const metalBumpTexture = textureLoader.load('/textures/files/Metal_Corrugated_Normal.jpg');
  metalBumpTexture.wrapS = metalBumpTexture.wrapT = RepeatWrapping;
  metalBumpTexture.minFilter = LinearFilter;
  metalBumpTexture.magFilter = NearestFilter;
  metalBumpTexture.anisotropy = 16;

  const metal = {
    color: metalColorTexture,
    roughness: metalRoughnessTexture,
    bump: metalBumpTexture
  };

  // Carregar texturas de parede pintada importadas
  const wallColorTexture = textureLoader.load('/textures/files/Painted_Wall_Color.jpg');
  wallColorTexture.wrapS = wallColorTexture.wrapT = RepeatWrapping;
  wallColorTexture.minFilter = LinearFilter;
  wallColorTexture.anisotropy = 4;

  const wallRoughnessTexture = textureLoader.load('/textures/files/Painted_Wall_Roughness.jpg');
  wallRoughnessTexture.wrapS = wallRoughnessTexture.wrapT = RepeatWrapping;
  wallRoughnessTexture.minFilter = LinearFilter;

  const wall = {
    color: wallColorTexture,
    roughness: wallRoughnessTexture
  };

  // Carregar texturas de concreto importadas
  const concreteColorTexture = textureLoader.load('/textures/files/Concrete045_8K-JPG_Color.jpg');
  concreteColorTexture.wrapS = concreteColorTexture.wrapT = RepeatWrapping;
  concreteColorTexture.minFilter = LinearFilter;
  concreteColorTexture.magFilter = LinearFilter;
  concreteColorTexture.anisotropy = 16;

  const concreteRoughnessTexture = textureLoader.load('/textures/files/Concrete045_8K-JPG_Roughness.jpg');
  concreteRoughnessTexture.wrapS = concreteRoughnessTexture.wrapT = RepeatWrapping;
  concreteRoughnessTexture.minFilter = LinearFilter;
  concreteRoughnessTexture.magFilter = LinearFilter;
  concreteRoughnessTexture.anisotropy = 16;

  const concreteBumpTexture = textureLoader.load('/textures/files/Concrete045_8K-JPG_Normal.jpg');
  concreteBumpTexture.wrapS = concreteBumpTexture.wrapT = RepeatWrapping;
  concreteBumpTexture.minFilter = LinearFilter;
  concreteBumpTexture.magFilter = LinearFilter;
  concreteBumpTexture.anisotropy = 16;

  const concrete = {
    color: concreteColorTexture,
    roughness: concreteRoughnessTexture,
    bump: concreteBumpTexture,
  };

  return {
    metal,
    wall,
    concrete
  };
}

export default createWarehouseTextures;
