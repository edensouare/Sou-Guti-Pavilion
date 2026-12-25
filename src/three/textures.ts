import * as THREE from 'three';
import { assetUrl } from '../utils/assets';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(5, 4, 4, 0.72)');
  grad.addColorStop(0.45, 'rgba(5, 4, 4, 0.34)');
  grad.addColorStop(0.8, 'rgba(5, 4, 4, 0.08)');
  grad.addColorStop(1, 'rgba(5, 4, 4, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createTravertineTextures(maxAnisotropy: number) {
  // Aged charcoal-limestone checkered & veined cathedral stone floor
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = mulberry32(101);
  ctx.fillStyle = '#3A3632';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#A0A0A0';
  bCtx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tileSize = size / tiles;

  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const x = col * tileSize;
      const y = row * tileSize;
      const isDark = (row + col) % 2 === 0;
      const base = isDark ? 48 : 84;
      const shade = base + Math.floor((rand() - 0.5) * 12);
      ctx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 6})`;
      ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);

      for (let v = 0; v < 20; v++) {
        const vy = y + 6 + rand() * (tileSize - 12);
        const alpha = 0.05 + rand() * 0.08;
        ctx.fillStyle =
          rand() > 0.5
            ? `rgba(180,170,158,${alpha})`
            : `rgba(16,14,12,${alpha * 1.5})`;
        ctx.fillRect(x + 3, vy, tileSize - 6, 1 + rand() * 3);
        bCtx.fillStyle = `rgba(130,130,130,${alpha * 1.4})`;
        bCtx.fillRect(x + 3, vy, tileSize - 6, 1.5);
      }

      ctx.strokeStyle = 'rgba(18, 16, 15, 0.7)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
      bCtx.strokeStyle = '#282828';
      bCtx.lineWidth = 4;
      bCtx.strokeRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
    }
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy, 4, 4),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy, 4, 4),
  };
}

export function createHerringboneOakTextures(maxAnisotropy: number) {
  // Deep smoked ebonized walnut parquet
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = mulberry32(202);
  ctx.fillStyle = '#2D2018';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7A7A7A';
  rCtx.fillRect(0, 0, size, size);

  const plankW = 64;
  const plankH = 16;

  for (let y = 0; y < size; y += plankH) {
    const offset = ((y / plankH) % 2) * (plankW / 2);
    for (let x = -plankW; x < size + plankW; x += plankW) {
      const tone = rand();
      const r = Math.floor(54 + tone * 24);
      const g = Math.floor(38 + tone * 17);
      const b = Math.floor(28 + tone * 13);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);

      ctx.fillStyle = 'rgba(18, 10, 6, 0.28)';
      for (let gLine = 0; gLine < 3; gLine++) {
        ctx.fillRect(x + offset + 2, y + 3 + gLine * 4, plankW - 4, 1);
      }

      const roughVal = Math.floor(90 + tone * 55);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);
    }
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy, 5, 5),
    roughnessMap: configureDataTexture(roughCanvas, maxAnisotropy, 5, 5),
  };
}

export function createDarkSlateTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = mulberry32(303);
  ctx.fillStyle = '#1B1A19';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const w = size / cols;
  const h = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * w;
      const y = r * h;
      const v = 24 + Math.floor(rand() * 12);
      ctx.fillStyle = `rgb(${v + 2},${v},${v + 1})`;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

      for (let s = 0; s < 22; s++) {
        ctx.fillStyle = `rgba(255,255,255,${0.012 + rand() * 0.02})`;
        ctx.beginPath();
        ctx.ellipse(
          x + rand() * w,
          y + rand() * h,
          10 + rand() * 26,
          4 + rand() * 12,
          rand() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      bCtx.strokeStyle = '#252525';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy, 4, 4),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy, 4, 4),
  };
}

export function createGothicStoneWallTextures(
  hexColor: string,
  maxAnisotropy: number
) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rand = mulberry32(414);

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#9E9E9E';
  bCtx.fillRect(0, 0, size, size);

  // Subtle ashlar stone masonry courses
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const shift = (r % 2) * (colW / 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + shift;
      const y = r * rowH;
      const alpha = (rand() - 0.5) * 0.09;
      ctx.fillStyle =
        alpha > 0 ? `rgba(255,248,238,${alpha})` : `rgba(0,0,0,${-alpha})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      ctx.strokeStyle = 'rgba(10, 9, 8, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);

      bCtx.strokeStyle = '#4A4A4A';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);
    }
  }

  // Aged patina & mottled plaster variation
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 3 + rand() * 14;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.032)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 3, 2),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy, 3, 2),
  };
}

export function createPlasterTexture(
  hexColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(404);

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 2 + rand() * 12;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.035)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(canvas, maxAnisotropy, 3, 2);
}

export function createFlagstoneTextures(maxAnisotropy: number) {
  // Weathered dark gothic abbey flagstones with moss-tinted joints
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rand = mulberry32(505);

  ctx.fillStyle = '#333632';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#989898';
  bCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const h = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3 + (r % 2);
    const w = size / cols;
    for (let c = 0; c < cols; c++) {
      const shade = 74 + Math.floor((rand() - 0.5) * 20);
      ctx.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 4})`;
      ctx.fillRect(c * w + 3, r * h + 3, w - 6, h - 6);
      // Mossy joint tint
      ctx.strokeStyle = 'rgba(46, 62, 42, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(c * w + 2, r * h + 2, w - 4, h - 4);
      bCtx.strokeStyle = '#353535';
      bCtx.lineWidth = 4;
      bCtx.strokeRect(c * w + 2, r * h + 2, w - 4, h - 4);
    }
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy, 5, 4),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy, 5, 4),
  };
}

export function createMeadowLawnTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  // Deep gothic midnight-moss & clover turf
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(606);

  ctx.fillStyle = '#253321';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const g = 46 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.65)}, ${g}, ${Math.floor(g * 0.55)}, 0.48)`;
    ctx.fillRect(x, y, 2 + rand() * 3, 5 + rand() * 8);
  }

  return configureColorTexture(canvas, maxAnisotropy, 18, 18);
}

