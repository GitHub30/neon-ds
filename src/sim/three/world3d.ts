import * as THREE from 'three';
import type { CampusMap, SignalColor, Vec2 } from '../campus';
import type { PbrTextureSet } from './textures';

export const HILL_MAX_HEIGHT = 2.05; // meters — realistic Japanese driving school slope!

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Exact continuous ground elevation Y (meters) matching campus.hillZone */
export function getCampusHeight(x: number, y: number, campus: CampusMap): number {
  const hz = campus.hillZone;
  if (y < hz.yMin - 0.6 || y > hz.yMax + 0.6) return 0;
  if (x <= hz.xStart || x >= hz.xEnd) return 0;
  if (x < hz.xCrestStart) {
    return HILL_MAX_HEIGHT * smoothstep((x - hz.xStart) / (hz.xCrestStart - hz.xStart));
  }
  if (x <= hz.xCrestEnd) {
    return HILL_MAX_HEIGHT;
  }
  return HILL_MAX_HEIGHT * (1 - smoothstep((x - hz.xCrestEnd) / (hz.xEnd - hz.xCrestEnd)));
}

/** Longitudinal pitch angle (radians, positive = nose UP) along a heading */
export function getCampusSlopePitch(
  x: number,
  y: number,
  heading: number,
  wheelbase: number,
  campus: CampusMap
): number {
  const hRear = getCampusHeight(x, y, campus);
  const fx = x + Math.cos(heading) * wheelbase;
  const fy = y + Math.sin(heading) * wheelbase;
  const hFront = getCampusHeight(fx, fy, campus);
  return Math.atan2(hFront - hRear, Math.max(0.5, wheelbase));
}

export interface WorldHandles3D {
  group: THREE.Group;
  schoolFacadeMat: THREE.MeshStandardMaterial;
  cityBuildingMats: THREE.MeshStandardMaterial[];
  schoolSignMat: THREE.MeshStandardMaterial;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampGlowMeshes: THREE.Mesh[];
  lampHaloSprites: THREE.Sprite[];
  lampPositions: THREE.Vector3[];
  aviationBeacons: THREE.Sprite[];
  railBoomNorth: THREE.Group;
  railBoomSouth: THREE.Group;
  railFlashMatA: THREE.MeshStandardMaterial;
  railFlashMatB: THREE.MeshStandardMaterial;
  railGlowA: THREE.Sprite[];
  railGlowB: THREE.Sprite[];
  railWarningLight: THREE.PointLight;
  signalMats: {
    ew: { green: THREE.MeshStandardMaterial; yellow: THREE.MeshStandardMaterial; red: THREE.MeshStandardMaterial };
    ns: { green: THREE.MeshStandardMaterial; yellow: THREE.MeshStandardMaterial; red: THREE.MeshStandardMaterial };
  };
  foliageCanopies: THREE.Object3D[];
  updateDynamic: (
    timeSec: number,
    darkMode: boolean,
    sig: { ew: SignalColor; ns: SignalColor },
    rail: { isClosed: boolean; isWarning: boolean; gateRatio: number }
  ) => void;
}

function createRibbonGeometry(left: Vec2[], right: Vec2[], yHeight: number, uvScale = 0.14): THREE.BufferGeometry {
  const n = Math.min(left.length, right.length);
  const positions = new Float32Array(n * 2 * 3);
  const normals = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const l = left[i];
    const r = right[i];
    positions[i * 6] = l.x;
    positions[i * 6 + 1] = yHeight;
    positions[i * 6 + 2] = l.y;
    positions[i * 6 + 3] = r.x;
    positions[i * 6 + 4] = yHeight;
    positions[i * 6 + 5] = r.y;

    normals[i * 6 + 1] = 1;
    normals[i * 6 + 4] = 1;

    uvs[i * 4] = l.x * uvScale;
    uvs[i * 4 + 1] = l.y * uvScale;
    uvs[i * 4 + 2] = r.x * uvScale;
    uvs[i * 4 + 3] = r.y * uvScale;

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createAsphaltMaterialClone(textures: PbrTextureSet, repeatX: number, repeatY: number): THREE.MeshStandardMaterial {
  const map = textures.asphaltMap.clone();
  const normal = textures.asphaltNormal.clone();
  const rough = textures.asphaltRough.clone();
  for (const t of [map, normal, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({
    map,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: rough,
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
}

function makeHaloSprite(tex: THREE.CanvasTexture, hex: number, size: number, opacity = 0): THREE.Sprite {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color: hex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sp.scale.set(size, size, 1);
  return sp;
}

/** Builds a photorealistic multi-branch Japanese tree with alpha-cutout botanical leaf clusters */
function createBotanicalTree(
  x: number,
  z: number,
  radius: number,
  idx: number,
  inside: boolean,
  barkMat: THREE.Material,
  soilMat: THREE.Material,
  kerbMat: THREE.Material,
  leafMatA: THREE.Material,
  leafMatB: THREE.Material,
  leafMatDark: THREE.Material
): { tree: THREE.Group; canopy: THREE.Group } {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  if (inside) {
    const kerb = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.44, radius * 0.48, 0.19, 16),
      kerbMat
    );
    kerb.position.y = 0.095;
    kerb.receiveShadow = true;
    tree.add(kerb);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.40, 14), soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.195;
    tree.add(soil);
  }

  // Tapered curved-feel bark trunk
  const trunkH = radius * 1.25;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.085, radius * 0.16, trunkH, 10),
    barkMat
  );
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = inside;
  trunk.receiveShadow = inside;
  tree.add(trunk);

  // 3 primary angled wooden branches entering the crown
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * Math.PI * 2 + idx * 0.8;
    const br = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.03, radius * 0.06, radius * 0.82, 6),
      barkMat
    );
    br.position.set(Math.cos(ba) * radius * 0.22, trunkH + radius * 0.16, Math.sin(ba) * radius * 0.22);
    br.rotation.z = -Math.cos(ba) * 0.55;
    br.rotation.x = Math.sin(ba) * 0.55;
    tree.add(br);
  }

  // Rich organic canopy made of intersecting angled alpha-tested botanical leaf-cluster cards!
  const canopy = new THREE.Group();
  canopy.position.y = trunkH + radius * 0.62;
  const cardGeo = new THREE.PlaneGeometry(1, 1);

  const subPositions: Array<[number, number, number, number, THREE.Material]> = [
    [0, -radius * 0.12, 0, radius * 1.95, leafMatDark], // dense shaded core
    [0, radius * 0.28, 0, radius * 1.85, idx % 2 === 0 ? leafMatA : leafMatB], // sunlit crown top
    [radius * 0.48, -radius * 0.02, radius * 0.28, radius * 1.48, leafMatA],
    [-radius * 0.46, 0.06, radius * 0.34, radius * 1.45, leafMatB],
    [radius * 0.14, 0.02, -radius * 0.50, radius * 1.50, leafMatA],
    [-radius * 0.34, -radius * 0.14, -radius * 0.36, radius * 1.40, leafMatDark],
    [radius * 0.28, radius * 0.34, -radius * 0.20, radius * 1.28, leafMatB]
  ];

  subPositions.forEach(([ox, oy, oz, sz, mat], si) => {
    // 2 crossed vertical-ish angled cards + 1 horizontal crown cap per leaf puff
    for (let c = 0; c < 3; c++) {
      const m = new THREE.Mesh(cardGeo, mat);
      m.position.set(ox, oy, oz);
      m.scale.set(sz, sz, 1);
      if (c === 2) {
        m.rotation.set(-Math.PI * 0.44 + (si % 2) * 0.16, idx + si * 1.1, 0);
      } else {
        m.rotation.set((si % 3 - 1) * 0.22, idx * 0.6 + si * 0.9 + c * (Math.PI / 2), (c - 0.5) * 0.2);
      }
      m.castShadow = inside && c === 0 && si < 3;
      canopy.add(m);
    }
  });

  tree.add(canopy);
  return { tree, canopy };
}

