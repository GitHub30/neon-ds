import * as THREE from 'three';

/** Deterministic fast PRNG for crisp repeatable procedural PBR textures */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB normal map via tileable Sobel filtering.
 * Produces crisp directional sunlight, headlight, and streetlamp micro-specular highlights.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const [outC, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const d = out.data;

  const sample = (x: number, y: number): number => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outC;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface PbrTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  curbHazardMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  gravelMap: THREE.CanvasTexture;
  gravelNormal: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  leafClusterAltMap: THREE.CanvasTexture;
  carFlakeRough: THREE.CanvasTexture;
  contactAoMap: THREE.CanvasTexture;
  glowSpriteMap: THREE.CanvasTexture;
  grateMap: THREE.CanvasTexture;
  truckBoxMap: THREE.CanvasTexture;
  truckBoxNormal: THREE.CanvasTexture;
  schoolFacadeMap: THREE.CanvasTexture;
  schoolFacadeEmissive: THREE.CanvasTexture;
  schoolFacadeRough: THREE.CanvasTexture;
  schoolSignMap: THREE.CanvasTexture;
  solarPanelMap: THREE.CanvasTexture;
  stopStencilMap: THREE.CanvasTexture;
  stopSignFaceMap: THREE.CanvasTexture;
  railStripeMap: THREE.CanvasTexture;
  parkingPMap: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  cityFacades: Array<{
    map: THREE.CanvasTexture;
    rough: THREE.CanvasTexture;
    emissive: THREE.CanvasTexture;
  }>;
  gaugeClusterMap: THREE.CanvasTexture;
  gaugeClusterCtx: CanvasRenderingContext2D;
  navScreenMap: THREE.CanvasTexture;
  navScreenCtx: CanvasRenderingContext2D;
  shakenStickerMap: THREE.CanvasTexture;
  trainerRoofSignMap: THREE.CanvasTexture;
  dispose: () => void;
}

