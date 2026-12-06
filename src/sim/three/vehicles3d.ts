import * as THREE from 'three';
import type { VehicleId } from '../../i18n/types';
import type { VehicleSpec } from '../vehicles';
import { createLicensePlateTexture, type PbrTextureSet } from './textures';

export interface VehicleRig3D {
  root: THREE.Group;
  body: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Object3D[];
  wheelRadius: number;
  headlightMat: THREE.MeshStandardMaterial;
  drlMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  reverseMat: THREE.MeshStandardMaterial;
  leftSigMat: THREE.MeshStandardMaterial;
  rightSigMat: THREE.MeshStandardMaterial;
  headlightGlows: THREE.Sprite[];
  brakeGlows: THREE.Sprite[];
  leftSigGlows: THREE.Sprite[];
  rightSigGlows: THREE.Sprite[];
  headlightBeams?: THREE.Group;
  spotLights?: THREE.SpotLight[];
  cockpitGroup?: THREE.Group;
  cockpitWheel?: THREE.Group;
  cabinGlowMat?: THREE.MeshStandardMaterial;
  cockpitNavMat?: THREE.MeshStandardMaterial;
  cockpitRearMirrorMat?: THREE.MeshBasicMaterial;
  cockpitLeftMirrorMat?: THREE.MeshBasicMaterial;
  cockpitRightMirrorMat?: THREE.MeshBasicMaterial;
  cockpitShifter?: THREE.Group;
  cockpitShifterBaseX?: number;
  cockpitSignalStalk?: THREE.Group;
  cockpitStartBtnMat?: THREE.MeshStandardMaterial;
  cockpitAmbientMat?: THREE.MeshBasicMaterial;
  exteriorCabinMeshes: THREE.Object3D[];
  eyeOffset: THREE.Vector3;
  lookOffset: THREE.Vector3;
  cabinEyeOffset: THREE.Vector3;
  cabinLookOffset: THREE.Vector3;
  dispose: () => void;
}

export interface WalkerRig3D {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Mesh;
}

interface LoftStation {
  x: number;
  yBot: number;
  yBelt: number;
  yTop: number;
  hwBot: number;
  hwBelt: number;
  hwTop: number;
  crown?: number;
}

/**
 * Builds a true smooth, curved, symmetric 3D automotive body shell lofted through longitudinal stations.
 * Gives authentic bumper corner rounding, muscular beltline tumblehome, and gently crowned hoods/roofs
 * so clearcoat sky & horizon reflections sweep realistically across every panel!
 */
function createLoftedBody(stations: LoftStation[]): THREE.BufferGeometry {
  // 10-point closed symmetric ring per station (CCW viewed from +X so outward normals point cleanly out)
  const ringPts = (s: LoftStation): Array<[number, number]> => {
    const c = s.crown ?? 0.03;
    const yMidLow = s.yBot + (s.yBelt - s.yBot) * 0.45;
    const hwMidLow = s.hwBot + (s.hwBelt - s.hwBot) * 0.85;
    const yShoulder = s.yBelt + (s.yTop - s.yBelt) * 0.58;
    const hwShoulder = s.hwBelt + (s.hwTop - s.hwBelt) * 0.52;
    return [
      [0, s.yTop + c], // 0: top center crown
      [-s.hwTop, s.yTop], // 1: top left
      [-hwShoulder, yShoulder], // 2: upper shoulder left
      [-s.hwBelt, s.yBelt], // 3: beltline left
      [-hwMidLow, yMidLow], // 4: lower flank left
      [-s.hwBot, s.yBot], // 5: rocker left
      [s.hwBot, s.yBot], // 6: rocker right
      [hwMidLow, yMidLow], // 7: lower flank right
      [s.hwBelt, s.yBelt], // 8: beltline right
      [hwShoulder, yShoulder], // 9: upper shoulder right
      [s.hwTop, s.yTop] // 10: top right
    ];
  };

  const ringLen = 11;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const xMin = stations[0].x;
  const xSpan = Math.max(0.1, stations[stations.length - 1].x - xMin);

  for (let si = 0; si < stations.length; si++) {
    const st = stations[si];
    const pts = ringPts(st);
    const u = (st.x - xMin) / xSpan;
    for (let pi = 0; pi < ringLen; pi++) {
      positions.push(st.x, pts[pi][1], pts[pi][0]);
      uvs.push(u * 2.0, (pi / ringLen) * 2.0);
    }
  }

  // Side quads along length (stations ordered rear -> front, i.e. increasing X)
  for (let si = 0; si < stations.length - 1; si++) {
    const rowA = si * ringLen;
    const rowB = (si + 1) * ringLen;
    for (let pi = 0; pi < ringLen; pi++) {
      const pn = (pi + 1) % ringLen;
      const a = rowA + pi;
      const b = rowA + pn;
      const c = rowB + pi;
      const d = rowB + pn;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Flat-ish rounded rear cap (-X)
  const rearCenterIdx = positions.length / 3;
  const rs = stations[0];
  positions.push(rs.x - 0.03, (rs.yBot + rs.yTop) * 0.52, 0);
  uvs.push(0, 0.5);
  for (let pi = 0; pi < ringLen; pi++) {
    const pn = (pi + 1) % ringLen;
    indices.push(rearCenterIdx, pi, pn);
  }

  // Front cap (+X)
  const frontCenterIdx = positions.length / 3;
  const fs = stations[stations.length - 1];
  const fRow = (stations.length - 1) * ringLen;
  positions.push(fs.x + 0.03, (fs.yBot + fs.yTop) * 0.52, 0);
  uvs.push(2, 0.5);
  for (let pi = 0; pi < ringLen; pi++) {
    const pn = (pi + 1) % ringLen;
    indices.push(frontCenterIdx, fRow + pn, fRow + pi);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Two-tone diamond-cut multi-spoke alloy wheel + stationary brake caliper & drilled rotor */
function createDetailedWheel(
  radius: number,
  width: number,
  tireTreadBump: THREE.CanvasTexture,
  isTruck: boolean,
  side: -1 | 1,
  caliperColor = 0xb91c1c
): { assembly: THREE.Group; spinGroup: THREE.Group } {
  const assembly = new THREE.Group();
  const spinGroup = new THREE.Group();
  assembly.add(spinGroup);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.84,
    metalness: 0.04,
    bumpMap: tireTreadBump,
    bumpScale: 0.018
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f27,
    roughness: 0.72,
    metalness: 0.06
  });
  const alloyBrightMat = new THREE.MeshStandardMaterial({
    color: isTruck ? 0xd8dfe8 : 0xedf2f7,
    roughness: 0.16,
    metalness: 0.94
  });
  const alloyPocketMat = new THREE.MeshStandardMaterial({
    color: 0x141820,
    roughness: 0.34,
    metalness: 0.72
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.28,
    metalness: 0.90
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: isTruck ? 0x64748b : caliperColor,
    roughness: 0.32,
    metalness: 0.45
  });

  // Tire tread + rounded shoulder torus rings for realistic curved rubber profile!
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width * 0.84, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinGroup.add(tire);

  const shoulderGeo = new THREE.TorusGeometry(radius * 0.84, radius * 0.16, 10, 28);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(shoulderGeo, sidewallMat);
    sh.scale.set(1, 1, (width * 0.5) / (radius * 0.16) * 0.55);
    sh.position.z = s * (width * 0.32);
    spinGroup.add(sh);
  }

  // Gloss-black inner wheel barrel
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.67, radius * 0.67, width * 0.92, 24);
  barrelGeo.rotateX(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(barrelGeo, alloyPocketMat));

  // Stationary ventilated brake rotor & caliper (mounted on non-spinning assembly!)
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.51, radius * 0.51, 0.04, 20);
  rotorGeo.rotateX(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.z = side * (width * 0.22);
  assembly.add(rotor);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.24, radius * 0.36, 0.08), caliperMat);
  caliper.position.set(-radius * 0.38, radius * 0.14, side * (width * 0.27));
  assembly.add(caliper);

  // Outer machined diamond-cut alloy lip + twin-5-spoke face on outward side
  const lipGeo = new THREE.TorusGeometry(radius * 0.65, radius * 0.042, 8, 28);
  const lip = new THREE.Mesh(lipGeo, alloyBrightMat);
  lip.position.z = side * (width * 0.45);
  spinGroup.add(lip);

  const spokes = isTruck ? 6 : 5;
  for (let s = 0; s < spokes; s++) {
    const baseAng = (s / spokes) * Math.PI * 2;
    if (isTruck) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.54, radius * 0.15, 0.025), alloyBrightMat);
      sp.position.set(Math.cos(baseAng) * radius * 0.31, Math.sin(baseAng) * radius * 0.31, side * (width * 0.44));
      sp.rotation.z = baseAng;
      spinGroup.add(sp);
    } else {
      // Modern twin-spoke V-design machined silver alloy!
      for (const off of [-0.14, 0.14]) {
        const ang = baseAng + off;
        const sp = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.56, radius * 0.068, 0.024), alloyBrightMat);
        sp.position.set(
          Math.cos(ang) * radius * 0.33,
          Math.sin(ang) * radius * 0.33,
          side * (width * 0.44)
        );
        sp.rotation.z = ang + (off > 0 ? -0.09 : 0.09);
        spinGroup.add(sp);
      }
    }
  }

  // Center metallic hub cap + 5 lug nuts
  const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.18, 0.04, 16);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, alloyBrightMat);
  hub.position.z = side * (width * 0.455);
  spinGroup.add(hub);

  return { assembly, spinGroup };
}

/** Dark recessed wheel-well arch liner + subtle sculpted fender eyebrow */
function addWheelWellArch(
  parent: THREE.Group,
  x: number,
  radius: number,
  side: number,
  halfWidth: number,
  trimMat: THREE.Material
): void {
  const s = side < 0 ? -1 : 1;
  const wellGeo = new THREE.CylinderGeometry(radius * 1.16, radius * 1.16, 0.24, 18, 1, false, 0, Math.PI);
  wellGeo.rotateX(Math.PI / 2);
  wellGeo.rotateZ(Math.PI / 2);
  const well = new THREE.Mesh(wellGeo, trimMat);
  well.position.set(x, radius * 0.98, s * (halfWidth - 0.11));
  parent.add(well);

  const browGeo = new THREE.TorusGeometry(radius * 1.17, 0.032, 6, 18, Math.PI);
  const brow = new THREE.Mesh(browGeo, trimMat);
  brow.position.set(x, radius * 0.98, s * (halfWidth - 0.005));
  parent.add(brow);
}

