import * as THREE from 'three';
import type { VehicleId } from '../../i18n/types';
import { getRailroadGateState, getTrafficSignalState, type CampusMap, type Vec2 } from '../campus';
import { predictWheelPaths } from '../physics';
import type { CameraMode, RenderOptions } from '../renderer';
import { VEHICLES, VEHICLE_ORDER, type VehicleSpec } from '../vehicles';
import { createSkyEnvBundle, type SkyEnvBundle } from './sky';
import {
  createPbrTextureSet,
  paintLiveGaugeCluster,
  paintLiveNavScreen,
  type PbrTextureSet
} from './textures';
import {
  createVehicleRig3D,
  createWalkerRig3D,
  type VehicleRig3D,
  type WalkerRig3D
} from './vehicles3d';
import { buildCampusWorld3D, getCampusHeight, getCampusSlopePitch, type WorldHandles3D } from './world3d';

/** Updates a dynamic 3D ground ribbon geometry (for smooth front-outer & rear-inner wheel path guides) */
function updateGuideRibbon(
  geo: THREE.BufferGeometry,
  pts: Vec2[],
  halfW: number,
  campus: CampusMap,
  yBias: number
): void {
  const n = pts.length;
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.y - prev.y;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dz / len;
    const nz = -dx / len;
    const p = pts[i];
    const y = getCampusHeight(p.x, p.y, campus) + yBias;
    arr[i * 6] = p.x + nx * halfW;
    arr[i * 6 + 1] = y;
    arr[i * 6 + 2] = p.y + nz * halfW;
    arr[i * 6 + 3] = p.x - nx * halfW;
    arr[i * 6 + 4] = y;
    arr[i * 6 + 5] = p.y - nz * halfW;
  }
  posAttr.needsUpdate = true;
}