function buildBotanicalLeafCluster(seed: number, warmShift: boolean): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const rand = mulberry32(seed);

  // Subtle interior twigs
  ctx.strokeStyle = 'rgba(62, 46, 32, 0.85)';
  ctx.lineWidth = 4;
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rand() * 0.5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.stroke();
  }

  // Dense layered botanical leaves (dark shaded back -> midtones -> sunlit top highlights)
  const leafCount = 240;
  for (let i = 0; i < leafCount; i++) {
    const layer = i / leafCount; // 0 = deep interior shadow, 1 = sunlit tips
    const dist = Math.sqrt(rand()) * (96 - layer * 10);
    const angle = rand() * Math.PI * 2;
    const lx = 128 + Math.cos(angle) * dist;
    const ly = 128 + Math.sin(angle) * dist - layer * 8;
    const len = 14 + rand() * 16;
    const wid = len * (0.42 + rand() * 0.18);
    const rot = angle + (rand() - 0.5) * 1.4;

    const r = Math.round((warmShift ? 42 : 28) + layer * (warmShift ? 78 : 58) + (rand() - 0.5) * 18);
    const g = Math.round((warmShift ? 78 : 66) + layer * (warmShift ? 86 : 82) + (rand() - 0.5) * 20);
    const b = Math.round(24 + layer * (warmShift ? 34 : 38) + (rand() - 0.5) * 12);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${Math.max(12, Math.min(180, r))},${Math.max(30, Math.min(200, g))},${Math.max(10, Math.min(115, b))})`;
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.5, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit leaf midrib vein on upper layers
    if (layer > 0.55) {
      ctx.strokeStyle = 'rgba(195, 232, 130, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-len * 0.4, 0);
      ctx.lineTo(len * 0.4, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
  return c;
}

function buildCityFacadeVariant(
  variant: 0 | 1 | 2,
  aniso: number,
  track: (t: THREE.CanvasTexture) => THREE.CanvasTexture
) {
  const [cC, c] = makeCanvas(256, 512);
  const [rC, r] = makeCanvas(256, 512);
  const [eC, e] = makeCanvas(256, 512);
  const rand = mulberry32(7100 + variant * 997);

  e.fillStyle = '#000000';
  e.fillRect(0, 0, 256, 512);

  if (variant === 0) {
    // Sleek modern blue-silver glass office tower
    c.fillStyle = '#5f7386';
    c.fillRect(0, 0, 256, 512);
    r.fillStyle = '#555555';
    r.fillRect(0, 0, 256, 512);
    for (let row = 0; row < 12; row++) {
      const y = row * 42;
      c.fillStyle = '#364657';
      c.fillRect(0, y, 256, 12); // spandrel band
      r.fillStyle = '#9a9a9a';
      r.fillRect(0, y, 256, 12);
      for (let col = 0; col < 6; col++) {
        const x = 6 + col * 41;
        const g = c.createLinearGradient(x, y + 12, x, y + 40);
        g.addColorStop(0, '#4f7a9e');
        g.addColorStop(0.5, '#7aa4c4');
        g.addColorStop(1, '#2b4760');
        c.fillStyle = g;
        c.fillRect(x, y + 12, 35, 27);
        r.fillStyle = '#181818'; // glossy curtain wall reflections!
        r.fillRect(x, y + 12, 35, 27);
        if (rand() > 0.52) {
          e.fillStyle = rand() > 0.45 ? '#ffe7b8' : '#cceeff';
          e.fillRect(x + 2, y + 15, 31, 22);
        }
      }
    }
  } else if (variant === 1) {
    // Authentic Japanese warm-ivory residential mansion (with recessed balconies & railings)
    c.fillStyle = '#dedad2';
    c.fillRect(0, 0, 256, 512);
    r.fillStyle = '#dadada';
    r.fillRect(0, 0, 256, 512);
    for (let row = 0; row < 10; row++) {
      const y = 8 + row * 50;
      for (let col = 0; col < 3; col++) {
        const x = 10 + col * 80;
        // Deep shadowed balcony recess
        c.fillStyle = '#4e555e';
        c.fillRect(x, y, 68, 28);
        // Sliding glass door
        c.fillStyle = '#2d4459';
        c.fillRect(x + 8, y + 4, 52, 22);
        r.fillStyle = '#2a2a2a';
        r.fillRect(x + 8, y + 4, 52, 22);
        if (rand() > 0.55) {
          e.fillStyle = rand() > 0.25 ? '#ffd68a' : '#fff2d1';
          e.fillRect(x + 10, y + 6, 48, 16);
        }
        // Semi-frosted balcony parapet slab
        c.fillStyle = '#c8c3b8';
        c.fillRect(x - 2, y + 22, 72, 16);
        c.fillStyle = '#64748b';
        c.fillRect(x - 2, y + 20, 72, 2);
      }
    }
  } else {
    // Contemporary warm terracotta/taupe tiled mid-rise commercial building
    c.fillStyle = '#b9afa4';
    c.fillRect(0, 0, 256, 512);
    r.fillStyle = '#c8c8c8';
    r.fillRect(0, 0, 256, 512);
    for (let row = 0; row < 11; row++) {
      const y = 10 + row * 45;
      c.fillStyle = 'rgba(60,55,50,0.18)';
      c.fillRect(0, y - 4, 256, 3);
      for (let col = 0; col < 4; col++) {
        const x = 12 + col * 60;
        c.fillStyle = '#243242';
        c.fillRect(x, y, 44, 26);
        c.fillStyle = '#496885';
        c.fillRect(x + 3, y + 3, 18, 20);
        c.fillRect(x + 23, y + 3, 18, 20);
        r.fillStyle = '#222222';
        r.fillRect(x + 3, y + 3, 38, 20);
        if (rand() > 0.58) {
          e.fillStyle = rand() > 0.35 ? '#ffd580' : '#bae6fd';
          e.fillRect(x + 3, y + 3, 18, 20);
          e.fillRect(x + 23, y + 3, 18, 20);
        }
      }
    }
  }

  return {
    map: track(configureTexture(cC, 1, 1, aniso, true)),
    rough: track(configureTexture(rC, 1, 1, aniso, false)),
    emissive: track(configureTexture(eC, 1, 1, aniso, true))
  };
}

export function createPbrTextureSet(maxAnisotropy: number, highDetail = true): PbrTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. PHOTOREALISTIC ASPHALT (512 or 1024 w/ Sobel Normal Map + Tire-Track Sheen Roughness Map)
  const aSz = highDetail ? 512 : 256; // crisp repeating every ~7m = sub-cm aggregate detail!
  const [aColC, aCol] = makeCanvas(aSz, aSz);
  const [aHgtC, aHgt] = makeCanvas(aSz, aSz);
  const [aRghC, aRgh] = makeCanvas(aSz, aSz);
  const randA = mulberry32(104729);

  aCol.fillStyle = '#30343c';
  aCol.fillRect(0, 0, aSz, aSz);
  aHgt.fillStyle = '#808080';
  aHgt.fillRect(0, 0, aSz, aSz);
  aRgh.fillStyle = '#c4c4c4';
  aRgh.fillRect(0, 0, aSz, aSz);

  // Broad bitumen weathering patches + subtle worn rubber tire sheen bands
  for (let i = 0; i < 90; i++) {
    const x = randA() * aSz;
    const y = randA() * aSz;
    const r = (aSz / 512) * (20 + randA() * 78);
    const v = 46 + (randA() > 0.5 ? 11 : -9);
    const g = aCol.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${v},${v + 2},${v + 6},0.22)`);
    g.addColorStop(1, 'rgba(48,52,60,0)');
    aCol.fillStyle = g;
    aCol.fillRect(0, 0, aSz, aSz);

    const rg = aRgh.createRadialGradient(x, y, 2, x, y, r);
    const rv = randA() > 0.42 ? 122 : 226; // polished bitumen patches catch sky & lamp gleam!
    rg.addColorStop(0, `rgba(${rv},${rv},${rv},0.34)`);
    rg.addColorStop(1, 'rgba(196,196,196,0)');
    aRgh.fillStyle = rg;
    aRgh.fillRect(0, 0, aSz, aSz);
  }

  // Pixel-level mineral stone aggregate (quartz micro-glints + basalt darks)
  const imgCol = aCol.getImageData(0, 0, aSz, aSz);
  const imgHgt = aHgt.getImageData(0, 0, aSz, aSz);
  const imgRgh = aRgh.getImageData(0, 0, aSz, aSz);
  for (let i = 0; i < imgCol.data.length; i += 4) {
    const grain = (randA() - 0.5) * 38;
    const flint = randA() > 0.96 ? 44 : randA() < 0.035 ? -26 : 0;
    const warm = (randA() - 0.5) * 7;
    const d = grain + flint;
    imgCol.data[i] = Math.max(16, Math.min(138, imgCol.data[i] + d + warm));
    imgCol.data[i + 1] = Math.max(18, Math.min(140, imgCol.data[i + 1] + d));
    imgCol.data[i + 2] = Math.max(22, Math.min(148, imgCol.data[i + 2] + d - warm * 0.5));

    const hv = Math.max(0, Math.min(255, 128 + d * 2.5));
    imgHgt.data[i] = imgHgt.data[i + 1] = imgHgt.data[i + 2] = hv;

    const rv = Math.max(76, Math.min(248, imgRgh.data[i] - flint * 2.1 + (randA() - 0.5) * 32));
    imgRgh.data[i] = imgRgh.data[i + 1] = imgRgh.data[i + 2] = rv;
  }
  aCol.putImageData(imgCol, 0, 0);
  aHgt.putImageData(imgHgt, 0, 0);
  aRgh.putImageData(imgRgh, 0, 0);

  // Subtle sealed tar crack ribbons (glossy dark bitumen in roughness map!)
  aCol.strokeStyle = 'rgba(18, 20, 25, 0.42)';
  aCol.lineWidth = 1.25;
  aRgh.strokeStyle = 'rgba(58, 58, 58, 0.55)';
  aRgh.lineWidth = 2.0;
  for (let c = 0; c < 4; c++) {
    let cx = randA() * aSz;
    let cy = randA() * aSz;
    aCol.beginPath();
    aRgh.beginPath();
    aCol.moveTo(cx, cy);
    aRgh.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      cx += (randA() - 0.5) * (aSz * 0.08);
      cy += aSz * 0.03 + randA() * (aSz * 0.04);
      aCol.lineTo(cx, cy);
      aRgh.lineTo(cx, cy);
    }
    aCol.stroke();
    aRgh.stroke();
  }

  const asphaltMap = track(configureTexture(aColC, 1, 1, aniso, true));
  const asphaltNormal = track(configureTexture(heightToNormalCanvas(aHgtC, 2.6), 1, 1, aniso, false));
  const asphaltRough = track(configureTexture(aRghC, 1, 1, aniso, false));

  // 2. LUSH MANICURED GRASS + SOBEL NORMAL MAP
  const [gColC, gCol] = makeCanvas(512, 512);
  const [gHgtC, gHgt] = makeCanvas(512, 512);
  const randG = mulberry32(88217);
  gCol.fillStyle = '#446f3b';
  gCol.fillRect(0, 0, 512, 512);
  for (let s = 0; s < 8; s++) {
    if (s % 2 === 0) {
      gCol.fillStyle = 'rgba(245,252,215,0.048)';
      gCol.fillRect(s * 64, 0, 64, 512);
    }
  }
  gHgt.fillStyle = '#787878';
  gHgt.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 65; i++) {
    const x = randG() * 512;
    const y = randG() * 512;
    const r = 18 + randG() * 68;
    const grad = gCol.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, randG() > 0.48 ? 'rgba(98,138,64,0.20)' : 'rgba(36,64,30,0.22)');
    grad.addColorStop(1, 'rgba(65,105,58,0)');
    gCol.fillStyle = grad;
    gCol.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 14000; i++) {
    const x = randG() * 512;
    const y = randG() * 512;
    const len = 3 + randG() * 6;
    const ang = -Math.PI / 2 + (randG() - 0.5) * 1.1;
    const t = randG();
    gCol.strokeStyle =
      t > 0.68
        ? 'rgba(118,158,76,0.48)'
        : t > 0.25
          ? 'rgba(54,92,46,0.48)'
          : 'rgba(136,142,72,0.32)';
    gCol.lineWidth = 1;
    gCol.beginPath();
    gCol.moveTo(x, y);
    gCol.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    gCol.stroke();

    const bv = Math.round(70 + randG() * 150);
    gHgt.fillStyle = `rgb(${bv},${bv},${bv})`;
    gHgt.fillRect(x, y, 2, 3);
  }
  const grassMap = track(configureTexture(gColC, 28, 19, aniso, true));
  const grassNormal = track(configureTexture(heightToNormalCanvas(gHgtC, 1.8), 28, 19, aniso, false));

  // 3. WEATHERED CONCRETE & AUTHENTIC JAPANESE SAFETY CURBS
  const [cColC, cCol] = makeCanvas(256, 256);
  const [cHgtC, cHgt] = makeCanvas(256, 256);
  const randC = mulberry32(4419);
  cCol.fillStyle = '#c4cbd2';
  cCol.fillRect(0, 0, 256, 256);
  cHgt.fillStyle = '#808080';
  cHgt.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = randC() * 256;
    const y = randC() * 256;
    const v = 172 + Math.round((randC() - 0.5) * 48);
    cCol.fillStyle = `rgba(${v},${v},${v - 1},0.48)`;
    cCol.fillRect(x, y, 2, 2);
    const hv = 128 + Math.round((randC() - 0.5) * 86);
    cHgt.fillStyle = `rgb(${hv},${hv},${hv})`;
    cHgt.fillRect(x, y, 2, 2);
  }
  // Weathered mortar/expansion joints
  cCol.fillStyle = 'rgba(72,78,86,0.42)';
  cCol.fillRect(0, 126, 256, 3);
  cCol.fillRect(126, 0, 3, 256);
  cHgt.fillStyle = '#282828';
  cHgt.fillRect(0, 126, 256, 3);
  cHgt.fillRect(126, 0, 3, 256);
  const concreteMap = track(configureTexture(cColC, 1, 1, aniso, true));
  const concreteNormal = track(configureTexture(heightToNormalCanvas(cHgtC, 2.0), 1, 1, aniso, false));

  // Authentic weathered Japanese driving school red/white safety curb (subtle rubber scuffs & bottom dirt gradient)
  const [chC, ch] = makeCanvas(256, 64);
  ch.drawImage(cColC, 0, 0, 256, 64);
  ch.fillStyle = 'rgba(232, 236, 240, 0.86)';
  ch.fillRect(0, 0, 128, 64);
  ch.fillStyle = 'rgba(178, 42, 42, 0.86)';
  ch.fillRect(128, 0, 128, 64);
  // Expansion joint gap between curb blocks
  ch.fillStyle = 'rgba(35,38,44,0.55)';
  ch.fillRect(126, 0, 3, 64);
  ch.fillRect(0, 0, 2, 64);
  // Subtle rubber tire scuffs & weathering
  for (let i = 0; i < 200; i++) {
    ch.fillStyle = 'rgba(26,30,36,0.14)';
    ch.fillRect(randC() * 256, randC() * 64, 5 + randC() * 18, 2 + randC() * 4);
  }
  const dirtGrad = ch.createLinearGradient(0, 0, 0, 64);
  dirtGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  dirtGrad.addColorStop(0.7, 'rgba(0,0,0,0)');
  dirtGrad.addColorStop(1, 'rgba(22,26,30,0.38)');
  ch.fillStyle = dirtGrad;
  ch.fillRect(0, 0, 256, 64);
  const curbHazardMap = track(configureTexture(chC, 1, 1, aniso, true));

  // 4. CRUSHED GRANITE RAILROAD BALLAST + NORMAL MAP
  const [grC, gr] = makeCanvas(256, 256);
  const [grHC, grH] = makeCanvas(256, 256);
  const randGr = mulberry32(99123);
  gr.fillStyle = '#4e4b46';
  gr.fillRect(0, 0, 256, 256);
  grH.fillStyle = '#404040';
  grH.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    const x = randGr() * 256;
    const y = randGr() * 256;
    const r = 1.4 + randGr() * 3.8;
    const v = 72 + Math.round(randGr() * 94);
    gr.fillStyle = `rgb(${v + 4},${v + 1},${v - 4})`;
    gr.beginPath();
    gr.arc(x, y, r, 0, Math.PI * 2);
    gr.fill();
    const hv = 85 + Math.round(randGr() * 165);
    grH.fillStyle = `rgb(${hv},${hv},${hv})`;
    grH.beginPath();
    grH.arc(x, y, r, 0, Math.PI * 2);
    grH.fill();
  }
  const gravelMap = track(configureTexture(grC, 7, 2, aniso, true));
  const gravelNormal = track(configureTexture(heightToNormalCanvas(grHC, 3.2), 7, 2, aniso, false));

  // 5. ORGANIC FISSURED TREE BARK + NORMAL MAP
  const [bkC, bk] = makeCanvas(128, 256);
  const [bkHC, bkH] = makeCanvas(128, 256);
  const randBk = mulberry32(5512);
  bk.fillStyle = '#4c3c2e';
  bk.fillRect(0, 0, 128, 256);
  bkH.fillStyle = '#808080';
  bkH.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 320; i++) {
    const x = randBk() * 128;
    const y = randBk() * 256;
    const h = 18 + randBk() * 44;
    const dark = randBk() > 0.45;
    bk.fillStyle = dark ? 'rgba(34,25,18,0.45)' : 'rgba(108,90,72,0.34)';
    bk.fillRect(x, y, 2 + randBk() * 4, h);
    bkH.fillStyle = dark ? '#353535' : '#c8c8c8';
    bkH.fillRect(x, y, 2 + randBk() * 3, h);
  }
  const barkMap = track(configureTexture(bkC, 2, 2, aniso, true));
  const barkNormal = track(configureTexture(heightToNormalCanvas(bkHC, 2.5), 2, 2, aniso, false));

  // 6. BOTANICAL LEAF CLUSTER ALPHA TEXTURES (eliminates low-poly faceted trees!)
  const leafClusterMap = track(configureTexture(buildBotanicalLeafCluster(20261, false), 1, 1, aniso, true));
  leafClusterMap.wrapS = leafClusterMap.wrapT = THREE.ClampToEdgeWrapping;
  const leafClusterAltMap = track(configureTexture(buildBotanicalLeafCluster(90421, true), 1, 1, aniso, true));
  leafClusterAltMap.wrapS = leafClusterAltMap.wrapT = THREE.ClampToEdgeWrapping;

  // 7. METALLIC CAR PAINT MICRO-FLAKE ROUGHNESS MAP
  const [flC, fl] = makeCanvas(128, 128);
  const randFl = mulberry32(6060);
  const flImg = fl.createImageData(128, 128);
  for (let i = 0; i < flImg.data.length; i += 4) {
    const v = 34 + Math.round(randFl() * 34); // silky glossy metallic flake variation
    flImg.data[i] = flImg.data[i + 1] = flImg.data[i + 2] = v;
    flImg.data[i + 3] = 255;
  }
  fl.putImageData(flImg, 0, 0);
  const carFlakeRough = track(configureTexture(flC, 12, 12, aniso, false));

  // 8. SOFT FEATHERED RADIAL CONTACT AO SHADOW (under vehicles & avatar!)
  const [aoC, ao] = makeCanvas(256, 128);
  ao.clearRect(0, 0, 256, 128);
  ao.save();
  ao.translate(128, 64);
  ao.scale(1.0, 0.5);
  const aoGrad = ao.createRadialGradient(0, 0, 26, 0, 0, 122);
  aoGrad.addColorStop(0.0, 'rgba(5, 8, 14, 0.72)');
  aoGrad.addColorStop(0.55, 'rgba(6, 10, 18, 0.52)');
  aoGrad.addColorStop(0.82, 'rgba(8, 12, 22, 0.18)');
  aoGrad.addColorStop(1.0, 'rgba(8, 12, 22, 0.0)');
  ao.fillStyle = aoGrad;
  ao.beginPath();
  ao.arc(0, 0, 122, 0, Math.PI * 2);
  ao.fill();
  ao.restore();
  const contactAoMap = track(configureTexture(aoC, 1, 1, aniso, true));
  contactAoMap.wrapS = contactAoMap.wrapT = THREE.ClampToEdgeWrapping;

  // 9. OPTICAL HDR RADIAL BLOOM / HALO GLOW SPRITE (lights, streetlamps, traffic signals!)
  const [glC, gl] = makeCanvas(128, 128);
  const glGrad = gl.createRadialGradient(64, 64, 2, 64, 64, 64);
  glGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  glGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.65)');
  glGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)');
  glGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  gl.fillStyle = glGrad;
  gl.fillRect(0, 0, 128, 128);
  const glowSpriteMap = track(configureTexture(glC, 1, 1, 1, true));
  glowSpriteMap.wrapS = glowSpriteMap.wrapT = THREE.ClampToEdgeWrapping;

  // 10. JAPANESE ROADSIDE STORMWATER DRAINAGE GRATE (側溝グレーチング)
  const [gtC, gt] = makeCanvas(128, 64);
  gt.fillStyle = '#262b33';
  gt.fillRect(0, 0, 128, 64);
  gt.strokeStyle = '#94a3b8';
  gt.lineWidth = 4;
  gt.strokeRect(2, 2, 124, 60);
  gt.fillStyle = '#8b95a5';
  for (let x = 10; x < 120; x += 10) gt.fillRect(x, 4, 4, 56);
  gt.fillRect(4, 20, 120, 3);
  gt.fillRect(4, 41, 120, 3);
  const grateMap = track(configureTexture(gtC, 1, 1, aniso, true));

  // 11. CORRUGATED ALUMINUM TRUCK WING-BODY + NORMAL MAP
  const [tbC, tb] = makeCanvas(512, 256);
  const [tbHC, tbH] = makeCanvas(512, 256);
  tb.fillStyle = '#e7ebf0';
  tb.fillRect(0, 0, 512, 256);
  tbH.fillStyle = '#808080';
  tbH.fillRect(0, 0, 512, 256);
  for (let y = 14; y < 242; y += 8) {
    tb.fillStyle = 'rgba(255,255,255,0.48)';
    tb.fillRect(0, y, 512, 3);
    tb.fillStyle = 'rgba(100,116,139,0.22)';
    tb.fillRect(0, y + 4, 512, 3);
    tbH.fillStyle = '#dcdcdc';
    tbH.fillRect(0, y, 512, 4);
    tbH.fillStyle = '#323232';
    tbH.fillRect(0, y + 4, 512, 4);
  }
  tb.fillStyle = '#0f3d5e';
  tb.fillRect(0, 178, 512, 22);
  tb.fillStyle = '#f59e0b';
  tb.fillRect(0, 200, 512, 10);
  tb.fillStyle = '#1e293b';
  tb.font = '800 34px system-ui, sans-serif';
  tb.textAlign = 'center';
  tb.fillText('NEON DS 教習車', 256, 114);
  tb.font = '600 18px system-ui, sans-serif';
  tb.fillStyle = '#475569';
  tb.fillText('LARGE CARGO 10t TRAINING', 256, 144);
  tb.strokeStyle = 'rgba(71,85,105,0.35)';
  tb.lineWidth = 2;
  for (const sx of [128, 256, 384]) {
    tb.beginPath();
    tb.moveTo(sx, 0);
    tb.lineTo(sx, 256);
    tb.stroke();
  }
  const truckBoxMap = track(configureTexture(tbC, 1, 1, aniso, true));
  truckBoxMap.wrapS = truckBoxMap.wrapT = THREE.ClampToEdgeWrapping;
  const truckBoxNormal = track(configureTexture(heightToNormalCanvas(tbHC, 2.2), 1, 1, aniso, false));
  truckBoxNormal.wrapS = truckBoxNormal.wrapT = THREE.ClampToEdgeWrapping;

  // 12. JAPANESE DRIVING SCHOOL MAIN BUILDING FACADE (1024x512 w/ interior lit night emissive)
  const [sfC, sf] = makeCanvas(1024, 512);
  const [sfEC, sfE] = makeCanvas(1024, 512);
  const [sfRC, sfR] = makeCanvas(1024, 512);
  sf.fillStyle = '#e7ecee';
  sf.fillRect(0, 0, 1024, 512);
  sfE.fillStyle = '#000000';
  sfE.fillRect(0, 0, 1024, 512);
  sfR.fillStyle = '#d4d4d4';
  sfR.fillRect(0, 0, 1024, 512);

  sf.strokeStyle = 'rgba(130,145,160,0.22)';
  sf.lineWidth = 1;
  for (let y = 0; y < 512; y += 16) {
    sf.beginPath();
    sf.moveTo(0, y);
    sf.lineTo(1024, y);
    sf.stroke();
  }
  sf.fillStyle = '#293544';
  sf.fillRect(0, 0, 1024, 28);
  sf.fillRect(0, 165, 1024, 26);
  sf.fillRect(0, 332, 1024, 24);
  sf.fillStyle = '#047857';
  sf.fillRect(0, 191, 1024, 6);

  const randF = mulberry32(31415);
  const drawFloorWindows = (yTop: number, h: number, cols: number, isLobby: boolean) => {
    const padX = 28;
    const gap = 14;
    const winW = (1024 - padX * 2 - gap * (cols - 1)) / cols;
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (winW + gap);
      sf.fillStyle = '#1a2431';
      sf.fillRect(x - 3, yTop - 3, winW + 6, h + 6);
      const g = sf.createLinearGradient(x, yTop, x, yTop + h);
      g.addColorStop(0, isLobby ? '#3a688c' : '#295174');
      g.addColorStop(0.48, isLobby ? '#6d9fc2' : '#5386ab');
      g.addColorStop(1, '#1a344d');
      sf.fillStyle = g;
      sf.fillRect(x, yTop, winW, h);
      // Subtle angled daylight reflection streak across glass
      sf.fillStyle = 'rgba(255,255,255,0.14)';
      sf.beginPath();
      sf.moveTo(x, yTop);
      sf.lineTo(x + winW * 0.48, yTop);
      sf.lineTo(x + winW * 0.22, yTop + h);
      sf.lineTo(x, yTop + h);
      sf.closePath();
      sf.fill();
      sf.fillStyle = '#1a2431';
      sf.fillRect(x + winW * 0.5 - 2, yTop, 4, h);
      sfR.fillStyle = '#121212'; // mirror-gloss glass sky reflections!
      sfR.fillRect(x, yTop, winW, h);
      if (isLobby || randF() > 0.2) {
        const eg = sfE.createLinearGradient(x, yTop, x, yTop + h);
        eg.addColorStop(0, isLobby ? '#ffe7bd' : '#ffdda0');
        eg.addColorStop(0.7, isLobby ? '#f5b864' : '#e0a04c');
        eg.addColorStop(1, '#7a5224');
        sfE.fillStyle = eg;
        sfE.fillRect(x + 2, yTop + 2, winW - 4, h - 4);
        sfE.fillStyle = '#000000';
        sfE.fillRect(x + winW * 0.5 - 2, yTop, 4, h);
      }
    }
  };
  drawFloorWindows(44, 104, 7, false);
  drawFloorWindows(210, 104, 7, false);
  drawFloorWindows(374, 126, 6, true);

  const schoolFacadeMap = track(configureTexture(sfC, 1, 1, aniso, true));
  schoolFacadeMap.wrapS = schoolFacadeMap.wrapT = THREE.ClampToEdgeWrapping;
  const schoolFacadeEmissive = track(configureTexture(sfEC, 1, 1, aniso, true));
  schoolFacadeEmissive.wrapS = schoolFacadeEmissive.wrapT = THREE.ClampToEdgeWrapping;
  const schoolFacadeRough = track(configureTexture(sfRC, 1, 1, aniso, false));
  schoolFacadeRough.wrapS = schoolFacadeRough.wrapT = THREE.ClampToEdgeWrapping;

  // 13. SCHOOL ROOFTOP SIGNBOARD (1024x192)
  const [ssC, ss] = makeCanvas(1024, 192);
  ss.fillStyle = '#0f172a';
  ss.fillRect(0, 0, 1024, 192);
  ss.fillStyle = '#047857';
  ss.fillRect(0, 0, 1024, 14);
  ss.fillRect(0, 178, 1024, 14);
  ss.strokeStyle = '#34d399';
  ss.lineWidth = 8;
  ss.beginPath();
  ss.arc(96, 96, 46, 0, Math.PI * 2);
  ss.stroke();
  ss.strokeStyle = '#f59e0b';
  ss.beginPath();
  ss.moveTo(58, 96);
  ss.lineTo(134, 96);
  ss.moveTo(96, 96);
  ss.lineTo(96, 138);
  ss.stroke();
  ss.fillStyle = '#f8fafc';
  ss.font = '800 58px system-ui, sans-serif';
  ss.textAlign = 'left';
  ss.fillText('NEON DS 自動車教習所', 172, 104);
  ss.fillStyle = '#94a3b8';
  ss.font = '600 24px system-ui, sans-serif';
  ss.fillText('CERTIFIED DRIVING SCHOOL  •  SAFETY & PRECISION', 176, 146);
  const schoolSignMap = track(configureTexture(ssC, 1, 1, aniso, true));
  schoolSignMap.wrapS = schoolSignMap.wrapT = THREE.ClampToEdgeWrapping;

  // 14. SOLAR PANEL GRID
  const [spC, sp] = makeCanvas(256, 256);
  sp.fillStyle = '#0c2344';
  sp.fillRect(0, 0, 256, 256);
  sp.strokeStyle = '#93c5fd';
  sp.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    sp.beginPath();
    sp.moveTo(i, 0);
    sp.lineTo(i, 256);
    sp.stroke();
  }
  for (let j = 0; j <= 256; j += 64) {
    sp.beginPath();
    sp.moveTo(0, j);
    sp.lineTo(256, j);
    sp.stroke();
  }
  sp.strokeStyle = '#cbd5e1';
  sp.lineWidth = 6;
  sp.strokeRect(3, 3, 250, 250);
  const solarPanelMap = track(configureTexture(spC, 1, 1, aniso, true));

  // 15. JAPANESE "止まれ" ROAD STENCIL & INVERTED TRIANGLE SIGN FACE
  const [stC, st] = makeCanvas(256, 512);
  st.clearRect(0, 0, 256, 512);
  st.fillStyle = 'rgba(244, 246, 250, 0.9)';
  st.font = '900 120px system-ui, sans-serif';
  st.textAlign = 'center';
  st.textBaseline = 'middle';
  st.fillText('止', 128, 96);
  st.fillText('ま', 128, 256);
  st.fillText('れ', 128, 412);
  const stopStencilMap = track(configureTexture(stC, 1, 1, aniso, true));
  stopStencilMap.wrapS = stopStencilMap.wrapT = THREE.ClampToEdgeWrapping;

  const [sfSC, sfS] = makeCanvas(256, 256);
  sfS.clearRect(0, 0, 256, 256);
  sfS.fillStyle = '#dc2626';
  sfS.strokeStyle = '#ffffff';
  sfS.lineWidth = 14;
  sfS.lineJoin = 'round';
  sfS.beginPath();
  sfS.moveTo(20, 28);
  sfS.lineTo(236, 28);
  sfS.lineTo(128, 232);
  sfS.closePath();
  sfS.fill();
  sfS.stroke();
  sfS.fillStyle = '#ffffff';
  sfS.font = '900 44px system-ui, sans-serif';
  sfS.textAlign = 'center';
  sfS.fillText('止まれ', 128, 96);
  sfS.font = '800 22px system-ui, sans-serif';
  sfS.fillText('STOP', 128, 134);
  const stopSignFaceMap = track(configureTexture(sfSC, 1, 1, aniso, true));
  stopSignFaceMap.wrapS = stopSignFaceMap.wrapT = THREE.ClampToEdgeWrapping;

  // 16. RAILROAD HAZARD STRIPES
  const [rsC, rs] = makeCanvas(256, 64);
  rs.fillStyle = '#facc15';
  rs.fillRect(0, 0, 256, 64);
  rs.fillStyle = '#111827';
  for (let x = -64; x < 320; x += 64) {
    rs.beginPath();
    rs.moveTo(x, 0);
    rs.lineTo(x + 32, 0);
    rs.lineTo(x + 12, 64);
    rs.lineTo(x - 20, 64);
    rs.closePath();
    rs.fill();
  }
  const railStripeMap = track(configureTexture(rsC, 3, 1, aniso, true));

  // 17. PARKING BAY "P" STENCIL
  const [ppC, pp] = makeCanvas(256, 256);
  pp.fillStyle = 'rgba(16, 185, 129, 0.14)';
  pp.fillRect(0, 0, 256, 256);
  pp.strokeStyle = 'rgba(52, 211, 153, 0.88)';
  pp.lineWidth = 10;
  pp.strokeRect(14, 14, 228, 228);
  pp.fillStyle = 'rgba(236, 253, 245, 0.90)';
  pp.font = '900 132px system-ui, sans-serif';
  pp.textAlign = 'center';
  pp.textBaseline = 'middle';
  pp.fillText('P', 128, 134);
  const parkingPMap = track(configureTexture(ppC, 1, 1, aniso, true));
  parkingPMap.wrapS = parkingPMap.wrapT = THREE.ClampToEdgeWrapping;

  // 18. TIRE TREAD BUMP
  const [ttC, tt] = makeCanvas(128, 64);
  tt.fillStyle = '#d4d4d4';
  tt.fillRect(0, 0, 128, 64);
  tt.fillStyle = '#242424';
  tt.fillRect(0, 14, 128, 6);
  tt.fillRect(0, 30, 128, 4);
  tt.fillRect(0, 44, 128, 6);
  for (let x = 0; x < 128; x += 14) {
    tt.fillRect(x, 0, 4, 64);
  }
  const tireTreadBump = track(configureTexture(ttC, 5, 1, aniso, false));

  // 19. 3 DISTINCT PHOTOREALISTIC CITY SKYLINE FACADES
  const cityFacades = [
    buildCityFacadeVariant(0, aniso, track),
    buildCityFacadeVariant(1, aniso, track),
    buildCityFacadeVariant(2, aniso, track)
  ];

  // 20. HIGH-DEF DIGITAL TFT COCKPIT INSTRUMENT CLUSTER (512x192)
  const [gcC, gc] = makeCanvas(512, 192);
  const gcBg = gc.createLinearGradient(0, 0, 0, 192);
  gcBg.addColorStop(0, '#071120');
  gcBg.addColorStop(1, '#030712');
  gc.fillStyle = gcBg;
  gc.fillRect(0, 0, 512, 192);
  gc.strokeStyle = '#334155';
  gc.lineWidth = 4;
  gc.strokeRect(4, 4, 504, 184);

  const drawDial = (cx: number, label: string, sub: string, color: string, fillFrac: number) => {
    gc.strokeStyle = '#1e293b';
    gc.lineWidth = 12;
    gc.beginPath();
    gc.arc(cx, 102, 58, Math.PI * 0.78, Math.PI * 2.22);
    gc.stroke();
    gc.strokeStyle = color;
    gc.lineWidth = 9;
    gc.beginPath();
    gc.arc(cx, 102, 58, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * fillFrac));
    gc.stroke();
    gc.fillStyle = '#f8fafc';
    gc.font = '800 26px ui-monospace, monospace';
    gc.textAlign = 'center';
    gc.fillText(label, cx, 102);
    gc.fillStyle = '#94a3b8';
    gc.font = '600 13px system-ui, sans-serif';
    gc.fillText(sub, cx, 124);
  };
  drawDial(104, 'ECO', 'HYBRID SYS', '#10b981', 0.45);
  drawDial(408, '0', 'km/h', '#38bdf8', 0.12);

  gc.fillStyle = '#10b981';
  gc.font = '900 22px system-ui, sans-serif';
  gc.textAlign = 'center';
  gc.fillText('● READY', 256, 60);
  gc.fillStyle = '#e2e8f0';
  gc.font = '700 16px ui-monospace, monospace';
  gc.fillText('P   R   N   D', 256, 104);
  gc.strokeStyle = '#38bdf8';
  gc.lineWidth = 2;
  gc.beginPath();
  gc.moveTo(212, 162);
  gc.lineTo(238, 126);
  gc.moveTo(300, 162);
  gc.lineTo(274, 126);
  gc.stroke();
  gc.fillStyle = '#64748b';
  gc.font = '600 12px system-ui, sans-serif';
  gc.fillText('NEON DS SAFETY SENSE', 256, 174);
  const gaugeClusterMap = track(configureTexture(gcC, 1, 1, aniso, true));
  gaugeClusterMap.wrapS = gaugeClusterMap.wrapT = THREE.ClampToEdgeWrapping;

  // 20b. LIVE CENTER INFOTAINMENT NAVIGATION / REVERSE BACKUP CAMERA (384x208)
  const [navC, navCtx] = makeCanvas(384, 208);
  navCtx.fillStyle = '#071324';
  navCtx.fillRect(0, 0, 384, 208);
  const navScreenMap = track(configureTexture(navC, 1, 1, aniso, true));
  navScreenMap.wrapS = navScreenMap.wrapT = THREE.ClampToEdgeWrapping;

  // 20c. AUTHENTIC JAPANESE BLUE SHAKEN (車検) WINDSHIELD INSPECTION STICKER (64x64)
  const [shC, sh] = makeCanvas(64, 64);
  sh.fillStyle = '#0284c7';
  sh.fillRect(0, 0, 64, 64);
  sh.strokeStyle = '#ffffff';
  sh.lineWidth = 4;
  sh.strokeRect(4, 4, 56, 56);
  sh.fillStyle = '#e0f2fe';
  sh.fillRect(10, 10, 44, 18);
  sh.fillStyle = '#0c4a6e';
  sh.font = '900 13px system-ui, sans-serif';
  sh.textAlign = 'center';
  sh.fillText('車検', 32, 23);
  sh.fillStyle = '#ffffff';
  sh.font = '900 22px ui-monospace, monospace';
  sh.fillText('12', 32, 51);
  const shakenStickerMap = track(configureTexture(shC, 1, 1, 1, true));
  shakenStickerMap.wrapS = shakenStickerMap.wrapT = THREE.ClampToEdgeWrapping;

  // 21. ROOF TRAINER SIGN ("教習車")
  const [trC, tr] = makeCanvas(256, 80);
  tr.fillStyle = '#fef08a';
  tr.fillRect(0, 0, 256, 80);
  tr.strokeStyle = '#0f172a';
  tr.lineWidth = 6;
  tr.strokeRect(3, 3, 250, 74);
  tr.fillStyle = '#0f172a';
  tr.font = '900 44px system-ui, sans-serif';
  tr.textAlign = 'center';
  tr.textBaseline = 'middle';
  tr.fillText('教 習 車', 128, 42);
  const trainerRoofSignMap = track(configureTexture(trC, 1, 1, aniso, true));
  trainerRoofSignMap.wrapS = trainerRoofSignMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltMap,
    asphaltNormal,
    asphaltRough,
    grassMap,
    grassNormal,
    curbHazardMap,
    concreteMap,
    concreteNormal,
    gravelMap,
    gravelNormal,
    barkMap,
    barkNormal,
    leafClusterMap,
    leafClusterAltMap,
    carFlakeRough,
    contactAoMap,
    glowSpriteMap,
    grateMap,
    truckBoxMap,
    truckBoxNormal,
    schoolFacadeMap,
    schoolFacadeEmissive,
    schoolFacadeRough,
    schoolSignMap,
    solarPanelMap,
    stopStencilMap,
    stopSignFaceMap,
    railStripeMap,
    parkingPMap,
    tireTreadBump,
    cityFacades,
    gaugeClusterMap,
    gaugeClusterCtx: gc,
    navScreenMap,
    navScreenCtx: navCtx,
    shakenStickerMap,
    trainerRoofSignMap,
    dispose() {
      for (const t of created) t.dispose();
    }
  };
}