/** Create an optical additive HDR halo sprite for lights */
function makeGlowSprite(
  glowTex: THREE.CanvasTexture,
  colorHex: number,
  scaleX: number,
  scaleY: number
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: glowTex,
    color: colorHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scaleX, scaleY, 1);
  return sp;
}

function getPaintConfig(id: VehicleId): {
  color: number;
  metalness: number;
  roughness: number;
  clearcoat: number;
  caliper: number;
  plateKind: 'white' | 'yellow' | 'truck';
  plateNum: string;
} {
  switch (id) {
    case 'prius':
      return { color: 0xeaf0f6, metalness: 0.42, roughness: 0.22, clearcoat: 1.0, caliper: 0x0284c7, plateKind: 'white', plateNum: '30-50' };
    case 'sedan':
      return { color: 0xf4f7fa, metalness: 0.30, roughness: 0.22, clearcoat: 1.0, caliper: 0x475569, plateKind: 'white', plateNum: '12-08' };
    case 'kei':
      return { color: 0x69c7ad, metalness: 0.36, roughness: 0.22, clearcoat: 0.98, caliper: 0x475569, plateKind: 'yellow', plateNum: '66-01' };
    case 'suv':
      return { color: 0x243b55, metalness: 0.65, roughness: 0.20, clearcoat: 1.0, caliper: 0xdc2626, plateKind: 'white', plateNum: '40-92' };
    case 'truck':
      return { color: 0xf1f5f9, metalness: 0.32, roughness: 0.26, clearcoat: 0.90, caliper: 0x64748b, plateKind: 'truck', plateNum: '10-88' };
  }
}

/** Soft volumetric additive headlight beam cones */
function createHeadlightBeams(frontX: number, y: number, halfSpanZ: number, range: number): THREE.Group {
  const g = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e6,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  for (const side of [-1, 1]) {
    const coneGeo = new THREE.ConeGeometry(range * 0.23, range, 20, 1, true);
    coneGeo.rotateZ(Math.PI / 2);
    coneGeo.translate(range / 2, 0, 0);
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.position.set(frontX + 0.05, y, side * halfSpanZ);
    cone.rotation.z = -0.058;
    cone.scale.set(1, 0.38, 1.18);
    g.add(cone);
  }
  return g;
}

interface CockpitBuildResult {
  group: THREE.Group;
  wheel: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
  navMat: THREE.MeshStandardMaterial;
  rearMirrorMat: THREE.MeshBasicMaterial;
  leftMirrorMat: THREE.MeshBasicMaterial;
  rightMirrorMat: THREE.MeshBasicMaterial;
  shifter: THREE.Group;
  shifterBaseX: number;
  signalStalk: THREE.Group;
  startBtnMat: THREE.MeshStandardMaterial;
  ambientMat: THREE.MeshBasicMaterial;
}

