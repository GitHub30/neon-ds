import * as THREE from 'three';

export interface SkyEnvBundle {
  getSky: (darkMode: boolean) => { skyTex: THREE.CanvasTexture; envRT: THREE.WebGLRenderTarget };
  dispose: () => void;
}

/**
 * Generates high-definition equirectangular atmospheric sky domes (Day golden-blue Japanese afternoon
 * with multi-layered shaded cumulus & cirrus clouds, Night starry indigo sky with cratered moon,
 * subtle Milky Way band & warm urban horizon glow) and bakes PMREM specular reflection cubemaps
 * for photorealistic clearcoat automotive paint, glass, and chrome reflections.
 */
function buildEquirectSkyCanvas(darkMode: boolean, highRes: boolean): HTMLCanvasElement {
  const w = highRes ? 2048 : 1024;
  const h = highRes ? 1024 : 512;
  const s = w / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (!darkMode) {
    // Rich sunlit golden-afternoon Rayleigh/Mie atmospheric scattering
    grad.addColorStop(0.0, '#0f4182');
    grad.addColorStop(0.18, '#1e5fa8');
    grad.addColorStop(0.34, '#3d86cc');
    grad.addColorStop(0.435, '#76b3e6');
    grad.addColorStop(0.478, '#bcdbf2');
    grad.addColorStop(0.502, '#f5e9da'); // warm solar horizon haze
    grad.addColorStop(0.525, '#687664'); // natural ground bounce for lower vehicle clearcoat reflections
    grad.addColorStop(0.66, '#39423a');
    grad.addColorStop(1.0, '#1e2329');
  } else {
    // Deep crisp twilight-night Japanese sky with warm distant city scatter
    grad.addColorStop(0.0, '#03060f');
    grad.addColorStop(0.22, '#070f21');
    grad.addColorStop(0.39, '#0f1f3a');
    grad.addColorStop(0.47, '#1f3352');
    grad.addColorStop(0.495, '#3b3742');
    grad.addColorStop(0.506, '#5c4636'); // warm sodium city horizon gleam on car paint!
    grad.addColorStop(0.53, '#171f2b');
    grad.addColorStop(1.0, '#090d14');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (!darkMode) {
    // Radiant high-afternoon sun disc + wide Mie atmospheric scatter
    const sx = w * 0.22;
    const sy = h * 0.23;
    const halo = ctx.createRadialGradient(sx, sy, 4 * s, sx, sy, 230 * s);
    halo.addColorStop(0.0, 'rgba(255, 254, 245, 1.0)');
    halo.addColorStop(0.045, 'rgba(255, 250, 224, 0.98)');
    halo.addColorStop(0.14, 'rgba(255, 240, 200, 0.45)');
    halo.addColorStop(0.42, 'rgba(255, 230, 185, 0.14)');
    halo.addColorStop(1.0, 'rgba(255, 230, 185, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Deterministic seeded PRNG for natural cloud formations
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // High-altitude wispy cirrus streaks
    for (let i = 0; i < 36; i++) {
      const cx = rand() * w;
      const cy = h * (0.14 + rand() * 0.24);
      const rx = (90 + rand() * 160) * s;
      const ry = (4 + rand() * 8) * s;
      const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
      cg.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
      cg.addColorStop(0.6, 'rgba(240, 248, 255, 0.11)');
      cg.addColorStop(1, 'rgba(240, 248, 255, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bold sunlit cumulus cloud banks framed right inside chase/cockpit FOV above the skyline!
    for (let c = 0; c < 36; c++) {
      const baseX = (c / 36) * w + (rand() - 0.5) * 26 * s;
      const isHorizonBank = c % 3 !== 0;
      const baseY = h * (isHorizonBank ? 0.422 + rand() * 0.044 : 0.33 + rand() * 0.08);
      const puffs = 6 + Math.floor(rand() * 4);
      const cloudSpan = (44 + rand() * 64) * s;

      // Cool slate-blue shadowed undersides for true volumetric depth
      for (let p = 0; p < puffs; p++) {
        const px = baseX + (p / (puffs - 1) - 0.5) * cloudSpan;
        const py = baseY + (rand() - 0.15) * 5 * s;
        const r = (13 + rand() * 17) * s;
        const sg = ctx.createRadialGradient(px, py + r * 0.14, r * 0.12, px, py, r);
        sg.addColorStop(0, 'rgba(116, 148, 186, 0.68)');
        sg.addColorStop(0.62, 'rgba(148, 178, 210, 0.28)');
        sg.addColorStop(1, 'rgba(148, 178, 210, 0)');
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1.5, 0.46);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Dazzling bright sunlit cream-white cumulus crowns
      for (let p = 0; p < puffs; p++) {
        const t = p / (puffs - 1) - 0.5;
        const px = baseX + t * cloudSpan * 0.9;
        const arch = (1 - 4 * t * t) * 14 * s;
        const py = baseY - arch - rand() * 4.5 * s;
        const r = (12 + (1 - Math.abs(t)) * 18 + rand() * 8) * s;
        const tg = ctx.createRadialGradient(px - r * 0.18, py - r * 0.22, r * 0.12, px, py, r);
        tg.addColorStop(0, 'rgba(255, 255, 252, 0.99)');
        tg.addColorStop(0.55, 'rgba(250, 253, 255, 0.78)');
        tg.addColorStop(1, 'rgba(248, 252, 255, 0)');
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1.32, 0.54);
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Crisp atmospheric horizon bounce band (gives gorgeous razor-sharp car door horizon reflection!)
    const hGlow = ctx.createLinearGradient(0, h * 0.465, 0, h * 0.525);
    hGlow.addColorStop(0, 'rgba(255,250,242,0)');
    hGlow.addColorStop(0.5, 'rgba(255,248,236,0.72)');
    hGlow.addColorStop(1, 'rgba(255,248,236,0)');
    ctx.fillStyle = hGlow;
    ctx.fillRect(0, h * 0.465, w, h * 0.06);
  } else {
    let seed = 9001;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Subtle soft Milky Way nebula dust ribbon
    for (let i = 0; i < 45; i++) {
      const t = i / 45;
      const nx = t * w;
      const ny = h * (0.14 + Math.sin(t * Math.PI * 2) * 0.10 + (rand() - 0.5) * 0.05);
      const nr = (36 + rand() * 44) * s;
      const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
      ng.addColorStop(0, 'rgba(130, 164, 224, 0.055)');
      ng.addColorStop(1, 'rgba(130, 164, 224, 0)');
      ctx.fillStyle = ng;
      ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }

    // 700 crisp varied-temperature stars
    for (let i = 0; i < 700; i++) {
      const x = rand() * w;
      const y = rand() * h * 0.44;
      const b = 0.22 + Math.pow(rand(), 2) * 0.78;
      const r = (rand() > 0.93 ? 1.5 : 0.85) * s;
      const tint = rand();
      ctx.fillStyle =
        tint > 0.8
          ? `rgba(255, 232, 200, ${b.toFixed(2)})`
          : tint > 0.35
            ? `rgba(228, 240, 255, ${b.toFixed(2)})`
            : `rgba(186, 218, 255, ${b.toFixed(2)})`;
      ctx.fillRect(x, y, r, r);
    }

    // Crisp silver moon disc + atmospheric halo
    const mx = w * 0.72;
    const my = h * 0.22;
    const mHalo = ctx.createRadialGradient(mx, my, 4 * s, mx, my, 150 * s);
    mHalo.addColorStop(0.0, 'rgba(248, 252, 255, 1.0)');
    mHalo.addColorStop(0.075, 'rgba(220, 235, 255, 0.82)');
    mHalo.addColorStop(0.28, 'rgba(130, 175, 240, 0.18)');
    mHalo.addColorStop(1.0, 'rgba(130, 175, 240, 0)');
    ctx.fillStyle = mHalo;
    ctx.fillRect(0, 0, w, h);

    // Warm urban horizon light pools for realistic night clearcoat reflections!
    for (let i = 0; i < 36; i++) {
      const lx = (i / 36) * w + rand() * 20 * s;
      const lr = 32 * s;
      const lg = ctx.createRadialGradient(lx, h * 0.495, 1, lx, h * 0.495, lr);
      lg.addColorStop(0, i % 3 === 0 ? 'rgba(186, 230, 253, 0.48)' : 'rgba(253, 212, 146, 0.56)');
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lx - lr, h * 0.44, lr * 2, lr * 2);
    }
  }

  return canvas;
}

export function createSkyEnvBundle(renderer: THREE.WebGLRenderer, highRes = true): SkyEnvBundle {
  let daySkyTex: THREE.CanvasTexture | null = null;
  let nightSkyTex: THREE.CanvasTexture | null = null;
  let dayEnvRT: THREE.WebGLRenderTarget | null = null;
  let nightEnvRT: THREE.WebGLRenderTarget | null = null;

  const ensureMode = (darkMode: boolean): { skyTex: THREE.CanvasTexture; envRT: THREE.WebGLRenderTarget } => {
    if (!darkMode && daySkyTex && dayEnvRT) {
      return { skyTex: daySkyTex, envRT: dayEnvRT };
    }
    if (darkMode && nightSkyTex && nightEnvRT) {
      return { skyTex: nightSkyTex, envRT: nightEnvRT };
    }
    const tex = new THREE.CanvasTexture(buildEquirectSkyCanvas(darkMode, highRes));
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(tex);
    pmrem.dispose();

    if (!darkMode) {
      daySkyTex = tex;
      dayEnvRT = envRT;
    } else {
      nightSkyTex = tex;
      nightEnvRT = envRT;
    }
    return { skyTex: tex, envRT };
  };

  return {
    getSky: ensureMode,
    dispose() {
      daySkyTex?.dispose();
      nightSkyTex?.dispose();
      dayEnvRT?.dispose();
      nightEnvRT?.dispose();
    }
  };
}