export interface LiveGaugeState {
  speedKmh: number;
  gear: 'P' | 'R' | 'N' | 'D';
  engineOn: boolean;
  powertrain: 'hybrid' | 'petrol' | 'diesel';
  throttle: number;
  brake: number;
  parkingBrake: boolean;
  seatbeltOn: boolean;
  headlights: boolean;
  leftBlink: boolean;
  rightBlink: boolean;
  steerNorm: number; // -1 .. 1
}

/** Redraws the 3D in-car high-definition TFT instrument cluster canvas with real-time telemetry. */
export function paintLiveGaugeCluster(ctx: CanvasRenderingContext2D, s: LiveGaugeState): void {
  const w = 512;
  const h = 192;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, s.engineOn ? '#071426' : '#05080f');
  bg.addColorStop(1, '#02050b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = s.engineOn ? '#334155' : '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Top blinking green Japanese turn-signal indicators + telltales
  ctx.textBaseline = 'middle';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = s.leftBlink ? '#22c55e' : '#16252a';
  ctx.fillText('◀', 176, 28);
  ctx.fillStyle = s.rightBlink ? '#22c55e' : '#16252a';
  ctx.fillText('▶', 336, 28);

  if (s.headlights) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('≡D', 256, 26);
  }

  if (!s.engineOn) {
    ctx.fillStyle = '#475569';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('POWER OFF', 256, 78);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('ブレーキ + POWER / START で始動', 256, 112);
    if (s.parkingBrake) {
      ctx.fillStyle = '#ef4444';
      ctx.font = '800 15px ui-monospace, monospace';
      ctx.fillText('(P)', 214, 150);
    }
    if (!s.seatbeltOn) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText('BELT', 292, 150);
    }
    return;
  }

  const drawDial = (cx: number, label: string, sub: string, color: string, fillFrac: number) => {
    const f = Math.max(0.03, Math.min(1, fillFrac));
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, 106, 56, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, 106, 56, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * f));
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 28px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, 100);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(sub, cx, 126);
  };

  if (s.powertrain === 'hybrid') {
    const isChg = s.brake > 0.12 && s.speedKmh > 1;
    const isPwr = s.throttle > 0.55;
    const frac = isChg ? 0.14 : Math.min(1, 0.25 + s.throttle * 0.65 + (s.speedKmh / 60) * 0.18);
    drawDial(
      96,
      isChg ? 'CHG' : isPwr ? 'PWR' : 'ECO',
      'HYBRID SYS',
      isChg ? '#38bdf8' : isPwr ? '#f97316' : '#10b981',
      frac
    );
  } else {
    const maxRpm = s.powertrain === 'diesel' ? 3.5 : 6.5;
    const rpm = Math.min(maxRpm, 0.75 + s.throttle * (maxRpm * 0.52) + (s.speedKmh / 50) * (maxRpm * 0.35));
    drawDial(
      96,
      rpm.toFixed(1),
      s.powertrain === 'diesel' ? 'x1000 DSL' : 'x1000 RPM',
      rpm > maxRpm * 0.8 ? '#ef4444' : '#38bdf8',
      rpm / maxRpm
    );
  }

  const spdFrac = Math.min(1, s.speedKmh / 60);
  drawDial(416, String(Math.round(s.speedKmh)), 'km/h', s.speedKmh > 38 ? '#f59e0b' : '#38bdf8', Math.max(0.05, spdFrac));

  // Center status header
  ctx.fillStyle = s.powertrain === 'hybrid' ? '#10b981' : '#38bdf8';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(s.powertrain === 'hybrid' ? '● READY' : '● ENGINE ON', 256, 56);

  // Highlighted Gear Pill Row (P R N D)
  const gears: Array<'P' | 'R' | 'N' | 'D'> = ['P', 'R', 'N', 'D'];
  gears.forEach((g, idx) => {
    const gx = 196 + idx * 40;
    const active = g === s.gear;
    if (active) {
      ctx.fillStyle = g === 'R' ? '#dc2626' : g === 'D' ? '#059669' : g === 'N' ? '#d97706' : '#2563eb';
      ctx.beginPath();
      ctx.roundRect(gx - 15, 76, 30, 28, 6);
      ctx.fill();
    }
    ctx.fillStyle = active ? '#ffffff' : '#64748b';
    ctx.font = active ? '900 18px ui-monospace, monospace' : '700 15px ui-monospace, monospace';
    ctx.fillText(g, gx, 90);
  });

  // Dynamic curved lane / steering preview icon
  const curveShift = s.steerNorm * 24;
  ctx.strokeStyle = s.gear === 'R' ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(212, 152);
  ctx.quadraticCurveTo(224, 134, 238 + curveShift, 118);
  ctx.moveTo(300, 152);
  ctx.quadraticCurveTo(288, 134, 274 + curveShift, 118);
  ctx.stroke();

  // Warning telltales: (P) parking brake & seatbelt
  if (s.parkingBrake) {
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 14px ui-monospace, monospace';
    ctx.fillText('(P)', 168, 168);
  }
  if (!s.seatbeltOn) {
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText('BELT', 344, 168);
  }
  ctx.fillStyle = '#64748b';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('NEON DS', 256, 170);
}