/** Creates a PlaneGeometry with U flipped horizontally so rear-facing camera render targets reflect like true optical mirrors. */
function makeMirroredPlaneGeo(w: number, h: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Ultra-detailed, fully enclosed Japanese RHD 3D Interior Cabin!
 * Features live TFT instrument cluster, driver-angled floating navigation / reverse backup camera display,
 * true optical horizontally-mirrored center rearview & dual side wing mirrors, glowing Push-Start button,
 * animated 3D gear shifter (P/R/N/D) & right-hand turn-signal stalk, stitched soft-touch dash + ambient night LED,
 * sculpted door armrests & chrome handles, sun visors, overhead dome light pod, Japanese 車検 sticker,
 * bolstered front seats (for wide panoramic cabin / instructor seat view), and forward-only sculpted exterior hood.
 */
function createCockpitInterior(
  dashX: number,
  dashY: number,
  width: number,
  textures: PbrTextureSet,
  isTruck: boolean,
  paintMat?: THREE.Material,
  hoodLen = 1.4
): CockpitBuildResult {
  const group = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.76, metalness: 0.08 });
  const dashLowerMat = new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.88, metalness: 0.04 });
  const seatClothMat = new THREE.MeshStandardMaterial({ color: 0x1f2633, roughness: 0.86, metalness: 0.03 });
  const seatBolsterMat = new THREE.MeshStandardMaterial({ color: 0x121720, roughness: 0.68, metalness: 0.06 });
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 });
  const pianoMat = new THREE.MeshStandardMaterial({ color: 0x070a0f, roughness: 0.12, metalness: 0.28 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.52, metalness: 0.10 });
  const headlinerMat = new THREE.MeshStandardMaterial({ color: 0x252c39, roughness: 0.92 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x333c4d, roughness: 0.88 });
  const mirrorCapMat = paintMat ?? new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.4 });

  const glowMat = new THREE.MeshStandardMaterial({
    map: textures.gaugeClusterMap,
    emissive: new THREE.Color(0xc8ecff),
    emissiveMap: textures.gaugeClusterMap,
    emissiveIntensity: 1.0,
    roughness: 0.12
  });

  const navMat = new THREE.MeshStandardMaterial({
    map: textures.navScreenMap,
    emissive: new THREE.Color(0xdcf2ff),
    emissiveMap: textures.navScreenMap,
    emissiveIntensity: 0.92,
    roughness: 0.10
  });

  const rearMirrorMat = new THREE.MeshBasicMaterial({ color: 0x9fb8cf });
  const leftMirrorMat = new THREE.MeshBasicMaterial({ color: 0x7c97b0 });
  const rightMirrorMat = new THREE.MeshBasicMaterial({ color: 0x7c97b0 });

  const startBtnMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.65,
    roughness: 0.22,
    metalness: 0.5
  });

  const ambientMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14
  });

  const cabinW = width * 0.96;
  const driverZ = isTruck ? width * 0.26 : width * 0.235;

  // 1. Solid full-height opaque lower firewall, footwell shroud & carpeted floor (ZERO exterior gaps!)
  const firewall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.98, cabinW + 0.30), dashLowerMat);
  firewall.position.set(dashX + 0.18, dashY - 0.42, 0);
  group.add(firewall);

  const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, cabinW + 0.24), dashLowerMat);
  lowerSkirt.position.set(dashX - 0.12, dashY - 0.30, 0);
  group.add(lowerSkirt);

  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, cabinW + 0.28), dashLowerMat);
  floorPan.position.set(dashX - 1.05, dashY - 0.58, 0);
  group.add(floorPan);

  // Subtle exterior sculpted painted hood strictly ahead of the firewall (dual character creases!)
  if (!isTruck && paintMat && hoodLen > 0.35) {
    const extLen = Math.max(0.55, hoodLen - 0.20);
    const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(extLen, 0.06, width * 0.88), paintMat);
    hoodMesh.position.set(dashX + 0.26 + extLen * 0.5, dashY + 0.03 - extLen * 0.055, 0);
    hoodMesh.rotation.z = -0.105;
    group.add(hoodMesh);
    for (const side of [-1, 1]) {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(extLen * 0.92, 0.025, 0.09), paintMat);
      crease.position.set(dashX + 0.28 + extLen * 0.48, dashY + 0.062 - extLen * 0.052, side * (width * 0.31));
      crease.rotation.z = -0.102;
      crease.rotation.y = side * 0.05;
      group.add(crease);
    }
  }

  // 2. Sculpted stitched two-tone soft-touch upper dashboard deck + defroster slots & speaker grilles
  const upperDash = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.18, cabinW + 0.18), dashMat);
  upperDash.position.set(dashX - 0.02, dashY + 0.02, 0);
  group.add(upperDash);

  const dashStitch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, cabinW * 0.96), stitchMat);
  dashStitch.position.set(dashX - 0.362, dashY + 0.095, 0);
  group.add(dashStitch);

  const defroster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, cabinW * 0.62), pianoMat);
  defroster.position.set(dashX + 0.18, dashY + 0.112, 0);
  group.add(defroster);

  for (const side of [-1, 1]) {
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 14), pianoMat);
    spk.position.set(dashX + 0.10, dashY + 0.112, side * (cabinW * 0.39));
    group.add(spk);
  }

  // Brushed aluminum horizontal accent bar + subtle luxury ambient night LED strip + louvered AC vents
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, cabinW * 0.96), trimMat);
  strip.position.set(dashX - 0.372, dashY + 0.026, 0);
  group.add(strip);

  const ambientStrip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.011, cabinW * 0.94), ambientMat);
  ambientStrip.position.set(dashX - 0.382, dashY + 0.010, 0);
  group.add(ambientStrip);

  for (const vz of [-cabinW * 0.39, -0.14, 0.14, cabinW * 0.39]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.056, 0.13), pianoMat);
    vent.position.set(dashX - 0.374, dashY - 0.024, vz);
    group.add(vent);
    const vTrim = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.11), trimMat);
    vTrim.position.set(dashX - 0.392, dashY - 0.024, vz);
    group.add(vTrim);
  }

  // Illuminated Push-Start POWER / ENGINE START button beside steering wheel (left of RHD driver)
  const startRing = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.018, 18), trimMat);
  startRing.rotation.z = Math.PI / 2;
  startRing.position.set(dashX - 0.376, dashY + 0.058, driverZ - 0.215);
  group.add(startRing);
  const startFace = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 18), startBtnMat);
  startFace.rotation.z = Math.PI / 2;
  startFace.position.set(dashX - 0.380, dashY + 0.058, driverZ - 0.215);
  group.add(startFace);

  // 3. Elevated Toyota-Prius-style high-mounted hooded LIVE TFT digital instrument cluster
  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.162, 0.46), dashMat);
  binnacle.position.set(dashX - 0.02, dashY + 0.215, driverZ);
  group.add(binnacle);
  const binnacleLip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.48), dashMat);
  binnacleLip.position.set(dashX - 0.185, dashY + 0.286, driverZ);
  group.add(binnacleLip);
  const binnacleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.148, 0.445), pianoMat);
  binnacleTrim.position.set(dashX - 0.162, dashY + 0.212, driverZ);
  group.add(binnacleTrim);

  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.415, 0.136), glowMat);
  cluster.rotation.y = -Math.PI / 2;
  cluster.position.set(dashX - 0.172, dashY + 0.212, driverZ);
  group.add(cluster);

  // 4. Driver-angled floating LIVE Center Infotainment Navigation / Reverse Backup Camera Display!
  const navGroup = new THREE.Group();
  navGroup.position.set(dashX - 0.30, dashY + 0.185, isTruck ? 0.02 : 0.01);
  navGroup.rotation.y = 0.20; // gently angled toward RHD driver seat!
  const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.195, 0.345), pianoMat);
  navGroup.add(screenBezel);
  const screenRim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.201, 0.352), trimMat);
  screenRim.position.x = 0.008;
  navGroup.add(screenRim);
  const screenGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.322, 0.172), navMat);
  screenGlass.rotation.y = -Math.PI / 2;
  screenGlass.position.x = -0.016;
  navGroup.add(screenGlass);
  const navStand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.14), dashLowerMat);
  navStand.position.set(0.04, -0.09, 0);
  navGroup.add(navStand);
  group.add(navGroup);

  // Center console tunnel, piano-black shift gate, animated 3D gear shifter, cupholders & padded armrest
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 0.32), dashMat);
  consoleBox.position.set(dashX - 0.88, dashY - 0.24, 0);
  group.add(consoleBox);
  const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.022, 0.26), pianoMat);
  consoleTop.position.set(dashX - 0.64, dashY - 0.024, 0);
  group.add(consoleTop);
  const shiftSlot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.045), dashLowerMat);
  shiftSlot.position.set(dashX - 0.52, dashY - 0.011, 0.03);
  group.add(shiftSlot);
  const shiftRing = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.008, 0.075), trimMat);
  shiftRing.position.set(dashX - 0.52, dashY - 0.013, 0.03);
  group.add(shiftRing);

  const shifterBaseX = dashX - 0.47;
  const shifter = new THREE.Group();
  shifter.position.set(shifterBaseX, dashY - 0.01, 0.03);
  const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.095, 10), trimMat);
  sShaft.position.y = 0.048;
  shifter.add(sShaft);
  const sKnob = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.048), leatherMat);
  sKnob.position.y = 0.105;
  shifter.add(sKnob);
  const sCap = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.009, 0.038), trimMat);
  sCap.position.y = 0.128;
  shifter.add(sCap);
  group.add(shifter);

  // Twin recessed cupholders + rear center armrest box
  for (const cx of [dashX - 0.78, dashX - 0.90]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.015, 14), dashLowerMat);
    cup.position.set(cx, dashY - 0.012, -0.02);
    group.add(cup);
  }
  const armrestLid = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.28), seatBolsterMat);
  armrestLid.position.set(dashX - 1.32, dashY + 0.01, 0);
  group.add(armrestLid);

  // 5. Detailed Left & Right Interior Door Cards (padded armrests, chrome release handles, window switches!)
  for (const side of [-1, 1]) {
    const doorCard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.10), dashLowerMat);
    doorCard.position.set(dashX - 0.88, dashY - 0.24, side * (cabinW * 0.51));
    group.add(doorCard);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.058, 0.12), dashMat);
    sill.position.set(dashX - 0.88, dashY + 0.11, side * (cabinW * 0.50));
    group.add(sill);
    const doorArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.065, 0.085), seatBolsterMat);
    doorArmrest.position.set(dashX - 0.68, dashY - 0.06, side * (cabinW * 0.455));
    group.add(doorArmrest);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.022), trimMat);
    handle.position.set(dashX - 0.50, dashY + 0.04, side * (cabinW * 0.455));
    group.add(handle);
    const doorSpk = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.014, 14), pianoMat);
    doorSpk.rotation.x = Math.PI / 2;
    doorSpk.position.set(dashX - 0.36, dashY - 0.28, side * (cabinW * 0.458));
    group.add(doorSpk);

    // REAL VISIBLE LEFT & RIGHT SIDE DOOR WING MIRRORS mounted right outside A-pillars!
    const wingGroup = new THREE.Group();
    const wingX = dashX + (isTruck ? 0.24 : 0.08);
    const wingY = dashY + (isTruck ? 0.34 : 0.205);
    const wingZ = side * (cabinW * (isTruck ? 0.59 : 0.565));
    wingGroup.position.set(wingX, wingY, wingZ);
    wingGroup.rotation.y = side * -0.22; // angled back & inward toward driver's eyes!

    const wStalk = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.034, 0.14), pianoMat);
    wStalk.position.set(0.034, -0.02, -side * 0.09);
    wingGroup.add(wStalk);

    const mw = isTruck ? 0.16 : 0.185;
    const mh = isTruck ? 0.34 : 0.115;
    const wCap = new THREE.Mesh(new THREE.BoxGeometry(0.055, mh + 0.022, mw + 0.024), mirrorCapMat);
    wCap.position.x = 0.022;
    wingGroup.add(wCap);
    const wBezel = new THREE.Mesh(new THREE.BoxGeometry(0.02, mh + 0.016, mw + 0.018), pianoMat);
    wingGroup.add(wBezel);
    const wGlass = new THREE.Mesh(makeMirroredPlaneGeo(mw, mh), side < 0 ? leftMirrorMat : rightMirrorMat);
    wGlass.rotation.y = -Math.PI / 2;
    wGlass.position.x = -0.012;
    wingGroup.add(wGlass);
    group.add(wingGroup);
  }

  // 6. Backward-raked A-pillars, B-pillars, C-pillars, roof headliner, sun visors, dome light & 車検 sticker!
  const pillarH = isTruck ? 0.98 : 0.88;
  const pillarTilt = isTruck ? 0.16 : 0.50;
  const roofY = dashY + (isTruck ? 0.98 : 0.78);
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.058, pillarH, 0.064), headlinerMat);
    aPillar.position.set(dashX + (isTruck ? 0.12 : 0.02), dashY + 0.12 + pillarH * 0.44, side * (cabinW * 0.49));
    aPillar.rotation.z = pillarTilt;
    group.add(aPillar);

    // Subtle B-pillars flanking the front seats (for authentic side-glance & rear-check realism)
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, pillarH * 0.86, 0.06), headlinerMat);
    bPillar.position.set(dashX - 1.18, dashY + 0.44, side * (cabinW * 0.49));
    group.add(bPillar);

    // Side roof cant rails
    const cantRail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.055, 0.075), headlinerMat);
    cantRail.position.set(dashX - 1.10, roofY, side * (cabinW * 0.475));
    group.add(cantRail);
  }

  const headliner = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.055, cabinW * 1.04), headlinerMat);
  headliner.position.set(dashX - (isTruck ? 0.82 : 1.14), roofY, 0);
  group.add(headliner);

  // Subtle top-windshield tinted blue-slate sun-shade gradient strip
  const tintBand = new THREE.Mesh(
    new THREE.PlaneGeometry(cabinW * 0.96, 0.085),
    new THREE.MeshBasicMaterial({ color: 0x0b1a2e, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
  );
  tintBand.rotation.y = -Math.PI / 2;
  tintBand.position.set(dashX - (isTruck ? -0.02 : 0.15), roofY - 0.055, 0);
  group.add(tintBand);

  // Dual roof sun visors (passenger & driver side) + overhead map-light dome pod
  for (const side of [-1, 1]) {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, cabinW * 0.36), visorMat);
    visor.position.set(dashX - (isTruck ? 0.02 : 0.24), roofY - 0.036, side * (cabinW * 0.27));
    visor.rotation.z = 0.18;
    group.add(visor);
  }
  const domePod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.22), visorMat);
  domePod.position.set(dashX - (isTruck ? 0.18 : 0.44), roofY - 0.032, 0);
  group.add(domePod);

  // ETC / Safety-Sense drive-recorder camera housing & authentic Japanese 車検 windshield sticker!
  const sensorPod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.11), pianoMat);
  sensorPod.position.set(dashX - (isTruck ? -0.06 : 0.12), roofY - 0.055, 0);
  group.add(sensorPod);
  const shaken = new THREE.Mesh(
    new THREE.PlaneGeometry(0.044, 0.044),
    new THREE.MeshBasicMaterial({ map: textures.shakenStickerMap })
  );
  shaken.rotation.y = -Math.PI / 2;
  shaken.position.set(dashX - (isTruck ? -0.02 : 0.16), roofY - 0.068, 0.095);
  group.add(shaken);

  // REAL WORKING FRAMELESS AUTO-DIMMING INTERIOR REARVIEW MIRROR (horizontally flipped optical RT!)
  const mirX = dashX - (isTruck ? 0.02 : 0.24);
  const mirY = roofY - 0.125;
  const mirStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.09, 8), dashLowerMat);
  mirStalk.position.set(mirX + 0.02, mirY + 0.055, 0);
  group.add(mirStalk);
  const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.082, 0.31), pianoMat);
  mirrorHousing.position.set(mirX + 0.008, mirY, 0);
  group.add(mirrorHousing);
  const mirrorBorder = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.086, 0.316), trimMat);
  mirrorBorder.position.set(mirX + 0.016, mirY, 0);
  group.add(mirrorBorder);
  const mirrorGlass = new THREE.Mesh(makeMirroredPlaneGeo(0.292, 0.068), rearMirrorMat);
  mirrorGlass.rotation.y = -Math.PI / 2;
  mirrorGlass.position.set(mirX - 0.009, mirY, 0);
  group.add(mirrorGlass);

  // Realistic resting dual windshield wipers along base of glass
  for (const wz of [-0.26, 0.28]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.46), pianoMat);
    wiper.position.set(dashX + 0.34, dashY + 0.125, wz);
    wiper.rotation.y = 0.08;
    group.add(wiper);
  }

  // 7. Bolstered front driver & passenger bucket seats + headrests (adds gorgeous depth in wide cabin view!)
  for (const side of [-1, 1]) {
    const sz = side * driverZ;
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.42), seatClothMat);
    seatBack.position.set(dashX - 1.24, dashY - 0.04, sz);
    seatBack.rotation.z = 0.22;
    group.add(seatBack);
    for (const bs of [-1, 1]) {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.50, 0.075), seatBolsterMat);
      bolster.position.set(dashX - 1.21, dashY - 0.05, sz + bs * 0.215);
      bolster.rotation.z = 0.22;
      group.add(bolster);
    }
    const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.19, 0.23), seatBolsterMat);
    headRest.position.set(dashX - 1.32, dashY + 0.34, sz);
    headRest.rotation.z = 0.14;
    group.add(headRest);
  }

  // Rear package shelf (visible during over-the-shoulder reverse glance!)
  if (!isTruck) {
    const rearShelf = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, cabinW * 0.96), dashLowerMat);
    rearShelf.position.set(dashX - 2.18, dashY + 0.08, 0);
    group.add(rearShelf);
  }

  // 8. Angled steering column, animated RHD turn-signal stalk (right!), wiper stalk (left!) & 3-spoke leather wheel
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.26, 12), dashLowerMat);
  col.rotation.z = Math.PI / 2 + (isTruck ? -0.52 : -0.24);
  col.position.set(dashX - 0.34, dashY + 0.01, driverZ);
  group.add(col);

  // Left-side wiper stalk
  const wiperStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.135, 6), dashMat);
  wiperStalk.rotation.x = Math.PI / 2;
  wiperStalk.position.set(dashX - 0.39, dashY + 0.038, driverZ - 0.105);
  group.add(wiperStalk);

  // Right-side animated turn-signal stalk (Japanese RHD standard!)
  const signalStalk = new THREE.Group();
  signalStalk.position.set(dashX - 0.39, dashY + 0.038, driverZ + 0.045);
  const sigBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.125, 6), dashMat);
  sigBar.rotation.x = Math.PI / 2;
  sigBar.position.z = 0.06;
  signalStalk.add(sigBar);
  const sigTip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.032, 8), pianoMat);
  sigTip.rotation.x = Math.PI / 2;
  sigTip.position.z = 0.118;
  signalStalk.add(sigTip);
  group.add(signalStalk);

  const wheelPivot = new THREE.Group();
  wheelPivot.rotation.order = 'ZYX';
  wheelPivot.position.set(dashX - 0.44, dashY + 0.048, driverZ);
  wheelPivot.rotation.z = isTruck ? -0.52 : -0.24;

  const rimRadius = isTruck ? 0.175 : 0.144;
  const wheelRimGeo = new THREE.TorusGeometry(rimRadius, 0.0185, 12, 36);
  wheelRimGeo.rotateY(Math.PI / 2);
  wheelPivot.add(new THREE.Mesh(wheelRimGeo, leatherMat));

  // Crisp amber 12-o'clock centering stripe
  const topMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.039, 0.022, 0.024),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
  );
  topMark.position.set(0, rimRadius, 0);
  wheelPivot.add(topMark);

  // Sculpted leather airbag pad + chrome emblem ring + brushed aluminum 3 spokes + thumb switch pods
  const hubGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.044, 18);
  hubGeo.rotateZ(Math.PI / 2);
  wheelPivot.add(new THREE.Mesh(hubGeo, dashMat));
  const logoRing = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.004, 6, 16), trimMat);
  logoRing.rotation.y = Math.PI / 2;
  logoRing.position.set(-0.024, 0, 0);
  wheelPivot.add(logoRing);

  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.026, rimRadius * 1.92), trimMat);
  wheelPivot.add(spokeH);
  for (const s of [-1, 1]) {
    const swPod = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.038), pianoMat);
    swPod.position.set(-0.004, 0.002, s * (rimRadius * 0.56));
    wheelPivot.add(swPod);
  }
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.020, rimRadius * 0.92, 0.032), trimMat);
  spokeV.position.set(0, -rimRadius * 0.46, 0);
  wheelPivot.add(spokeV);

  group.add(wheelPivot);
  return {
    group,
    wheel: wheelPivot,
    glowMat,
    navMat,
    rearMirrorMat,
    leftMirrorMat,
    rightMirrorMat,
    shifter,
    shifterBaseX,
    signalStalk,
    startBtnMat,
    ambientMat
  };
}