export function createBrassDialTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#B8914B';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#3B2A0F';
  for (let i = 0; i < 72; i++) {
    const x = (i / 72) * size;
    const len = i % 6 === 0 ? 48 : 24;
    ctx.lineWidth = i % 6 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, len);
    ctx.moveTo(x, size);
    ctx.lineTo(x, size - len);
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createPorcelainGlazeTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EAE6DC';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#192F6D';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 72);
  ctx.lineTo(size, 72);
  ctx.moveTo(0, 430);
  ctx.lineTo(size, 430);
  ctx.stroke();

  ctx.strokeStyle = '#213F8C';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const cx = (i + 0.5) * (size / 6);
    ctx.beginPath();
    ctx.moveTo(cx, 390);
    ctx.bezierCurveTo(cx - 28, 300, cx + 32, 220, cx, 130);
    ctx.stroke();

    ctx.fillStyle = 'rgba(25, 47, 109, 0.8)';
    for (let b = 0; b < 4; b++) {
      const ly = 165 + b * 52;
      const side = b % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(cx + side * 18, ly, 16, 7, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createSteleReliefTexture(maxAnisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#383532';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#1C1A19';
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 32, size - 64, size - 64);

  ctx.fillStyle = '#5C5752';
  for (let row = 0; row < 5; row++) {
    const y = 76 + row * 78;
    ctx.fillRect(58, y, size - 116, 4);
    for (let col = 0; col < 6; col++) {
      const x = 66 + col * 66;
      if ((row + col) % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x + 20, y + 32, 16, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(x + 6, y + 18, 28, 28);
      }
    }
  }

  return {
    map: configureColorTexture(canvas, maxAnisotropy, 1, 1),
    bumpMap: configureDataTexture(canvas, maxAnisotropy, 1, 1),
  };
}

export function createPlaceholderPaintingTexture(
  motifIndex: number,
  title: string,
  accessionNumber: string,
  aspectRatio: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const base = 768;
  const w = aspectRatio >= 1 ? base : Math.round(base * aspectRatio);
  const h = aspectRatio >= 1 ? Math.round(base / aspectRatio) : base;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(900 + motifIndex * 37);

  // Dark aged chiaroscuro oil canvas base
  ctx.fillStyle = '#1E1A18';
  ctx.fillRect(0, 0, w, h);

  switch (motifIndex % 10) {
    case 0: {
      // Equinox Chiaroscuro in Crimson & Gold
      const grad = ctx.createRadialGradient(
        w * 0.48,
        h * 0.45,
        20,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.65
      );
      grad.addColorStop(0, '#4A2C2A');
      grad.addColorStop(0.55, '#241B1A');
      grad.addColorStop(1, '#120F0E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#C99B49';
      ctx.beginPath();
      ctx.arc(w * 0.38, h * 0.5, Math.min(w, h) * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7D2927';
      ctx.beginPath();
      ctx.arc(w * 0.58, h * 0.45, Math.min(w, h) * 0.26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#E0C07A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w * 0.48, h * 0.48, Math.min(w, h) * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 1: {
      // Gothic Lancet Arch
      ctx.fillStyle = '#171514';
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.4, 10, w * 0.5, h * 0.45, w * 0.5);
      glow.addColorStop(0, '#9E7444');
      glow.addColorStop(0.5, '#3E2B22');
      glow.addColorStop(1, '#141211');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(w * 0.24, h * 0.88);
      ctx.lineTo(w * 0.24, h * 0.48);
      ctx.quadraticCurveTo(w * 0.24, h * 0.2, w * 0.5, h * 0.14);
      ctx.quadraticCurveTo(w * 0.76, h * 0.2, w * 0.76, h * 0.48);
      ctx.lineTo(w * 0.76, h * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#C9A45C';
      ctx.lineWidth = 4;
      ctx.stroke();
      break;
    }
    case 2: {
      // Nocturnal Botanical Herbarium
      ctx.fillStyle = '#1B201C';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#7A6845';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      ctx.strokeStyle = '#7C9674';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.85);
      ctx.bezierCurveTo(w * 0.45, h * 0.55, w * 0.56, h * 0.35, w * 0.5, h * 0.16);
      ctx.stroke();

      ctx.fillStyle = '#8F3338';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.2, w * 0.09, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4B6E52';
      for (let i = 1; i < 8; i++) {
        const y = h * (0.24 + i * 0.075);
        const side = i % 2 === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.ellipse(w * 0.5 + side * w * 0.14, y, w * 0.13, h * 0.032, side * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 3: {
      // Storm Horizon Triptych
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1B2230');
      sky.addColorStop(0.52, '#4A4348');
      sky.addColorStop(0.55, '#9E6E46');
      sky.addColorStop(0.6, '#272E25');
      sky.addColorStop(1, '#121512');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(218,190,130,0.4)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w / 3, 0);
      ctx.lineTo(w / 3, h);
      ctx.moveTo((2 * w) / 3, 0);
      ctx.lineTo((2 * w) / 3, h);
      ctx.stroke();
      break;
    }
    case 4: {
      // Nocturne in Indigo & Gold Leaf
      ctx.fillStyle = '#111829';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1B2844';
      ctx.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.76);
      ctx.fillStyle = '#D4AF5A';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.38, Math.min(w, h) * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D4AF5A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.15, h * 0.7);
      ctx.lineTo(w * 0.85, h * 0.7);
      ctx.stroke();
      break;
    }
    case 5: {
      // Gothic Rose Window Study
      ctx.fillStyle = '#191619';
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.48;
      const r = Math.min(w, h) * 0.34;
      ctx.strokeStyle = '#C9A45C';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      const glassColors = ['#7E262E', '#243C6E', '#305B45', '#B27C35'];
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.fillStyle = glassColors[i % glassColors.length];
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r * 0.88, ang, ang + Math.PI / 4.4);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 6: {
      // Still Life on Dark Oak
      ctx.fillStyle = '#1F1A17';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2E241E';
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      const colors = ['#8F3C2E', '#3A4B45', '#C08A4B'];
      [0.3, 0.52, 0.72].forEach((px, idx) => {
        ctx.fillStyle = colors[idx];
        ctx.beginPath();
        ctx.ellipse(w * px, h * 0.55, w * 0.09, h * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(w * px - w * 0.03, h * 0.35, w * 0.06, h * 0.1);
      });
      break;
    }
    case 7: {
      // Chiaroscuro Vault
      ctx.fillStyle = '#141210';
      ctx.fillRect(0, 0, w, h);
      const light = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.5, w * 0.55);
      light.addColorStop(0, '#E2C99A');
      light.addColorStop(0.5, '#5B4937');
      light.addColorStop(1, '#12100E');
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.58, w * 0.34, Math.PI, 0);
      ctx.lineTo(w * 0.84, h * 0.92);
      ctx.lineTo(w * 0.16, h * 0.92);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 8: {
      // Antique Celestial Parchment Map
      ctx.fillStyle = '#2B241C';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(205, 175, 115, 0.32)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo((w * i) / 6, 0);
        ctx.lineTo((w * i) / 6, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, (h * i) / 6);
        ctx.lineTo(w, (h * i) / 6);
        ctx.stroke();
      }
      ctx.strokeStyle = '#C99B49';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.1, h * 0.45);
      ctx.bezierCurveTo(w * 0.35, h * 0.25, w * 0.62, h * 0.7, w * 0.9, h * 0.38);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.32, 34, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default: {
      // Monolith & Eclipse
      ctx.fillStyle = '#161414';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#D9B66C';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.36, w * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0D0C0C';
      ctx.fillRect(w * 0.34, h * 0.28, w * 0.32, h * 0.58);
      break;
    }
  }

  // Subtle oil-canvas weave
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 1400; i++) {
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Quiet bottom-right museum placeholder stamp
  ctx.fillStyle = 'rgba(235, 224, 204, 0.55)';
  ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${accessionNumber} · PLACEHOLDER`, w - 22, h - 20);
  ctx.textAlign = 'left';
  ctx.fillText(title.slice(0, 32), 22, h - 20);

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createPlaidRibbonTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm ochre-amber base matching the plaid ribbons
  ctx.fillStyle = '#C97B2E';
  ctx.fillRect(0, 0, size, size);

  // Horizontal & vertical tartan stripes (yellow, cream, charcoal, rust)
  const stripes = [
    { pos: 16, w: 28, color: 'rgba(232, 198, 112, 0.75)' },
    { pos: 54, w: 10, color: 'rgba(28, 25, 22, 0.82)' },
    { pos: 72, w: 22, color: 'rgba(242, 232, 208, 0.65)' },
    { pos: 112, w: 14, color: 'rgba(42, 46, 38, 0.8)' },
    { pos: 144, w: 32, color: 'rgba(218, 146, 58, 0.7)' },
    { pos: 192, w: 12, color: 'rgba(24, 22, 20, 0.85)' },
    { pos: 214, w: 24, color: 'rgba(235, 214, 152, 0.7)' },
  ];

  stripes.forEach((s) => {
    ctx.fillStyle = s.color;
    ctx.fillRect(0, s.pos, size, s.w);
    ctx.fillRect(s.pos, 0, s.w, size);
  });

  // Fine woven thread lines
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createRibbedSockTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DBD6CC';
  ctx.fillRect(0, 0, size, size);

  // Vertical knit ribbing
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(130, 122, 112, 0.38)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(255, 252, 245, 0.35)';
    ctx.fillRect(x + 2, 0, 2, size);
  }

  // Subtle horizontal knit rows
  ctx.fillStyle = 'rgba(110, 102, 92, 0.14)';
  for (let y = 0; y < size; y += 4) {
    ctx.fillRect(0, y, size, 1);
  }

  return configureColorTexture(canvas, maxAnisotropy, 2, 2);
}

export function createPaintedWoodTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#E6C2AC');
  grad.addColorStop(0.5, '#DFB49C');
  grad.addColorStop(1, '#D5A790');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Very subtle wood grain & soft blush undertones
  ctx.fillStyle = 'rgba(196, 128, 110, 0.08)';
  for (let y = 0; y < size; y += 6) {
    ctx.fillRect(0, y, size, 2);
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createChessboardTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(808);

  ctx.fillStyle = '#252320';
  ctx.fillRect(0, 0, size, size);

  const sq = size / 8;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * sq;
      const y = row * sq;
      const isLight = (row + col) % 2 === 0;

      if (isLight) {
        const base = 204 + Math.floor((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${base + 4}, ${base - 2}, ${base - 14})`;
        ctx.fillRect(x, y, sq, sq);

        // Subtle marble veining
        ctx.strokeStyle = 'rgba(130, 122, 110, 0.22)';
        ctx.lineWidth = 1.6;
        for (let v = 0; v < 4; v++) {
          ctx.beginPath();
          const vx = x + rand() * sq;
          const vy = y + rand() * sq;
          ctx.moveTo(x + 2, vy);
          ctx.quadraticCurveTo(vx, vy + (rand() - 0.5) * 32, x + sq - 2, y + rand() * sq);
          ctx.stroke();
        }
      } else {
        const base = 28 + Math.floor((rand() - 0.5) * 8);
        ctx.fillStyle = `rgb(${base}, ${base + 1}, ${base + 4})`;
        ctx.fillRect(x, y, sq, sq);

        // Subtle slate quartz flecks
        for (let f = 0; f < 16; f++) {
          ctx.fillStyle = `rgba(180, 186, 198, ${0.03 + rand() * 0.05})`;
          ctx.fillRect(x + rand() * sq, y + rand() * sq, 2 + rand() * 5, 1.5);
        }
      }

      // Fine aged brass/grout inlay seam around each square
      ctx.strokeStyle = 'rgba(128, 102, 54, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, sq - 2, sq - 2);
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createFrogGlazeTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(3141);

  // Rich bright park-frog green base
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#58D624');
  grad.addColorStop(0.55, '#3DB814');
  grad.addColorStop(1, '#2D9A0E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic painted fiberglass dimpling & frog-skin mottling
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 14;
    const light = rand() > 0.48;
    ctx.fillStyle = light
      ? `rgba(128, 240, 64, ${0.04 + rand() * 0.08})`
      : `rgba(24, 108, 8, ${0.05 + rand() * 0.09})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine lacquer micro-speckle
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(200,255,140,0.06)' : 'rgba(18,84,6,0.07)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createOrchidPetalTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(9387);

  // Soft blush-pink petal gradient radiating up from throat (bottom center)
  const bg = ctx.createRadialGradient(
    size * 0.5,
    size * 0.92,
    size * 0.04,
    size * 0.5,
    size * 0.45,
    size * 0.62
  );
  bg.addColorStop(0, '#B9487A');
  bg.addColorStop(0.28, '#DE86AE');
  bg.addColorStop(0.68, '#F2B8D2');
  bg.addColorStop(1, '#FAD9E8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Delicate branching Phalaenopsis veins radiating from the petal base
  const veinCount = 24;
  for (let i = 0; i < veinCount; i++) {
    const t = (i / (veinCount - 1)) * 2 - 1; // -1..1
    const startX = size * 0.5 + t * 22;
    const startY = size * 0.96;
    const endX = size * 0.5 + t * size * 0.47;
    const endY = size * (0.08 + Math.abs(t) * 0.24);
    const ctrlX = size * 0.5 + t * size * 0.24 + (rand() - 0.5) * 14;
    const ctrlY = size * 0.52;

    ctx.strokeStyle = `rgba(148, 42, 92, ${0.22 + (1 - Math.abs(t)) * 0.18})`;
    ctx.lineWidth = 1.6 + (1 - Math.abs(t)) * 1.1;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();

    // Fine lateral veinlet fork
    ctx.strokeStyle = 'rgba(156, 52, 102, 0.14)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo((startX + endX) * 0.5, (startY + endY) * 0.52);
    ctx.lineTo(endX + t * 26, endY + 28);
    ctx.stroke();
  }

  // Soft throat blush spots
  for (let i = 0; i < 42; i++) {
    const ang = -Math.PI * 0.85 + rand() * Math.PI * 0.7;
    const dist = 20 + rand() * 88;
    const sx = size * 0.5 + Math.cos(ang) * dist;
    const sy = size * 0.9 + Math.sin(ang) * dist * 0.75;
    ctx.fillStyle = `rgba(148, 30, 82, ${0.12 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createBagelLumpFurTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(1789);

  // Warm terracotta-clay & umber fur base
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#7D4E37');
  grad.addColorStop(0.5, '#6C422E');
  grad.addColorStop(1, '#583322');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft clay tonal mottling
  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 24;
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(156, 102, 72, ${0.06 + rand() * 0.08})`
        : `rgba(54, 28, 18, ${0.06 + rand() * 0.09})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-carved vertical/slightly curved fur striations matching the terracotta sculpture
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 14 + rand() * 34;
    const tilt = (rand() - 0.5) * 9;
    const isHighlight = rand() > 0.46;
    ctx.strokeStyle = isHighlight
      ? `rgba(168, 114, 82, ${0.18 + rand() * 0.24})`
      : `rgba(44, 21, 13, ${0.22 + rand() * 0.28})`;
    ctx.lineWidth = 1.0 + rand() * 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + tilt * 0.5, y + len * 0.5, x + tilt, y + len);
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createBagelLumpFurBumpTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(1789);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 14 + rand() * 34;
    const tilt = (rand() - 0.5) * 9;
    const isRidge = rand() > 0.48;
    const lum = isRidge ? 180 + Math.floor(rand() * 65) : 32 + Math.floor(rand() * 55);
    ctx.strokeStyle = `rgba(${lum}, ${lum}, ${lum}, 0.52)`;
    ctx.lineWidth = 1.2 + rand() * 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + tilt * 0.5, y + len * 0.5, x + tilt, y + len);
    ctx.stroke();
  }

  return configureDataTexture(canvas, maxAnisotropy, 1, 1);
}

export function createBagelLumpPlacardTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EAE6DA';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#33302A';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  ctx.fillStyle = '#252320';
  ctx.font = '600 50px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('The Bagel Lump', canvas.width / 2, canvas.height / 2 + 2);

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createButterflyWingTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4019);

  // Rich warm umber-chestnut wing base with russet root blush (matching IMG_4019 & IMG_6674)
  const bg = ctx.createRadialGradient(
    size * 0.08,
    size * 0.52,
    size * 0.04,
    size * 0.5,
    size * 0.5,
    size * 0.85
  );
  bg.addColorStop(0, '#96564C');
  bg.addColorStop(0.28, '#6B4A3C');
  bg.addColorStop(0.68, '#4E382D');
  bg.addColorStop(1, '#33241D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Fine velvety wing scale stipple
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(155, 122, 102, 0.1)' : 'rgba(22, 14, 10, 0.1)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Diagonal row of bold creamy-ivory segmented spots/patches (Clipper/Nymphalid pattern)
  const patches: Array<[number, number, number, number, number]> = [
    [0.42, 0.24, 0.095, 0.054, -0.45],
    [0.5, 0.34, 0.105, 0.058, -0.35],
    [0.57, 0.45, 0.098, 0.055, -0.22],
    [0.61, 0.56, 0.082, 0.05, -0.12],
    [0.64, 0.67, 0.068, 0.046, 0.0],
    // Outer sub-apical white flecks
    [0.74, 0.26, 0.048, 0.028, -0.4],
    [0.79, 0.36, 0.045, 0.026, -0.25],
    [0.82, 0.46, 0.04, 0.024, -0.15],
  ];
  patches.forEach(([px, py, rx, ry, rot]) => {
    ctx.save();
    ctx.translate(px * size, py * size);
    ctx.rotate(rot);
    const pGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * size);
    pGrad.addColorStop(0, 'rgba(255, 250, 238, 0.98)');
    pGrad.addColorStop(0.75, 'rgba(238, 228, 208, 0.92)');
    pGrad.addColorStop(1, 'rgba(182, 162, 142, 0.2)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * size, ry * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Crisp cream-white scalloped border crescent spots along outer margin
  for (let i = 0; i < 8; i++) {
    const sy = 0.14 + (i / 7) * 0.72;
    const sx = 0.89 - Math.pow(Math.abs(sy - 0.5), 1.6) * 0.12;
    ctx.fillStyle = 'rgba(245, 236, 218, 0.86)';
    ctx.beginPath();
    ctx.ellipse(sx * size, sy * size, 12, 19, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Branching dark charcoal wing veins radiating from wing root
  ctx.strokeStyle = 'rgba(24, 16, 12, 0.86)';
  ctx.lineCap = 'round';
  for (let v = 0; v < 9; v++) {
    const t = v / 8;
    const endY = (0.1 + t * 0.82) * size;
    const endX = size * 0.98;
    ctx.lineWidth = v < 2 ? 4.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(0, size * (0.45 + (t - 0.5) * 0.24));
    ctx.quadraticCurveTo(size * 0.48, size * (0.38 + t * 0.25), endX, endY);
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

export function createCanteraStoneTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(417);

  ctx.fillStyle = '#6A4E34';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const palette = ['#64482F', '#725438', '#5B412A', '#7A5B3E', '#6D5035'];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const tone = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = tone;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Subtle warm highlight at upper stone lip & deeper shadow at lower course lip
      const grad = ctx.createLinearGradient(x, y, x, y + rowH);
      grad.addColorStop(0, 'rgba(182, 144, 98, 0.14)');
      grad.addColorStop(0.25, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, 'rgba(24, 15, 9, 0.24)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }

    // Recessed dark mortar joint
    ctx.fillStyle = 'rgba(34, 22, 13, 0.62)';
    ctx.fillRect(0, r * rowH - 1.5, size, 3);
  }

  // Vertical mortar joints matching staggered rows
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = 0; c <= cols; c++) {
      const vx = ((c * colW + offset) % size + size) % size;
      ctx.fillStyle = 'rgba(34, 22, 13, 0.56)';
      ctx.fillRect(vx - 1.5, r * rowH, 3, rowH);
    }
  }

  // Fine sandstone mineral grain & nocturnal soot patina
  for (let i = 0; i < 3800; i++) {
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(30, 20, 12, 0.16)' : 'rgba(196, 158, 110, 0.12)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Subtle vertical rainwater weathering streaks
  for (let s = 0; s < 28; s++) {
    const sx = rand() * size;
    const sy = rand() * size * 0.6;
    const sh = 60 + rand() * 160;
    const wGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    wGrad.addColorStop(0, 'rgba(24, 16, 10, 0.16)');
    wGrad.addColorStop(1, 'rgba(24, 16, 10, 0)');
    ctx.fillStyle = wGrad;
    ctx.fillRect(sx, sy, 3 + rand() * 6, sh);
  }

  return configureColorTexture(canvas, maxAnisotropy, 2, 2);
}

export function createCanteraStoneBumpTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(419);

  ctx.fillStyle = '#9E9E9E';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const v = 148 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, r * rowH - 2, size, 4);
  }

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? colW * 0.5 : 0;
    for (let c = 0; c <= cols; c++) {
      const vx = ((c * colW + offset) % size + size) % size;
      ctx.fillStyle = '#464646';
      ctx.fillRect(vx - 1.5, r * rowH, 3, rowH);
    }
  }

  for (let i = 0; i < 4200; i++) {
    const p = rand() > 0.5 ? 'rgba(235,235,235,0.18)' : 'rgba(55,55,55,0.22)';
    ctx.fillStyle = p;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return configureDataTexture(canvas, maxAnisotropy, 2, 2);
}

export function createCathedralSpireTileTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(433);

  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0, '#7E5420');
  baseGrad.addColorStop(0.5, '#996A29');
  baseGrad.addColorStop(1, '#6E481B');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal ceramic tile diamond mosaic characteristic of Guadalajara Cathedral spires
  const step = 32;
  for (let y = -step; y < size + step; y += step) {
    for (let x = -step; x < size + step; x += step) {
      const isAlt = ((Math.round(x / step) + Math.round(y / step)) & 1) === 0;
      const jitter = Math.floor((rand() - 0.5) * 18);
      const r = Math.min(255, Math.max(0, (isAlt ? 168 : 138) + jitter));
      const g = Math.min(255, Math.max(0, (isAlt ? 116 : 90) + Math.floor(jitter * 0.7)));
      const b = Math.min(255, Math.max(0, (isAlt ? 44 : 32) + Math.floor(jitter * 0.35)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;

      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, y);
      ctx.lineTo(x + step, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step);
      ctx.lineTo(x, y + step * 0.5);
      ctx.closePath();
      ctx.fill();

      // Subtle ceramic glaze highlight on upper facet
      ctx.fillStyle = 'rgba(232, 184, 96, 0.14)';
      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, y + 2);
      ctx.lineTo(x + step - 3, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step * 0.45);
      ctx.lineTo(x + 3, y + step * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(38, 22, 10, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Aged atmospheric patina stipple
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(28, 16, 7, 0.14)' : 'rgba(220, 174, 90, 0.08)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return configureColorTexture(canvas, maxAnisotropy, 3, 5);
}

export function createChalkHeartStoneTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = mulberry32(2787);

  // 1. Weathered dark slate / charcoal concrete base
  const bgGrad = ctx.createLinearGradient(0, 0, size * 0.25, size);
  bgGrad.addColorStop(0, '#535d61');
  bgGrad.addColorStop(0.38, '#465054');
  bgGrad.addColorStop(0.74, '#3e474b');
  bgGrad.addColorStop(1, '#4c565a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#868686';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#E4E4E4';
  rCtx.fillRect(0, 0, size, size);

  // Mottled mineral stone patches & weathered surface variation
  for (let i = 0; i < 420; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 12 + rand() * 54;
    const light = rand() > 0.48;
    const alpha = 0.025 + rand() * 0.045;
    ctx.fillStyle = light
      ? `rgba(116, 128, 132, ${alpha})`
      : `rgba(34, 40, 42, ${alpha * 1.2})`;
    ctx.beginPath();
    ctx.ellipse(
      px,
      py,
      pr * (0.7 + rand() * 0.7),
      pr * (0.4 + rand() * 0.6),
      rand() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();

    const bShade = light ? 148 : 112;
    bCtx.fillStyle = `rgba(${bShade},${bShade},${bShade},${alpha * 2.2})`;
    bCtx.beginPath();
    bCtx.arc(px, py, pr * 0.65, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine mineral grain, pitting, and subtle horizontal trowel/rock striations
  for (let i = 0; i < 6500; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const w = 1 + rand() * 5;
    const h = 1 + rand() * 2.5;
    const isLight = rand() > 0.55;
    ctx.fillStyle = isLight
      ? 'rgba(160, 170, 174, 0.08)'
      : 'rgba(26, 31, 33, 0.14)';
    ctx.fillRect(gx, gy, w, h);

    const bVal = isLight ? 156 : 102;
    bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.22)`;
    bCtx.fillRect(gx, gy, w, h);
  }

  // 2. Oval sunken basin shading (matches UV center u=0.5, v=0.35 -> y=0.65*size)
  const cx = size * 0.5;
  const cy = size * 0.64;
  const rx = size * 0.43;
  const ry = size * 0.285;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);

  // Outer carved ledge highlight + inner shadow rim
  const rimShadow = ctx.createRadialGradient(0, -rx * 0.04, rx * 0.78, 0, 0, rx * 1.07);
  rimShadow.addColorStop(0, 'rgba(38, 46, 48, 0.18)');
  rimShadow.addColorStop(0.78, 'rgba(24, 30, 32, 0.52)');
  rimShadow.addColorStop(0.93, 'rgba(138, 150, 154, 0.34)');
  rimShadow.addColorStop(1, 'rgba(70, 80, 84, 0)');
  ctx.fillStyle = rimShadow;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Matching bump depression & rim lip on bumpMap
  bCtx.save();
  bCtx.translate(cx, cy);
  bCtx.scale(1, ry / rx);
  const bumpBasin = bCtx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.06);
  bumpBasin.addColorStop(0, 'rgba(84, 84, 84, 0.72)');
  bumpBasin.addColorStop(0.84, 'rgba(98, 98, 98, 0.64)');
  bumpBasin.addColorStop(0.94, 'rgba(182, 182, 182, 0.72)');
  bumpBasin.addColorStop(1, 'rgba(134, 134, 134, 0)');
  bCtx.fillStyle = bumpBasin;
  bCtx.beginPath();
  bCtx.arc(0, 0, rx * 1.07, 0, Math.PI * 2);
  bCtx.fill();
  bCtx.restore();

  // Slightly smoother worn stone rim on roughnessMap
  rCtx.save();
  rCtx.translate(cx, cy);
  rCtx.scale(1, ry / rx);
  rCtx.strokeStyle = '#B8B8B8';
  rCtx.lineWidth = rx * 0.08;
  rCtx.beginPath();
  rCtx.arc(0, 0, rx * 0.96, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.restore();

  // 3. Natural diagonal hairline stone fissures above the basin (with mineral & chalk dust traces)
  const drawCrack = (
    pts: Array<[number, number]>,
    width: number,
    dustColor?: string
  ) => {
    const tracePath = (targetCtx: CanvasRenderingContext2D) => {
      targetCtx.beginPath();
      targetCtx.moveTo(pts[0][0] * size, pts[0][1] * size);
      for (let i = 1; i < pts.length; i++) {
        targetCtx.lineTo(pts[i][0] * size, pts[i][1] * size);
      }
    };

    // Dark recessed fissure core
    ctx.strokeStyle = 'rgba(20, 24, 26, 0.85)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    tracePath(ctx);
    ctx.stroke();

    // Pale weathered calcite/quartz fracture edge highlight
    ctx.strokeStyle = 'rgba(196, 206, 208, 0.62)';
    ctx.lineWidth = Math.max(1.2, width * 0.55);
    ctx.save();
    ctx.translate(1.5, -1.5);
    tracePath(ctx);
    ctx.stroke();
    ctx.restore();

    // Deep groove in bumpMap
    bCtx.strokeStyle = '#242424';
    bCtx.lineWidth = width * 1.35;
    bCtx.lineCap = 'round';
    bCtx.lineJoin = 'round';
    tracePath(bCtx);
    bCtx.stroke();

    // Optional pastel chalk dust trail clinging along the crack
    if (dustColor) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const segSteps = 44;
        for (let s = 0; s < segSteps; s++) {
          if (rand() < 0.34) continue;
          const t = s / segSteps;
          const px = (x0 + (x1 - x0) * t) * size + (rand() - 0.5) * 16;
          const py = (y0 + (y1 - y0) * t) * size + (rand() - 0.5) * 16;
          ctx.fillStyle = dustColor;
          ctx.fillRect(px, py, 1.5 + rand() * 3.5, 1.5 + rand() * 3.5);
        }
      }
    }
  };

  drawCrack(
    [
      [0.06, 0.41],
      [0.18, 0.34],
      [0.32, 0.25],
      [0.46, 0.17],
      [0.64, 0.12],
      [0.76, 0.04],
      [0.83, 0.0],
    ],
    4.2
  );
  drawCrack(
    [
      [0.73, 0.0],
      [0.75, 0.07],
      [0.79, 0.16],
      [0.83, 0.27],
      [0.84, 0.36],
    ],
    3.6,
    'rgba(135, 186, 206, 0.38)'
  );
  drawCrack(
    [
      [0.76, 0.09],
      [0.86, 0.19],
      [0.95, 0.26],
      [1.0, 0.3],
    ],
    3.4,
    'rgba(238, 162, 192, 0.44)'
  );
  drawCrack(
    [
      [0.14, 0.0],
      [0.2, 0.11],
      [0.29, 0.21],
      [0.36, 0.23],
    ],
    2.6
  );

  // Faint lower rim hairline cracks
  drawCrack(
    [
      [0.52, 0.94],
      [0.69, 0.92],
      [0.84, 0.85],
      [0.95, 0.72],
      [0.99, 0.6],
    ],
    4.0
  );

  // 4. Pastel pink chalk drawing helper (textured powdery chalk strokes inside the basin)
  const stampChalkPoint = (px: number, py: number, radius: number) => {
    const grains = Math.max(4, Math.floor(radius * 1.4));
    for (let g = 0; g < grains; g++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.72) * radius;
      const gx = px + Math.cos(ang) * dist;
      const gy = py + Math.sin(ang) * dist;
      const gr = 1.4 + rand() * 3.1;
      const tint = rand();
      ctx.fillStyle =
        tint > 0.65
          ? `rgba(249, 192, 215, ${0.42 + rand() * 0.42})`
          : tint > 0.25
          ? `rgba(236, 152, 186, ${0.48 + rand() * 0.42})`
          : `rgba(218, 130, 166, ${0.32 + rand() * 0.38})`;
      ctx.fillRect(gx - gr * 0.5, gy - gr * 0.5, gr, gr * (0.7 + rand() * 0.6));

      bCtx.fillStyle = 'rgba(202, 202, 202, 0.34)';
      bCtx.fillRect(gx - gr * 0.4, gy - gr * 0.4, gr * 0.85, gr * 0.85);
    }
  };

  const drawChalkPolyline = (
    points: Array<[number, number]>,
    radius: number,
    jitter = 2.6
  ) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const dx = (x1 - x0) * size;
      const dy = (y1 - y0) * size;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(8, Math.ceil(dist / 2.2));
      for (let s = 0; s <= steps; s++) {
        if (rand() < 0.08) continue;
        const t = s / steps;
        const px =
          x0 * size + dx * t + (rand() - 0.5) * jitter;
        const py =
          y0 * size + dy * t + (rand() - 0.5) * jitter;
        stampChalkPoint(px, py, radius * (0.75 + rand() * 0.48));
      }
    }
  };

  const sampleCubic = (
    p0: [number, number],
    p1: [number, number],
    p2: [number, number],
    p3: [number, number],
    segments = 36
  ): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const mt = 1 - t;
      const x =
        mt * mt * mt * p0[0] +
        3 * mt * mt * t * p1[0] +
        3 * mt * t * t * p2[0] +
        t * t * t * p3[0];
      const y =
        mt * mt * mt * p0[1] +
        3 * mt * mt * t * p1[1] +
        3 * mt * t * t * p2[1] +
        t * t * t * p3[1];
      out.push([x, y]);
    }
    return out;
  };

  // Hand-drawn pink chalk heart inside the oval basin (slightly asymmetric like IMG_2787)
  const heartLeftUpper = sampleCubic(
    [0.47, 0.535],
    [0.37, 0.37],
    [0.09, 0.43],
    [0.09, 0.585]
  );
  const heartLeftLower = sampleCubic(
    [0.09, 0.585],
    [0.09, 0.725],
    [0.32, 0.795],
    [0.495, 0.875]
  );
  const heartRightUpper = sampleCubic(
    [0.47, 0.528],
    [0.57, 0.365],
    [0.865, 0.39],
    [0.875, 0.585]
  );
  const heartRightLower = sampleCubic(
    [0.875, 0.585],
    [0.88, 0.745],
    [0.705, 0.855],
    [0.485, 0.88]
  );

  drawChalkPolyline(heartLeftUpper, 6.4, 2.8);
  drawChalkPolyline(heartLeftLower, 6.2, 2.8);
  drawChalkPolyline(heartRightUpper, 6.5, 2.8);
  drawChalkPolyline(heartRightLower, 6.4, 2.8);

  // "J" in bold pink chalk on the left side of the heart
  drawChalkPolyline(
    [
      [0.19, 0.562],
      [0.31, 0.553],
      [0.435, 0.545],
    ],
    6.4,
    2.4
  );
  drawChalkPolyline(
    [
      [0.32, 0.555],
      [0.33, 0.625],
      [0.322, 0.67],
      [0.285, 0.69],
      [0.242, 0.675],
      [0.225, 0.642],
    ],
    6.4,
    2.4
  );

  // "+" in thick double-stroked pink chalk in the center
  drawChalkPolyline(
    [
      [0.46, 0.57],
      [0.465, 0.67],
    ],
    6.4,
    2.8
  );
  drawChalkPolyline(
    [
      [0.475, 0.575],
      [0.478, 0.672],
    ],
    5.4,
    2.6
  );
  drawChalkPolyline(
    [
      [0.402, 0.622],
      [0.535, 0.618],
    ],
    6.4,
    2.8
  );
  drawChalkPolyline(
    [
      [0.408, 0.632],
      [0.538, 0.629],
    ],
    5.2,
    2.5
  );

  // "E" in tall hand-drawn pink chalk on the right side of the heart
  drawChalkPolyline(
    [
      [0.585, 0.525],
      [0.582, 0.645],
      [0.584, 0.768],
    ],
    6.8,
    2.6
  );
  drawChalkPolyline(
    [
      [0.582, 0.526],
      [0.668, 0.534],
      [0.735, 0.538],
    ],
    6.4,
    2.4
  );
  drawChalkPolyline(
    [
      [0.584, 0.634],
      [0.665, 0.632],
      [0.732, 0.628],
    ],
    6.3,
    2.4
  );
  drawChalkPolyline(
    [
      [0.582, 0.766],
      [0.672, 0.762],
      [0.755, 0.758],
    ],
    6.5,
    2.5
  );

  // Tiny ochre/sand specks and residual pink chalk dust inside the basin
  for (let i = 0; i < 240; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand());
    const dx = cx + Math.cos(ang) * rad * rx * 0.88;
    const dy = cy + Math.sin(ang) * rad * ry * 0.88;
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(214, 198, 128, ${0.22 + rand() * 0.35})`
        : `rgba(244, 178, 204, ${0.15 + rand() * 0.25})`;
    ctx.fillRect(dx, dy, 1.5 + rand() * 2, 1.5 + rand() * 2);
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy),
    roughnessMap: configureDataTexture(roughCanvas, maxAnisotropy),
  };
}

const galleryPreviews: Record<string, string> = {
  "/assets/images/DSCF9289_66e74c13.JPG": "/assets/gallery/photo-DSCF9289_66e74c13.webp",
  "/assets/images/IMG_0167_626a68a2.JPG": "/assets/gallery/photo-IMG_0167_626a68a2.webp",
  "/assets/images/IMG_0191_ff016be8.JPEG": "/assets/gallery/photo-IMG_0191_ff016be8.webp",
  "/assets/images/IMG_0871_8be11beb.JPEG": "/assets/gallery/photo-IMG_0871_8be11beb.webp",
  "/assets/images/IMG_2762_746eba29.jpeg": "/assets/gallery/photo-IMG_2762_746eba29.webp",
  "/assets/images/IMG_7707_cb57a4e2.jpg": "/assets/gallery/photo-IMG_7707_cb57a4e2.webp",
  "/assets/images/IMG_8733_68463f0a.jpeg": "/assets/gallery/photo-IMG_8733_68463f0a.webp",
  "/assets/images/IMG_9382_c0a99c79.JPEG": "/assets/gallery/photo-IMG_9382_c0a99c79.webp",
  "/assets/images/IMG_9998_c00bf221.JPG": "/assets/gallery/photo-IMG_9998_c00bf221.webp",
  "/assets/cloister/paint-courtyard-e.jpg": "/assets/gallery/cloister-paint-courtyard-e.webp",
  "/assets/cloister/paint-courtyard-w.jpg": "/assets/gallery/cloister-paint-courtyard-w.webp",
  "/assets/crimson/paint-east-n.jpg": "/assets/gallery/crimson-paint-east-n.webp",
  "/assets/crimson/paint-east-ne.jpg": "/assets/gallery/crimson-paint-east-ne.webp",
  "/assets/crimson/paint-east-s.jpg": "/assets/gallery/crimson-paint-east-s.webp",
  "/assets/crimson/paint-east-se.jpg": "/assets/gallery/crimson-paint-east-se.webp",
  "/assets/rotunda/paint-rotunda-s.jpg": "/assets/gallery/rotunda-paint-rotunda-s.webp",
  "/assets/rotunda/paint-rotunda-se.jpg": "/assets/gallery/rotunda-paint-rotunda-se.webp",
  "/assets/rotunda/paint-rotunda-sw.jpg": "/assets/gallery/rotunda-paint-rotunda-sw.webp",
  "/assets/vault/paint-giger.jpg": "/assets/gallery/vault-paint-giger.webp",
  "/assets/vault/paint-west-n.jpg": "/assets/gallery/vault-paint-west-n.webp",
  "/assets/vault/paint-west-s.jpg": "/assets/gallery/vault-paint-west-s.webp",
  "/assets/vault/paint-west-w.jpg": "/assets/gallery/vault-paint-west-w.webp"
};

export async function loadCustomImageTexture(
  imageUrl: string,
  maxAnisotropy: number,
  gallery?: (path: string) => Promise<THREE.Texture | null>
): Promise<THREE.Texture> {
  if (gallery && galleryPreviews[imageUrl]) {
    const texture = await gallery(galleryPreviews[imageUrl]);
    if (texture) {
      texture.anisotropy = maxAnisotropy;
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 2048;
      let source: HTMLImageElement | HTMLCanvasElement = img;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          source = canvas;
        }
      }
      const tex = new THREE.Texture(source);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;
      resolve(tex);
    };
    img.onerror = (err) => reject(err);
    img.src = assetUrl(galleryPreviews[imageUrl] ?? imageUrl);
  });
}

export function createAcousticWallTextures(maxAnisotropy: number) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const cCtx = colorCanvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rand = mulberry32(419);

  cCtx.fillStyle = '#15161a';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle ribbed charcoal felt acoustic panels with fine weave
  const slatCount = 16;
  const slatW = 512 / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const x = i * slatW;
    const toneShift = (rand() - 0.5) * 8;
    const base = Math.round(23 + toneShift);
    cCtx.fillStyle = `rgb(${base}, ${base + 1}, ${base + 4})`;
    cCtx.fillRect(x + 2, 0, slatW - 4, 512);
    cCtx.fillStyle = '#0c0d10';
    cCtx.fillRect(x, 0, 2, 512);

    bCtx.fillStyle = '#9c9c9c';
    bCtx.fillRect(x + 2, 0, slatW - 4, 512);
    bCtx.fillStyle = '#484848';
    bCtx.fillRect(x, 0, 2, 512);
  }

  for (let i = 0; i < 4200; i++) {
    const gx = rand() * 512;
    const gy = rand() * 512;
    const alpha = 0.03 + rand() * 0.04;
    cCtx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    cCtx.fillRect(gx, gy, 1.5, 1.5);
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy, 3, 2),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy, 3, 2),
  };
}