export interface LiveNavState {
  engineOn: boolean;
  reversing: boolean;
  darkMode: boolean;
  steerNorm: number;
  vehX: number;
  vehY: number;
  heading: number;
  campusW: number;
  campusH: number;
  roadRects: Array<{ x: number; y: number; w: number; h: number }>;
  checkpoint?: { x: number; y: number };
  signalEw: string;
  signalX: number;
  signalY: number;
  timeSec: number;
}

/** Redraws the center infotainment touchscreen: live heading-up GPS map in P/N/D, or Rear Backup Camera in R! */
export function paintLiveNavScreen(ctx: CanvasRenderingContext2D, s: LiveNavState): void {
  const w = 384;
  const h = 208;

  if (!s.engineOn) {
    const offGrad = ctx.createLinearGradient(0, 0, w, h);
    offGrad.addColorStop(0, '#070e1a');
    offGrad.addColorStop(1, '#020617');
    ctx.fillStyle = offGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEON DS', w / 2, h / 2 - 12);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('DRIVE NAVI & REAR MONITOR', w / 2, h / 2 + 18);
    return;
  }

  if (s.reversing) {
    // AUTOMATIC REVERSE BACKUP CAMERA WITH DYNAMIC CURVED STEERING GUIDELINES!
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, s.darkMode ? '#0c182c' : '#93c5fd');
    sky.addColorStop(0.28, s.darkMode ? '#1e293b' : '#cbd5e1');
    sky.addColorStop(0.32, s.darkMode ? '#1e242c' : '#3b424d');
    sky.addColorStop(1, s.darkMode ? '#0f141b' : '#262c34');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle fisheye perspective asphalt lines
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 84; y <= 184; y += 26) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(w - 20, y);
      ctx.stroke();
    }

    // Fixed vehicle width corridor (green 3m -> amber 1.5m -> red 0.5m)
    const drawFixLine = (y: number, halfW: number, col: string) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2 - halfW, y);
      ctx.lineTo(w / 2 + halfW, y);
      ctx.stroke();
    };
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 118, h - 10);
    ctx.lineTo(w / 2 - 58, 82);
    ctx.moveTo(w / 2 + 118, h - 10);
    ctx.lineTo(w / 2 + 58, 82);
    ctx.stroke();
    drawFixLine(84, 58, '#10b981');
    drawFixLine(128, 84, '#f59e0b');
    drawFixLine(172, 108, '#ef4444');

    // Dynamic curved yellow steering trajectory projection!
    const bend = -s.steerNorm * 115;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(w / 2 - 106, h - 10);
    ctx.quadraticCurveTo(w / 2 - 76 + bend * 0.4, 128, w / 2 - 48 + bend, 74);
    ctx.moveTo(w / 2 + 106, h - 10);
    ctx.quadraticCurveTo(w / 2 + 76 + bend * 0.4, 128, w / 2 + 48 + bend, 74);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top warning banner
    ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
    ctx.fillRect(0, 0, w, 30);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚠ REAR CAMERA — 後方・周囲を直接確認', w / 2, 15);
    return;
  }

  // LIVE HEADING-UP JAPANESE CAR NAVIGATION DISPLAY
  ctx.fillStyle = s.darkMode ? '#0b1526' : '#12263a';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.58);
  // Rotate map so vehicle's forward heading points UP (-PI/2)
  ctx.rotate(-s.heading - Math.PI / 2);
  const scale = 3.2;
  ctx.translate(-s.vehX * scale, -s.vehY * scale);

  // Lawn & campus boundary
  ctx.fillStyle = s.darkMode ? '#142921' : '#1b3d2f';
  ctx.fillRect(0, 0, s.campusW * scale, s.campusH * scale);

  // Roads
  ctx.fillStyle = s.darkMode ? '#334155' : '#475569';
  for (const r of s.roadRects) {
    ctx.fillRect(r.x * scale, r.y * scale, r.w * scale, r.h * scale);
  }

  // Signal dot
  ctx.fillStyle = s.signalEw === 'green' ? '#22c55e' : s.signalEw === 'yellow' ? '#facc15' : '#ef4444';
  ctx.beginPath();
  ctx.arc(s.signalX * scale, s.signalY * scale, 6, 0, Math.PI * 2);
  ctx.fill();

  // Active route & goal checkpoint
  if (s.checkpoint) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(s.vehX * scale, s.vehY * scale);
    ctx.lineTo(s.checkpoint.x * scale, s.checkpoint.y * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(s.checkpoint.x * scale, s.checkpoint.y * scale, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Player cyan-orange GPS arrowhead pointing up
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.58 - 14);
  ctx.lineTo(w * 0.5 - 10, h * 0.58 + 10);
  ctx.lineTo(w * 0.5, h * 0.58 + 5);
  ctx.lineTo(w * 0.5 + 10, h * 0.58 + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top translucent status bar
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEON NAVI  3D', 12, 14);
  ctx.fillStyle = '#10b981';
  ctx.textAlign = 'center';
  ctx.fillText('ETC OK', w * 0.55, 14);
  const mins = Math.floor((s.timeSec / 60) % 60);
  const secs = Math.floor(s.timeSec % 60);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.fillText(`${String(14 + Math.floor(mins / 60)).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, w - 12, 14);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
}

/** Generates a crisp Japanese front/rear license plate CanvasTexture */
export function createLicensePlateTexture(
  kind: 'white' | 'yellow' | 'truck',
  plateNumber: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = kind === 'yellow' ? '#facc15' : '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = kind === 'yellow' ? '#1e293b' : '#047857';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);
  // Twin realistic license plate mounting bolts
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(46, 26, 5, 0, Math.PI * 2);
  ctx.arc(210, 26, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kind === 'yellow' ? '#111827' : '#065f46';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(kind === 'truck' ? '品川 100' : kind === 'yellow' ? '品川 580' : '品川 300', 128, 42);
  ctx.font = '900 54px ui-monospace, monospace';
  ctx.fillText(plateNumber, 138, 102);
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('わ', 34, 96);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