/**
 * Constructs an ultra-detailed sculpted PBR 3D vehicle aligned to physics.ts local frame:
 * Origin (0,0,0) = rear axle on ground; +X = forward; +Y = up; +Z = right side.
 */
export function createVehicleRig3D(
  spec: VehicleSpec,
  textures: PbrTextureSet,
  isPlayer: boolean,
  usePhysical = true
): VehicleRig3D {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const disposableTextures: THREE.Texture[] = [];
  const paintCfg = getPaintConfig(spec.id);
  const plateTex = createLicensePlateTexture(paintCfg.plateKind, paintCfg.plateNum);
  disposableTextures.push(plateTex);

  const paintMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: paintCfg.color,
        metalness: paintCfg.metalness,
        roughness: paintCfg.roughness,
        roughnessMap: textures.carFlakeRough,
        clearcoat: paintCfg.clearcoat,
        clearcoatRoughness: 0.038,
        envMapIntensity: 1.45,
        reflectivity: 1.0
      })
    : new THREE.MeshStandardMaterial({
        color: paintCfg.color,
        metalness: Math.min(0.68, paintCfg.metalness + 0.08),
        roughness: 0.16,
        envMapIntensity: 1.45
      });

  const accentMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(spec.accentColor),
        metalness: 0.42,
        roughness: 0.22,
        clearcoat: 0.95,
        clearcoatRoughness: 0.06
      })
    : new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.accentColor),
        metalness: 0.45,
        roughness: 0.18,
        envMapIntensity: 1.3
      });

  const glassMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x091422,
        metalness: 0.16,
        roughness: 0.025,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.95,
        transparent: true,
        opacity: 0.86
      })
    : new THREE.MeshStandardMaterial({
        color: 0x091422,
        metalness: 0.32,
        roughness: 0.05,
        envMapIntensity: 1.85,
        transparent: true,
        opacity: 0.86
      });

  const trimBlackMat = new THREE.MeshStandardMaterial({
    color: 0x13171e,
    roughness: 0.56,
    metalness: 0.16
  });

  const pianoBlackMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x0b0e14,
        roughness: 0.10,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04
      })
    : new THREE.MeshStandardMaterial({
        color: 0x0b0e14,
        roughness: 0.12,
        metalness: 0.28,
        envMapIntensity: 1.35
      });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xedf2f7,
    roughness: 0.09,
    metalness: 0.98
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xfffbeb),
    emissiveIntensity: 0.4,
    roughness: 0.05,
    metalness: 0.15
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xe0f2fe),
    emissiveIntensity: 0.6,
    roughness: 0.08
  });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x6b1111,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 0.28,
    roughness: 0.10
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: new THREE.Color(0xff1a1a),
    emissiveIntensity: 0.2,
    roughness: 0.08
  });

  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.0,
    roughness: 0.10
  });

  const leftSigMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    emissive: new THREE.Color(0xff9900),
    emissiveIntensity: 0.0,
    roughness: 0.12
  });

  const rightSigMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    emissive: new THREE.Color(0xff9900),
    emissiveIntensity: 0.0,
    roughness: 0.12
  });

  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: plateTex,
    emissiveIntensity: 0.18,
    roughness: 0.30,
    metalness: 0.08
  });

  const headlightGlows: THREE.Sprite[] = [];
  const brakeGlows: THREE.Sprite[] = [];
  const leftSigGlows: THREE.Sprite[] = [];
  const rightSigGlows: THREE.Sprite[] = [];

  const frontX = spec.wheelbase + spec.frontOverhang;
  const rearX = -spec.rearOverhang;
  const hw = spec.width / 2;
  const isTruck = spec.id === 'truck';
  const wheelRadius =
    spec.id === 'truck' ? 0.50 : spec.id === 'suv' ? 0.39 : spec.id === 'kei' ? 0.28 : 0.335;
  const wheelWidth =
    spec.id === 'truck' ? 0.31 : spec.id === 'suv' ? 0.25 : spec.id === 'kei' ? 0.175 : 0.225;

  // Buttery-soft feathered radial contact AO shadow (eliminates hard rectangular shadow planes!)
  const aoGeo = new THREE.PlaneGeometry(spec.length * 1.18, spec.width * 1.32);
  aoGeo.rotateX(-Math.PI / 2);
  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.contactAoMap,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  });
  const aoMesh = new THREE.Mesh(aoGeo, aoMat);
  aoMesh.position.set((frontX + rearX) / 2, 0.032, 0);
  root.add(aoMesh);

  let eyeOffset = new THREE.Vector3(spec.wheelbase * 0.48, 1.18, hw * 0.46);
  let lookOffset = new THREE.Vector3(spec.wheelbase + 12, 1.02, hw * 0.42);
  let hlY = 0.66;
  let hlSpanZ = hw * 0.72;
  let cockpitBuilt: CockpitBuildResult | undefined;
  const exteriorCabinMeshes: THREE.Object3D[] = [];

  if (spec.id === 'prius') {
    // SCULPTED 5TH-GEN TOYOTA PRIUS (HV) — CURVED MULTI-STATION LOFTED BODYWORK!
    const lowerMesh = new THREE.Mesh(
      createLoftedBody([
        { x: rearX, yBot: 0.34, yBelt: 0.80, yTop: 0.97, hwBot: hw * 0.76, hwBelt: hw * 0.86, hwTop: hw * 0.74, crown: 0.025 },
        { x: rearX + 0.22, yBot: 0.25, yBelt: 0.82, yTop: 1.00, hwBot: hw * 0.92, hwBelt: hw * 0.99, hwTop: hw * 0.84, crown: 0.03 },
        { x: 0.15, yBot: 0.22, yBelt: 0.80, yTop: 0.97, hwBot: hw * 0.95, hwBelt: hw * 1.01, hwTop: hw * 0.86, crown: 0.03 },
        { x: 1.45, yBot: 0.22, yBelt: 0.77, yTop: 0.93, hwBot: hw * 0.93, hwBelt: hw * 0.98, hwTop: hw * 0.85, crown: 0.03 },
        { x: spec.wheelbase - 0.05, yBot: 0.22, yBelt: 0.75, yTop: 0.90, hwBot: hw * 0.94, hwBelt: hw * 1.00, hwTop: hw * 0.85, crown: 0.035 },
        { x: frontX - 0.32, yBot: 0.23, yBelt: 0.66, yTop: 0.78, hwBot: hw * 0.88, hwBelt: hw * 0.94, hwTop: hw * 0.80, crown: 0.03 },
        { x: frontX, yBot: 0.27, yBelt: 0.56, yTop: 0.66, hwBot: hw * 0.72, hwBelt: hw * 0.79, hwTop: hw * 0.68, crown: 0.02 }
      ]),
      paintMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    body.add(lowerMesh);
    exteriorCabinMeshes.push(lowerMesh);

    // Smoothly tapered panoramic fastback glass greenhouse (narrows gracefully toward roofline!)
    const glassCabin = new THREE.Mesh(
      createLoftedBody([
        { x: rearX + 0.18, yBot: 0.96, yBelt: 0.99, yTop: 1.02, hwBot: hw * 0.76, hwBelt: hw * 0.74, hwTop: hw * 0.66, crown: 0.02 },
        { x: rearX + 0.88, yBot: 0.94, yBelt: 1.18, yTop: 1.32, hwBot: hw * 0.82, hwBelt: hw * 0.73, hwTop: hw * 0.62, crown: 0.035 },
        { x: 0.65, yBot: 0.91, yBelt: 1.24, yTop: 1.41, hwBot: hw * 0.83, hwBelt: hw * 0.74, hwTop: hw * 0.63, crown: 0.045 },
        { x: 1.55, yBot: 0.89, yBelt: 1.21, yTop: 1.39, hwBot: hw * 0.82, hwBelt: hw * 0.73, hwTop: hw * 0.62, crown: 0.045 },
        { x: spec.wheelbase - 0.25, yBot: 0.87, yBelt: 0.90, yTop: 0.92, hwBot: hw * 0.81, hwBelt: hw * 0.79, hwTop: hw * 0.73, crown: 0.02 }
      ]),
      glassMat
    );
    glassCabin.castShadow = true;
    body.add(glassCabin);
    exteriorCabinMeshes.push(glassCabin);

    // Pearl-white painted roof cap + sleek painted A/C roof cant-rails framing the tinted glass!
    const roofCap = new THREE.Mesh(
      createLoftedBody([
        { x: rearX + 0.98, yBot: 1.31, yBelt: 1.34, yTop: 1.355, hwBot: hw * 0.61, hwBelt: hw * 0.59, hwTop: hw * 0.54, crown: 0.03 },
        { x: 0.68, yBot: 1.39, yBelt: 1.42, yTop: 1.445, hwBot: hw * 0.63, hwBelt: hw * 0.61, hwTop: hw * 0.56, crown: 0.04 },
        { x: 1.54, yBot: 1.37, yBelt: 1.40, yTop: 1.42, hwBot: hw * 0.62, hwBelt: hw * 0.60, hwTop: hw * 0.55, crown: 0.035 }
      ]),
      paintMat
    );
    roofCap.castShadow = true;
    body.add(roofCap);
    exteriorCabinMeshes.push(roofCap);

    // Painted A-pillars, glossy black B-pillars & rear glass spoiler lip
    for (const side of [-1, 1]) {
      const aPil = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.055, 0.055), paintMat);
      aPil.position.set(2.02, 1.16, side * (hw * 0.69));
      aPil.rotation.z = -0.47;
      aPil.rotation.y = side * 0.14;
      exteriorCabinMeshes.push(aPil);
      body.add(aPil);

      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.03), pianoBlackMat);
      bPil.position.set(1.02, 1.17, side * (hw * 0.73));
      bPil.rotation.x = side * -0.34;
      body.add(bPil);
      exteriorCabinMeshes.push(bPil);

      // Subtle chrome lower window beltline molding
      const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.022, 0.022), chromeMat);
      beltTrim.position.set(1.08, 0.94, side * (hw * 0.85));
      beltTrim.rotation.z = -0.04;
      body.add(beltTrim);
      exteriorCabinMeshes.push(beltTrim);

      // Crisp sculpted recessed door-seam lines & rocker panel accent
      const rocker = new THREE.Mesh(new THREE.BoxGeometry(spec.wheelbase - 0.72, 0.08, 0.06), pianoBlackMat);
      rocker.position.set(spec.wheelbase * 0.5, 0.22, side * (hw * 0.94));
      body.add(rocker);

      addWheelWellArch(body, spec.wheelbase, wheelRadius, side, hw * 0.98, pianoBlackMat);
      addWheelWellArch(body, 0, wheelRadius, side, hw * 0.98, pianoBlackMat);
    }

    // Piano-black rear aero diffuser with 4 vertical fins + rear lip spoiler
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.20, spec.width * 0.78), pianoBlackMat);
    diffuser.position.set(rearX + 0.05, 0.34, 0);
    body.add(diffuser);
    for (const fz of [-0.45, -0.18, 0.18, 0.45]) {
      const finD = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.025), trimBlackMat);
      finD.position.set(rearX - 0.02, 0.30, fz);
      body.add(finD);
    }

    // Recessed piano-black front lower mesh intake + aero splitter + blue Toyota HV oval emblem
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, spec.width * 0.78), pianoBlackMat);
    splitter.position.set(frontX - 0.05, 0.25, 0);
    body.add(splitter);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, spec.width * 0.66), pianoBlackMat);
    grille.position.set(frontX + 0.01, 0.40, 0);
    body.add(grille);
    const fEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 18), accentMat);
    fEmblem.rotation.z = Math.PI / 2;
    fEmblem.position.set(frontX + 0.01, 0.61, 0);
    body.add(fEmblem);
    const rEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.025, 18), chromeMat);
    rEmblem.rotation.z = Math.PI / 2;
    rEmblem.position.set(rearX - 0.03, 0.80, 0);
    body.add(rEmblem);

    // Hammerhead smoked LED headlamp housing + glowing DRL blades + glow sprites
    for (const side of [-1, 1]) {
      const hlBox = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.11, 0.36), pianoBlackMat);
      hlBox.position.set(frontX - 0.04, 0.60, side * (hw * 0.63));
      hlBox.rotation.y = side * -0.26;
      body.add(hlBox);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.34), drlMat);
      drl.position.set(frontX - 0.02, 0.64, side * (hw * 0.64));
      drl.rotation.y = side * -0.26;
      body.add(drl);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), headlightMat);
      hl.position.set(frontX + 0.01, 0.59, side * (hw * 0.62));
      body.add(hl);
      const hg = makeGlowSprite(textures.glowSpriteMap, 0xfff8e6, 1.35, 0.85);
      hg.position.set(frontX + 0.14, 0.60, side * (hw * 0.62));
      body.add(hg);
      headlightGlows.push(hg);

      const fsig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.036, 0.14), side < 0 ? leftSigMat : rightSigMat);
      fsig.position.set(frontX - 0.03, 0.54, side * (hw * 0.72));
      fsig.rotation.y = side * -0.32;
      body.add(fsig);
      const fsg = makeGlowSprite(textures.glowSpriteMap, 0xffaa00, 0.75, 0.65);
      fsg.position.set(frontX + 0.08, 0.54, side * (hw * 0.74));
      body.add(fsg);
      (side < 0 ? leftSigGlows : rightSigGlows).push(fsg);
    }

    // Recessed smoked full-width rear light panel with vivid LED crimson bar!
    const tailPanel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, spec.width * 0.82), pianoBlackMat);
    tailPanel.position.set(rearX - 0.015, 0.885, 0);
    body.add(tailPanel);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.038, spec.width * 0.79), tailMat);
    tailBar.position.set(rearX - 0.034, 0.895, 0);
    body.add(tailBar);
    for (const side of [-1, 1]) {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.28), brakeMat);
      brk.position.set(rearX - 0.036, 0.895, side * (hw * 0.60));
      body.add(brk);
      const bg = makeGlowSprite(textures.glowSpriteMap, 0xff2233, 1.05, 0.65);
      bg.position.set(rearX - 0.14, 0.895, side * (hw * 0.60));
      body.add(bg);
      brakeGlows.push(bg);

      const rsig = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.16), side < 0 ? leftSigMat : rightSigMat);
      rsig.position.set(rearX - 0.036, 0.845, side * (hw * 0.66));
      body.add(rsig);
      const rsg = makeGlowSprite(textures.glowSpriteMap, 0xffaa00, 0.72, 0.58);
      rsg.position.set(rearX - 0.14, 0.845, side * (hw * 0.66));
      body.add(rsg);
      (side < 0 ? leftSigGlows : rightSigGlows).push(rsg);

      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.14), reverseMat);
      rev.position.set(rearX - 0.036, 0.845, side * 0.26);
      body.add(rev);
    }

    // Shark-fin antenna
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.032), pianoBlackMat);
    fin.position.set(0.08, 1.44, 0);
    fin.rotation.z = 0.28;
    body.add(fin);
    exteriorCabinMeshes.push(fin);

    hlY = 0.60;
    hlSpanZ = hw * 0.62;
    eyeOffset = new THREE.Vector3(0.94, 1.22, spec.width * 0.235);
    lookOffset = new THREE.Vector3(14, 0.28, spec.width * 0.235 - 0.06);
    if (isPlayer) cockpitBuilt = createCockpitInterior(1.94, 0.88, spec.width, textures, false, paintMat, frontX - 1.94);
  } else if (spec.id === 'sedan') {
    // SCULPTED JAPANESE DRIVING SCHOOL SEDAN (AT) — 3-BOX LOFTED BODY + ROOF "教習車" SIGN
    const lowerMesh = new THREE.Mesh(
      createLoftedBody([
        { x: rearX, yBot: 0.30, yBelt: 0.76, yTop: 0.92, hwBot: hw * 0.80, hwBelt: hw * 0.88, hwTop: hw * 0.78, crown: 0.02 },
        { x: rearX + 0.25, yBot: 0.24, yBelt: 0.80, yTop: 0.94, hwBot: hw * 0.94, hwBelt: hw * 1.0, hwTop: hw * 0.88, crown: 0.025 },
        { x: 1.2, yBot: 0.23, yBelt: 0.78, yTop: 0.92, hwBot: hw * 0.94, hwBelt: hw * 1.0, hwTop: hw * 0.88, crown: 0.025 },
        { x: spec.wheelbase, yBot: 0.23, yBelt: 0.76, yTop: 0.89, hwBot: hw * 0.93, hwBelt: hw * 0.99, hwTop: hw * 0.87, crown: 0.03 },
        { x: frontX - 0.22, yBot: 0.24, yBelt: 0.70, yTop: 0.81, hwBot: hw * 0.88, hwBelt: hw * 0.94, hwTop: hw * 0.82, crown: 0.025 },
        { x: frontX, yBot: 0.28, yBelt: 0.60, yTop: 0.72, hwBot: hw * 0.75, hwBelt: hw * 0.82, hwTop: hw * 0.72, crown: 0.02 }
      ]),
      paintMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    body.add(lowerMesh);
    exteriorCabinMeshes.push(lowerMesh);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.36, 0.10, spec.width + 0.015), accentMat);
    stripe.position.set((frontX + rearX) / 2, 0.56, 0);
    body.add(stripe);
    exteriorCabinMeshes.push(stripe);

    const cabin = new THREE.Mesh(
      createLoftedBody([
        { x: -0.02, yBot: 0.91, yBelt: 1.04, yTop: 1.12, hwBot: hw * 0.84, hwBelt: hw * 0.79, hwTop: hw * 0.72, crown: 0.02 },
        { x: 0.52, yBot: 0.91, yBelt: 1.24, yTop: 1.44, hwBot: hw * 0.84, hwBelt: hw * 0.75, hwTop: hw * 0.66, crown: 0.035 },
        { x: 1.72, yBot: 0.89, yBelt: 1.22, yTop: 1.43, hwBot: hw * 0.84, hwBelt: hw * 0.75, hwTop: hw * 0.66, crown: 0.035 },
        { x: spec.wheelbase - 0.28, yBot: 0.88, yBelt: 0.91, yTop: 0.93, hwBot: hw * 0.83, hwBelt: hw * 0.81, hwTop: hw * 0.76, crown: 0.02 }
      ]),
      glassMat
    );
    cabin.castShadow = true;
    body.add(cabin);
    exteriorCabinMeshes.push(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.06, spec.width * 0.66), paintMat);
    roof.position.set(1.12, 1.455, 0);
    roof.castShadow = true;
    body.add(roof);
    exteriorCabinMeshes.push(roof);

    // Illuminated yellow "教習車" roof sign board
    const roofSignMat = new THREE.MeshStandardMaterial({
      map: textures.trainerRoofSignMap,
      emissive: new THREE.Color(0xfde047),
      emissiveIntensity: 0.28,
      roughness: 0.25
    });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.56), roofSignMat);
    signBox.position.set(1.25, 1.56, 0);
    signBox.castShadow = true;
    body.add(signBox);
    exteriorCabinMeshes.push(signBox);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.20, 0.72), chromeMat);
    grille.position.set(frontX + 0.02, 0.58, 0);
    body.add(grille);

    for (const side of [-1, 1]) {
      addWheelWellArch(body, spec.wheelbase, wheelRadius, side, hw * 0.97, trimBlackMat);
      addWheelWellArch(body, 0, wheelRadius, side, hw * 0.97, trimBlackMat);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.28), headlightMat);
      hl.position.set(frontX + 0.015, 0.62, side * (hw * 0.62));
      body.add(hl);
      const hg = makeGlowSprite(textures.glowSpriteMap, 0xfff8e6, 1.3, 0.85);
      hg.position.set(frontX + 0.14, 0.62, side * (hw * 0.62));
      body.add(hg);
      headlightGlows.push(hg);

      const fsig = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.10), side < 0 ? leftSigMat : rightSigMat);
      fsig.position.set(frontX + 0.01, 0.62, side * (hw * 0.79));
      body.add(fsig);
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.30), brakeMat);
      brk.position.set(rearX - 0.025, 0.78, side * (hw * 0.60));
      body.add(brk);
      const bg = makeGlowSprite(textures.glowSpriteMap, 0xff2233, 1.0, 0.65);
      bg.position.set(rearX - 0.14, 0.78, side * (hw * 0.60));
      body.add(bg);
      brakeGlows.push(bg);
      const rsig = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.14), side < 0 ? leftSigMat : rightSigMat);
      rsig.position.set(rearX - 0.025, 0.68, side * (hw * 0.68));
      body.add(rsig);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.14), reverseMat);
      rev.position.set(rearX - 0.025, 0.68, side * 0.32);
      body.add(rev);
    }

    hlY = 0.62;
    hlSpanZ = hw * 0.62;
    eyeOffset = new THREE.Vector3(0.88, 1.24, spec.width * 0.235);
    lookOffset = new THREE.Vector3(14, 0.30, spec.width * 0.235 - 0.06);
    if (isPlayer) cockpitBuilt = createCockpitInterior(1.88, 0.90, spec.width, textures, false, paintMat, frontX - 1.88);
  } else if (spec.id === 'kei') {
    // MODERN JAPANESE TALL-WAGON KEI CAR (660cc, yellow license plates, white floating roof!)
    const lowerMesh = new THREE.Mesh(
      createLoftedBody([
        { x: rearX, yBot: 0.25, yBelt: 0.72, yTop: 0.88, hwBot: hw * 0.86, hwBelt: hw * 0.93, hwTop: hw * 0.88, crown: 0.02 },
        { x: rearX + 0.18, yBot: 0.21, yBelt: 0.74, yTop: 0.89, hwBot: hw * 0.95, hwBelt: hw * 1.0, hwTop: hw * 0.93, crown: 0.02 },
        { x: spec.wheelbase - 0.02, yBot: 0.21, yBelt: 0.74, yTop: 0.89, hwBot: hw * 0.95, hwBelt: hw * 1.0, hwTop: hw * 0.93, crown: 0.02 },
        { x: frontX, yBot: 0.25, yBelt: 0.64, yTop: 0.78, hwBot: hw * 0.80, hwBelt: hw * 0.87, hwTop: hw * 0.80, crown: 0.02 }
      ]),
      paintMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    body.add(lowerMesh);
    exteriorCabinMeshes.push(lowerMesh);

    const cabin = new THREE.Mesh(
      createLoftedBody([
        { x: rearX + 0.06, yBot: 0.87, yBelt: 1.28, yTop: 1.60, hwBot: hw * 0.90, hwBelt: hw * 0.86, hwTop: hw * 0.79, crown: 0.025 },
        { x: spec.wheelbase - 0.38, yBot: 0.87, yBelt: 1.28, yTop: 1.60, hwBot: hw * 0.90, hwBelt: hw * 0.86, hwTop: hw * 0.79, crown: 0.025 },
        { x: spec.wheelbase - 0.02, yBot: 0.87, yBelt: 0.90, yTop: 0.92, hwBot: hw * 0.88, hwBelt: hw * 0.86, hwTop: hw * 0.83, crown: 0.015 }
      ]),
      glassMat
    );
    cabin.castShadow = true;
    body.add(cabin);
    exteriorCabinMeshes.push(cabin);

    const roofMat = usePhysical
      ? new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.16, clearcoat: 1.0 })
      : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.22 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.92, 0.08, spec.width * 0.82), roofMat);
    roof.position.set(0.84, 1.63, 0);
    roof.castShadow = true;
    body.add(roof);
    exteriorCabinMeshes.push(roof);

    for (const side of [-1, 1]) {
      addWheelWellArch(body, spec.wheelbase, wheelRadius, side, hw * 0.98, trimBlackMat);
      addWheelWellArch(body, 0, wheelRadius, side, hw * 0.98, trimBlackMat);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.22), headlightMat);
      hl.position.set(frontX + 0.015, 0.64, side * (hw * 0.62));
      body.add(hl);
      const hg = makeGlowSprite(textures.glowSpriteMap, 0xfff8e6, 1.15, 0.78);
      hg.position.set(frontX + 0.14, 0.64, side * (hw * 0.62));
      body.add(hg);
      headlightGlows.push(hg);
      const fsig = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.12), side < 0 ? leftSigMat : rightSigMat);
      fsig.position.set(frontX + 0.015, 0.52, side * (hw * 0.68));
      body.add(fsig);
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.15), brakeMat);
      brk.position.set(rearX - 0.02, 0.90, side * (hw * 0.74));
      body.add(brk);
      const bg = makeGlowSprite(textures.glowSpriteMap, 0xff2233, 0.9, 0.65);
      bg.position.set(rearX - 0.13, 0.90, side * (hw * 0.74));
      body.add(bg);
      brakeGlows.push(bg);
      const rsig = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.14), side < 0 ? leftSigMat : rightSigMat);
      rsig.position.set(rearX - 0.02, 0.68, side * (hw * 0.74));
      body.add(rsig);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.12), reverseMat);
      rev.position.set(rearX - 0.02, 0.56, side * (hw * 0.74));
      body.add(rev);
    }

    hlY = 0.64;
    hlSpanZ = hw * 0.62;
    eyeOffset = new THREE.Vector3(0.94, 1.32, spec.width * 0.235);
    lookOffset = new THREE.Vector3(14, 0.38, spec.width * 0.235 - 0.05);
    if (isPlayer) cockpitBuilt = createCockpitInterior(1.94, 0.98, spec.width, textures, false, paintMat, frontX - 1.94);
  } else if (spec.id === 'suv') {
    // MUSCULAR MIDDLE SUV (4WD) — deep sapphire-slate metallic clearcoat, lofted shoulders, roof rails
    const lowerMesh = new THREE.Mesh(
      createLoftedBody([
        { x: rearX, yBot: 0.36, yBelt: 0.88, yTop: 1.05, hwBot: hw * 0.82, hwBelt: hw * 0.91, hwTop: hw * 0.82, crown: 0.025 },
        { x: rearX + 0.24, yBot: 0.31, yBelt: 0.92, yTop: 1.07, hwBot: hw * 0.95, hwBelt: hw * 1.01, hwTop: hw * 0.90, crown: 0.03 },
        { x: spec.wheelbase, yBot: 0.30, yBelt: 0.88, yTop: 1.04, hwBot: hw * 0.95, hwBelt: hw * 1.01, hwTop: hw * 0.89, crown: 0.035 },
        { x: frontX - 0.22, yBot: 0.31, yBelt: 0.82, yTop: 0.96, hwBot: hw * 0.89, hwBelt: hw * 0.96, hwTop: hw * 0.84, crown: 0.03 },
        { x: frontX, yBot: 0.36, yBelt: 0.72, yTop: 0.86, hwBot: hw * 0.78, hwBelt: hw * 0.85, hwTop: hw * 0.76, crown: 0.02 }
      ]),
      paintMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    body.add(lowerMesh);
    exteriorCabinMeshes.push(lowerMesh);

    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, spec.width * 0.56), chromeMat);
    skid.position.set(frontX, 0.39, 0);
    body.add(skid);
    const rSkid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, spec.width * 0.56), chromeMat);
    rSkid.position.set(rearX, 0.39, 0);
    body.add(rSkid);

    const cabin = new THREE.Mesh(
      createLoftedBody([
        { x: rearX + 0.20, yBot: 1.04, yBelt: 1.38, yTop: 1.66, hwBot: hw * 0.87, hwBelt: hw * 0.79, hwTop: hw * 0.70, crown: 0.035 },
        { x: spec.wheelbase - 0.82, yBot: 1.02, yBelt: 1.38, yTop: 1.67, hwBot: hw * 0.87, hwBelt: hw * 0.79, hwTop: hw * 0.70, crown: 0.04 },
        { x: spec.wheelbase - 0.18, yBot: 1.01, yBelt: 1.04, yTop: 1.06, hwBot: hw * 0.85, hwBelt: hw * 0.83, hwTop: hw * 0.78, crown: 0.02 }
      ]),
      glassMat
    );
    cabin.castShadow = true;
    body.add(cabin);
    exteriorCabinMeshes.push(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.07, spec.width * 0.70), paintMat);
    roof.position.set(0.72, 1.69, 0);
    roof.castShadow = true;
    body.add(roof);
    exteriorCabinMeshes.push(roof);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.055, 0.045), chromeMat);
      rail.position.set(0.76, 1.75, side * (hw * 0.64));
      body.add(rail);
      exteriorCabinMeshes.push(rail);
      addWheelWellArch(body, spec.wheelbase, wheelRadius, side, hw * 1.0, trimBlackMat);
      addWheelWellArch(body, 0, wheelRadius, side, hw * 1.0, trimBlackMat);
    }

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, spec.width * 0.56), pianoBlackMat);
    grille.position.set(frontX + 0.02, 0.70, 0);
    body.add(grille);

    for (const side of [-1, 1]) {
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.042, 0.34), drlMat);
      drl.position.set(frontX + 0.015, 0.84, side * (hw * 0.63));
      body.add(drl);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.28), headlightMat);
      hl.position.set(frontX + 0.015, 0.75, side * (hw * 0.63));
      body.add(hl);
      const hg = makeGlowSprite(textures.glowSpriteMap, 0xfff8e6, 1.45, 0.9);
      hg.position.set(frontX + 0.15, 0.76, side * (hw * 0.63));
      body.add(hg);
      headlightGlows.push(hg);
      const fsig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.14), side < 0 ? leftSigMat : rightSigMat);
      fsig.position.set(frontX + 0.015, 0.64, side * (hw * 0.70));
      body.add(fsig);
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.38), brakeMat);
      brk.position.set(rearX - 0.025, 0.96, side * (hw * 0.60));
      body.add(brk);
      const bg = makeGlowSprite(textures.glowSpriteMap, 0xff2233, 1.15, 0.7);
      bg.position.set(rearX - 0.14, 0.96, side * (hw * 0.60));
      body.add(bg);
      brakeGlows.push(bg);
      const rsig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.16), side < 0 ? leftSigMat : rightSigMat);
      rsig.position.set(rearX - 0.025, 0.84, side * (hw * 0.68));
      body.add(rsig);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.16), reverseMat);
      rev.position.set(rearX - 0.025, 0.84, side * 0.36);
      body.add(rev);
    }

    hlY = 0.76;
    hlSpanZ = hw * 0.63;
    eyeOffset = new THREE.Vector3(1.02, 1.48, spec.width * 0.235);
    lookOffset = new THREE.Vector3(14, 0.54, spec.width * 0.235 - 0.06);
    if (isPlayer) cockpitBuilt = createCockpitInterior(2.02, 1.14, spec.width, textures, false, paintMat, frontX - 2.02);
  } else {
    // LARGE CARGO TRUCK (10t) — Japanese forward-control cab + normal-mapped corrugated wing-body!
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.3, 0.34, spec.width * 0.56), trimBlackMat);
    chassis.position.set((frontX + rearX) / 2, 0.62, 0);
    chassis.castShadow = true;
    body.add(chassis);

    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.2, 16), chromeMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(1.9, 0.58, hw * 0.72);
    body.add(tank);
    const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.42), trimBlackMat);
    tbox.position.set(1.9, 0.58, -hw * 0.72);
    body.add(tbox);

    // Corrugated aluminum cargo box with true tangent-space normal map!
    const boxLen = 5.15;
    const boxH = 2.38;
    const boxW = spec.width;
    const boxCenterX = rearX + boxLen / 2 + 0.04;
    const boxSideMat = new THREE.MeshStandardMaterial({
      map: textures.truckBoxMap,
      normalMap: textures.truckBoxNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.32,
      metalness: 0.60
    });
    const boxPlainMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.36,
      metalness: 0.62
    });
    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(boxLen, boxH, boxW), [
      boxPlainMat,
      boxPlainMat,
      boxPlainMat,
      trimBlackMat,
      boxSideMat,
      boxSideMat
    ]);
    cargoBox.position.set(boxCenterX, 0.88 + boxH / 2, 0);
    cargoBox.castShadow = true;
    cargoBox.receiveShadow = true;
    body.add(cargoBox);

    // Chrome corner frame extrusions, rear lock rods & reflective red/yellow conspicuity safety boards
    for (const side of [-1, 1]) {
      const latch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, boxH - 0.25, 8), chromeMat);
      latch.position.set(rearX + 0.01, 0.88 + boxH / 2, side * 0.45);
      body.add(latch);
      const refl = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.14, 0.54),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xdc2626, emissiveIntensity: 0.28, roughness: 0.18 })
      );
      refl.position.set(rearX + 0.005, 0.96, side * (hw - 0.35));
      body.add(refl);
    }

    // Lofted rounded forward-control cab
    const cabBackX = rearX + boxLen + 0.18;
    const cab = new THREE.Mesh(
      createLoftedBody([
        { x: cabBackX, yBot: 0.62, yBelt: 1.66, yTop: 2.74, hwBot: hw * 0.94, hwBelt: hw * 0.96, hwTop: hw * 0.88, crown: 0.04 },
        { x: frontX - 0.26, yBot: 0.62, yBelt: 1.66, yTop: 2.72, hwBot: hw * 0.94, hwBelt: hw * 0.96, hwTop: hw * 0.87, crown: 0.04 },
        { x: frontX, yBot: 0.66, yBelt: 1.56, yTop: 2.48, hwBot: hw * 0.88, hwBelt: hw * 0.90, hwTop: hw * 0.82, crown: 0.02 }
      ]),
      paintMat
    );
    cab.castShadow = true;
    cab.receiveShadow = true;
    body.add(cab);
    exteriorCabinMeshes.push(cab);

    const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(frontX - cabBackX - 0.06, 0.16, spec.width * 0.96), accentMat);
    cabStripe.position.set((frontX + cabBackX) / 2, 1.24, 0);
    body.add(cabStripe);
    exteriorCabinMeshes.push(cabStripe);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, spec.width - 0.04), chromeMat);
    bumper.position.set(frontX + 0.03, 0.64, 0);
    bumper.castShadow = true;
    body.add(bumper);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, spec.width * 0.66), pianoBlackMat);
    grille.position.set(frontX + 0.02, 1.32, 0);
    body.add(grille);
    for (let r = 0; r < 3; r++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.045, spec.width * 0.62), chromeMat);
      slat.position.set(frontX + 0.03, 1.15 + r * 0.16, 0);
      body.add(slat);
    }

    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, spec.width * 0.80), glassMat);
    wind.position.set(frontX - 0.06, 2.06, 0);
    wind.rotation.z = 0.22;
    body.add(wind);
    exteriorCabinMeshes.push(wind);

    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.72, 0.06), glassMat);
      sw.position.set(cabBackX + 0.90, 2.02, side * (hw * 0.92));
      body.add(sw);
      exteriorCabinMeshes.push(sw);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.24), chromeMat);
      arm.position.set(frontX - 0.06, 2.38, side * (hw + 0.09));
      body.add(arm);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.16), trimBlackMat);
      mir.position.set(frontX + 0.02, 2.16, side * (hw + 0.19));
      body.add(mir);
      exteriorCabinMeshes.push(arm, mir);

      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.34), headlightMat);
      hl.position.set(frontX + 0.12, 0.68, side * (hw - 0.32));
      body.add(hl);
      const hg = makeGlowSprite(textures.glowSpriteMap, 0xfff8e6, 1.65, 1.0);
      hg.position.set(frontX + 0.26, 0.68, side * (hw - 0.32));
      body.add(hg);
      headlightGlows.push(hg);

      const fsig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.18), side < 0 ? leftSigMat : rightSigMat);
      fsig.position.set(frontX + 0.12, 0.82, side * (hw - 0.22));
      body.add(fsig);

      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.36), brakeMat);
      brk.position.set(rearX - 0.03, 0.68, side * (hw - 0.36));
      body.add(brk);
      const bg = makeGlowSprite(textures.glowSpriteMap, 0xff2233, 1.25, 0.75);
      bg.position.set(rearX - 0.16, 0.68, side * (hw - 0.36));
      body.add(bg);
      brakeGlows.push(bg);

      const rsig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.18), side < 0 ? leftSigMat : rightSigMat);
      rsig.position.set(rearX - 0.03, 0.68, side * (hw - 0.66));
      body.add(rsig);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.16), reverseMat);
      rev.position.set(rearX - 0.03, 0.68, side * 0.28);
      body.add(rev);
    }

    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, spec.width * 0.82), paintMat);
    deflector.position.set(cabBackX + 0.65, 2.94, 0);
    deflector.rotation.z = 0.28;
    body.add(deflector);
    exteriorCabinMeshes.push(deflector);
    for (const mz of [-0.26, 0, 0.26]) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.07, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x34d399, emissiveIntensity: 0.9 })
      );
      lamp.position.set(frontX - 0.22, 2.64, mz);
      body.add(lamp);
      exteriorCabinMeshes.push(lamp);
    }

    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, spec.width - 0.12), trimBlackMat);
    rBumper.position.set(rearX - 0.02, 0.52, 0);
    body.add(rBumper);

    hlY = 0.70;
    hlSpanZ = hw - 0.32;
    eyeOffset = new THREE.Vector3(frontX - 1.24, 2.08, spec.width * 0.26);
    lookOffset = new THREE.Vector3(frontX + 14, 0.85, spec.width * 0.26 - 0.06);
    if (isPlayer) cockpitBuilt = createCockpitInterior(frontX - 0.26, 1.70, spec.width, textures, true);
  }

  // Sculpted side mirrors & flush metallic door handles for passenger cars
  if (!isTruck) {
    const mirrorX = spec.wheelbase - 0.46;
    const mirrorY = spec.id === 'suv' ? 1.12 : 0.98;
    for (const side of [-1, 1]) {
      const mStalk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.10), pianoBlackMat);
      mStalk.position.set(mirrorX, mirrorY - 0.03, side * (hw * 0.94));
      body.add(mStalk);
      const mCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.19), paintMat);
      mCap.position.set(mirrorX, mirrorY, side * (hw + 0.07));
      mCap.castShadow = true;
      body.add(mCap);
      const mSig = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.14), side < 0 ? leftSigMat : rightSigMat);
      mSig.position.set(mirrorX + 0.06, mirrorY, side * (hw + 0.07));
      body.add(mSig);
      exteriorCabinMeshes.push(mStalk, mCap, mSig);

      for (const hx of [spec.wheelbase * 0.54, spec.wheelbase * 0.17]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.024, 0.026), chromeMat);
        handle.position.set(hx, mirrorY - 0.17, side * (hw * 0.985));
        body.add(handle);
      }
    }
  }

  // Crisp PROUD Japanese front & rear license plates with dark bezel frames (always visible!)
  const plateFrameGeo = new THREE.BoxGeometry(0.025, 0.20, 0.39);
  const plateGeo = new THREE.PlaneGeometry(0.36, 0.175);

  const fPlateX = frontX + (isTruck ? 0.16 : 0.042);
  const fPlateY = isTruck ? 0.54 : 0.45;
  const fFrame = new THREE.Mesh(plateFrameGeo, pianoBlackMat);
  fFrame.position.set(fPlateX - 0.01, fPlateY, 0);
  body.add(fFrame);
  const fPlate = new THREE.Mesh(plateGeo, plateMat);
  fPlate.rotation.y = Math.PI / 2;
  fPlate.position.set(fPlateX + 0.005, fPlateY, 0);
  body.add(fPlate);

  const rPlateX = rearX - (isTruck ? 0.11 : 0.045);
  const rPlateY = isTruck ? 0.54 : 0.58;
  const rFrame = new THREE.Mesh(plateFrameGeo, pianoBlackMat);
  rFrame.position.set(rPlateX + 0.01, rPlateY, 0);
  body.add(rFrame);
  const rPlate = new THREE.Mesh(plateGeo, plateMat);
  rPlate.rotation.y = -Math.PI / 2;
  rPlate.position.set(rPlateX - 0.005, rPlateY, 0);
  body.add(rPlate);

  // Assemble steerable front wheels + rear axle wheel(s)
  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Object3D[] = [];
  const trackHalfZ = hw - wheelWidth * 0.36;

  for (const side of [-1, 1] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(spec.wheelbase, wheelRadius, side * trackHalfZ);
    const { assembly, spinGroup } = createDetailedWheel(
      wheelRadius,
      wheelWidth,
      textures.tireTreadBump,
      isTruck,
      side,
      paintCfg.caliper
    );
    pivot.add(assembly);
    root.add(pivot);
    frontWheelPivots.push(pivot);
    wheelMeshes.push(spinGroup);
  }

  const rearAxles = isTruck ? [0.58, -0.58] : [0];
  for (const rx of rearAxles) {
    for (const side of [-1, 1] as const) {
      const { assembly, spinGroup } = createDetailedWheel(
        wheelRadius,
        isTruck ? wheelWidth * 1.25 : wheelWidth,
        textures.tireTreadBump,
        isTruck,
        side,
        paintCfg.caliper
      );
      assembly.position.set(rx, wheelRadius, side * (isTruck ? trackHalfZ - 0.04 : trackHalfZ));
      root.add(assembly);
      wheelMeshes.push(spinGroup);
    }
  }

  let headlightBeams: THREE.Group | undefined;
  let spotLights: THREE.SpotLight[] | undefined;
  if (isPlayer) {
    headlightBeams = createHeadlightBeams(frontX, hlY, hlSpanZ, isTruck ? 24 : 20);
    headlightBeams.visible = false;
    body.add(headlightBeams);

    spotLights = [];
    for (const side of [-1, 1]) {
      const spot = new THREE.SpotLight(0xfff7e6, 0, 48, Math.PI * 0.25, 0.62, 1.3);
      spot.position.set(frontX + 0.1, hlY + 0.08, side * hlSpanZ);
      const target = new THREE.Object3D();
      target.position.set(frontX + 19, 0.0, side * (hlSpanZ * 0.85));
      body.add(target);
      spot.target = target;
      body.add(spot);
      spotLights.push(spot);
    }

    if (cockpitBuilt) {
      cockpitBuilt.group.visible = false;
      body.add(cockpitBuilt.group);
    }
  }

  const cabinEyeOffset = isTruck
    ? new THREE.Vector3(frontX - 1.50, 2.14, 0.04)
    : new THREE.Vector3(eyeOffset.x - 0.48, eyeOffset.y + 0.06, 0.04);
  const cabinLookOffset = isTruck
    ? new THREE.Vector3(frontX + 12, 1.38, 0.04)
    : new THREE.Vector3(14, lookOffset.y + 0.44, 0.04);

  return {
    root,
    body,
    frontWheelPivots,
    wheelMeshes,
    wheelRadius,
    headlightMat,
    drlMat,
    brakeMat,
    tailMat,
    reverseMat,
    leftSigMat,
    rightSigMat,
    headlightGlows,
    brakeGlows,
    leftSigGlows,
    rightSigGlows,
    headlightBeams,
    spotLights,
    cockpitGroup: cockpitBuilt?.group,
    cockpitWheel: cockpitBuilt?.wheel,
    cabinGlowMat: cockpitBuilt?.glowMat,
    cockpitNavMat: cockpitBuilt?.navMat,
    cockpitRearMirrorMat: cockpitBuilt?.rearMirrorMat,
    cockpitLeftMirrorMat: cockpitBuilt?.leftMirrorMat,
    cockpitRightMirrorMat: cockpitBuilt?.rightMirrorMat,
    cockpitShifter: cockpitBuilt?.shifter,
    cockpitShifterBaseX: cockpitBuilt?.shifterBaseX,
    cockpitSignalStalk: cockpitBuilt?.signalStalk,
    cockpitStartBtnMat: cockpitBuilt?.startBtnMat,
    cockpitAmbientMat: cockpitBuilt?.ambientMat,
    exteriorCabinMeshes,
    eyeOffset,
    lookOffset,
    cabinEyeOffset,
    cabinLookOffset,
    dispose() {
      for (const t of disposableTextures) t.dispose();
    }
  };
}