function createGuideRibbonMesh(segments: number, color: number, opacity: number): THREE.Mesh {
  const count = segments + 1;
  const positions = new Float32Array(count * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Ultra-photorealistic Three.js PBR WebGL2 3D Driving School Renderer.
 * Drop-in companion to the 2D fallback renderer with ACES Filmic tone mapping,
 * PMREM atmospheric sky reflections, real-time PCF soft shadows, 3D elevated Hill ramp,
 * animated Railroad Crossing, dynamic headlight SpotLights & night streetlamp pools,
 * sculpted clearcoat vehicles, RHD 1st-person driver cockpit, interactive orbit camera,
 * and a crisp corner 2D tactical minimap.
 */
export class CampusRenderer3D {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private skyEnv: SkyEnvBundle;
  private textures: PbrTextureSet;
  private world: WorldHandles3D;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private pooledLampLights: THREE.PointLight[] = [];

  private playerRigs = new Map<VehicleId, VehicleRig3D>();
  private parkedRigs = new Map<VehicleId, VehicleRig3D>();
  private walkerRig: WalkerRig3D;

  // Dynamic 3D overlays (wheel path ribbons, checkpoint beacon, walkaround boarding ring)
  private guideOuterMesh: THREE.Mesh;
  private guideInnerMesh: THREE.Mesh;
  private checkpointGroup: THREE.Group;
  private checkpointRing: THREE.Mesh;
  private checkpointPillar: THREE.Mesh;
  private boardRingMesh: THREE.Mesh;

  private currentDarkMode: boolean | null = null;
  private lastTimeSec = 0;
  private prevSpeed = 0;
  private smoothPitch = 0;
  private smoothRoll = 0;
  private wheelSpinAngle = 0;

  // Smooth spring camera state + interactive user orbit offset
  private camPos = new THREE.Vector3(127, 4.8, 78.5);
  private camLook = new THREE.Vector3(114, 1.1, 78.5);
  private camInitialized = false;
  private prevWalkerActive = false;
  private prevCameraMode: CameraMode = 'heading-up';
  private orbitYaw = 0;
  private orbitPitch = 0;
  private orbitZoom = 1.0;
  private isDraggingOrbit = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private cssW = 800;
  private cssH = 480;
  private isSoftwareGpu = false;
  private pendingSync: WebGLSync | null = null;
  private swFrameCount = 0;
  private mirrorCam: THREE.PerspectiveCamera;
  private rearMirrorRT: THREE.WebGLRenderTarget;
  private leftMirrorRT: THREE.WebGLRenderTarget;
  private rightMirrorRT: THREE.WebGLRenderTarget;
  private mirrorFrameCounter = 0;
  private mirrorDirty = true;
  private swMirrorSlot = 0;
  private lastMirrorX = -9999;
  private lastMirrorZ = -9999;
  private lastMirrorHeading = -9999;
  private lastDashPaintSec = -10;
  private lastDashKey = '';
  private smoothGlanceYaw = 0;
  private prevInInterior = false;
  private prevActiveVehicleId: VehicleId | null = null;
  private lastShadowX = -9999;
  private lastShadowZ = -9999;
  private boundCanvas: HTMLCanvasElement;

  private onPtrDown: (e: PointerEvent) => void;
  private onPtrMove: (e: PointerEvent) => void;
  private onPtrUp: () => void;
  private onWheel: (e: WheelEvent) => void;
  private onDblClick: () => void;

  private constructor(canvas: HTMLCanvasElement, campus: CampusMap, glRenderer: THREE.WebGLRenderer) {
    this.boundCanvas = canvas;
    this.renderer = glRenderer;

    // Detect software rasterizer (e.g. SwiftShader/llvmpipe) to keep frame times responsive without UA sniffing
    const gl = glRenderer.getContext();
    let gpuName = '';
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (!gpuName) gpuName = String(gl.getParameter(gl.RENDERER) || '');
    } catch {
      gpuName = '';
    }
    this.isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(gpuName);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isSoftwareGpu ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (this.isSoftwareGpu) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.12, 950);

    // Offscreen optical mirror camera & render targets (adaptive resolution for software WebGL2)
    this.mirrorCam = new THREE.PerspectiveCamera(48, 256 / 72, 0.25, this.isSoftwareGpu ? 85 : 160);
    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    };
    this.rearMirrorRT = new THREE.WebGLRenderTarget(this.isSoftwareGpu ? 160 : 256, this.isSoftwareGpu ? 48 : 72, rtOpts);
    this.leftMirrorRT = new THREE.WebGLRenderTarget(this.isSoftwareGpu ? 96 : 128, this.isSoftwareGpu ? 64 : 88, rtOpts);
    this.rightMirrorRT = new THREE.WebGLRenderTarget(this.isSoftwareGpu ? 96 : 128, this.isSoftwareGpu ? 64 : 88, rtOpts);

    // Atmospheric Day/Night Sky Dome + PMREM specular reflection cubemaps (2K on hardware GPUs)
    this.skyEnv = createSkyEnvBundle(this.renderer, !this.isSoftwareGpu);

    // High-resolution procedural PBR texture suite with Sobel normal maps & botanical foliage
    const maxAniso = this.isSoftwareGpu ? 2 : this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createPbrTextureSet(maxAniso, !this.isSoftwareGpu);

    // Physically balanced 3-point atmospheric lighting
    this.hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x4f644b, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.95);
    this.sunLight.castShadow = true;
    const shadowRes = this.isSoftwareGpu ? 512 : 2048;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 160;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool atmospheric sky fill / rim light from opposite side for sculpted clearcoat shoulders
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.58);
    this.rimLight.position.set(-50, 28, -40);
    this.scene.add(this.rimLight);

    // Pooled warm dynamic PointLights that glide onto the 2 nearest streetlamps at night!
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0xffdfb0, 0, 30, 1.4);
      this.scene.add(pl);
      this.pooledLampLights.push(pl);
    }

    // Complete 3D Japanese Driving School Campus
    this.world = buildCampusWorld3D(campus, this.textures);
    if (this.isSoftwareGpu) {
      // Skip expensive alpha-tested foliage leaf-card shadow passes on CPU software rasterizers
      this.world.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.castShadow) {
          const m = obj.material;
          if (!Array.isArray(m) && 'alphaTest' in m && (m as THREE.MeshStandardMaterial).alphaTest > 0) {
            obj.castShadow = false;
          }
        }
      });
    }
    this.scene.add(this.world.group);

    // Build all 5 sculpted clearcoat vehicles (player rig + parked paddock fleet)
    const usePhysical = !this.isSoftwareGpu;
    for (const vid of VEHICLE_ORDER) {
      const spec = VEHICLES[vid];
      const pRig = createVehicleRig3D(spec, this.textures, true, usePhysical);
      pRig.root.visible = false;
      this.scene.add(pRig.root);
      this.playerRigs.set(vid, pRig);

      const parkRig = createVehicleRig3D(spec, this.textures, false, usePhysical);
      parkRig.root.position.set(
        spec.paddockSpot.x,
        getCampusHeight(spec.paddockSpot.x, spec.paddockSpot.y, campus),
        spec.paddockSpot.y
      );
      parkRig.root.rotation.y = -spec.paddockSpot.heading;
      this.scene.add(parkRig.root);
      this.parkedRigs.set(vid, parkRig);
    }

    // Articulated 3D Walkaround Avatar
    this.walkerRig = createWalkerRig3D(this.textures);
    this.walkerRig.root.visible = false;
    this.scene.add(this.walkerRig.root);

    // Dynamic 3D Inner-Wheel Path Guide Ribbons (18 steps matching predictWheelPaths)
    this.guideOuterMesh = createGuideRibbonMesh(18, 0x10b981, 0.56);
    this.guideInnerMesh = createGuideRibbonMesh(18, 0xf59e0b, 0.62);
    this.scene.add(this.guideOuterMesh);
    this.scene.add(this.guideInnerMesh);

    // 3D Pulsing Goal / Checkpoint Ring & Holographic Beacon Pillar
    this.checkpointGroup = new THREE.Group();
    this.checkpointRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.25, 36),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      })
    );
    this.checkpointRing.rotation.x = -Math.PI / 2;
    this.checkpointRing.position.y = 0.08;
    this.checkpointGroup.add(this.checkpointRing);

    this.checkpointPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.88, 2.02, 2.75, 32, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.10,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.checkpointPillar.position.y = 1.42;
    this.checkpointGroup.add(this.checkpointPillar);
    this.checkpointGroup.visible = false;
    this.scene.add(this.checkpointGroup);

    // Glowing emerald Walkaround vehicle boarding ring
    this.boardRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 2.9, 40),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      })
    );
    this.boardRingMesh.rotation.x = -Math.PI / 2;
    this.boardRingMesh.visible = false;
    this.scene.add(this.boardRingMesh);

    // Interactive mouse/touch orbit & zoom directly on the 3D canvas!
    this.onPtrDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.isDraggingOrbit = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    this.onPtrMove = (e: PointerEvent) => {
      if (!this.isDraggingOrbit) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.orbitYaw -= dx * 0.0065;
      this.orbitPitch = Math.max(-0.22, Math.min(0.85, this.orbitPitch + dy * 0.005));
    };
    this.onPtrUp = () => {
      this.isDraggingOrbit = false;
    };
    this.onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && Math.abs(e.deltaY) > 0) {
        this.orbitZoom = Math.max(0.65, Math.min(1.85, this.orbitZoom + e.deltaY * 0.0008));
      }
    };
    this.onDblClick = () => {
      this.orbitYaw = 0;
      this.orbitPitch = 0;
      this.orbitZoom = 1.0;
    };

    canvas.addEventListener('pointerdown', this.onPtrDown, { passive: true });
    window.addEventListener('pointermove', this.onPtrMove, { passive: true });
    window.addEventListener('pointerup', this.onPtrUp, { passive: true });
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    canvas.addEventListener('dblclick', this.onDblClick, { passive: true });
  }

  /** Safely create the 3D WebGL2 renderer; returns null if WebGL is unsupported so app can fall back cleanly. */
  static create(canvas: HTMLCanvasElement, campus: CampusMap): CampusRenderer3D | null {
    try {
      const glRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false
      });
      return new CampusRenderer3D(canvas, campus, glRenderer);
    } catch {
      return null;
    }
  }

  setViewportSize(w: number, h: number): void {
    if (w >= 160 && h >= 120) {
      this.cssW = Math.round(w);
      this.cssH = Math.round(h);
      const maxDpr = this.isSoftwareGpu ? 0.72 : this.cssW < 560 ? 1.75 : 2.0;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.cssW, this.cssH, false);
      this.camera.aspect = this.cssW / this.cssH;
      this.camera.updateProjectionMatrix();
    }
  }

  getMinFrameIntervalMs(): number {
    return this.isSoftwareGpu ? 520 : 0;
  }

  /** Non-blocking WebGL2 fence poll preventing GPU command queue backup on slow software rasterizers. */
  isGpuBusy(): boolean {
    if (!this.isSoftwareGpu || !this.pendingSync) return false;
    const gl = this.renderer.getContext();
    if (!(gl instanceof WebGL2RenderingContext)) return false;
    const status = gl.getSyncParameter(this.pendingSync, gl.SYNC_STATUS);
    if (status === gl.UNSIGNALED) {
      return true;
    }
    gl.deleteSync(this.pendingSync);
    this.pendingSync = null;
    return false;
  }

  resetCamera(x: number, y: number, heading: number, mode: CameraMode): void {
    const isHeroStartBay =
      mode === 'heading-up' && x > 110 && y > 74 && Math.abs(Math.abs(heading) - Math.PI) < 0.2;
    this.orbitYaw = isHeroStartBay ? -0.22 : 0;
    this.orbitPitch = 0;
    this.orbitZoom = 1.0;
    this.camInitialized = false;
    this.mirrorDirty = true;
    const fx = Math.cos(heading);
    const fz = Math.sin(heading);
    if (mode === 'overview') {
      this.camPos.set(90, 96, 152);
      this.camLook.set(90, 0, 58);
    } else if (mode === 'north-up') {
      this.camPos.set(x, 22, y + 20);
      this.camLook.set(x, 0.8, y);
    } else {
      this.camPos.set(x - fx * 8.2, 4.1, y - fz * 8.2);
      this.camLook.set(x + fx * 6.0, 1.25, y + fz * 6.0);
    }
  }

  private applyAtmosphere(darkMode: boolean): void {
    if (this.currentDarkMode === darkMode) return;
    this.currentDarkMode = darkMode;
    this.lastShadowX = -9999;
    this.mirrorDirty = true;

    const { skyTex, envRT } = this.skyEnv.getSky(darkMode);
    this.scene.background = skyTex;
    this.scene.environment = envRT.texture;

    if (!darkMode) {
      this.scene.environmentIntensity = 1.05;
      this.scene.fog = new THREE.FogExp2(0xd6e6f4, 0.0018);
      this.renderer.toneMappingExposure = 1.12;
      this.hemiLight.color.setHex(0xd4ebff);
      this.hemiLight.groundColor.setHex(0x4f644b);
      this.hemiLight.intensity = 0.8;
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 2.95;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.58;
    } else {
      this.scene.environmentIntensity = 0.72;
      this.scene.fog = new THREE.FogExp2(0x0a1324, 0.0028);
      this.renderer.toneMappingExposure = 1.28;
      this.hemiLight.color.setHex(0x3a5a8c);
      this.hemiLight.groundColor.setHex(0x161c24);
      this.hemiLight.intensity = 0.68;
      this.sunLight.color.setHex(0x9ec5fe); // crisp moonlight
      this.sunLight.intensity = 0.9;
      this.rimLight.color.setHex(0xf6c27a); // warm distant urban fill
      this.rimLight.intensity = 0.36;
    }
  }

  render(_canvas: HTMLCanvasElement, opts: RenderOptions): void {
    const {
      campus,
      vehicle,
      spec,
      activeVehicleId,
      walker,
      lesson,
      cameraMode,
      darkMode,
      showWheelGuide,
      timeSec,
      nearbyBoardVehicle
    } = opts;

    const dt = Math.min(0.08, Math.max(0.001, timeSec - this.lastTimeSec || 0.016));
    this.lastTimeSec = timeSec;

    this.applyAtmosphere(darkMode);

    // Sync world traffic lights, railroad gates, school/city windows & streetlamps
    const sig = getTrafficSignalState(campus, timeSec);
    const rail = getRailroadGateState(campus, timeSec);
    this.world.updateDynamic(timeSec, darkMode, sig, rail);

    // Vehicle ground elevation & realistic hill slope + braking/cornering suspension micro-physics
    const groundY = getCampusHeight(vehicle.x, vehicle.y, campus);
    const slopePitch = getCampusSlopePitch(vehicle.x, vehicle.y, vehicle.heading, spec.wheelbase, campus);
    const longAccel = (vehicle.speed - this.prevSpeed) / dt;
    this.prevSpeed = vehicle.speed;
    const suspPitch = Math.max(-0.045, Math.min(0.045, longAccel * 0.0045));
    const suspRoll = Math.max(-0.055, Math.min(0.055, vehicle.steerAngle * vehicle.speed * 0.012));
    this.smoothPitch += (suspPitch - this.smoothPitch) * Math.min(1, dt * 10);
    this.smoothRoll += (suspRoll - this.smoothRoll) * Math.min(1, dt * 10);

    // Show active player vehicle rig & hide its twin in paddock
    const activeRig = this.playerRigs.get(activeVehicleId)!;
    for (const vid of VEHICLE_ORDER) {
      const pRig = this.playerRigs.get(vid)!;
      pRig.root.visible = vid === activeVehicleId;
      const parkRig = this.parkedRigs.get(vid)!;
      parkRig.root.visible = vid !== activeVehicleId;
      // Soft ambient parking DRL/tail glimmer on parked cars at night
      parkRig.tailMat.emissiveIntensity = darkMode ? 0.14 : 0.04;
      parkRig.headlightMat.emissiveIntensity = darkMode ? 0.08 : 0.04;
    }

    activeRig.root.position.set(vehicle.x, groundY, vehicle.y);
    activeRig.root.rotation.order = 'YXZ';
    activeRig.root.rotation.y = -vehicle.heading;
    activeRig.root.rotation.z = slopePitch;

    activeRig.body.rotation.z = this.smoothPitch;
    activeRig.body.rotation.x = -this.smoothRoll;

    // Spin & steer 3D wheels!
    this.wheelSpinAngle -= (vehicle.speed * dt) / activeRig.wheelRadius;
    for (const pivot of activeRig.frontWheelPivots) {
      pivot.rotation.y = -vehicle.steerAngle;
    }
    for (const wm of activeRig.wheelMeshes) {
      wm.rotation.z = this.wheelSpinAngle;
    }

    // Dynamic vehicle lighting (headlights, DRLs, crimson brake lights, reverse lamps, amber blinkers)
    const lightsOn = vehicle.headlights || (darkMode && vehicle.engineOn) || darkMode;
    const beamsOn = vehicle.headlights || darkMode;
    const blinkPhase = Math.floor(timeSec * 2.4) % 2 === 0;
    const leftBlink = (vehicle.leftSignal || vehicle.hazard) && blinkPhase;
    const rightBlink = (vehicle.rightSignal || vehicle.hazard) && blinkPhase;
    const braking = vehicle.brake > 0.1 || vehicle.parkingBrake;
    const reversing = vehicle.gear === 'R' && vehicle.engineOn;

    activeRig.headlightMat.emissiveIntensity = beamsOn ? (vehicle.headlights ? 4.2 : 2.6) : vehicle.engineOn ? 0.65 : 0.08;
    activeRig.drlMat.emissiveIntensity = vehicle.engineOn || beamsOn ? 2.4 : 0.1;
    activeRig.tailMat.emissiveIntensity = lightsOn ? 1.55 : 0.18;
    activeRig.brakeMat.emissiveIntensity = braking ? 3.8 : lightsOn ? 0.9 : 0.1;
    activeRig.reverseMat.emissiveIntensity = reversing ? 3.6 : 0.0;
    activeRig.leftSigMat.emissiveIntensity = leftBlink ? 4.0 : 0.0;
    activeRig.rightSigMat.emissiveIntensity = rightBlink ? 4.0 : 0.0;

    // Optical HDR bloom halo sprites around headlights, brake lights, and amber indicators
    const hlGlowOp = beamsOn ? (darkMode ? 0.72 : vehicle.headlights ? 0.28 : 0.12) : 0;
    for (const sp of activeRig.headlightGlows) {
      sp.visible = hlGlowOp > 0.01;
      (sp.material as THREE.SpriteMaterial).opacity = hlGlowOp;
    }
    const brGlowOp = braking ? (darkMode ? 0.82 : 0.42) : lightsOn ? (darkMode ? 0.28 : 0) : 0;
    for (const sp of activeRig.brakeGlows) {
      sp.visible = brGlowOp > 0.01;
      (sp.material as THREE.SpriteMaterial).opacity = brGlowOp;
    }
    const lSigOp = leftBlink ? (darkMode ? 0.85 : 0.48) : 0;
    for (const sp of activeRig.leftSigGlows) {
      sp.visible = lSigOp > 0.01;
      (sp.material as THREE.SpriteMaterial).opacity = lSigOp;
    }
    const rSigOp = rightBlink ? (darkMode ? 0.85 : 0.48) : 0;
    for (const sp of activeRig.rightSigGlows) {
      sp.visible = rSigOp > 0.01;
      (sp.material as THREE.SpriteMaterial).opacity = rSigOp;
    }

    if (activeRig.headlightBeams) {
      activeRig.headlightBeams.visible = beamsOn && (darkMode || vehicle.headlights);
    }
    if (activeRig.spotLights) {
      const spotInt = darkMode ? (vehicle.headlights ? 72 : 42) : vehicle.headlights ? 14 : 0;
      for (const sp of activeRig.spotLights) {
        sp.intensity = spotInt;
      }
    }

    // Snap 3D camera cleanly when entering or exiting Walkaround on-foot mode
    if (walker.active !== this.prevWalkerActive) {
      this.prevWalkerActive = walker.active;
      this.camInitialized = false;
      this.orbitYaw = 0;
      this.orbitPitch = 0;
    }

    // Reset orbit offsets when cycling camera mode (prevents 3/4 hero yaw from twisting cockpit head angle!)
    if (cameraMode !== this.prevCameraMode) {
      this.prevCameraMode = cameraMode;
      this.orbitYaw = 0;
      this.orbitPitch = 0;
      this.camInitialized = false;
    }

    // Interior cabin visibility (supports both RHD driver cockpit & wide panoramic cabin!)
    const inInterior = !walker.active && (cameraMode === 'cockpit' || cameraMode === 'cabin');
    if (inInterior !== this.prevInInterior || activeVehicleId !== this.prevActiveVehicleId) {
      this.prevInInterior = inInterior;
      this.prevActiveVehicleId = activeVehicleId;
      this.mirrorDirty = true;
      this.lastDashKey = '';
    }
    if (activeRig.cockpitGroup) {
      activeRig.cockpitGroup.visible = inInterior;
    }
    for (const em of activeRig.exteriorCabinMeshes) {
      em.visible = !inInterior;
    }
    if (inInterior) {
      const steerNorm = vehicle.steerAngle / spec.maxSteerRad;
      if (activeRig.cockpitWheel) {
        activeRig.cockpitWheel.rotation.x = steerNorm * Math.PI * 2.2;
      }
      if (activeRig.cockpitShifter && activeRig.cockpitShifterBaseX !== undefined) {
        const gOff =
          vehicle.gear === 'P' ? 0 : vehicle.gear === 'R' ? -0.032 : vehicle.gear === 'N' ? -0.064 : -0.096;
        activeRig.cockpitShifter.position.x = activeRig.cockpitShifterBaseX + gOff;
        activeRig.cockpitShifter.rotation.z = -gOff * 2.2;
      }
      if (activeRig.cockpitSignalStalk) {
        activeRig.cockpitSignalStalk.rotation.x = vehicle.leftSignal ? 0.24 : vehicle.rightSignal ? -0.24 : 0;
      }
      if (activeRig.cockpitStartBtnMat) {
        if (vehicle.engineOn) {
          activeRig.cockpitStartBtnMat.emissive.setHex(0x10b981);
          activeRig.cockpitStartBtnMat.emissiveIntensity = 1.15;
        } else {
          activeRig.cockpitStartBtnMat.emissive.setHex(0xf59e0b);
          activeRig.cockpitStartBtnMat.emissiveIntensity = 0.48 + 0.34 * Math.sin(timeSec * 2.6);
        }
      }
      if (activeRig.cockpitAmbientMat) {
        activeRig.cockpitAmbientMat.opacity = darkMode ? (vehicle.engineOn ? 0.56 : 0.24) : 0.08;
      }
      if (activeRig.cabinGlowMat) {
        activeRig.cabinGlowMat.emissiveIntensity = vehicle.engineOn ? (darkMode ? 1.38 : 1.18) : 0.36;
      }
      if (activeRig.cockpitNavMat) {
        activeRig.cockpitNavMat.emissiveIntensity = vehicle.engineOn ? (darkMode ? 1.14 : 0.98) : 0.32;
      }

      // Live real-time TFT gauge cluster & center nav / automatic reverse backup camera canvas repaint
      const speedKmh = Math.abs(vehicle.speed) * 3.6;
      const cp =
        lesson.status === 'active' && lesson.currentCheckpointIndex < lesson.checkpoints.length
          ? lesson.checkpoints[lesson.currentCheckpointIndex]
          : undefined;
      const dashKey = `${activeVehicleId}|${vehicle.engineOn ? 1 : 0}|${vehicle.gear}|${vehicle.parkingBrake ? 1 : 0}|${vehicle.seatbeltOn ? 1 : 0}|${lightsOn ? 1 : 0}|${leftBlink ? 1 : 0}|${rightBlink ? 1 : 0}|${darkMode ? 1 : 0}|${Math.round(speedKmh)}|${Math.round(steerNorm * 20)}|${sig.ew}|${lesson.currentCheckpointIndex}`;
      if (dashKey !== this.lastDashKey || Math.abs(timeSec - this.lastDashPaintSec) >= 1.0) {
        this.lastDashKey = dashKey;
        this.lastDashPaintSec = timeSec;
        paintLiveGaugeCluster(this.textures.gaugeClusterCtx, {
          speedKmh,
          gear: vehicle.gear,
          engineOn: vehicle.engineOn,
          powertrain: spec.powertrain,
          throttle: vehicle.throttle,
          brake: vehicle.brake,
          parkingBrake: vehicle.parkingBrake,
          seatbeltOn: vehicle.seatbeltOn,
          headlights: lightsOn,
          leftBlink,
          rightBlink,
          steerNorm
        });
        this.textures.gaugeClusterMap.needsUpdate = true;

        paintLiveNavScreen(this.textures.navScreenCtx, {
          engineOn: vehicle.engineOn,
          reversing,
          darkMode,
          steerNorm,
          vehX: vehicle.x,
          vehY: vehicle.y,
          heading: vehicle.heading,
          campusW: campus.width,
          campusH: campus.height,
          roadRects: campus.roadRects,
          checkpoint: cp ? { x: cp.x, y: cp.y } : undefined,
          signalEw: sig.ew,
          signalX: campus.signalIntersection.x,
          signalY: campus.signalIntersection.y,
          timeSec
        });
        this.textures.navScreenMap.needsUpdate = true;
      }
    }

    // Walkaround avatar update
    this.walkerRig.root.visible = walker.active;
    if (walker.active) {
      const wy = getCampusHeight(walker.x, walker.y, campus);
      this.walkerRig.root.position.set(walker.x, wy, walker.y);
      this.walkerRig.root.rotation.y = -walker.heading;
      const swing = Math.sin(walker.walkPhase) * 0.52;
      this.walkerRig.leftLeg.rotation.z = swing;
      this.walkerRig.rightLeg.rotation.z = -swing;
      this.walkerRig.leftArm.rotation.z = -swing * 0.7;
      this.walkerRig.rightArm.rotation.z = swing * 0.7;
      this.walkerRig.torso.position.y = 1.08 + Math.abs(Math.cos(walker.walkPhase)) * 0.035;
    }

    // Nearby vehicle boarding ring in Walkaround mode
    if (walker.active && nearbyBoardVehicle) {
      const bPos =
        nearbyBoardVehicle === activeVehicleId
          ? {
              x: vehicle.x + Math.cos(vehicle.heading) * (spec.wheelbase * 0.5),
              y: vehicle.y + Math.sin(vehicle.heading) * (spec.wheelbase * 0.5)
            }
          : VEHICLES[nearbyBoardVehicle].paddockSpot;
      this.boardRingMesh.visible = true;
      this.boardRingMesh.position.set(bPos.x, getCampusHeight(bPos.x, bPos.y, campus) + 0.06, bPos.y);
      const pulse = 1 + Math.sin(timeSec * 4.5) * 0.07;
      this.boardRingMesh.scale.setScalar(pulse * (nearbyBoardVehicle === 'truck' ? 1.45 : 1.0));
    } else {
      this.boardRingMesh.visible = false;
    }

    // 3D Inner-Wheel Path Guide Ribbons (draped onto asphalt & hill ramp!)
    if (showWheelGuide && !walker.active && Math.abs(vehicle.steerAngle) > 0.015) {
      const pred = predictWheelPaths(vehicle, spec, 18, 0.52);
      updateGuideRibbon(this.guideOuterMesh.geometry, pred.frontOuter, 0.14, campus, 0.055);
      updateGuideRibbon(this.guideInnerMesh.geometry, pred.rearInner, 0.14, campus, 0.06);
      this.guideOuterMesh.visible = true;
      this.guideInnerMesh.visible = true;
    } else {
      this.guideOuterMesh.visible = false;
      this.guideInnerMesh.visible = false;
    }

    // Active lesson 3D pulsing checkpoint beacon
    if (lesson.status === 'active' && lesson.currentCheckpointIndex < lesson.checkpoints.length) {
      const cp = lesson.checkpoints[lesson.currentCheckpointIndex];
      const cy = getCampusHeight(cp.x, cp.y, campus);
      this.checkpointGroup.visible = true;
      this.checkpointGroup.position.set(cp.x, cy, cp.y);
      const isGoal = lesson.currentCheckpointIndex === lesson.checkpoints.length - 1;
      const scale = (cp.radius / 2.6) * (0.94 + Math.sin(timeSec * 3.8) * 0.06);
      this.checkpointRing.scale.setScalar(scale);
      this.checkpointPillar.scale.set(scale * 0.9, 1, scale * 0.9);
      (this.checkpointRing.material as THREE.MeshBasicMaterial).color.setHex(isGoal ? 0x10b981 : 0x38bdf8);
      (this.checkpointPillar.material as THREE.MeshBasicMaterial).color.setHex(isGoal ? 0x34d399 : 0x38bdf8);
    } else {
      this.checkpointGroup.visible = false;
    }

    // Track shadow camera tightly around player for razor-sharp shadows!
    const focusX = walker.active ? walker.x : vehicle.x + Math.cos(vehicle.heading) * (spec.wheelbase * 0.5);
    const focusZ = walker.active ? walker.y : vehicle.y + Math.sin(vehicle.heading) * (spec.wheelbase * 0.5);
    if (!darkMode) {
      this.sunLight.position.set(focusX + 34, 48, focusZ - 26);
    } else {
      this.sunLight.position.set(focusX - 30, 44, focusZ + 28);
    }
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.target.updateMatrixWorld();

    // Update the 2 pooled warm night streetlamp PointLights to nearest lamps
    if (darkMode) {
      const lamps = this.world.lampPositions;
      let i1 = 0;
      let i2 = 1;
      let d1 = Infinity;
      let d2 = Infinity;
      for (let i = 0; i < lamps.length; i++) {
        const dx = lamps[i].x - focusX;
        const dz = lamps[i].z - focusZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < d1) {
          d2 = d1;
          i2 = i1;
          d1 = dSq;
          i1 = i;
        } else if (dSq < d2) {
          d2 = dSq;
          i2 = i;
        }
      }
      this.pooledLampLights[0].position.copy(lamps[i1]);
      this.pooledLampLights[0].intensity = 34;
      this.pooledLampLights[1].position.copy(lamps[i2]);
      this.pooledLampLights[1].intensity = 28;
    } else {
      this.pooledLampLights[0].intensity = 0;
      this.pooledLampLights[1].intensity = 0;
    }

    // Update Camera Rig
    this.updateCamera(opts, activeRig, groundY, slopePitch, dt);

    // On software rasterizers, skip redundant shadow map rebakes when focus hasn't moved far
    if (this.isSoftwareGpu) {
      this.swFrameCount++;
      const movedSq = (focusX - this.lastShadowX) ** 2 + (focusZ - this.lastShadowZ) ** 2;
      if (movedSq > 1.0 || this.swFrameCount % 6 === 1) {
        this.renderer.shadowMap.needsUpdate = true;
        this.lastShadowX = focusX;
        this.lastShadowZ = focusZ;
      }
    }

    // Update live optical rearview & wing mirror reflections before main frame when inside cabin
    if (inInterior) {
      this.renderMirrors(activeRig, spec, vehicle.x, vehicle.y, vehicle.heading);
    }

    // Render crisp WebGL2 3D frame!
    this.renderer.render(this.scene, this.camera);
    if (!this.boundCanvas.classList.contains('canvas-ready')) {
      this.boundCanvas.classList.add('canvas-ready');
    }

    // Insert non-blocking WebGL2 completion fence on software GPUs so only 1 frame is ever in flight
    if (this.isSoftwareGpu) {
      const gl = this.renderer.getContext();
      if (gl instanceof WebGL2RenderingContext) {
        if (this.pendingSync) gl.deleteSync(this.pendingSync);
        this.pendingSync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
      }
    }

    // Update lightweight 2D corner tactical minimap overlay
    this.renderMinimap(opts, sig, rail);
  }

  /** Renders real-time optical reflections into the interior rearview & dual door wing mirrors */
  private renderMirrors(
    activeRig: VehicleRig3D,
    spec: VehicleSpec,
    vehX: number,
    vehZ: number,
    vehHeading: number
  ): void {
    this.mirrorFrameCounter++;
    const movedSq = (vehX - this.lastMirrorX) ** 2 + (vehZ - this.lastMirrorZ) ** 2;
    const hdgDiff = Math.abs(vehHeading - this.lastMirrorHeading);
    const fullRefresh = this.mirrorDirty;
    if (this.isSoftwareGpu) {
      if (!fullRefresh && movedSq < 0.09 && hdgDiff < 0.025) return;
      if (!fullRefresh && this.mirrorFrameCounter % 2 !== 0) return;
    } else if (!fullRefresh && this.mirrorFrameCounter % 2 !== 0) {
      return;
    }
    this.mirrorDirty = false;
    this.lastMirrorX = vehX;
    this.lastMirrorZ = vehZ;
    this.lastMirrorHeading = vehHeading;

    activeRig.root.updateMatrixWorld(true);
    const isTruck = spec.id === 'truck';
    const rearX = -spec.rearOverhang;
    const hw = spec.width / 2;

    const prevAutoShadow = this.renderer.shadowMap.autoUpdate;
    const prevShadowNeeds = this.renderer.shadowMap.needsUpdate;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = false;

    const prevCockpitVis = activeRig.cockpitGroup?.visible ?? false;
    if (activeRig.cockpitGroup) activeRig.cockpitGroup.visible = false;
    const prevOuterVis = this.guideOuterMesh.visible;
    const prevInnerVis = this.guideInnerMesh.visible;
    this.guideOuterMesh.visible = false;
    this.guideInnerMesh.visible = false;

    const renderPass = (
      rt: THREE.WebGLRenderTarget,
      mat: THREE.MeshBasicMaterial | undefined,
      eyeLocal: THREE.Vector3,
      lookLocal: THREE.Vector3,
      fov: number,
      aspect: number
    ) => {
      if (!mat) return;
      const eyeW = eyeLocal.applyMatrix4(activeRig.body.matrixWorld);
      const lookW = lookLocal.applyMatrix4(activeRig.body.matrixWorld);
      this.mirrorCam.fov = fov;
      this.mirrorCam.aspect = aspect;
      this.mirrorCam.updateProjectionMatrix();
      this.mirrorCam.position.copy(eyeW);
      this.mirrorCam.up.set(0, 1, 0);
      this.mirrorCam.lookAt(lookW);
      this.renderer.setRenderTarget(rt);
      this.renderer.render(this.scene, this.mirrorCam);
      if (mat.map !== rt.texture) {
        mat.map = rt.texture;
        mat.color.setHex(0xeaf1f8);
        mat.needsUpdate = true;
      }
    };

    const slot = this.isSoftwareGpu && !fullRefresh ? this.swMirrorSlot++ % 3 : -1;

    // 1. Center frameless optical rearview mirror (looking straight back along -X)
    if (slot === -1 || slot === 0) {
      renderPass(
        this.rearMirrorRT,
        activeRig.cockpitRearMirrorMat,
        new THREE.Vector3(rearX - 0.14, isTruck ? 2.65 : 1.32, 0),
        new THREE.Vector3(rearX - 28, isTruck ? 1.55 : 0.92, 0),
        48,
        256 / 72
      );
    }

    // 2. Left exterior wing mirror (-Z side)
    if (slot === -1 || slot === 1) {
      renderPass(
        this.leftMirrorRT,
        activeRig.cockpitLeftMirrorMat,
        new THREE.Vector3(spec.wheelbase - 0.55, isTruck ? 2.05 : 1.06, -(hw + 0.16)),
        new THREE.Vector3(rearX - 20, isTruck ? 1.25 : 0.78, -(hw + 2.1)),
        52,
        128 / 88
      );
    }

    // 3. Right exterior wing mirror (+Z side)
    if (slot === -1 || slot === 2) {
      renderPass(
        this.rightMirrorRT,
        activeRig.cockpitRightMirrorMat,
        new THREE.Vector3(spec.wheelbase - 0.55, isTruck ? 2.05 : 1.06, hw + 0.16),
        new THREE.Vector3(rearX - 20, isTruck ? 1.25 : 0.78, hw + 2.1),
        52,
        128 / 88
      );
    }

    this.renderer.setRenderTarget(null);
    if (activeRig.cockpitGroup) activeRig.cockpitGroup.visible = prevCockpitVis;
    this.guideOuterMesh.visible = prevOuterVis;
    this.guideInnerMesh.visible = prevInnerVis;
    this.renderer.shadowMap.autoUpdate = prevAutoShadow;
    this.renderer.shadowMap.needsUpdate = prevShadowNeeds;
  }

  private updateCamera(
    opts: RenderOptions,
    activeRig: VehicleRig3D,
    groundY: number,
    slopePitch: number,
    dt: number
  ): void {
    const { vehicle, spec, walker, cameraMode } = opts;

    // Gently relax user orbit back behind car once driving forward without dragging
    if (!this.isDraggingOrbit && Math.abs(vehicle.speed) > 1.2 && !walker.active) {
      this.orbitYaw *= Math.exp(-dt * 2.2);
      this.orbitPitch *= Math.exp(-dt * 2.2);
    }

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    let targetFov = 48;

    if (walker.active) {
      this.smoothGlanceYaw = 0;
      const wy = getCampusHeight(walker.x, walker.y, opts.campus);
      const yaw = walker.heading + this.orbitYaw;
      const dist = 4.6 * this.orbitZoom;
      const elev = 2.25 + this.orbitPitch * 2.6;
      desiredPos.set(walker.x - Math.cos(yaw) * dist, wy + elev, walker.y - Math.sin(yaw) * dist);
      desiredLook.set(walker.x + Math.cos(yaw) * 2.6, wy + 1.15, walker.y + Math.sin(yaw) * 2.6);
      targetFov = 52;
    } else if (cameraMode === 'cockpit' || cameraMode === 'cabin') {
      const isCabin = cameraMode === 'cabin';
      const glance = opts.interiorGlance ?? 'center';
      const lookAge = opts.lookLRAnimAtSec !== undefined ? opts.timeSec - opts.lookLRAnimAtSec : 99;

      // Positive yaw around +Y turns +X forward toward -Z (car LEFT); negative toward +Z (car RIGHT)
      let targetGlanceYaw = 0;
      if (lookAge >= 0 && lookAge < 1.5) {
        if (lookAge < 0.45) {
          targetGlanceYaw = 0.94 * Math.sin((lookAge / 0.45) * (Math.PI / 2));
        } else if (lookAge < 1.05) {
          const p = (lookAge - 0.45) / 0.6;
          targetGlanceYaw = 0.94 * Math.cos(p * Math.PI);
        } else {
          const p = (lookAge - 1.05) / 0.45;
          targetGlanceYaw = -0.94 * Math.cos(p * (Math.PI / 2));
        }
      } else if (glance === 'left') {
        targetGlanceYaw = 0.95;
      } else if (glance === 'right') {
        targetGlanceYaw = -0.95;
      } else if (glance === 'back') {
        targetGlanceYaw = spec.id === 'truck' ? -3.02 : 3.04;
      } else if (Math.abs(vehicle.speed) > 0.6 && vehicle.gear === 'D') {
        // Subtle natural driver apex look into corners
        targetGlanceYaw = -(vehicle.steerAngle / spec.maxSteerRad) * 0.16;
      }

      const snapGlance = !this.camInitialized || this.isSoftwareGpu || dt >= 0.049;
      this.smoothGlanceYaw = snapGlance
        ? targetGlanceYaw
        : this.smoothGlanceYaw + (targetGlanceYaw - this.smoothGlanceYaw) * (1 - Math.exp(-dt * 11));

      activeRig.root.updateMatrixWorld(true);
      const eyeLocal = (isCabin ? activeRig.cabinEyeOffset : activeRig.eyeOffset).clone();
      const lookLocal = (isCabin ? activeRig.cabinLookOffset : activeRig.lookOffset).clone();

      // Authentic reverse visual check: lean into center aisle between front headrests (or out right window on 10t box truck!)
      const backWeight = Math.max(0, Math.min(1, (Math.abs(this.smoothGlanceYaw) - 1.45) / 1.4));
      if (backWeight > 0.01) {
        if (spec.id === 'truck') {
          const hw = spec.width / 2;
          eyeLocal.z += (hw + 0.24 - eyeLocal.z) * backWeight;
          eyeLocal.y += 0.08 * backWeight;
        } else {
          eyeLocal.z *= 1 - 0.95 * backWeight;
          eyeLocal.y += 0.06 * backWeight;
        }
        // Keep rear sightline nearly horizontal out the rear window over the rear package shelf
        lookLocal.y += (eyeLocal.y - 0.20 - lookLocal.y) * backWeight;
      }

      const totalYaw = -this.orbitYaw + this.smoothGlanceYaw;
      const pitchClamp = Math.max(-0.18, Math.min(0.24, this.orbitPitch * 0.55));
      if (Math.abs(totalYaw) > 0.001 || Math.abs(pitchClamp) > 0.001) {
        const rel = lookLocal.clone().sub(eyeLocal);
        if (Math.abs(pitchClamp) > 0.001) {
          rel.y -= Math.tan(pitchClamp) * Math.hypot(rel.x, rel.z) * 0.45;
        }
        rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw);
        lookLocal.copy(eyeLocal).add(rel);
      }

      const eyeW = eyeLocal.applyMatrix4(activeRig.body.matrixWorld);
      const lookW = lookLocal.applyMatrix4(activeRig.body.matrixWorld);
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(eyeW);
      this.camera.lookAt(lookW);
      const wantFov = isCabin ? 72 : 64;
      if (Math.abs(this.camera.fov - wantFov) > 0.05) {
        this.camera.fov = wantFov;
        this.camera.updateProjectionMatrix();
      }
      this.camInitialized = true;
      return;
    } else if (cameraMode === 'north-up') {
      this.smoothGlanceYaw = 0;
      const cx = vehicle.x + Math.cos(vehicle.heading) * (spec.wheelbase * 0.5);
      const cz = vehicle.y + Math.sin(vehicle.heading) * (spec.wheelbase * 0.5);
      const zoom = (spec.id === 'truck' ? 28 : 22) * this.orbitZoom;
      desiredPos.set(cx + Math.sin(this.orbitYaw) * zoom * 0.7, groundY + zoom * 1.05, cz + Math.cos(this.orbitYaw) * zoom * 0.85);
      desiredLook.set(cx, groundY + 0.6, cz);
      targetFov = 42;
    } else if (cameraMode === 'overview') {
      this.smoothGlanceYaw = 0;
      const r = 104 * this.orbitZoom;
      desiredPos.set(90 + Math.sin(this.orbitYaw) * r, 86 + this.orbitPitch * 30, 60 + Math.cos(this.orbitYaw) * r);
      desiredLook.set(90, 0, 58);
      targetFov = 46;
    } else {
      this.smoothGlanceYaw = 0;
      // Default: Cinematic Gran Turismo 3D Chase View (auto-scaled for Prius..10t Truck!)
      const isTruck = spec.id === 'truck';
      const isKei = spec.id === 'kei';
      const baseDist = (isTruck ? 12.6 : isKei ? 6.8 : 8.2) * this.orbitZoom;
      const baseHeight = (isTruck ? 5.2 : isKei ? 3.2 : 3.55) * this.orbitZoom + this.orbitPitch * 5.0;
      const cx = vehicle.x + Math.cos(vehicle.heading) * (spec.wheelbase * 0.45);
      const cz = vehicle.y + Math.sin(vehicle.heading) * (spec.wheelbase * 0.45);

      const camYaw = vehicle.heading + this.orbitYaw;
      desiredPos.set(
        cx - Math.cos(camYaw) * baseDist,
        Math.max(1.2, groundY + baseHeight - Math.sin(slopePitch) * 2.5),
        cz - Math.sin(camYaw) * baseDist
      );
      desiredLook.set(
        cx + Math.cos(camYaw) * (isTruck ? 8.5 : 6.8),
        groundY + (isTruck ? 2.15 : 1.15) + Math.sin(slopePitch) * 3.5,
        cz + Math.sin(camYaw) * (isTruck ? 8.5 : 6.8)
      );
      targetFov = 47 + Math.min(9, Math.abs(vehicle.speed) * 0.55);
    }

    if (!this.camInitialized) {
      this.camPos.copy(desiredPos);
      this.camLook.copy(desiredLook);
      this.camInitialized = true;
    } else {
      const k = 1 - Math.exp(-dt * (this.isDraggingOrbit ? 18 : 7.5));
      this.camPos.lerp(desiredPos, k);
      this.camLook.lerp(desiredLook, k);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
  }

  /** Renders crisp lightweight 2D tactical minimap onto #minimap-canvas overlay */
  private renderMinimap(
    opts: RenderOptions,
    sig: { ew: string; ns: string },
    rail: { isClosed: boolean }
  ): void {
    const mc = document.getElementById('minimap-canvas') as HTMLCanvasElement | null;
    if (!mc) return;
    if (this.cssW < 560) {
      mc.style.display = 'none';
      return;
    }
    mc.style.display = 'block';
    const ctx = mc.getContext('2d');
    if (!ctx) return;

    const w = mc.width;
    const h = mc.height;
    const { campus, vehicle, walker, lesson, darkMode } = opts;
    const sx = w / campus.width;
    const sy = h / campus.height;

    ctx.fillStyle = darkMode ? '#0f172a' : '#d6e5d5';
    ctx.fillRect(0, 0, w, h);

    // Roads
    ctx.fillStyle = darkMode ? '#334155' : '#475569';
    for (const r of campus.roadRects) {
      ctx.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy);
    }
    // S-curve
    ctx.strokeStyle = darkMode ? '#475569' : '#334155';
    ctx.lineWidth = Math.max(2.5, campus.sCurveHalfWidth * 2 * sx);
    ctx.beginPath();
    campus.sCurveCenterline.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x * sx, p.y * sy);
      else ctx.lineTo(p.x * sx, p.y * sy);
    });
    ctx.stroke();

    // School building
    const sb = campus.buildings[0];
    ctx.fillStyle = darkMode ? '#1e3a5f' : '#e2e8f0';
    ctx.fillRect(sb.x * sx, sb.y * sy, sb.w * sx, sb.h * sy);

    // Hill & Railroad highlights
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(campus.hillZone.xStart * sx, campus.hillZone.yMin * sy, (campus.hillZone.xEnd - campus.hillZone.xStart) * sx, (campus.hillZone.yMax - campus.hillZone.yMin) * sy * 0.35);
    ctx.fillStyle = rail.isClosed ? '#ef4444' : '#cbd5e1';
    ctx.fillRect(campus.railroad.trackXMin * sx, (campus.railroad.yCenter - 1) * sy, (campus.railroad.trackXMax - campus.railroad.trackXMin) * sx, 2.2 * sy);

    // Signal dot
    ctx.fillStyle = sig.ew === 'green' ? '#10b981' : sig.ew === 'yellow' ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.arc(campus.signalIntersection.x * sx, campus.signalIntersection.y * sy, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Active checkpoint
    if (lesson.status === 'active' && lesson.currentCheckpointIndex < lesson.checkpoints.length) {
      const cp = lesson.checkpoints[lesson.currentCheckpointIndex];
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(cp.x * sx, cp.y * sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player heading arrow
    const px = (walker.active ? walker.x : vehicle.x) * sx;
    const py = (walker.active ? walker.y : vehicle.y) * sy;
    const hdg = walker.active ? walker.heading : vehicle.heading;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(hdg);
    ctx.fillStyle = walker.active ? '#38bdf8' : '#f97316';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-3.8, -3.4);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-3.8, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  dispose(): void {
    this.boundCanvas.removeEventListener('pointerdown', this.onPtrDown);
    window.removeEventListener('pointermove', this.onPtrMove);
    window.removeEventListener('pointerup', this.onPtrUp);
    this.boundCanvas.removeEventListener('wheel', this.onWheel);
    this.boundCanvas.removeEventListener('dblclick', this.onDblClick);
    if (this.pendingSync) {
      const gl = this.renderer.getContext();
      if (gl instanceof WebGL2RenderingContext) {
        gl.deleteSync(this.pendingSync);
      }
      this.pendingSync = null;
    }
    for (const r of this.playerRigs.values()) r.dispose();
    for (const r of this.parkedRigs.values()) r.dispose();
    this.rearMirrorRT.dispose();
    this.leftMirrorRT.dispose();
    this.rightMirrorRT.dispose();
    this.skyEnv.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
