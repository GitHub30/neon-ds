import type { LandmarkId, LessonId } from '../i18n/types';
import type { CampusMap, Vec2 } from './campus';
import { getTrafficSignalState } from './campus';
import { getVehicleGeometry, type StepEvents, type VehicleState } from './physics';
import type { VehicleSpec } from './vehicles';

export interface DeductionEntry {
  key:
    | 'curb'
    | 'collision'
    | 'stopSign'
    | 'railroadStop'
    | 'railroadCheck'
    | 'redLight'
    | 'hillRollback'
    | 'noSeatbelt'
    | 'parkingBrakeDrag'
    | 'noSignal';
  points: number;
  time: number;
}

export interface Checkpoint {
  x: number;
  y: number;
  radius: number;
  label?: string;
}

export interface LessonRuntime {
  lessonId: LessonId;
  score: number;
  status: 'active' | 'passed' | 'failed';
  deductions: DeductionEntry[];
  checkpoints: Checkpoint[];
  currentCheckpointIndex: number;
  // Specific flags
  hillStoppedOk: boolean;
  hillStopTimer: number;
  hillRollbackAccum: number;
  hillRollbackPenalized: boolean;
  railroadStoppedOk: boolean;
  railroadStopTimer: number;
  railroadLookedLR: boolean;
  railroadLookedAtSec: number;
  railroadCrossedPenalized: boolean;
  stopSignStoppedIds: Set<string>;
  seatbeltPenalized: boolean;
  redLightCooldown: number;
  stopSignCooldown: number;
  startedMoving: boolean;
  // Exploration tracking
  discoveredLandmarks: Set<LandmarkId>;
  nearbyLandmark: LandmarkId | null;
  // Toast event channel (consumed by UI)
  recentEvent:
    | null
    | {
        type: 'ok' | 'warn' | 'deduct';
        key: string;
        at: number;
      };
}

export const LESSON_ORDER: LessonId[] = [
  'engine-start',
  's-curve',
  'crank',
  'hill-crossing',
  'parking',
  'free-roam'
];

export function getLessonSpawn(lessonId: LessonId): { x: number; y: number; heading: number; forceRealistic: boolean } {
  switch (lessonId) {
    case 'engine-start':
      return { x: 118, y: 78.5, heading: Math.PI, forceRealistic: true };
    case 's-curve':
      return { x: 23.5, y: 50.5, heading: 0, forceRealistic: false };
    case 'crank':
      return { x: 24.5, y: 93, heading: 0, forceRealistic: false };
    case 'hill-crossing':
      return { x: 98.5, y: 30, heading: 0, forceRealistic: false };
    case 'parking':
      return { x: 114.5, y: 77.5, heading: Math.PI, forceRealistic: false };
    case 'free-roam':
    default:
      return { x: 118, y: 78.5, heading: Math.PI, forceRealistic: false };
  }
}

export function getLessonCheckpoints(lessonId: LessonId, campus: CampusMap): Checkpoint[] {
  switch (lessonId) {
    case 'engine-start':
      return [
        { x: 102, y: 78.5, radius: 5.5, label: '1' },
        { x: 92, y: 69, radius: 5.5, label: 'GOAL' }
      ];
    case 's-curve': {
      const mid = campus.sCurveCenterline[Math.floor(campus.sCurveCenterline.length * 0.45)];
      const exit = campus.sCurveCenterline[campus.sCurveCenterline.length - 3];
      return [
        { x: 35, y: 50.5, radius: 3.6, label: '1' },
        { x: mid.x, y: mid.y, radius: 3.8, label: '2' },
        { x: exit.x, y: exit.y, radius: 4.0, label: 'GOAL' }
      ];
    }
    case 'crank':
      return [
        { x: 47, y: 93, radius: 3.8, label: '1' },
        { x: 47, y: 74, radius: 3.8, label: '2' },
        { x: 79, y: 74, radius: 4.2, label: 'GOAL' }
      ];
    case 'hill-crossing':
      return [
        { x: 120, y: 30, radius: 4.8, label: '1' },
        { x: 146, y: 39.2, radius: 4.5, label: '2' },
        { x: 146, y: 53.5, radius: 5.2, label: 'GOAL' }
      ];
    case 'parking':
      return [
        {
          x: campus.parkingBay.x + campus.parkingBay.w / 2,
          y: campus.parkingBay.y + campus.parkingBay.h / 2,
          radius: 4.0,
          label: 'PARK'
        }
      ];
    case 'free-roam':
    default:
      return [];
  }
}