export function createGothicRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(811);

  // Deep oxblood crimson wool base
  ctx.fillStyle = '#331218';
  ctx.fillRect(0, 0, w, h);

  // Nested Gothic border frames in obsidian & muted gilt
  ctx.strokeStyle = '#180c0f';
  ctx.lineWidth = 28;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  ctx.strokeStyle = 'rgba(176, 140, 82, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.strokeRect(56, 56, w - 112, h - 112);

  // Subtle geometric diamond lattice across center field
  ctx.strokeStyle = 'rgba(20, 10, 12, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 72; x <= w - 72; x += 36) {
    for (let y = 72; y <= h - 72; y += 36) {
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 14, y);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 14, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Fine woven wool noise
  for (let i = 0; i < 6000; i++) {
    const px = rand() * w;
    const py = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,210,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(px, py, 2, 1.5);
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createBlackMuseumRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(927);

  // Deep matte obsidian-black wool base
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);

  // Subtle tonal charcoal border framing
  ctx.strokeStyle = '#121215';
  ctx.lineWidth = 26;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.strokeRect(54, 54, w - 108, h - 108);

  // Fine dark woven wool grain
  for (let i = 0; i < 6500; i++) {
    const px = rand() * w;
    const py = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(px, py, 2, 1.5);
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createMediaScreenStandbyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 720;
  const h = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep nocturnal obsidian & warm sepia-gold radial backdrop
  const grad = ctx.createRadialGradient(w / 2, h / 2, 24, w / 2, h / 2, h * 0.56);
  grad.addColorStop(0, '#1e1918');
  grad.addColorStop(0.55, '#121011');
  grad.addColorStop(1, '#090809');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine Gothic double hairline inner border
  ctx.strokeStyle = 'rgba(196, 160, 100, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(196, 160, 100, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(40, 40, w - 80, h - 80);

  // Ornamental corner Gothic brackets
  ctx.strokeStyle = 'rgba(216, 182, 122, 0.55)';
  ctx.lineWidth = 2.5;
  const m = 40;
  const arm = 34;
  const corners = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ];
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx * arm, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * arm);
    ctx.stroke();
  });

  // Central play emblem
  const r = 48;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 - 42, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(22, 18, 17, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(216, 182, 122, 0.72)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w / 2 - 12, h / 2 - 60);
  ctx.lineTo(w / 2 + 22, h / 2 - 42);
  ctx.lineTo(w / 2 - 12, h / 2 - 24);
  ctx.closePath();
  ctx.fillStyle = '#e8d7b6';
  ctx.fill();

  // Editorial serif standby copy
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ede5d8';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText('Screening Room', w / 2, h / 2 + 52);

  ctx.fillStyle = 'rgba(218, 208, 194, 0.76)';
  ctx.font = '400 17px sans-serif';
  ctx.fillText('Media Room Projection', w / 2, h / 2 + 88);

  ctx.fillStyle = 'rgba(216, 182, 122, 0.62)';
  ctx.font = '500 13px monospace';
  ctx.fillText('9 : 16 GALLERY PROJECTION · STANDBY', w / 2, h - 68);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createMottledTreeBarkTextures(maxAnisotropy: number) {
  const w = 256;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = mulberry32(4173);

  // Warm weathered grey-brown base matching the mottled bark strip in tree_low_poly_lowpoly.glb
  ctx.fillStyle = '#53473e';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, w, h);

  // Vertical bark ridges and pale lichen mottling
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rw = 4 + rand() * 14;
    const rh = 24 + rand() * 78;
    const tone = rand();
    if (tone < 0.36) {
      ctx.fillStyle = `rgba(142, 131, 118, ${0.18 + rand() * 0.24})`;
      bCtx.fillStyle = `rgba(210, 210, 210, ${0.15 + rand() * 0.2})`;
    } else if (tone < 0.7) {
      ctx.fillStyle = `rgba(98, 83, 70, ${0.22 + rand() * 0.28})`;
      bCtx.fillStyle = `rgba(150, 150, 150, ${0.15 + rand() * 0.2})`;
    } else {
      ctx.fillStyle = `rgba(38, 30, 25, ${0.28 + rand() * 0.34})`;
      bCtx.fillStyle = `rgba(35, 35, 35, ${0.24 + rand() * 0.28})`;
    }
    ctx.beginPath();
    ctx.ellipse(x, y, rw * 0.5, rh * 0.5, (rand() - 0.5) * 0.14, 0, Math.PI * 2);
    ctx.fill();
    bCtx.beginPath();
    bCtx.ellipse(x, y, rw * 0.5, rh * 0.5, (rand() - 0.5) * 0.14, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine vertical bark fissures
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 30 + rand() * 90;
    ctx.strokeStyle = `rgba(28, 22, 18, ${0.35 + rand() * 0.3})`;
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 7, y + len * 0.5, x + (rand() - 0.5) * 5, y + len);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(18, 18, 18, 0.5)';
    bCtx.lineWidth = ctx.lineWidth;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.quadraticCurveTo(x + (rand() - 0.5) * 7, y + len * 0.5, x + (rand() - 0.5) * 5, y + len);
    bCtx.stroke();
  }

  return {
    map: configureColorTexture(colorCanvas, maxAnisotropy, 1, 3),
    bumpMap: configureDataTexture(bumpCanvas, maxAnisotropy, 1, 3),
  };
}