/** Articulated 3D learner driver avatar with subtle position ring for Walkaround campus exploration */
export function createWalkerRig3D(textures: PbrTextureSet): WalkerRig3D {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c7a4, roughness: 0.62 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.52, metalness: 0.08 });
  const vestStripeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.28,
    roughness: 0.3
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.78 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: textures.contactAoMap, transparent: true, opacity: 0.75, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.032;
  root.add(shadow);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.48, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  const makeLeg = (z: number) => {
    const p = new THREE.Group();
    p.position.set(0, 0.78, z);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.56, 4, 10), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    p.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.13), shoeMat);
    shoe.position.set(0.05, -0.73, 0);
    shoe.castShadow = true;
    p.add(shoe);
    root.add(p);
    return p;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 12), jacketMat);
  torso.scale.set(0.76, 1, 1.12);
  torso.position.set(0, 1.08, 0);
  torso.castShadow = true;
  root.add(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.055, 0.43), vestStripeMat);
  belt.position.set(0, 1.02, 0);
  root.add(belt);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), skinMat);
  head.position.set(0.01, 1.54, 0);
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(-0.01, 1.56, 0);
  root.add(hair);

  const makeArm = (z: number) => {
    const p = new THREE.Group();
    p.position.set(0, 1.32, z);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.42, 4, 8), jacketMat);
    arm.position.y = -0.24;
    arm.castShadow = true;
    p.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    hand.position.y = -0.50;
    p.add(hand);
    root.add(p);
    return p;
  };
  const leftArm = makeArm(-0.26);
  const rightArm = makeArm(0.26);

  return { root, leftLeg, rightLeg, leftArm, rightArm, torso };
}