/** Builds the complete ultra-photorealistic 3D Japanese Driving School campus */
export function buildCampusWorld3D(campus: CampusMap, textures: PbrTextureSet): WorldHandles3D {
  const group = new THREE.Group();

  // =========================================================================
  // 1. EXTENDED HORIZON TERRAIN, SNOW-CAPPED MOUNTAINS & DIVERSE CITY SKYLINE
  // =========================================================================
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshStandardMaterial({ color: 0x3b5936, roughness: 0.96, metalness: 0.0 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(campus.width / 2, -0.06, campus.height / 2);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  const campusLawn = new THREE.Mesh(
    new THREE.PlaneGeometry(campus.width + 18, campus.height + 18),
    new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      normalMap: textures.grassNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.92,
      metalness: 0.0
    })
  );
  campusLawn.rotation.x = -Math.PI / 2;
  campusLawn.position.set(campus.width / 2, 0, campus.height / 2);
  campusLawn.receiveShadow = true;
  group.add(campusLawn);

  // Two-layer atmospheric distant Japanese mountain ridge + crisp snow-capped Mt. Fuji cone!
  const ridgeMats: THREE.MeshBasicMaterial[] = [];
  const buildRidge = (radius: number, baseH: number, color: number, seedOff: number, fuji: boolean) => {
    const geo = new THREE.CylinderGeometry(radius, radius + 45, 70, 112, 3, true);
    const pos = geo.attributes.position;
    const colors: number[] = [];
    const baseCol = new THREE.Color(color);
    const snowCol = new THREE.Color(0xf8fbff);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const ang = Math.atan2(pos.getZ(i), pos.getX(i));
      const fujiPeak = fuji ? Math.pow(Math.max(0, Math.cos(ang + 2.90)), 36) * 124 : 0;
      const peakH =
        baseH +
        Math.sin(ang * 3.0 + seedOff) * 11 +
        Math.cos(ang * 7.0 + seedOff * 1.4) * 7 +
        Math.sin(ang * 13.0) * 4 +
        fujiPeak;
      if (y > 20) {
        pos.setY(i, peakH);
        const snowMix = fuji && peakH > 72 ? Math.min(1, (peakH - 72) / 24) : 0;
        const c = baseCol.clone().lerp(snowCol, snowMix);
        colors.push(c.r, c.g, c.b);
      } else if (y > 0) {
        pos.setY(i, peakH * 0.66);
        const snowMix = fuji && peakH > 100 ? Math.min(0.84, (peakH - 100) / 28) : 0;
        const c = baseCol.clone().lerp(snowCol, snowMix);
        colors.push(c.r, c.g, c.b);
      } else if (y > -20) {
        pos.setY(i, peakH * 0.36);
        colors.push(baseCol.r * 0.96, baseCol.g * 0.98, baseCol.b * 1.02);
      } else {
        pos.setY(i, -4);
        colors.push(baseCol.r * 1.04, baseCol.g * 1.06, baseCol.b * 1.08);
      }
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false
    });
    ridgeMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(campus.width / 2, 0, campus.height / 2);
    group.add(m);
  };
  buildRidge(430, 26, 0x567698, 0.3, true);
  buildRidge(330, 13, 0x5c7a7c, 1.9, false);

  // 3 distinct photorealistic Japanese city architectural styles (glass towers, balcony condos, mid-rise!)
  const cityBuildingMats = textures.cityFacades.map(
    (f, idx) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        roughnessMap: f.rough,
        emissive: new THREE.Color(idx === 0 ? 0xdbeafe : 0xffdfa0),
        emissiveMap: f.emissive,
        emissiveIntensity: 0.0,
        roughness: idx === 0 ? 0.35 : 0.78,
        metalness: idx === 0 ? 0.45 : 0.08
      })
  );
  const cityRoofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const aviationBeacons: THREE.Sprite[] = [];

  let cSeed = 2026;
  const cRand = () => {
    cSeed = (cSeed * 1664525 + 1013904223) >>> 0;
    return cSeed / 4294967296;
  };
  for (let i = 0; i < 68; i++) {
    const ang = (i / 68) * Math.PI * 2 + (cRand() - 0.5) * 0.055;
    const ring = i % 3 === 0 ? 1.38 : 1.0;
    const distX = (132 + cRand() * 68) * ring;
    const distZ = (100 + cRand() * 64) * ring;
    const bx = campus.width / 2 + Math.cos(ang) * distX;
    const bz = campus.height / 2 + Math.sin(ang) * distZ;
    const variant = i % 3;
    const bw = 11 + cRand() * 17;
    const bd = 10 + cRand() * 15;
    // Keep a natural mid-rise viewing corridor around Mt. Fuji azimuth (-2.90 rad / +3.38 rad)
    const angWrap = Math.atan2(Math.sin(ang + 2.90), Math.cos(ang + 2.90));
    const inFujiGap = Math.abs(angWrap) < 0.14;
    const bh = inFujiGap
      ? 10 + cRand() * 9
      : variant === 0
        ? 18 + cRand() * 26
        : 9 + cRand() * 17;
    const fMat = cityBuildingMats[variant];
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), [
      fMat,
      fMat,
      cityRoofMat,
      cityRoofMat,
      fMat,
      fMat
    ]);
    bMesh.position.set(bx, bh / 2 - 0.2, bz);
    bMesh.rotation.y = (Math.floor(cRand() * 4) * Math.PI) / 2;
    group.add(bMesh);

    // Rooftop mechanical penthouse / parapet detail
    if (cRand() > 0.35) {
      const ph = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.36, 2.4, bd * 0.36), cityRoofMat);
      ph.position.set(bx, bh + 1.0, bz);
      group.add(ph);
    }
    if (bh > 20) {
      const beacon = makeHaloSprite(textures.glowSpriteMap, 0xff2222, 8.0, 0);
      beacon.position.set(bx, bh + 2.8, bz);
      group.add(beacon);
      aviationBeacons.push(beacon);
    }
  }

  // =========================================================================
  // 2. NORMAL-MAPPED ASPHALT ROADS + S-CURVE SPLINE + 3D ELEVATED HILL RAMP
  // =========================================================================
  const sharedAsphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.asphaltRough,
    roughness: 0.84,
    metalness: 0.08,
    envMapIntensity: 0.9
  });

  campus.roadRects.forEach((r, idx) => {
    const mat = createAsphaltMaterialClone(textures, Math.max(1, r.w / 7.5), Math.max(1, r.h / 7.5));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(r.x + r.w / 2, 0.015 + (idx % 4) * 0.002, r.y + r.h / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  const sCurveGeo = createRibbonGeometry(campus.sCurveLeftEdge, campus.sCurveRightEdge, 0.024, 0.14);
  const sCurveMesh = new THREE.Mesh(sCurveGeo, sharedAsphaltMat);
  sCurveMesh.receiveShadow = true;
  group.add(sCurveMesh);

  // TRUE 3D ELEVATED HILL START RAMP (坂道発進)
  const hz = campus.hillZone;
  const hillSegs = 36;
  const hillW = hz.yMax - hz.yMin;
  const hillTopGeo = new THREE.PlaneGeometry(hz.xEnd - hz.xStart, hillW, hillSegs, 1);
  hillTopGeo.rotateX(-Math.PI / 2);
  const hPos = hillTopGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const wx = hz.xStart + (hz.xEnd - hz.xStart) / 2 + hPos.getX(i);
    hPos.setY(i, getCampusHeight(wx, (hz.yMin + hz.yMax) / 2, campus) + 0.03);
  }
  hillTopGeo.computeVertexNormals();
  const hillAsphaltMat = createAsphaltMaterialClone(textures, (hz.xEnd - hz.xStart) / 7, hillW / 7);
  const hillTopMesh = new THREE.Mesh(hillTopGeo, hillAsphaltMat);
  hillTopMesh.position.set((hz.xStart + hz.xEnd) / 2, 0, (hz.yMin + hz.yMax) / 2);
  hillTopMesh.receiveShadow = true;
  hillTopMesh.castShadow = true;
  group.add(hillTopMesh);

  const wallConcreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.84,
    metalness: 0.05
  });
  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.78 });

  const wallShape = new THREE.Shape();
  wallShape.moveTo(hz.xStart, 0);
  for (let i = 0; i <= hillSegs; i++) {
    const wx = hz.xStart + ((hz.xEnd - hz.xStart) * i) / hillSegs;
    wallShape.lineTo(wx, getCampusHeight(wx, 30, campus) + 0.05);
  }
  wallShape.lineTo(hz.xEnd, 0);
  wallShape.closePath();

  const wallExtrudeGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.36, bevelEnabled: false });
  wallExtrudeGeo.translate(0, 0, -0.18);
  for (const wy of [hz.yMin - 0.14, hz.yMax + 0.14]) {
    const wMesh = new THREE.Mesh(wallExtrudeGeo, wallConcreteMat);
    wMesh.position.set(0, 0, wy);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    group.add(wMesh);

    for (let i = 0; i <= 12; i++) {
      const px = hz.xStart + ((hz.xEnd - hz.xStart) * i) / 12;
      const py = getCampusHeight(px, 30, campus);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), railSteelMat);
      post.position.set(px, py + 0.36, wy);
      post.castShadow = true;
      group.add(post);
      if (i < 12) {
        const nx = hz.xStart + ((hz.xEnd - hz.xStart) * (i + 1)) / 12;
        const ny = getCampusHeight(nx, 30, campus);
        const segLen = Math.hypot(nx - px, ny - py);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.05, 0.18, 0.08), railSteelMat);
        beam.position.set((px + nx) / 2, (py + ny) / 2 + 0.56, wy);
        beam.rotation.z = Math.atan2(ny - py, nx - px);
        beam.castShadow = true;
        group.add(beam);
      }
    }
  }

  // Yellow mid-slope stop line ON the 3D inclined hill surface
  const stopSlopeX = 112.6;
  const stopSlopeY = getCampusHeight(stopSlopeX, 30, campus);
  const stopSlopeAng = Math.atan2(
    getCampusHeight(stopSlopeX + 0.5, 30, campus) - getCampusHeight(stopSlopeX - 0.5, 30, campus),
    1.0
  );
  const hillStopBar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, hillW - 0.7),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, emissive: 0x854d0e, emissiveIntensity: 0.15 })
  );
  hillStopBar.rotation.order = 'ZYX';
  hillStopBar.rotation.x = -Math.PI / 2;
  hillStopBar.rotation.z = stopSlopeAng;
  hillStopBar.position.set(stopSlopeX, stopSlopeY + 0.055, 30);
  group.add(hillStopBar);

  // =========================================================================
  // 3. JAPANESE ROAD MARKINGS + STORMWATER DRAINAGE GRATES (側溝)
  // =========================================================================
  const lineWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe9eef4,
    roughness: 0.58,
    polygonOffset: true,
    polygonOffsetFactor: -3
  });
  const lineYellowMat = new THREE.MeshStandardMaterial({
    color: 0xea9814,
    roughness: 0.54,
    polygonOffset: true,
    polygonOffsetFactor: -3
  });

  const addStripe = (x: number, z: number, w: number, h: number, mat: THREE.Material, y = 0.036) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
  };

  for (let x = 22; x < 158; x += 6) {
    addStripe(x + 1.5, 14, 3.0, 0.18, lineWhiteMat);
    addStripe(x + 1.5, 106, 3.0, 0.18, lineWhiteMat);
    if (x < 84 || x > 98) {
      addStripe(x + 1.5, 60, 3.0, 0.16, lineYellowMat);
    }
  }
  for (let z = 20; z < 100; z += 6) {
    addStripe(16, z + 1.5, 0.18, 3.0, lineWhiteMat);
    addStripe(164, z + 1.5, 0.18, 3.0, lineWhiteMat);
    if (z < 52 || z > 66) {
      addStripe(92, z + 1.5, 0.16, 3.0, lineWhiteMat);
    }
  }

  // Roadside metallic drainage grates along school apron & main intersection
  const grateMat = new THREE.MeshStandardMaterial({
    map: textures.grateMap,
    roughness: 0.35,
    metalness: 0.78
  });
  for (let gx = 102; gx <= 128; gx += 6.5) {
    addStripe(gx, 83.2, 1.0, 0.42, grateMat, 0.038);
  }
  for (let gx = 40; gx <= 78; gx += 12) {
    addStripe(gx, 56.1, 1.0, 0.38, grateMat, 0.038);
    addStripe(gx, 63.9, 1.0, 0.38, grateMat, 0.038);
  }

  // Zebra crosswalks at Signal Intersection (92, 60)
  for (let i = -3; i <= 3; i++) {
    addStripe(86.2, 60 + i * 1.05, 1.8, 0.45, lineWhiteMat, 0.038);
    addStripe(97.8, 60 + i * 1.05, 1.8, 0.45, lineWhiteMat, 0.038);
    addStripe(92 + i * 1.05, 54.2, 0.45, 1.8, lineWhiteMat, 0.038);
    addStripe(92 + i * 1.05, 65.8, 0.45, 1.8, lineWhiteMat, 0.038);
  }

  for (const sl of campus.stopLines) {
    if (sl.kind === 'hill') continue;
    const isHoriz = Math.abs(sl.dirY) > 0.5;
    addStripe(
      sl.x + sl.w / 2,
      sl.y + sl.h / 2,
      isHoriz ? sl.w : 0.42,
      isHoriz ? 0.42 : sl.h,
      lineWhiteMat,
      0.04
    );
    if (sl.kind === 'stop-sign' || sl.kind === 'railroad') {
      const stencil = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 3.3),
        new THREE.MeshStandardMaterial({
          map: textures.stopStencilMap,
          transparent: true,
          roughness: 0.6,
          depthWrite: false
        })
      );
      stencil.rotation.x = -Math.PI / 2;
      stencil.rotation.z = Math.atan2(sl.dirX, -sl.dirY);
      stencil.position.set(
        sl.x + sl.w / 2 - sl.dirX * 3.0,
        0.042,
        sl.y + sl.h / 2 - sl.dirY * 3.0
      );
      group.add(stencil);
    }
  }

  // Start Bays in front of School Building
  for (let i = 0; i < 4; i++) {
    const bx = 110 + i * 5.6;
    const bz = 78.5;
    addStripe(bx, bz - 1.55, 4.9, 0.14, lineWhiteMat);
    addStripe(bx, bz + 1.55, 4.9, 0.14, lineWhiteMat);
    addStripe(bx - 2.45, bz, 0.14, 3.1, lineWhiteMat);
    addStripe(bx + 2.45, bz, 0.14, 3.1, lineWhiteMat);
  }

  const pb = campus.parkingBay;
  const pDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(pb.w - 0.3, pb.h - 0.3),
    new THREE.MeshStandardMaterial({
      map: textures.parkingPMap,
      transparent: true,
      roughness: 0.52,
      depthWrite: false
    })
  );
  pDecal.rotation.x = -Math.PI / 2;
  pDecal.position.set(pb.x + pb.w / 2, 0.042, pb.y + pb.h / 2);
  group.add(pDecal);

  const pl = campus.parallelBay;
  for (let x = pl.x; x < pl.x + pl.w; x += 1.6) {
    addStripe(x + 0.5, pl.y, 0.9, 0.16, lineYellowMat);
    addStripe(x + 0.5, pl.y + pl.h, 0.9, 0.16, lineYellowMat);
  }
  for (let z = pl.y; z < pl.y + pl.h; z += 1.4) {
    addStripe(pl.x, z + 0.4, 0.16, 0.75, lineYellowMat);
    addStripe(pl.x + pl.w, z + 0.4, 0.16, 0.75, lineYellowMat);
  }

  for (const sx of [136.5, 141.5, 146.5, 151.5]) {
    addStripe(sx - 1.5, 80, 0.12, 5.8, lineWhiteMat);
    addStripe(sx + 1.5, 80, 0.12, 5.8, lineWhiteMat);
    addStripe(sx, 77.1, 3.0, 0.12, lineWhiteMat);
  }

  // =========================================================================
  // 4. WEATHERED 3D SAFETY CURBS & PERIMETER SECURITY FENCE
  // =========================================================================
  const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.7 });
  const fenceMeshMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.5,
    metalness: 0.5,
    transparent: true,
    opacity: 0.32
  });

  for (const seg of campus.curbSegments) {
    if (
      seg.kind === 'curb' &&
      Math.abs(seg.ay - seg.by) < 0.1 &&
      (Math.abs(seg.ay - 26.5) < 0.2 || Math.abs(seg.ay - 33.5) < 0.2) &&
      seg.ax >= 100 &&
      seg.bx <= 138
    ) {
      continue;
    }

    const dx = seg.bx - seg.ax;
    const dz = seg.by - seg.ay;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const ang = -Math.atan2(dz, dx);
    const mx = (seg.ax + seg.bx) / 2;
    const mz = (seg.ay + seg.by) / 2;

    if (seg.kind === 'wall') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(len, 0.62, 0.34), wallConcreteMat);
      base.position.set(mx, 0.31, mz);
      base.rotation.y = ang;
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 1.55, 0.06), fenceMeshMat);
      panel.position.set(mx, 1.38, mz);
      panel.rotation.y = ang;
      group.add(panel);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.09), fencePostMat);
      topRail.position.set(mx, 2.16, mz);
      topRail.rotation.y = ang;
      group.add(topRail);

      const posts = Math.max(2, Math.floor(len / 8));
      for (let p = 0; p <= posts; p++) {
        const t = p / posts;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.2, 0.11), fencePostMat);
        post.position.set(seg.ax + dx * t, 1.1, seg.ay + dz * t);
        group.add(post);
      }
    } else {
      const cTex = textures.curbHazardMap.clone();
      cTex.wrapS = cTex.wrapT = THREE.RepeatWrapping;
      cTex.repeat.set(Math.max(1, len / 1.8), 1);
      cTex.needsUpdate = true;
      const curbMat = new THREE.MeshStandardMaterial({
        map: cTex,
        normalMap: textures.concreteNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.78,
        metalness: 0.04
      });
      const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.21, 0.28), curbMat);
      curb.position.set(mx, 0.105, mz);
      curb.rotation.y = ang;
      curb.castShadow = true;
      curb.receiveShadow = true;
      group.add(curb);
    }
  }

  // =========================================================================
  // 5. MULTI-STORY JAPANESE DRIVING SCHOOL BUILDING + PADDOCK SOLAR CARPORT
  // =========================================================================
  const schoolFacadeMat = new THREE.MeshStandardMaterial({
    map: textures.schoolFacadeMap,
    roughnessMap: textures.schoolFacadeRough,
    emissive: new THREE.Color(0xffdfa8),
    emissiveMap: textures.schoolFacadeEmissive,
    emissiveIntensity: 0.0,
    roughness: 0.68,
    metalness: 0.22
  });
  const schoolSignMat = new THREE.MeshStandardMaterial({
    map: textures.schoolSignMap,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.schoolSignMap,
    emissiveIntensity: 0.14,
    roughness: 0.28
  });
  const roofGravelMat = new THREE.MeshStandardMaterial({
    color: 0x8f9aa8,
    normalMap: textures.concreteNormal,
    roughness: 0.88
  });

  const sb = campus.buildings[0];
  const bH = 10.8;
  const bCx = sb.x + sb.w / 2;
  const bCz = sb.y + sb.h / 2;

  const schoolBox = new THREE.Mesh(new THREE.BoxGeometry(sb.w, bH, sb.h), [
    schoolFacadeMat,
    schoolFacadeMat,
    roofGravelMat,
    roofGravelMat,
    schoolFacadeMat,
    schoolFacadeMat
  ]);
  schoolBox.position.set(bCx, bH / 2, bCz);
  schoolBox.castShadow = true;
  schoolBox.receiveShadow = true;
  group.add(schoolBox);

  const parapetMat = new THREE.MeshStandardMaterial({ color: 0x2c3847, roughness: 0.46, metalness: 0.34 });
  for (const pz of [sb.y + 0.22, sb.y + sb.h - 0.22]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(sb.w + 0.35, 0.72, 0.44), parapetMat);
    p.position.set(bCx, bH + 0.32, pz);
    p.castShadow = true;
    group.add(p);
  }
  for (const px of [sb.x + 0.22, sb.x + sb.w - 0.22]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, sb.h + 0.35), parapetMat);
    p.position.set(px, bH + 0.32, bCz);
    p.castShadow = true;
    group.add(p);
  }

  // Illuminated rooftop signboard facing North (start bays) & South
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.5, 0.45), parapetMat);
  signFrame.position.set(bCx, bH + 1.9, sb.y + 0.8);
  signFrame.castShadow = true;
  group.add(signFrame);
  const signFaceN = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 2.25), schoolSignMat);
  signFaceN.rotation.y = Math.PI;
  signFaceN.position.set(bCx, bH + 1.9, sb.y + 0.56);
  group.add(signFaceN);
  const signFaceS = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 2.25), schoolSignMat);
  signFaceS.position.set(bCx, bH + 1.9, sb.y + 1.04);
  group.add(signFaceS);

  // Illuminated North facade architectural signboard (clearly visible above Prius in default hero camera!)
  const wallSignFrame = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.32, 0.22), parapetMat);
  wallSignFrame.position.set(sb.x + 5.3, 4.18, sb.y - 0.08);
  group.add(wallSignFrame);
  const wallSignFace = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 1.15), schoolSignMat);
  wallSignFace.rotation.y = Math.PI;
  wallSignFace.position.set(sb.x + 5.3, 4.18, sb.y - 0.20);
  group.add(wallSignFace);

  const solarMat = new THREE.MeshStandardMaterial({
    map: textures.solarPanelMap,
    roughness: 0.14,
    metalness: 0.58,
    envMapIntensity: 1.4
  });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 2.1), solarMat);
      sp.position.set(sb.x + 5.2 + col * 3.9, bH + 0.58, sb.y + 4.4 + row * 3.2);
      sp.rotation.x = 0.24;
      sp.castShadow = true;
      group.add(sp);
    }
  }
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 4.4), wallConcreteMat);
  penthouse.position.set(sb.x + 23.2, bH + 1.2, bCz + 1.0);
  penthouse.castShadow = true;
  group.add(penthouse);

  // Cantilevered architectural entrance canopy facing start bays + safety bollards
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.26, 2.15), parapetMat);
  canopy.position.set(bCx, 3.6, sb.y - 1.02);
  canopy.castShadow = true;
  group.add(canopy);
  for (const cx of [bCx - 4.2, bCx + 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.6, 12), railSteelMat);
    col.position.set(cx, 1.8, sb.y - 1.85);
    col.castShadow = true;
    group.add(col);
  }
  const apron = new THREE.Mesh(new THREE.BoxGeometry(sb.w + 1.2, 0.14, 1.75), wallConcreteMat);
  apron.position.set(bCx, 0.07, sb.y - 0.87);
  apron.receiveShadow = true;
  group.add(apron);
  for (let bx = sb.x + 1.5; bx <= sb.x + sb.w - 1.5; bx += 5.0) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.78, 10), railSteelMat);
    bollard.position.set(bx, 0.52, sb.y - 1.58);
    bollard.castShadow = true;
    group.add(bollard);
  }

  // Architectural open-span Solar Carport Canopy shading the 4 paddock cars (posts safely behind stalls at z=75.2!)
  const carportRoof = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.16, 5.4), solarMat);
  carportRoof.position.set(144, 3.95, 79.4);
  carportRoof.rotation.x = 0.08;
  carportRoof.castShadow = true;
  group.add(carportRoof);
  const carportBeam = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.24, 0.28), parapetMat);
  carportBeam.position.set(144, 3.72, 76.2);
  group.add(carportBeam);
  for (const px of [134.8, 144.0, 153.2]) {
    const cPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.24), parapetMat);
    cPost.position.set(px, 1.9, 76.2);
    cPost.castShadow = true;
    group.add(cPost);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 4.6), parapetMat);
    arm.position.set(px, 3.82, 78.6);
    arm.rotation.x = 0.08;
    group.add(arm);
  }

  // =========================================================================
  // 6. ANIMATED 3D RAILROAD CROSSING (踏切) WITH HDR FLASH HALOS
  // =========================================================================
  const rr = campus.railroad;
  const trackLen = rr.trackXMax - rr.trackXMin + 10;
  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(trackLen, 0.08, 3.8),
    new THREE.MeshStandardMaterial({
      map: textures.gravelMap,
      normalMap: textures.gravelNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.95
    })
  );
  ballast.position.set(rr.xCenter, 0.02, rr.yCenter);
  ballast.receiveShadow = true;
  group.add(ballast);

  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.9 });
  for (let x = rr.trackXMin - 4; x <= rr.trackXMax + 4; x += 0.85) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 2.3), sleeperMat);
    sl.position.set(x, 0.055, rr.yCenter);
    group.add(sl);
  }
  const steelRailMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.95 });
  for (const rz of [rr.yCenter - 0.62, rr.yCenter + 0.62]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(trackLen, 0.09, 0.1), steelRailMat);
    rail.position.set(rr.xCenter, 0.085, rz);
    group.add(rail);
  }
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(rr.roadHalfWidth * 2, 0.08, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x262a31, roughness: 0.85 })
  );
  deck.position.set(rr.xCenter, 0.06, rr.yCenter);
  deck.receiveShadow = true;
  group.add(deck);

  const hazardPoleMat = new THREE.MeshStandardMaterial({ map: textures.railStripeMap, roughness: 0.38 });
  const railFlashMatA = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: new THREE.Color(0xff1a1a),
    emissiveIntensity: 0.1,
    roughness: 0.12
  });
  const railFlashMatB = railFlashMatA.clone();
  const railGlowA: THREE.Sprite[] = [];
  const railGlowB: THREE.Sprite[] = [];

  const buildRailMast = (mx: number, mz: number, boomDirX: number): THREE.Group => {
    const mGroup = new THREE.Group();
    mGroup.position.set(mx, 0, mz);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.1, 12), hazardPoleMat);
    mast.position.y = 2.05;
    mast.castShadow = true;
    mGroup.add(mast);

    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      const xb = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.06), hazardPoleMat);
      xb.position.set(0, 3.25, 0);
      xb.rotation.z = rot;
      mGroup.add(xb);
    }

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.18), parapetMat);
    bar.position.set(0, 2.45, 0);
    mGroup.add(bar);
    const lampL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), railFlashMatA);
    lampL.position.set(-0.34, 2.45, 0);
    mGroup.add(lampL);
    const ga = makeHaloSprite(textures.glowSpriteMap, 0xff2222, 1.9, 0);
    ga.position.set(-0.34, 2.45, 0);
    mGroup.add(ga);
    railGlowA.push(ga);

    const lampR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), railFlashMatB);
    lampR.position.set(0.34, 2.45, 0);
    mGroup.add(lampR);
    const gb = makeHaloSprite(textures.glowSpriteMap, 0xff2222, 1.9, 0);
    gb.position.set(0.34, 2.45, 0);
    mGroup.add(gb);
    railGlowB.push(gb);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.36), hazardPoleMat);
    housing.position.set(0, 0.55, 0);
    mGroup.add(housing);

    const boomPivot = new THREE.Group();
    boomPivot.position.set(0, 0.96, 0);
    const boomLen = rr.roadHalfWidth * 1.92;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, boomLen, 10), hazardPoleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.x = (boomDirX * boomLen) / 2;
    arm.castShadow = true;
    boomPivot.add(arm);
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.12), parapetMat);
    cw.position.x = -boomDirX * 0.45;
    boomPivot.add(cw);
    for (let f = 1; f <= 4; f++) {
      const fx = boomDirX * (f * (boomLen / 5));
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.03), hazardPoleMat);
      fringe.position.set(fx, -0.26, 0);
      boomPivot.add(fringe);
    }
    mGroup.add(boomPivot);
    group.add(mGroup);
    return boomPivot;
  };

  const railBoomNorth = buildRailMast(rr.xCenter - rr.roadHalfWidth - 0.55, rr.yCenter - 2.6, 1);
  const railBoomSouth = buildRailMast(rr.xCenter + rr.roadHalfWidth + 0.55, rr.yCenter + 2.6, -1);

  const railWarningLight = new THREE.PointLight(0xff2222, 0, 18, 1.6);
  railWarningLight.position.set(rr.xCenter, 3.0, rr.yCenter);
  group.add(railWarningLight);

  // =========================================================================
  // 7. 3D OVERHEAD CANTILEVER TRAFFIC SIGNALS (信号機)
  // =========================================================================
  const makeLensMat = (baseHex: number, emHex: number) =>
    new THREE.MeshStandardMaterial({
      color: baseHex,
      emissive: new THREE.Color(emHex),
      emissiveIntensity: 0.08,
      roughness: 0.10
    });
  const signalMats = {
    ew: {
      green: makeLensMat(0x064e3b, 0x10ffb0),
      yellow: makeLensMat(0x78350f, 0xffc400),
      red: makeLensMat(0x7f1d1d, 0xff2222)
    },
    ns: {
      green: makeLensMat(0x064e3b, 0x10ffb0),
      yellow: makeLensMat(0x78350f, 0xffc400),
      red: makeLensMat(0x7f1d1d, 0xff2222)
    }
  };

  const buildTrafficPole = (px: number, pz: number, rotY: number, axis: 'ew' | 'ns') => {
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.8, 12), railSteelMat);
    pole.position.y = 2.9;
    pole.castShadow = true;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 3.8, 10), railSteelMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(1.85, 5.4, 0);
    g.add(arm);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 0.34), parapetMat);
    box.position.set(3.2, 5.2, 0);
    box.castShadow = true;
    g.add(box);
    const mats = signalMats[axis];
    const lenses: Array<[number, THREE.MeshStandardMaterial]> = [
      [-0.44, mats.green],
      [0, mats.yellow],
      [0.44, mats.red]
    ];
    for (const [lx, mat] of lenses) {
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), mat);
        lens.scale.set(1, 1, 0.45);
        lens.position.set(3.2 + lx, 5.2, side * 0.16);
        g.add(lens);
      }
    }
    group.add(g);
  };
  buildTrafficPole(86.4, 54.4, 0, 'ns');
  buildTrafficPole(97.6, 65.6, Math.PI, 'ns');
  buildTrafficPole(97.6, 54.4, -Math.PI / 2, 'ew');
  buildTrafficPole(86.4, 65.6, Math.PI / 2, 'ew');

  // =========================================================================
  // 8. JAPANESE "止まれ" STOP SIGNS & RED/WHITE CORNER DETECTION POLES
  // =========================================================================
  const stopSignMat = new THREE.MeshStandardMaterial({
    map: textures.stopSignFaceMap,
    transparent: true,
    roughness: 0.25,
    metalness: 0.14,
    side: THREE.DoubleSide
  });
  const addStopSign = (x: number, z: number, faceRotY: number) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.75, 10), railSteelMat);
    p.position.set(x, 1.375, z);
    p.castShadow = true;
    group.add(p);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), stopSignMat);
    face.position.set(x, 2.48, z);
    face.rotation.y = faceRotY;
    group.add(face);
  };
  addStopSign(23.2, 54.6, Math.PI / 2);
  addStopSign(86.6, 99.6, Math.PI);
  addStopSign(141.6, 39.8, Math.PI);

  const poleWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32 });
  const poleRedMat = new THREE.MeshStandardMaterial({
    color: 0xc82828,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.22,
    roughness: 0.22
  });
  for (const pole of campus.poles) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.12, 12), parapetMat);
    base.position.set(pole.x, 0.06, pole.y);
    group.add(base);
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.32, 10),
        s % 2 === 0 ? poleRedMat : poleWhiteMat
      );
      seg.position.set(pole.x, 0.28 + s * 0.32, pole.y);
      seg.castShadow = true;
      group.add(seg);
    }
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.45 })
    );
    cap.position.set(pole.x, 1.76, pole.y);
    group.add(cap);
  }

  // =========================================================================
  // 9. MODERN CAMPUS STREETLAMPS (街灯) WITH OPTICAL BLOOM HALOS & POOLS
  // =========================================================================
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xffe7b8),
    emissiveIntensity: 0.1,
    roughness: 0.15
  });
  const glowPoolMat = new THREE.MeshBasicMaterial({
    map: textures.glowSpriteMap,
    color: 0xffdfa2,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lampGlowMeshes: THREE.Mesh[] = [];
  const lampHaloSprites: THREE.Sprite[] = [];
  const lampPositions: THREE.Vector3[] = [];
  const lampSpecs: Array<[number, number, number]> = [
    [34, 20.4, Math.PI],
    [68, 20.4, Math.PI],
    [114, 20.4, Math.PI],
    [146, 20.4, Math.PI],
    [34, 99.6, 0],
    [68, 99.6, 0],
    [126, 99.6, 0],
    [154, 99.6, 0],
    [22.4, 34, Math.PI / 2],
    [22.4, 78, Math.PI / 2],
    [157.6, 36, -Math.PI / 2],
    [157.6, 74, -Math.PI / 2],
    [54, 54.4, Math.PI],
    [118, 54.4, Math.PI],
    [104, 83.2, 0],
    [124, 83.2, 0],
    [134, 74.5, Math.PI / 2],
    [154, 88, -Math.PI / 2]
  ];
  for (const [lx, lz, rot] of lampSpecs) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    lg.rotation.y = rot;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 6.8, 10), parapetMat);
    shaft.position.y = 3.4;
    shaft.castShadow = true;
    lg.add(shaft);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 1.55), parapetMat);
    arm.position.set(0, 6.72, 0.72);
    lg.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.72), lampBulbMat);
    head.position.set(0, 6.64, 1.38);
    lg.add(head);
    group.add(lg);

    const poolX = lx + Math.sin(rot) * 1.4;
    const poolZ = lz + Math.cos(rot) * 1.4;
    lampPositions.push(new THREE.Vector3(poolX, 6.3, poolZ));

    // Optical bloom halo right around streetlamp LED fixture at night!
    const halo = makeHaloSprite(textures.glowSpriteMap, 0xffe6b3, 4.4, 0);
    halo.position.set(poolX, 6.58, poolZ);
    group.add(halo);
    lampHaloSprites.push(halo);

    // Feathered soft radial light pool on the asphalt!
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), glowPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(poolX, 0.048, poolZ);
    pool.visible = false;
    group.add(pool);
    lampGlowMeshes.push(pool);
  }

  // =========================================================================
  // 10. PHOTOREALISTIC BOTANICAL LEAF-CLUSTER TREES & HEDGES (ZERO LOW-POLY BALLS!)
  // =========================================================================
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.94
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.98 });
  const leafMatA = new THREE.MeshStandardMaterial({
    map: textures.leafClusterMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0
  });
  const leafMatB = new THREE.MeshStandardMaterial({
    map: textures.leafClusterAltMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.0
  });
  const leafMatDark = new THREE.MeshStandardMaterial({
    map: textures.leafClusterMap,
    color: 0x73916e,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.0
  });
  const foliageCanopies: THREE.Object3D[] = [];

  const allTrees = [
    ...campus.trees,
    { x: -12, y: 20, r: 3.6 },
    { x: -14, y: 55, r: 4.0 },
    { x: -10, y: 95, r: 3.4 },
    { x: 192, y: 25, r: 3.7 },
    { x: 194, y: 65, r: 4.1 },
    { x: 190, y: 102, r: 3.5 },
    { x: 45, y: -12, r: 3.8 },
    { x: 96, y: -14, r: 4.0 },
    { x: 148, y: -11, r: 3.6 },
    { x: 52, y: 132, r: 3.8 },
    { x: 112, y: 134, r: 4.0 },
    { x: 162, y: 131, r: 3.4 }
  ];

  allTrees.forEach((tr, i) => {
    const inside = tr.x > 0 && tr.x < campus.width && tr.y > 0 && tr.y < campus.height;
    const { tree, canopy } = createBotanicalTree(
      tr.x,
      tr.y,
      tr.r,
      i,
      inside,
      barkMat,
      soilMat,
      wallConcreteMat,
      leafMatA,
      leafMatB,
      leafMatDark
    );
    group.add(tree);
    if (inside) foliageCanopies.push(canopy);
  });

  // Trimmed hedges flanking school building ends
  const hedgeMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    color: 0x628c5c,
    normalMap: textures.grassNormal,
    roughness: 0.9
  });
  for (const hx of [sb.x - 1.2, sb.x + sb.w + 1.2]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, sb.h - 1.5), hedgeMat);
    h.position.set(hx, 0.475, bCz);
    h.castShadow = true;
    h.receiveShadow = true;
    group.add(h);
  }

  return {
    group,
    schoolFacadeMat,
    cityBuildingMats,
    schoolSignMat,
    lampBulbMat,
    lampGlowMeshes,
    lampHaloSprites,
    lampPositions,
    aviationBeacons,
    railBoomNorth,
    railBoomSouth,
    railFlashMatA,
    railFlashMatB,
    railGlowA,
    railGlowB,
    railWarningLight,
    signalMats,
    foliageCanopies,
    updateDynamic(timeSec, darkMode, sig, rail) {
      schoolFacadeMat.emissiveIntensity = darkMode ? 1.2 : 0.0;
      for (const cm of cityBuildingMats) cm.emissiveIntensity = darkMode ? 0.95 : 0.0;
      schoolSignMat.emissiveIntensity = darkMode ? 0.9 : 0.08;
      lampBulbMat.emissiveIntensity = darkMode ? 2.6 : 0.05;
      for (const m of lampGlowMeshes) m.visible = darkMode;
      for (const sp of lampHaloSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = darkMode ? 0.58 : 0.0;
      }

      for (const rm of ridgeMats) {
        rm.color.setHex(darkMode ? 0x1c2c46 : 0xffffff);
      }

      const beaconPulse = darkMode ? 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(timeSec * 2.6)) : 0;
      for (const b of aviationBeacons) {
        (b.material as THREE.SpriteMaterial).opacity = beaconPulse;
      }

      const onInt = darkMode ? 3.5 : 2.3;
      signalMats.ew.green.emissiveIntensity = sig.ew === 'green' ? onInt : 0.05;
      signalMats.ew.yellow.emissiveIntensity = sig.ew === 'yellow' ? onInt : 0.05;
      signalMats.ew.red.emissiveIntensity = sig.ew === 'red' ? onInt : 0.05;
      signalMats.ns.green.emissiveIntensity = sig.ns === 'green' ? onInt : 0.05;
      signalMats.ns.yellow.emissiveIntensity = sig.ns === 'yellow' ? onInt : 0.05;
      signalMats.ns.red.emissiveIntensity = sig.ns === 'red' ? onInt : 0.05;

      const openAngle = (1 - rail.gateRatio) * (Math.PI * 0.44);
      railBoomNorth.rotation.z = openAngle;
      railBoomSouth.rotation.z = -openAngle;

      if (rail.isWarning) {
        const alt = Math.floor(timeSec * 3.5) % 2 === 0;
        railFlashMatA.emissiveIntensity = alt ? 4.0 : 0.1;
        railFlashMatB.emissiveIntensity = alt ? 0.1 : 4.0;
        for (const ga of railGlowA) (ga.material as THREE.SpriteMaterial).opacity = alt ? (darkMode ? 0.95 : 0.55) : 0;
        for (const gb of railGlowB) (gb.material as THREE.SpriteMaterial).opacity = !alt ? (darkMode ? 0.95 : 0.55) : 0;
        railWarningLight.intensity = darkMode ? 16 : 4;
      } else {
        railFlashMatA.emissiveIntensity = 0.05;
        railFlashMatB.emissiveIntensity = 0.05;
        for (const ga of railGlowA) (ga.material as THREE.SpriteMaterial).opacity = 0;
        for (const gb of railGlowB) (gb.material as THREE.SpriteMaterial).opacity = 0;
        railWarningLight.intensity = 0;
      }

      for (let i = 0; i < foliageCanopies.length; i++) {
        foliageCanopies[i].rotation.z = Math.sin(timeSec * 0.85 + i * 1.3) * 0.022;
      }
    }
  };
}