export type TreeSprigTone = 'woodland' | 'willow' | 'plum_oak' | 'evergreen';

export function createTreeLeafSprigTexture(
  tone: TreeSprigTone,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(
    tone === 'woodland' ? 811 : tone === 'willow' ? 823 : tone === 'plum_oak' ? 839 : 853
  );

  ctx.clearRect(0, 0, size, size);

  const palettes: Record<TreeSprigTone, string[]> = {
    woodland: ['#354f23', '#49682f', '#5d7e39', '#6f8f45', '#2a3f1b'],
    willow: ['#3a4e3c', '#4c634d', '#5f775d', '#71896d', '#2e3f30'],
    plum_oak: ['#384c2a', '#485d35', '#58343c', '#452830', '#2d3b22'],
    evergreen: ['#243826', '#314b32', '#3f5c3d', '#4d6b47', '#1b2b1d'],
  };
  const leafColors = palettes[tone];

  // Helper to paint an individual botanical leaf with midrib shading
  const drawLeaf = (
    lx: number,
    ly: number,
    angle: number,
    len: number,
    wid: number,
    fill: string
  ) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
    ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    // Subtle sunlit upper highlight half
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.08);
    ctx.quadraticCurveTo(wid * 0.75, -len * 0.48, 0, -len * 0.94);
    ctx.lineTo(0, -len * 0.08);
    ctx.closePath();
    ctx.fillStyle = 'rgba(220, 238, 185, 0.14)';
    ctx.fill();

    // Crisp central vein
    ctx.strokeStyle = 'rgba(30, 38, 20, 0.35)';
    ctx.lineWidth = Math.max(1, wid * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -len * 0.82);
    ctx.stroke();

    ctx.restore();
  };

  // Forked slender woody twigs branching upward from stem base (inspired by tree_low_poly_lowpoly.glb)
  const twigs: Array<{ x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; w: number }> = [
    { x0: 256, y0: 492, cx: 252, cy: 360, x1: 248, y1: 118, w: 7 },
    { x0: 253, y0: 388, cx: 196, cy: 320, x1: 108, y1: 204, w: 5 },
    { x0: 255, y0: 344, cx: 318, cy: 274, x1: 410, y1: 176, w: 5 },
    { x0: 251, y0: 258, cx: 194, cy: 196, x1: 136, y1: 106, w: 4 },
    { x0: 251, y0: 232, cx: 306, cy: 174, x1: 374, y1: 94, w: 4 },
    { x0: 174, y0: 288, cx: 120, cy: 288, x1: 68, y1: 266, w: 3 },
    { x0: 342, y0: 242, cx: 392, cy: 254, x1: 446, y1: 244, w: 3 },
  ];

  ctx.lineCap = 'round';
  twigs.forEach((tw) => {
    ctx.strokeStyle = '#5c4b3c';
    ctx.lineWidth = tw.w;
    ctx.beginPath();
    ctx.moveTo(tw.x0, tw.y0);
    ctx.quadraticCurveTo(tw.cx, tw.cy, tw.x1, tw.y1);
    ctx.stroke();

    ctx.strokeStyle = '#7c6a58';
    ctx.lineWidth = Math.max(1, tw.w * 0.42);
    ctx.beginPath();
    ctx.moveTo(tw.x0 - 1, tw.y0);
    ctx.quadraticCurveTo(tw.cx - 1, tw.cy, tw.x1 - 1, tw.y1);
    ctx.stroke();
  });

  // Populate crisp leaf sprigs along every sub-twig while preserving open lacy negative space
  twigs.forEach((tw, twIdx) => {
    const steps = tone === 'evergreen' ? 12 : 9;
    for (let s = 0; s < steps; s++) {
      const t = 0.22 + (s / (steps - 1)) * 0.78;
      const omt = 1 - t;
      const px = omt * omt * tw.x0 + 2 * omt * t * tw.cx + t * t * tw.x1;
      const py = omt * omt * tw.y0 + 2 * omt * t * tw.cy + t * t * tw.y1;
      const dx = 2 * omt * (tw.cx - tw.x0) + 2 * t * (tw.x1 - tw.cx);
      const dy = 2 * omt * (tw.cy - tw.y0) + 2 * t * (tw.y1 - tw.cy);
      const baseAngle = Math.atan2(dx, -dy);

      for (let side = -1; side <= 1; side += 2) {
        const spread = (tone === 'evergreen' ? 0.55 : 0.72) + (rand() - 0.5) * 0.28;
        const len =
          tone === 'willow'
            ? 56 + rand() * 24
            : tone === 'evergreen'
            ? 38 + rand() * 18
            : 46 + rand() * 22;
        const wid =
          tone === 'willow'
            ? 11 + rand() * 4
            : tone === 'evergreen'
            ? 9 + rand() * 4
            : 17 + rand() * 6;
        const color = leafColors[Math.floor(rand() * leafColors.length)];
        drawLeaf(
          px + (rand() - 0.5) * 6,
          py + (rand() - 0.5) * 6,
          baseAngle + side * spread,
          len,
          wid,
          color
        );
      }

      if (s === steps - 1) {
        // Terminal tip leaves
        const tipColor = leafColors[(twIdx + 1) % leafColors.length];
        drawLeaf(
          px,
          py,
          baseAngle + (rand() - 0.5) * 0.25,
          tone === 'willow' ? 64 : 52,
          tone === 'willow' ? 12 : tone === 'evergreen' ? 10 : 19,
          tipColor
        );
      }
    }
  });

  const tex = configureColorTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