export function createLessonRuntime(
  lessonId: LessonId,
  campus: CampusMap,
  existingLandmarks?: Iterable<LandmarkId>
): LessonRuntime {
  return {
    lessonId,
    score: 100,
    status: 'active',
    deductions: [],
    checkpoints: getLessonCheckpoints(lessonId, campus),
    currentCheckpointIndex: 0,
    hillStoppedOk: false,
    hillStopTimer: 0,
    hillRollbackAccum: 0,
    hillRollbackPenalized: false,
    railroadStoppedOk: false,
    railroadStopTimer: 0,
    railroadLookedLR: false,
    railroadLookedAtSec: -999,
    railroadCrossedPenalized: false,
    stopSignStoppedIds: new Set<string>(),
    seatbeltPenalized: false,
    redLightCooldown: 0,
    stopSignCooldown: 0,
    startedMoving: false,
    discoveredLandmarks: new Set(existingLandmarks || []),
    nearbyLandmark: null,
    recentEvent: null
  };
}

export function getStartupChecklistStatus(state: VehicleState) {
  const door = state.doorLocked;
  const mirror = state.mirrorsAdjusted;
  const seatbelt = state.seatbeltOn;
  const brake = state.brake > 0.2 || state.engineOn;
  const gearP = state.gear === 'P' || state.engineOn;
  const ignition = state.engineOn;
  const releaseGo = state.engineOn && !state.parkingBrake && (state.gear === 'D' || state.gear === 'R');
  const allComplete = door && mirror && seatbelt && ignition && releaseGo;

  return { door, mirror, seatbelt, brake, gearP, ignition, releaseGo, allComplete };
}

function addDeduction(
  rt: LessonRuntime,
  key: DeductionEntry['key'],
  points: number,
  timeSec: number
): void {
  if (rt.status !== 'active') return;
  rt.deductions.push({ key, points, time: timeSec });
  rt.score = Math.max(0, rt.score - points);
  rt.recentEvent = { type: 'deduct', key, at: timeSec };
}

export function triggerSafetyLookLR(rt: LessonRuntime, timeSec: number): void {
  rt.railroadLookedLR = true;
  rt.railroadLookedAtSec = timeSec;
  rt.recentEvent = { type: 'ok', key: 'safetyCheckOk', at: timeSec };
}

