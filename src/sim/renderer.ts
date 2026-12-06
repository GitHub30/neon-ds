import type { CampusMap, Vec2 } from './campus';
import { getRailroadGateState, getTrafficSignalState } from './campus';
import type { LessonRuntime } from './lessons';
import { predictWheelPaths, type VehicleState, type WalkerState } from './physics';
import { VEHICLES, VEHICLE_ORDER, type VehicleSpec } from './vehicles';
import type { VehicleId } from '../i18n/types';

export type CameraMode = 'heading-up' | 'cockpit' | 'cabin' | 'north-up' | 'overview';

export type InteriorGlance = 'center' | 'left' | 'right' | 'back';

export interface RenderOptions {
  campus: CampusMap;
  vehicle: VehicleState;
  spec: VehicleSpec;
  activeVehicleId: VehicleId;
  walker: WalkerState;
  lesson: LessonRuntime;
  cameraMode: CameraMode;
  darkMode: boolean;
  showWheelGuide: boolean;
  timeSec: number;
  nearbyBoardVehicle: VehicleId | null;
  interiorGlance?: InteriorGlance;
  lookLRAnimAtSec?: number;
}

interface Palette {
  grass: string;
  grassStripe: string;
  asphalt: string;
  asphaltEdge: string;
  curb: string;
  curbAccent: string;
  lineWhite: string;
  lineYellow: string;
  buildingRoof: string;
  buildingTrim: string;
  buildingWindow: string;
  treeBase: string;
  treeTop: string;
  shadow: string;
  hillUp: string;
  hillCrest: string;
  hillDown: string;
  railBed: string;
  railWood: string;
  railSteel: string;
}

const DAY_PALETTE: Palette = {
  grass: '#5d935b',
  grassStripe: '#558a53',
  asphalt: '#3b4252',
  asphaltEdge: '#4c566a',
  curb: '#cbd5e1',
  curbAccent: '#dc2626',
  lineWhite: '#f8fafc',
  lineYellow: '#f59e0b',
  buildingRoof: '#e2e8f0',
  buildingTrim: '#334155',
  buildingWindow: '#38bdf8',
  treeBase: '#2f6f3e',
  treeTop: '#489157',
  shadow: 'rgba(15, 23, 42, 0.28)',
  hillUp: '#475569',
  hillCrest: '#526075',
  hillDown: '#3e4a5e',
  railBed: '#78716c',
  railWood: '#57534e',
  railSteel: '#e2e8f0'
};

const NIGHT_PALETTE: Palette = {
  grass: '#12221b',
  grassStripe: '#0f1d17',
  asphalt: '#1e2532',
  asphaltEdge: '#2b3547',
  curb: '#64748b',
  curbAccent: '#ef4444',
  lineWhite: '#cbd5e1',
  lineYellow: '#f59e0b',
  buildingRoof: '#1e293b',
  buildingTrim: '#0f172a',
  buildingWindow: '#fbbf24',
  treeBase: '#0d261a',
  treeTop: '#163d2a',
  shadow: 'rgba(0, 0, 0, 0.5)',
  hillUp: '#263143',
  hillCrest: '#2f3d52',
  hillDown: '#1f2938',
  railBed: '#292524',
  railWood: '#1c1917',
  railSteel: '#94a3b8'
};

export class CampusRenderer {
  private camX = 118;
  private camY = 78.5;
  private camRot = 0; // radians
  private camZoom = 18; // px per meter
  private initialized = false;
  private cachedCssW = typeof window !== 'undefined' ? Math.min(window.innerWidth || 412, 1280) : 800;
  private cachedCssH = typeof window !== 'undefined' ? Math.max(260, Math.min((window.innerHeight || 600) - 240, 720)) : 480;

  setViewportSize(w: number, h: number): void {
    if (w >= 200 && h >= 160) {
      this.cachedCssW = Math.round(w);
      this.cachedCssH = Math.round(h);
    }
  }

  resetCamera(x: number, y: number, heading: number, mode: CameraMode): void {
    this.camX = x;
    this.camY = y;
    this.camRot = mode === 'heading-up' ? -heading - Math.PI / 2 : 0;
    this.initialized = true;
  }

  prepareCanvas(canvas: HTMLCanvasElement): void {
    const cssW = this.cachedCssW;
    const cssH = this.cachedCssH;
    const dpr = Math.min(window.devicePixelRatio || 1, cssW < 520 ? 1.25 : 1.5);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    canvas.getContext('2d', { alpha: false });
  }

  render(canvas: HTMLCanvasElement, opts: RenderOptions): void {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const cssW = this.cachedCssW;
    const cssH = this.cachedCssH;
    const dpr = Math.min(window.devicePixelRatio || 1, cssW < 520 ? 1.25 : 1.5);

    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const pal = opts.darkMode ? NIGHT_PALETTE : DAY_PALETTE;
    const targetX = opts.walker.active ? opts.walker.x : opts.vehicle.x + Math.cos(opts.vehicle.heading) * (opts.spec.wheelbase * 0.5);
    const targetY = opts.walker.active ? opts.walker.y : opts.vehicle.y + Math.sin(opts.vehicle.heading) * (opts.spec.wheelbase * 0.5);
    const targetHeading = opts.walker.active ? opts.walker.heading : opts.vehicle.heading;

    // Camera interpolation
    let desiredX = targetX;
    let desiredY = targetY;
    let desiredRot = 0;
    let desiredZoom = Math.min(cssW, cssH) < 520 ? 15 : 19;

    if (opts.cameraMode === 'overview') {
      desiredX = opts.campus.width / 2;
      desiredY = opts.campus.height / 2;
      desiredRot = 0;
      desiredZoom = Math.min((cssW - 24) / opts.campus.width, (cssH - 24) / opts.campus.height);
    } else if ((opts.cameraMode === 'heading-up' || opts.cameraMode === 'cockpit' || opts.cameraMode === 'cabin') && !opts.walker.active) {
      const lookAhead = opts.cameraMode === 'cockpit' ? 5.2 : opts.cameraMode === 'cabin' ? 4.4 : 3.8;
      desiredX = targetX + Math.cos(targetHeading) * lookAhead;
      desiredY = targetY + Math.sin(targetHeading) * lookAhead;
      desiredRot = -targetHeading - Math.PI / 2;
      if (opts.cameraMode === 'cockpit') desiredZoom *= 1.28;
      else if (opts.cameraMode === 'cabin') desiredZoom *= 1.15;
      if (opts.spec.id === 'truck') desiredZoom *= 0.85;
    } else {
      if (opts.spec.id === 'truck') desiredZoom *= 0.88;
    }

    if (!this.initialized) {
      this.camX = desiredX;
      this.camY = desiredY;
      this.camRot = desiredRot;
      this.camZoom = desiredZoom;
      this.initialized = true;
    } else {
      const lerp = 0.14;
      this.camX += (desiredX - this.camX) * lerp;
      this.camY += (desiredY - this.camY) * lerp;
      this.camZoom += (desiredZoom - this.camZoom) * 0.12;
      let rotDiff = desiredRot - this.camRot;
      while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      this.camRot += rotDiff * 0.12;
    }

    // Conservative rotated-viewport world bounding box for fast frustum culling
    const viewRadiusM = (Math.hypot(cssW, cssH) * 0.52) / Math.max(2, this.camZoom) + 6;
    const vMinX = this.camX - viewRadiusM;
    const vMaxX = this.camX + viewRadiusM;
    const vMinY = this.camY - viewRadiusM;
    const vMaxY = this.camY + viewRadiusM;
    const boxVisible = (x0: number, y0: number, x1: number, y1: number) =>
      x1 >= vMinX && x0 <= vMaxX && y1 >= vMinY && y0 <= vMaxY;

    // Background fill
    ctx.fillStyle = pal.grass;
    ctx.fillRect(0, 0, cssW, cssH);

    // Transform into world meters
    ctx.save();
    ctx.translate(cssW / 2, cssH / 2);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.rotate(this.camRot);
    ctx.translate(-this.camX, -this.camY);

    // Crisp viewport-culled batched direct vector drawing
    this.drawCampusBase(ctx, opts.campus, pal, vMinX, vMinY, vMaxX, vMaxY);
    if (boxVisible(18, 22, 90, 56)) {
      this.drawSCurveAsphalt(ctx, opts.campus, pal);
    }
    this.drawRoadMarkings(ctx, opts.campus, pal, vMinX, vMinY, vMaxX, vMaxY);
    if (boxVisible(98, 24, 140, 36)) {
      this.drawHillRamp(ctx, opts.campus, pal);
    }
    if (boxVisible(132, 38, 158, 50)) {
      this.drawRailroad(ctx, opts.campus, pal, opts.timeSec);
    }
    this.drawCurbsAndPoles(ctx, opts.campus, pal, vMinX, vMinY, vMaxX, vMaxY);
    if (boxVisible(82, 50, 102, 70)) {
      this.drawTrafficSignals(ctx, opts.campus, opts.timeSec);
    }
    if (boxVisible(96, 82, 132, 102)) {
      this.drawBuildings(ctx, opts.campus, pal, opts.darkMode);
    }
    this.drawTrees(ctx, opts.campus, pal, vMinX, vMinY, vMaxX, vMaxY);
    this.drawCheckpoints(ctx, opts.lesson, opts.timeSec);

    // Draw parked fleet vehicles in Paddock only when paddock is in view
    if (boxVisible(128, 72, 160, 102)) {
      for (const vid of VEHICLE_ORDER) {
        if (vid === opts.activeVehicleId) continue;
        const vSpec = VEHICLES[vid];
        const spot = vSpec.paddockSpot;
        const parkedState: VehicleState = {
          x: spot.x,
          y: spot.y,
          heading: spot.heading,
          speed: 0,
          steerAngle: 0,
          gear: 'P',
          engineOn: false,
          parkingBrake: true,
          doorLocked: true,
          mirrorsAdjusted: true,
          seatbeltOn: false,
          leftSignal: false,
          rightSignal: false,
          hazard: false,
          headlights: false,
          throttle: 0,
          brake: 0,
          rearTrail: [],
          hitCooldown: 0,
          lastCollision: 'none'
        };
        this.drawVehicle(ctx, parkedState, vSpec, opts.darkMode, opts.timeSec, false);

        if (opts.walker.active && opts.nearbyBoardVehicle === vid) {
          const pulse = 0.65 + 0.35 * Math.sin(opts.timeSec * 5);
          ctx.save();
          ctx.strokeStyle = `rgba(16, 185, 129, ${pulse})`;
          ctx.lineWidth = 0.3;
          ctx.beginPath();
          ctx.arc(spot.x + Math.cos(spot.heading) * (vSpec.wheelbase * 0.5), spot.y + Math.sin(spot.heading) * (vSpec.wheelbase * 0.5), vSpec.length * 0.62, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Tire trail + Wheel-Path projection guide (内輪差ガイド)
    if (!opts.walker.active) {
      this.drawRearTrail(ctx, opts.vehicle, opts.darkMode);
      if (opts.showWheelGuide && opts.vehicle.engineOn) {
        this.drawWheelGuide(ctx, opts.vehicle, opts.spec);
      }
    }

    // Draw player's current vehicle
    this.drawVehicle(ctx, opts.vehicle, opts.spec, opts.darkMode, opts.timeSec, true);

    // Draw player walking avatar when outside vehicle
    if (opts.walker.active) {
      this.drawWalker(ctx, opts.walker, opts.timeSec);
    }

    ctx.restore();

    // Subtle night ambient tint in Dark Mode (zero per-frame radial gradient overhead)
    if (opts.darkMode) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.14)';
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // Draw corner Minimap when not in Overview mode and viewport clears HUD width cleanly
    if (opts.cameraMode !== 'overview' && cssW >= 560 && cssH >= 280) {
      this.drawMinimap(ctx, cssW, cssH, opts);
    }

    ctx.restore();
  }

  private drawCampusBase(
    ctx: CanvasRenderingContext2D,
    campus: CampusMap,
    pal: Palette,
    vMinX: number,
    vMinY: number,
    vMaxX: number,
    vMaxY: number
  ): void {
    // Mowed lawn stripes across visible viewport slice (base grass already filled in screen space)
    ctx.fillStyle = pal.grassStripe;
    const startX = Math.max(0, Math.floor(vMinX / 12) * 12);
    const endX = Math.min(campus.width, Math.ceil(vMaxX));
    const y0 = Math.max(0, vMinY);
    const y1 = Math.min(campus.height, vMaxY);
    for (let x = startX; x < endX; x += 12) {
      ctx.fillRect(x, y0, 6, y1 - y0);
    }

    // Outer boundary perimeter border
    ctx.strokeStyle = pal.curb;
    ctx.lineWidth = 0.6;
    ctx.strokeRect(8, 6, 164, 108);

    // Only visible rectangular asphalt surfaces
    ctx.fillStyle = pal.asphalt;
    for (const r of campus.roadRects) {
      if (r.x + r.w < vMinX || r.x > vMaxX || r.y + r.h < vMinY || r.y > vMaxY) continue;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
  }

  private drawSCurveAsphalt(ctx: CanvasRenderingContext2D, campus: CampusMap, pal: Palette): void {
    const left = campus.sCurveLeftEdge;
    const right = campus.sCurveRightEdge;
    if (left.length < 2) return;

    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.fillStyle = pal.asphalt;
    ctx.fill();

    // Subtle centerline dashes along S-Curve
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
    ctx.lineWidth = 0.14;
    ctx.setLineDash([1.1, 1.3]);
    ctx.beginPath();
    campus.sCurveCenterline.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  private drawRoadMarkings(
    ctx: CanvasRenderingContext2D,
    campus: CampusMap,
    pal: Palette,
    vMinX: number,
    vMinY: number,
    vMaxX: number,
    vMaxY: number
  ): void {
    ctx.save();

    // Clipped dashed lane dividers (only lines intersecting current viewport)
    ctx.strokeStyle = pal.lineWhite;
    ctx.lineWidth = 0.18;
    ctx.setLineDash([2.4, 2.2]);
    ctx.beginPath();
    const addHLine = (y: number, x0: number, x1: number) => {
      if (y < vMinY - 1 || y > vMaxY + 1 || x1 < vMinX || x0 > vMaxX) return;
      ctx.moveTo(Math.max(x0, vMinX), y);
      ctx.lineTo(Math.min(x1, vMaxX), y);
    };
    const addVLine = (x: number, y0: number, y1: number) => {
      if (x < vMinX - 1 || x > vMaxX + 1 || y1 < vMinY || y0 > vMaxY) return;
      ctx.moveTo(x, Math.max(y0, vMinY));
      ctx.lineTo(x, Math.min(y1, vMaxY));
    };
    addHLine(14, 16, 164);
    addHLine(106, 16, 164);
    addVLine(16, 14, 106);
    addVLine(164, 14, 106);
    addHLine(60, 21, 87);
    addHLine(60, 97, 159);
    addVLine(92, 19, 55);
    addVLine(92, 65, 101);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pedestrian crosswalks around Central Signal Intersection (92, 60)
    if (vMaxX >= 84 && vMinX <= 100 && vMaxY >= 52 && vMinY <= 68) {
      ctx.fillStyle = pal.lineWhite;
      for (let i = -3.4; i <= 3.4; i += 1.25) {
        ctx.fillRect(85.6, 60 + i - 0.3, 1.6, 0.6);
        ctx.fillRect(96.8, 60 + i - 0.3, 1.6, 0.6);
        ctx.fillRect(92 + i - 0.3, 53.6, 0.6, 1.6);
        ctx.fillRect(92 + i - 0.3, 64.8, 0.6, 1.6);
      }
    }

    // Visible stop lines only
    for (const sl of campus.stopLines) {
      if (sl.x + sl.w + 3 < vMinX || sl.x - 3 > vMaxX || sl.y + sl.h + 3 < vMinY || sl.y - 3 > vMaxY) continue;
      ctx.fillStyle = sl.kind === 'hill' ? pal.lineYellow : pal.lineWhite;
      if (Math.abs(sl.dirX) > 0.5) {
        ctx.fillRect(sl.x + sl.w / 2 - 0.25, sl.y, 0.5, sl.h);
      } else {
        ctx.fillRect(sl.x, sl.y + sl.h / 2 - 0.25, sl.w, 0.5);
      }

      if (sl.kind === 'stop-sign') {
        const sx = sl.id === 'stop-west' ? sl.x + 1.5 : sl.x - 1.5;
        const sy = sl.id === 'stop-west' ? sl.y - 1.3 : sl.y + 1.0;
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.2;
        ctx.beginPath();
        ctx.moveTo(sx - 0.9, sy - 0.7);
        ctx.lineTo(sx + 0.9, sy - 0.7);
        ctx.lineTo(sx, sy + 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Course zone stencils (only when in view)
    if (vMaxX >= 25 && vMinX <= 42 && vMaxY >= 46 && vMinY <= 55) {
      this.drawWorldLabel(ctx, 'S-CURVE', 32, 50.5, 2.0, 'rgba(248, 250, 252, 0.45)');
    }
    if (vMaxX >= 28 && vMinX <= 44 && vMaxY >= 88 && vMinY <= 97) {
      this.drawWorldLabel(ctx, 'CRANK 90°', 36, 93, 2.0, 'rgba(248, 250, 252, 0.45)');
    }

    // Start bays 1–4 markings
    if (vMaxX >= 107 && vMinX <= 130 && vMaxY >= 74 && vMinY <= 84) {
      ctx.strokeStyle = pal.lineWhite;
      ctx.lineWidth = 0.16;
      for (let i = 0; i < 4; i++) {
        const bx = 109 + i * 4.5;
        ctx.strokeRect(bx, 76.2, 4.1, 4.8);
      }
    }

    // Direction Change / Reverse Parking bay highlight
    const pb = campus.parkingBay;
    if (vMaxX >= pb.x - 2 && vMinX <= pb.x + pb.w + 2 && vMaxY >= pb.y - 2 && vMinY <= pb.y + pb.h + 2) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 0.22;
      ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
      this.drawWorldLabel(ctx, 'P', pb.x + pb.w / 2, pb.y + pb.h / 2, 1.8, '#10b981');
    }

    // Parallel Parking Pocket
    const par = campus.parallelBay;
    if (vMaxX >= par.x - 2 && vMinX <= par.x + par.w + 2 && vMaxY >= par.y - 2 && vMinY <= par.y + par.h + 2) {
      ctx.strokeStyle = pal.lineYellow;
      ctx.lineWidth = 0.2;
      ctx.setLineDash([0.8, 0.6]);
      ctx.strokeRect(par.x, par.y, par.w, par.h);
      ctx.setLineDash([]);
    }

    // Paddock parking stall outlines
    if (vMaxX >= 130 && vMinX <= 160 && vMaxY >= 72 && vMinY <= 102) {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 0.14;
      for (const vid of VEHICLE_ORDER) {
        const v = VEHICLES[vid];
        const sp = v.paddockSpot;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.heading);
        ctx.strokeRect(-v.rearOverhang - 0.5, -v.width / 2 - 0.5, v.length + 1.0, v.width + 1.0);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawHillRamp(ctx: CanvasRenderingContext2D, campus: CampusMap, pal: Palette): void {
    const hz = campus.hillZone;
    const h = hz.yMax - hz.yMin;

    // Uphill section
    ctx.fillStyle = pal.hillUp;
    ctx.fillRect(hz.xStart, hz.yMin, hz.xCrestStart - hz.xStart, h);
    // Flat crest
    ctx.fillStyle = pal.hillCrest;
    ctx.fillRect(hz.xCrestStart, hz.yMin, hz.xCrestEnd - hz.xCrestStart, h);
    // Downhill section
    ctx.fillStyle = pal.hillDown;
    ctx.fillRect(hz.xCrestEnd, hz.yMin, hz.xEnd - hz.xCrestEnd, h);

    // Uphill / Downhill slope chevrons
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 0.24;
    for (let x = hz.xStart + 2; x < hz.xCrestStart - 1; x += 2.6) {
      ctx.beginPath();
      ctx.moveTo(x - 0.7, hz.yMin + 1.5);
      ctx.lineTo(x + 0.7, hz.yMin + h / 2);
      ctx.lineTo(x - 0.7, hz.yMax - 1.5);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    for (let x = hz.xCrestEnd + 2; x < hz.xEnd - 1; x += 2.6) {
      ctx.beginPath();
      ctx.moveTo(x - 0.7, hz.yMin + 1.5);
      ctx.lineTo(x + 0.7, hz.yMin + h / 2);
      ctx.lineTo(x - 0.7, hz.yMax - 1.5);
      ctx.stroke();
    }

    // Hill mid-slope stop line
    ctx.fillStyle = pal.lineYellow;
    ctx.fillRect(112.4, hz.yMin + 0.4, 0.55, h - 0.8);
    this.drawWorldLabel(ctx, 'HILL 10%', (hz.xCrestStart + hz.xCrestEnd) / 2, hz.yMin + h / 2, 1.3, pal.lineWhite);
    ctx.restore();
  }

  private drawRailroad(
    ctx: CanvasRenderingContext2D,
    campus: CampusMap,
    pal: Palette,
    timeSec: number
  ): void {
    const rr = campus.railroad;
    const gate = getRailroadGateState(campus, timeSec);

    ctx.save();
    // Gravel track bed
    ctx.fillStyle = pal.railBed;
    ctx.fillRect(rr.trackXMin, rr.yCenter - 1.9, rr.trackXMax - rr.trackXMin, 3.8);

    // Wooden sleepers
    ctx.fillStyle = pal.railWood;
    for (let x = rr.trackXMin + 0.6; x < rr.trackXMax; x += 1.1) {
      ctx.fillRect(x, rr.yCenter - 1.6, 0.45, 3.2);
    }

    // Twin steel rails
    ctx.fillStyle = pal.railSteel;
    ctx.fillRect(rr.trackXMin, rr.yCenter - 0.95, rr.trackXMax - rr.trackXMin, 0.24);
    ctx.fillRect(rr.trackXMin, rr.yCenter + 0.72, rr.trackXMax - rr.trackXMin, 0.24);

    // Warning posts & alternating flashing red lamps
    const postX = rr.xCenter - rr.roadHalfWidth - 0.8;
    const postY = rr.yCenter - 2.6;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(postX - 0.35, postY - 0.35, 0.7, 0.7);

    const flashLeft = gate.isWarning && Math.floor(timeSec * 4) % 2 === 0;
    const flashRight = gate.isWarning && !flashLeft;

    ctx.beginPath();
    ctx.arc(postX - 0.55, postY - 0.7, 0.34, 0, Math.PI * 2);
    ctx.fillStyle = flashLeft ? '#ef4444' : '#450a0a';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(postX + 0.55, postY - 0.7, 0.34, 0, Math.PI * 2);
    ctx.fillStyle = flashRight ? '#ef4444' : '#450a0a';
    ctx.fill();

    // Animated striped boom gate across north side of tracks
    const barLen = rr.roadHalfWidth * 2 * (0.18 + 0.82 * gate.gateRatio);
    ctx.lineWidth = 0.42;
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(postX + 0.2, postY);
    ctx.lineTo(postX + 0.2 + barLen, postY);
    ctx.stroke();

    ctx.strokeStyle = '#111827';
    ctx.setLineDash([0.65, 0.65]);
    ctx.beginPath();
    ctx.moveTo(postX + 0.2, postY);
    ctx.lineTo(postX + 0.2 + barLen, postY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawCurbsAndPoles(
    ctx: CanvasRenderingContext2D,
    campus: CampusMap,
    pal: Palette,
    vMinX: number,
    vMinY: number,
    vMaxX: number,
    vMaxY: number
  ): void {
    ctx.save();
    ctx.lineCap = 'butt';

    // Single batched visible curb base path
    ctx.strokeStyle = pal.curb;
    ctx.lineWidth = 0.48;
    ctx.beginPath();
    for (const seg of campus.curbSegments) {
      if (seg.kind === 'wall') continue;
      if (
        Math.max(seg.ax, seg.bx) < vMinX ||
        Math.min(seg.ax, seg.bx) > vMaxX ||
        Math.max(seg.ay, seg.by) < vMinY ||
        Math.min(seg.ay, seg.by) > vMaxY
      ) {
        continue;
      }
      ctx.moveTo(seg.ax, seg.ay);
      ctx.lineTo(seg.bx, seg.by);
    }
    ctx.stroke();

    // Single batched red striping path on visible curbs
    ctx.strokeStyle = pal.curbAccent;
    ctx.lineWidth = 0.24;
    ctx.setLineDash([0.9, 0.9]);
    ctx.beginPath();
    for (const seg of campus.curbSegments) {
      if (seg.kind === 'wall') continue;
      if (
        Math.max(seg.ax, seg.bx) < vMinX ||
        Math.min(seg.ax, seg.bx) > vMaxX ||
        Math.max(seg.ay, seg.by) < vMinY ||
        Math.min(seg.ay, seg.by) > vMaxY
      ) {
        continue;
      }
      ctx.moveTo(seg.ax, seg.ay);
      ctx.lineTo(seg.bx, seg.by);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Batched visible pole circles
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (const p of campus.poles) {
      if (p.x < vMinX || p.x > vMaxX || p.y < vMinY || p.y > vMaxY) continue;
      ctx.moveTo(p.x + p.r, p.y);
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    for (const p of campus.poles) {
      if (p.x < vMinX || p.x > vMaxX || p.y < vMinY || p.y > vMaxY) continue;
      const r2 = p.r * 0.56;
      ctx.moveTo(p.x + r2, p.y);
      ctx.arc(p.x, p.y, r2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawTrafficSignals(ctx: CanvasRenderingContext2D, campus: CampusMap, timeSec: number): void {
    const sig = getTrafficSignalState(campus, timeSec);
    const { x, y } = campus.signalIntersection;
    const colorMap = { green: '#10b981', yellow: '#f59e0b', red: '#ef4444' };

    const heads = [
      { hx: x - 5.2, hy: y - 5.2, col: colorMap[sig.ns] },
      { hx: x + 5.2, hy: y + 5.2, col: colorMap[sig.ns] },
      { hx: x + 5.2, hy: y - 5.2, col: colorMap[sig.ew] },
      { hx: x - 5.2, hy: y + 5.2, col: colorMap[sig.ew] }
    ];

    ctx.save();
    for (const h of heads) {
      // Housing
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(h.hx, h.hy, 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Active lamp glow
      ctx.fillStyle = h.col;
      ctx.beginPath();
      ctx.arc(h.hx, h.hy, 0.44, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(h.hx, h.hy, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  private drawBuildings(
    ctx: CanvasRenderingContext2D,
    campus: CampusMap,
    pal: Palette,
    darkMode: boolean
  ): void {
    ctx.save();
    for (const b of campus.buildings) {
      // Soft ground shadow
      ctx.fillStyle = pal.shadow;
      ctx.fillRect(b.x + 0.9, b.y + 1.0, b.w, b.h);

      // Building body roof
      ctx.fillStyle = pal.buildingRoof;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      // Pitched ridge line & border
      ctx.strokeStyle = pal.buildingTrim;
      ctx.lineWidth = 0.4;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.h / 2);
      ctx.lineTo(b.x + b.w, b.y + b.h / 2);
      ctx.stroke();

      // Solar panels on east roof wing
      ctx.fillStyle = darkMode ? '#1e3a5f' : '#1d4ed8';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(b.x + b.w - 9.2 + i * 2.8, b.y + 1.2, 2.3, 3.6);
      }

      // Entrance canopy facing North (toward start bays)
      ctx.fillStyle = pal.buildingTrim;
      ctx.fillRect(b.x + b.w / 2 - 4, b.y - 1.4, 8, 1.4);

      // Warm lit windows along north facade
      ctx.fillStyle = pal.buildingWindow;
      for (let wx = b.x + 2.2; wx < b.x + b.w - 2.4; wx += 3.2) {
        ctx.fillRect(wx, b.y + 0.25, 2.0, 0.55);
      }

      // Crisp building title
      this.drawWorldLabel(
        ctx,
        b.label,
        b.x + b.w * 0.36,
        b.y + b.h * 0.72,
        2.3,
        darkMode ? '#f8fafc' : '#0f172a'
      );
    }
    ctx.restore();
  }

  private drawTrees(
    ctx: CanvasRenderingContext2D,
    campus: CampusMap,
    pal: Palette,
    vMinX: number,
    vMinY: number,
    vMaxX: number,
    vMaxY: number
  ): void {
    ctx.save();
    ctx.fillStyle = pal.shadow;
    ctx.beginPath();
    for (const t of campus.trees) {
      if (t.x + t.r < vMinX || t.x - t.r > vMaxX || t.y + t.r < vMinY || t.y - t.r > vMaxY) continue;
      ctx.moveTo(t.x + 0.45 + t.r, t.y + 0.55);
      ctx.arc(t.x + 0.45, t.y + 0.55, t.r, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = pal.treeBase;
    ctx.beginPath();
    for (const t of campus.trees) {
      if (t.x + t.r < vMinX || t.x - t.r > vMaxX || t.y + t.r < vMinY || t.y - t.r > vMaxY) continue;
      ctx.moveTo(t.x + t.r, t.y);
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = pal.treeTop;
    ctx.beginPath();
    for (const t of campus.trees) {
      if (t.x + t.r < vMinX || t.x - t.r > vMaxX || t.y + t.r < vMinY || t.y - t.r > vMaxY) continue;
      const r2 = t.r * 0.7;
      ctx.moveTo(t.x - t.r * 0.2 + r2, t.y - t.r * 0.2);
      ctx.arc(t.x - t.r * 0.2, t.y - t.r * 0.2, r2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D, lesson: LessonRuntime, timeSec: number): void {
    if (lesson.checkpoints.length === 0 || lesson.status !== 'active') return;
    const cp = lesson.checkpoints[lesson.currentCheckpointIndex];
    if (!cp) return;

    const pulse = 0.85 + 0.15 * Math.sin(timeSec * 4.5);
    ctx.save();
    ctx.strokeStyle = '#10b981';
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, cp.radius * 0.55 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    this.drawWorldLabel(ctx, cp.label || 'NEXT', cp.x, cp.y, 1.55, '#ffffff');
    ctx.restore();
  }

  private drawRearTrail(ctx: CanvasRenderingContext2D, vehicle: VehicleState, darkMode: boolean): void {
    if (vehicle.rearTrail.length < 2) return;
    ctx.save();
    ctx.strokeStyle = darkMode ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 0.24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    vehicle.rearTrail.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  private drawWheelGuide(ctx: CanvasRenderingContext2D, vehicle: VehicleState, spec: VehicleSpec): void {
    const paths = predictWheelPaths(vehicle, spec, 16, 0.52);
    const drawCurve = (pts: Vec2[], color: string) => {
      if (pts.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.18;
      ctx.setLineDash([0.5, 0.45]);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    };

    ctx.save();
    drawCurve(paths.frontOuter, 'rgba(16, 185, 129, 0.85)'); // Emerald front outer arc
    drawCurve(paths.rearInner, 'rgba(245, 158, 11, 0.92)'); // Amber inner-wheel cut (内輪差!)
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawVehicle(
    ctx: CanvasRenderingContext2D,
    v: VehicleState,
    spec: VehicleSpec,
    darkMode: boolean,
    timeSec: number,
    isActive: boolean
  ): void {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.heading);

    const hw = spec.width / 2;
    const frontX = spec.wheelbase + spec.frontOverhang;
    const rearX = -spec.rearOverhang;
    const bodyColor = darkMode ? spec.bodyColorDark : spec.bodyColor;

    // 1. Headlight beams (drawn under car so front hood stays crisp)
    const lightsOn = v.engineOn && (v.headlights || (darkMode && isActive));
    if (lightsOn) {
      const beamLen = spec.id === 'truck' ? 16 : 13;
      const grad = ctx.createLinearGradient(frontX, 0, frontX + beamLen, 0);
      grad.addColorStop(0, 'rgba(254, 249, 195, 0.42)');
      grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(frontX - 0.1, -hw * 0.8);
      ctx.lineTo(frontX + beamLen, -hw * 2.5);
      ctx.lineTo(frontX + beamLen, hw * 2.5);
      ctx.lineTo(frontX - 0.1, hw * 0.8);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Steerable 4 tires
    const wheelLen = spec.id === 'truck' ? 0.95 : 0.66;
    const wheelWid = spec.id === 'truck' ? 0.3 : 0.22;
    const drawTire = (wx: number, wy: number, angle: number) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(angle);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-wheelLen / 2, -wheelWid / 2, wheelLen, wheelWid);
      ctx.restore();
    };
    drawTire(spec.wheelbase, -hw + 0.08, v.steerAngle);
    drawTire(spec.wheelbase, hw - 0.08, v.steerAngle);
    drawTire(0, -hw + 0.08, 0);
    drawTire(0, hw - 0.08, 0);

    // 3. Ground drop shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
    this.roundRect(ctx, rearX + 0.18, -hw + 0.22, spec.length, spec.width, 0.36);
    ctx.fill();

    // 4. Vehicle-specific silhouette
    if (spec.roofStyle === 'truck') {
      // Large Cargo Truck: Rear silver box + front cab
      const cabStart = spec.wheelbase - 0.35;
      const boxLen = cabStart - rearX - 0.18;

      // Cargo box
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.1;
      this.roundRect(ctx, rearX, -hw, boxLen, spec.width, 0.14);
      ctx.fill();
      ctx.stroke();

      // Ribbed cargo roof lines
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
      ctx.lineWidth = 0.08;
      for (let rx = rearX + 0.7; rx < rearX + boxLen - 0.4; rx += 0.75) {
        ctx.beginPath();
        ctx.moveTo(rx, -hw + 0.14);
        ctx.lineTo(rx, hw - 0.14);
        ctx.stroke();
      }

      // Truck Cab
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.1;
      this.roundRect(ctx, cabStart, -hw * 0.94, frontX - cabStart, spec.width * 0.94, 0.26);
      ctx.fill();
      ctx.stroke();

      // Cab windshield
      ctx.fillStyle = '#1e293b';
      this.roundRect(ctx, frontX - 0.85, -hw * 0.78, 0.62, spec.width * 0.78, 0.12);
      ctx.fill();

      // Safety amber cab stripe
      ctx.fillStyle = spec.accentColor;
      ctx.fillRect(cabStart + 0.15, -hw * 0.92, 0.25, spec.width * 0.92);
    } else {
      // Passenger Car Chassis (Prius / Sedan / Kei / SUV)
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.09;
      this.roundRect(ctx, rearX, -hw, spec.length, spec.width, 0.42);
      ctx.fill();
      ctx.stroke();

      // Side mirrors
      ctx.fillStyle = bodyColor;
      ctx.fillRect(spec.wheelbase - 0.42, -hw - 0.16, 0.22, 0.18);
      ctx.fillRect(spec.wheelbase - 0.42, hw - 0.02, 0.22, 0.18);

      // Windshield & rear glass cabin
      const cabRear = rearX + (spec.roofStyle === 'boxy' ? 0.45 : 0.75);
      const cabFront = frontX - (spec.roofStyle === 'boxy' ? 0.65 : 1.05);
      ctx.fillStyle = '#1e293b';
      this.roundRect(ctx, cabRear, -hw * 0.78, cabFront - cabRear, spec.width * 0.78, 0.24);
      ctx.fill();

      // Inner roof panel
      ctx.fillStyle = bodyColor;
      const roofPadRear = spec.roofStyle === 'wedge' ? 0.75 : 0.45;
      const roofPadFront = 0.65;
      if (cabFront - roofPadFront > cabRear + roofPadRear) {
        this.roundRect(
          ctx,
          cabRear + roofPadRear,
          -hw * 0.64,
          cabFront - cabRear - roofPadRear - roofPadFront,
          spec.width * 0.64,
          0.16
        );
        ctx.fill();
      }

      // Vehicle-distinctive top details
      if (spec.roofStyle === 'wedge') {
        // Prius hybrid blue badge at nose & sleek roof accent
        ctx.fillStyle = spec.accentColor;
        ctx.beginPath();
        ctx.arc(frontX - 0.28, 0, 0.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (spec.roofStyle === 'trainer') {
        // Japanese driving school roof sign (教習車)
        ctx.fillStyle = '#059669';
        this.roundRect(ctx, (cabRear + cabFront) / 2 - 0.24, -0.46, 0.48, 0.92, 0.08);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect((cabRear + cabFront) / 2 - 0.07, -0.34, 0.14, 0.68);
      } else if (spec.roofStyle === 'suv') {
        // Metallic roof rails
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.09;
        ctx.beginPath();
        ctx.moveTo(cabRear + 0.5, -hw * 0.56);
        ctx.lineTo(cabFront - 0.6, -hw * 0.56);
        ctx.moveTo(cabRear + 0.5, hw * 0.56);
        ctx.lineTo(cabFront - 0.6, hw * 0.56);
        ctx.stroke();
      }
    }

    // 5. Headlights
    ctx.fillStyle = lightsOn ? '#fef08a' : '#e2e8f0';
    ctx.fillRect(frontX - 0.14, -hw * 0.76, 0.14, 0.34);
    ctx.fillRect(frontX - 0.14, hw * 0.76 - 0.34, 0.14, 0.34);

    // 6. Brake / Tail lights
    const braking = v.brake > 0.05;
    ctx.fillStyle = braking ? '#ff2d2d' : lightsOn ? '#b91c1c' : '#7f1d1d';
    ctx.fillRect(rearX, -hw * 0.78, 0.16, 0.38);
    ctx.fillRect(rearX, hw * 0.78 - 0.38, 0.16, 0.38);

    // 7. Reverse white lamps
    if (v.engineOn && v.gear === 'R') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rearX, -hw * 0.34, 0.15, 0.22);
      ctx.fillRect(rearX, hw * 0.34 - 0.22, 0.15, 0.22);
    }

    // 8. Flashing Amber Turn Signals
    const blinkOn = Math.floor(timeSec / 0.42) % 2 === 0;
    if (blinkOn && (v.leftSignal || v.hazard)) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(frontX - 0.08, -hw * 0.85, 0.22, 0, Math.PI * 2);
      ctx.arc(rearX + 0.08, -hw * 0.85, 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    if (blinkOn && (v.rightSignal || v.hazard)) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(frontX - 0.08, hw * 0.85, 0.22, 0, Math.PI * 2);
      ctx.arc(rearX + 0.08, hw * 0.85, 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Collision flash outline
    if (isActive && v.hitCooldown > 1.15) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 0.2;
      this.roundRect(ctx, rearX - 0.12, -hw - 0.12, spec.length + 0.24, spec.width + 0.24, 0.45);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawWalker(ctx: CanvasRenderingContext2D, w: WalkerState, timeSec: number): void {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.heading);

    // Radar pulse
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 5);
    ctx.strokeStyle = `rgba(14, 165, 233, ${pulse})`;
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, 1.15, 0, Math.PI * 2);
    ctx.stroke();

    // Swinging feet
    const swing = Math.sin(w.walkPhase) * 0.22;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(swing - 0.15, -0.34, 0.3, 0.18);
    ctx.fillRect(-swing - 0.15, 0.16, 0.3, 0.18);

    // Shoulders jacket (high-vis learner emerald/navy)
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.32, 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head + forward gaze cap visor
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0.05, 0, 0.27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0.18, 0, 0.18, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();

    ctx.restore();
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    _cssH: number,
    opts: RenderOptions
  ): void {
    const mapW = cssW < 640 ? 116 : 154;
    const mapH = Math.round((mapW * opts.campus.height) / opts.campus.width);
    const pad = 12;
    const x0 = cssW - mapW - pad;
    const y0 = pad;
    const sx = mapW / opts.campus.width;
    const sy = mapH / opts.campus.height;

    ctx.save();
    ctx.fillStyle = opts.darkMode ? 'rgba(15, 23, 42, 0.84)' : 'rgba(255, 255, 255, 0.88)';
    ctx.strokeStyle = opts.darkMode ? 'rgba(148, 163, 184, 0.35)' : 'rgba(15, 23, 42, 0.18)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, x0, y0, mapW, mapH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    this.roundRect(ctx, x0 + 2, y0 + 2, mapW - 4, mapH - 4, 8);
    ctx.clip();

    // Roads
    ctx.fillStyle = opts.darkMode ? '#334155' : '#64748b';
    for (const r of opts.campus.roadRects) {
      ctx.fillRect(x0 + r.x * sx, y0 + r.y * sy, r.w * sx, r.h * sy);
    }

    // S-curve centerline
    ctx.strokeStyle = opts.darkMode ? '#334155' : '#64748b';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    opts.campus.sCurveCenterline.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(x0 + pt.x * sx, y0 + pt.y * sy);
      else ctx.lineTo(x0 + pt.x * sx, y0 + pt.y * sy);
    });
    ctx.stroke();

    // School building
    ctx.fillStyle = '#0ea5e9';
    for (const b of opts.campus.buildings) {
      ctx.fillRect(x0 + b.x * sx, y0 + b.y * sy, b.w * sx, b.h * sy);
    }

    // Active checkpoint
    if (opts.lesson.status === 'active' && opts.lesson.checkpoints[opts.lesson.currentCheckpointIndex]) {
      const cp = opts.lesson.checkpoints[opts.lesson.currentCheckpointIndex];
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(x0 + cp.x * sx, y0 + cp.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player marker
    const px = opts.walker.active ? opts.walker.x : opts.vehicle.x;
    const py = opts.walker.active ? opts.walker.y : opts.vehicle.y;
    const ph = opts.walker.active ? opts.walker.heading : opts.vehicle.heading;
    ctx.save();
    ctx.translate(x0 + px * sx, y0 + py * sy);
    ctx.rotate(ph);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, -3.2);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-3.5, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  private drawWorldLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    meterSize: number,
    color: string
  ): void {
    // Pure vector road markings & symbols — avoids synchronous FontConfig/FreeType stall on Frame 1
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(0.18, meterSize * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const s = meterSize * 0.45;

    if (text === 'P') {
      // Vector Parking "P" glyph
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, s);
      ctx.lineTo(-s * 0.45, -s);
      ctx.lineTo(s * 0.25, -s);
      ctx.arc(s * 0.25, -s * 0.35, s * 0.65, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(-s * 0.45, s * 0.3);
      ctx.stroke();
    } else if (text === 'S-CURVE' || text === 'CRANK 90°') {
      // Forward road direction arrow
      ctx.beginPath();
      ctx.moveTo(-s * 1.4, 0);
      ctx.lineTo(s * 1.2, 0);
      ctx.moveTo(s * 0.4, -s * 0.65);
      ctx.lineTo(s * 1.25, 0);
      ctx.lineTo(s * 0.4, s * 0.65);
      ctx.stroke();
    } else if (text === 'GOAL' || text === 'PARK') {
      // Checkered diamond goal badge
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.fill();
    } else if (text === '1' || text === '2' || text === 'NEXT') {
      // Pulsing waypoint center dot
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (text === 'NEON DS') {
      // Crisp geometric emblem stripe on main school building roof
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-s * 3.4, -s * 0.35, s * 2.2, s * 0.7);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(-s * 0.9, -s * 0.35, s * 2.2, s * 0.7);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(s * 1.6, -s * 0.35, s * 1.8, s * 0.7);
    } else {
      // Clean subtle road lane dash marker
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.lineTo(s, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