export function updateLessonProgress(
  rt: LessonRuntime,
  state: VehicleState,
  spec: VehicleSpec,
  campus: CampusMap,
  events: StepEvents,
  dt: number,
  timeSec: number,
  walkerPos?: Vec2
): { newlyPassed: boolean; newlyFailed: boolean; newlyDiscoveredLandmark: LandmarkId | null; deducted: boolean } {
  const result = {
    newlyPassed: false,
    newlyFailed: false,
    newlyDiscoveredLandmark: null as LandmarkId | null,
    deducted: false
  };

  const geom = getVehicleGeometry(state, spec);
  const probe = walkerPos || geom.center;

  // Landmark proximity detection (works in both Driving & Walkaround!)
  let closestLm: LandmarkId | null = null;
  let closestDist = Infinity;
  for (const lm of campus.landmarks) {
    const d = Math.hypot(probe.x - lm.x, probe.y - lm.y);
    if (d <= lm.radius && d < closestDist) {
      closestDist = d;
      closestLm = lm.id;
    }
  }
  rt.nearbyLandmark = closestLm;
  if (closestLm && !rt.discoveredLandmarks.has(closestLm)) {
    rt.discoveredLandmarks.add(closestLm);
    result.newlyDiscoveredLandmark = closestLm;
  }

  if (walkerPos || rt.status !== 'active') {
    return result;
  }

  if (rt.redLightCooldown > 0) rt.redLightCooldown = Math.max(0, rt.redLightCooldown - dt);
  if (rt.stopSignCooldown > 0) rt.stopSignCooldown = Math.max(0, rt.stopSignCooldown - dt);

  const prevScore = rt.score;

  // Physics collision deductions
  if (events.hitCurb) {
    addDeduction(rt, 'curb', 20, timeSec);
  }
  if (events.hitObstacle) {
    addDeduction(rt, 'collision', 20, timeSec);
  }

  // Driving without seatbelt check
  if (Math.abs(state.speed) > 1.2) {
    rt.startedMoving = true;
    if (!state.seatbeltOn && !rt.seatbeltPenalized) {
      rt.seatbeltPenalized = true;
      addDeduction(rt, 'noSeatbelt', 10, timeSec);
    }
  }

  // Hill Start monitoring — checks front bumper OR body center so 7.4m Large Truck stopping neatly before yellow line gets credit
  const inHillStopZone =
    geom.center.y >= campus.hillZone.yMin &&
    geom.center.y <= campus.hillZone.yMax &&
    ((geom.frontBumper.x >= 108.5 && geom.frontBumper.x <= 114.2) ||
      (geom.center.x >= 107.5 && geom.center.x <= 114.2));
  if (inHillStopZone && Math.abs(state.speed) < 0.16 && !rt.hillStoppedOk) {
    rt.hillStopTimer += dt;
    if (rt.hillStopTimer >= 0.45) {
      rt.hillStoppedOk = true;
      rt.recentEvent = { type: 'ok', key: 'stopLineOk', at: timeSec };
    }
  }
  if (events.hillRollbackDist > 0) {
    rt.hillRollbackAccum += events.hillRollbackDist;
    if (rt.hillRollbackAccum > 0.75 && !rt.hillRollbackPenalized) {
      rt.hillRollbackPenalized = true;
      addDeduction(rt, 'hillRollback', 10, timeSec);
    }
  }

  // Railroad Crossing stop zone — checks front bumper OR center so Large Truck stopping cleanly before line is validated
  const inRailStopZone =
    geom.center.x >= 142 &&
    geom.center.x <= 150 &&
    ((geom.frontBumper.y >= 36.2 && geom.frontBumper.y <= 41.5) ||
      (geom.center.y >= 36.2 && geom.center.y <= 41.4));
  if (inRailStopZone && Math.abs(state.speed) < 0.16 && !rt.railroadStoppedOk) {
    rt.railroadStopTimer += dt;
    if (rt.railroadStopTimer >= 0.45) {
      rt.railroadStoppedOk = true;
      rt.recentEvent = { type: 'ok', key: 'stopLineOk', at: timeSec };
    }
  }

  // Crossing railroad tracks (requires stop + recent Look L/R within 14s of crossing)
  const onTracks =
    geom.center.x >= 142 &&
    geom.center.x <= 150 &&
    geom.center.y >= 42.8 &&
    geom.center.y <= 46.0;
  if (onTracks && !rt.railroadCrossedPenalized) {
    rt.railroadCrossedPenalized = true;
    const lookedRecently = rt.railroadLookedLR && timeSec - rt.railroadLookedAtSec <= 14;
    if (!rt.railroadStoppedOk) {
      addDeduction(rt, 'railroadStop', 20, timeSec);
    } else if (!lookedRecently) {
      addDeduction(rt, 'railroadCheck', 10, timeSec);
    }
  }

  // Traffic signal & Stop-Sign enforcement at approach stop-lines ONLY (prevents false penalty on legal green-light turns!)
  const cosH = Math.cos(state.heading);
  const sinH = Math.sin(state.heading);
  const sig = getTrafficSignalState(campus, timeSec);

  for (const sl of campus.stopLines) {
    if (sl.kind === 'hill' || sl.kind === 'railroad') continue;
    const dot = cosH * sl.dirX + sinH * sl.dirY;
    if (dot < 0.55) continue; // Only enforce when approaching in the stop-line's direction

    const nearLine =
      geom.frontBumper.x >= sl.x - 1.2 &&
      geom.frontBumper.x <= sl.x + sl.w + 1.2 &&
      geom.frontBumper.y >= sl.y - 1.2 &&
      geom.frontBumper.y <= sl.y + sl.h + 1.2;

    if (sl.kind === 'stop-sign') {
      if (nearLine && Math.abs(state.speed) < 0.18) {
        if (!rt.stopSignStoppedIds.has(sl.id)) {
          rt.stopSignStoppedIds.add(sl.id);
          rt.recentEvent = { type: 'ok', key: 'stopLineOk', at: timeSec };
        }
      } else if (
        rt.stopSignCooldown <= 0 &&
        state.speed > 1.2 &&
        geom.center.x >= sl.x &&
        geom.center.x <= sl.x + sl.w &&
        geom.center.y >= sl.y &&
        geom.center.y <= sl.y + sl.h &&
        !rt.stopSignStoppedIds.has(sl.id)
      ) {
        rt.stopSignCooldown = 4.5;
        addDeduction(rt, 'stopSign', 20, timeSec);
      }
    } else if (sl.kind === 'signal-ew' || sl.kind === 'signal-ns') {
      const axisColor = sl.kind === 'signal-ew' ? sig.ew : sig.ns;
      if (
        rt.redLightCooldown <= 0 &&
        axisColor === 'red' &&
        state.speed > 0.8 &&
        geom.center.x >= sl.x &&
        geom.center.x <= sl.x + sl.w &&
        geom.center.y >= sl.y &&
        geom.center.y <= sl.y + sl.h
      ) {
        rt.redLightCooldown = 5.0;
        addDeduction(rt, 'redLight', 30, timeSec);
      }
    }
  }

  // Lesson-specific completion evaluation
  if (rt.lessonId === 'parking') {
    const bay = campus.parkingBay;
    const padX = spec.id === 'truck' ? 0.45 : 0.25;
    const padY = spec.id === 'truck' ? 0.65 : 0.35;
    const allInside = geom.corners.every(
      (c) =>
        c.x >= bay.x - padX &&
        c.x <= bay.x + bay.w + padX &&
        c.y >= bay.y - padY &&
        c.y <= bay.y + bay.h + padY
    );
    // Require backed-in South-facing alignment (heading ~ +pi/2 -> sin > 0.82) to prevent forward nose-in cheat
    const backedInAligned = Math.sin(state.heading) > 0.82;
    const secured = Math.abs(state.speed) < 0.1 && state.gear === 'P' && state.parkingBrake;
    if (allInside && backedInAligned && secured) {
      rt.currentCheckpointIndex = rt.checkpoints.length;
      if (rt.score >= 70) {
        rt.status = 'passed';
        result.newlyPassed = true;
      } else {
        rt.status = 'failed';
        result.newlyFailed = true;
      }
    }
  } else if (rt.lessonId !== 'free-roam' && rt.currentCheckpointIndex < rt.checkpoints.length) {
    const cp = rt.checkpoints[rt.currentCheckpointIndex];
    const dist = Math.hypot(geom.center.x - cp.x, geom.center.y - cp.y);
    if (dist <= cp.radius) {
      if (rt.lessonId === 'engine-start' && rt.currentCheckpointIndex === 0) {
        const chk = getStartupChecklistStatus(state);
        if (!chk.door || !chk.mirror) {
          addDeduction(rt, 'noSignal', 5, timeSec);
        }
      }
      if (rt.lessonId === 'hill-crossing' && rt.currentCheckpointIndex === 0 && !rt.hillStoppedOk) {
        addDeduction(rt, 'stopSign', 20, timeSec);
      }

      rt.currentCheckpointIndex += 1;
      rt.recentEvent = { type: 'ok', key: 'checkpointOk', at: timeSec };

      if (rt.currentCheckpointIndex >= rt.checkpoints.length) {
        if (rt.score >= 70) {
          rt.status = 'passed';
          result.newlyPassed = true;
        } else {
          rt.status = 'failed';
          result.newlyFailed = true;
        }
      }
    }
  }

  if (rt.lessonId !== 'free-roam' && rt.score <= 0 && rt.status === 'active') {
    rt.status = 'failed';
    result.newlyFailed = true;
  }

  result.deducted = rt.score < prevScore;
  return result;
}
