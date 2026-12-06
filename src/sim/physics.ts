import type { CampusMap, Rect, Segment, Vec2 } from './campus';
import { getRailroadGateState } from './campus';
import type { VehicleSpec } from './vehicles';

export type Gear = 'P' | 'R' | 'N' | 'D';

export interface VehicleState {
  /** World position of the REAR AXLE CENTER (meters) for accurate Ackermann kinematics */
  x: number;
  y: number;
  /** Heading in radians (0 = East, pi/2 = South, -pi/2 = North) */
  heading: number;
  /** Signed longitudinal speed along heading (m/s). Negative = moving backward */
  speed: number;
  /** Current front-wheel steering angle (radians, positive = right turn in y-down coords) */
  steerAngle: number;
  gear: Gear;
  engineOn: boolean;
  parkingBrake: boolean;
  doorLocked: boolean;
  mirrorsAdjusted: boolean;
  seatbeltOn: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  hazard: boolean;
  headlights: boolean;
  /** Current pedal inputs (0..1) */
  throttle: number;
  brake: number;
  /** Tracked wheel trail for visual feedback */
  rearTrail: Vec2[];
  /** Collision / curb hit cooldown */
  hitCooldown: number;
  /** Recent collision feedback */
  lastCollision: 'none' | 'curb' | 'pole' | 'wall' | 'building' | 'gate';
}

export interface WalkerState {
  active: boolean;
  x: number;
  y: number;
  heading: number;
  walkPhase: number;
}

export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steerTarget: number; // -1..1 (negative = left, positive = right)
  walkForward: number; // -1..1
  walkRight: number; // -1..1
}

export interface StepEvents {
  hitCurb: boolean;
  hitObstacle: boolean;
  hillRollbackDist: number;
  triedMoveEngineOff: boolean;
  triedMoveParkingBrake: boolean;
  triedMoveGearP: boolean;
}

export function createInitialVehicleState(
  x: number,
  y: number,
  heading: number,
  quickStart: boolean
): VehicleState {
  return {
    x,
    y,
    heading,
    speed: 0,
    steerAngle: 0,
    gear: quickStart ? 'D' : 'P',
    engineOn: quickStart,
    parkingBrake: !quickStart,
    doorLocked: quickStart,
    mirrorsAdjusted: quickStart,
    seatbeltOn: quickStart,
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
}

/**
 * Computes the 4 body corners, 4 wheel contact centers, body center, front axle, and front bumper midpoint
 * of a vehicle whose (x, y) is the REAR AXLE CENTER.
 */
export function getVehicleGeometry(state: VehicleState, spec: VehicleSpec) {
  const cos = Math.cos(state.heading);
  const sin = Math.sin(state.heading);
  // Right unit vector in y-down coordinates: (-sin, cos)
  const rx = -sin;
  const ry = cos;
  const hw = spec.width / 2;
  const frontX = spec.wheelbase + spec.frontOverhang;
  const rearX = -spec.rearOverhang;

  const toWorld = (localFwd: number, localRight: number): Vec2 => ({
    x: state.x + cos * localFwd + rx * localRight,
    y: state.y + sin * localFwd + ry * localRight
  });

  const corners: [Vec2, Vec2, Vec2, Vec2] = [
    toWorld(frontX, -hw), // Front-Left
    toWorld(frontX, hw), // Front-Right
    toWorld(rearX, hw), // Rear-Right
    toWorld(rearX, -hw) // Rear-Left
  ];

  const wheelInset = hw - 0.14;
  const wheels: [Vec2, Vec2, Vec2, Vec2] = [
    toWorld(spec.wheelbase, -wheelInset), // Front-Left wheel
    toWorld(spec.wheelbase, wheelInset), // Front-Right wheel
    toWorld(0, wheelInset), // Rear-Right wheel
    toWorld(0, -wheelInset) // Rear-Left wheel
  ];

  const center = toWorld((frontX + rearX) / 2, 0);
  const frontAxle = toWorld(spec.wheelbase, 0);
  const frontBumper = toWorld(frontX, 0);

  return { corners, wheels, center, frontAxle, frontBumper };
}

/** Distance from point P to line segment AB */
export function distPointToSegment(px: number, py: number, s: Segment): number {
  const vx = s.bx - s.ax;
  const vy = s.by - s.ay;
  const wx = px - s.ax;
  const wy = py - s.ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - s.ax, py - s.ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - s.bx, py - s.by);
  const t = c1 / c2;
  const projX = s.ax + t * vx;
  const projY = s.ay + t * vy;
  return Math.hypot(px - projX, py - projY);
}

/** Segment-segment intersection test */
function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const cross = (p: Vec2, q: Vec2, r: Vec2) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function pointInRect(p: Vec2, r: Rect, pad = 0): boolean {
  return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

export function isPointInBuilding(x: number, y: number, campus: CampusMap, pad = 0.55): boolean {
  for (const b of campus.buildings) {
    if (pointInRect({ x, y }, b, pad)) return true;
  }
  return false;
}

/** Find a safe collision-free walkaround exit point around the vehicle (never traps player inside buildings). */
export function findSafeWalkExit(state: VehicleState, spec: VehicleSpec, campus: CampusMap): Vec2 {
  const geom = getVehicleGeometry(state, spec);
  const cos = Math.cos(state.heading);
  const sin = Math.sin(state.heading);
  const sideDist = spec.width * 0.5 + 1.05;
  const endDist = spec.length * 0.5 + 1.1;

  const candidates: Vec2[] = [
    // Driver side (right in y-down for Japanese RHD)
    { x: geom.center.x - sin * sideDist, y: geom.center.y + cos * sideDist },
    // Passenger side (left)
    { x: geom.center.x + sin * sideDist, y: geom.center.y - cos * sideDist },
    // Behind rear bumper
    { x: geom.center.x - cos * endDist, y: geom.center.y - sin * endDist },
    // Ahead of front bumper
    { x: geom.center.x + cos * endDist, y: geom.center.y + sin * endDist }
  ];

  for (const c of candidates) {
    const cx = Math.max(9.5, Math.min(campus.width - 9.5, c.x));
    const cy = Math.max(7.5, Math.min(campus.height - 7.5, c.y));
    if (!isPointInBuilding(cx, cy, campus, 0.65)) {
      return { x: cx, y: cy };
    }
  }
  return { x: Math.max(10, Math.min(campus.width - 10, geom.center.x)), y: Math.max(8, Math.min(campus.height - 8, geom.center.y)) };
}

/** Check vehicle collision against curbs, poles, buildings (corners & edges), and closed railroad gate */
export function detectVehicleCollision(
  state: VehicleState,
  spec: VehicleSpec,
  campus: CampusMap,
  timeSec: number,
  ignoreGate = false
): 'none' | 'curb' | 'pole' | 'wall' | 'building' | 'gate' {
  const { corners, wheels, center } = getVehicleGeometry(state, spec);

  // 1. Buildings (corners, center, AND polygon edge-edge intersection so long truck sides can't clip corners)
  for (const b of campus.buildings) {
    if (pointInRect(center, b, 0.4)) return 'building';
    for (const c of corners) {
      if (pointInRect(c, b, 0.05)) return 'building';
    }
    const bEdges: Array<[Vec2, Vec2]> = [
      [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }],
      [{ x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }],
      [{ x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }],
      [{ x: b.x, y: b.y + b.h }, { x: b.x, y: b.y }]
    ];
    for (let i = 0; i < 4; i++) {
      for (const [ba, bb] of bEdges) {
        if (segmentsIntersect(corners[i], corners[(i + 1) % 4], ba, bb)) return 'building';
      }
    }
  }

  // 2. Closed railroad gate barrier (horizontal bar across x: 142.5..149.5 at y = 41.4)
  if (!ignoreGate) {
    const rail = getRailroadGateState(campus, timeSec);
    if (rail.isClosed && rail.gateRatio > 0.5) {
      const gateA = { x: campus.railroad.xCenter - campus.railroad.roadHalfWidth, y: 41.4 };
      const gateB = { x: campus.railroad.xCenter + campus.railroad.roadHalfWidth, y: 41.4 };
      for (let i = 0; i < 4; i++) {
        if (segmentsIntersect(corners[i], corners[(i + 1) % 4], gateA, gateB)) {
          return 'gate';
        }
      }
    }
  }

  // 3. Corner poles (check distance to body polygon edges & corners)
  for (const pole of campus.poles) {
    if (Math.hypot(pole.x - center.x, pole.y - center.y) > spec.length) continue;
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const d = distPointToSegment(pole.x, pole.y, { ax: a.x, ay: a.y, bx: b.x, by: b.y, kind: 'curb' });
      if (d < pole.r + 0.06) return 'pole';
    }
  }

  // 4. Curbs and walls
  const maxBodyR = spec.length * 0.72 + 2;
  for (const seg of campus.curbSegments) {
    const midX = (seg.ax + seg.bx) * 0.5;
    const midY = (seg.ay + seg.by) * 0.5;
    const halfSegLen = Math.hypot(seg.bx - seg.ax, seg.by - seg.ay) * 0.5;
    if (Math.hypot(center.x - midX, center.y - midY) > halfSegLen + maxBodyR) continue;

    if (seg.kind === 'wall') {
      const sa = { x: seg.ax, y: seg.ay };
      const sb = { x: seg.bx, y: seg.by };
      for (let i = 0; i < 4; i++) {
        if (segmentsIntersect(corners[i], corners[(i + 1) % 4], sa, sb)) {
          return 'wall';
        }
      }
    } else {
      for (const w of wheels) {
        if (distPointToSegment(w.x, w.y, seg) < 0.2) {
          return 'curb';
        }
      }
      const sa = { x: seg.ax, y: seg.ay };
      const sb = { x: seg.bx, y: seg.by };
      for (let i = 0; i < 4; i++) {
        if (segmentsIntersect(corners[i], corners[(i + 1) % 4], sa, sb)) {
          return 'curb';
        }
      }
    }
  }

  return 'none';
}

/** Computes longitudinal grade acceleration (m/s^2) on the Hill Start ramp */
export function getHillSlopeAccel(state: VehicleState, campus: CampusMap): number {
  const hz = campus.hillZone;
  if (state.y < hz.yMin || state.y > hz.yMax) return 0;
  const eastCos = Math.cos(state.heading);
  if (state.x >= hz.xStart && state.x < hz.xCrestStart) {
    return -eastCos * hz.gradeAccel;
  }
  if (state.x > hz.xCrestEnd && state.x <= hz.xEnd) {
    return eastCos * hz.gradeAccel;
  }
  return 0;
}

/**
 * Predicts front-outer and rear-inner wheel arcs for the Wheel-Path Guide (内輪差ガイド)
 */
export function predictWheelPaths(
  state: VehicleState,
  spec: VehicleSpec,
  steps = 18,
  stepDist = 0.55
): { frontOuter: Vec2[]; rearInner: Vec2[]; rearOuter: Vec2[] } {
  const frontOuter: Vec2[] = [];
  const rearInner: Vec2[] = [];
  const rearOuter: Vec2[] = [];

  const dir = state.gear === 'R' ? -1 : 1;
  let simX = state.x;
  let simY = state.y;
  let simH = state.heading;
  const steer = state.steerAngle;
  const turningRight = steer >= 0;

  for (let i = 0; i <= steps; i++) {
    const geom = getVehicleGeometry({ ...state, x: simX, y: simY, heading: simH }, spec);
    if (turningRight) {
      frontOuter.push(geom.wheels[0]);
      rearInner.push(geom.wheels[2]);
      rearOuter.push(geom.wheels[3]);
    } else {
      frontOuter.push(geom.wheels[1]);
      rearInner.push(geom.wheels[3]);
      rearOuter.push(geom.wheels[2]);
    }

    const ds = dir * stepDist;
    const dHeading = (ds / spec.wheelbase) * Math.tan(steer);
    simX += ds * Math.cos(simH + dHeading * 0.5);
    simY += ds * Math.sin(simH + dHeading * 0.5);
    simH += dHeading;
  }

  return { frontOuter, rearInner, rearOuter };
}

/**
 * Advances vehicle physics by dt seconds using substepped Ackermann bicycle kinematics.
 */
export function stepVehiclePhysics(
  state: VehicleState,
  spec: VehicleSpec,
  campus: CampusMap,
  input: ControlInput,
  dt: number,
  timeSec: number
): StepEvents {
  const events: StepEvents = {
    hitCurb: false,
    hitObstacle: false,
    hillRollbackDist: 0,
    triedMoveEngineOff: false,
    triedMoveParkingBrake: false,
    triedMoveGearP: false
  };

  state.throttle = Math.max(0, Math.min(1, input.throttle));
  state.brake = Math.max(0, Math.min(1, input.brake));
  if (state.hitCooldown > 0) state.hitCooldown = Math.max(0, state.hitCooldown - dt);

  // Smooth steering wheel response (slightly heavier for Large Truck)
  const targetSteer = Math.max(-1, Math.min(1, input.steerTarget)) * spec.maxSteerRad;
  const steerSpeed = spec.id === 'truck' ? 2.6 : 3.6;
  const diff = targetSteer - state.steerAngle;
  const maxStep = steerSpeed * dt;
  if (Math.abs(diff) <= maxStep) {
    state.steerAngle = targetSteer;
  } else {
    state.steerAngle += Math.sign(diff) * maxStep;
  }

  if (state.throttle > 0.15) {
    if (!state.engineOn) {
      events.triedMoveEngineOff = true;
    } else if (state.gear === 'P') {
      events.triedMoveGearP = true;
    } else if (state.parkingBrake) {
      events.triedMoveParkingBrake = true;
    }
  }

  let accel = 0;
  const slopeAccel = getHillSlopeAccel(state, campus);

  const canDrive = state.engineOn && !state.parkingBrake && (state.gear === 'D' || state.gear === 'R');
  if (state.gear === 'P' || state.parkingBrake) {
    const holdDecel = 12.0;
    if (Math.abs(state.speed) <= holdDecel * dt) {
      state.speed = 0;
    } else {
      state.speed -= Math.sign(state.speed) * holdDecel * dt;
    }
  } else {
    accel += slopeAccel;

    if (canDrive) {
      if (state.gear === 'D') {
        if (state.throttle > 0.02) {
          accel += state.throttle * spec.accelRate;
        } else if (state.brake < 0.05 && state.speed < spec.creepSpeed) {
          accel += 1.05;
        }
      } else if (state.gear === 'R') {
        if (state.throttle > 0.02) {
          accel -= state.throttle * (spec.accelRate * 0.72);
        } else if (state.brake < 0.05 && state.speed > -spec.creepSpeed * 0.85) {
          accel -= 0.9;
        }
      }
    }

    const drag = -state.speed * 0.42;
    accel += drag;

    if (state.brake > 0.02) {
      const brakeForce = state.brake * spec.brakeDecel;
      if (Math.abs(state.speed) <= brakeForce * dt + 0.08) {
        state.speed = 0;
        accel = 0;
      } else {
        accel -= Math.sign(state.speed) * brakeForce;
      }
    }

    state.speed += accel * dt;

    if (state.gear === 'D') {
      state.speed = Math.min(spec.maxSpeedFwd, Math.max(-2.5, state.speed));
    } else if (state.gear === 'R') {
      state.speed = Math.max(-spec.maxSpeedRev, Math.min(2.0, state.speed));
    } else {
      // Neutral coasts smoothly without an abrupt speed cliff
      state.speed = Math.max(-spec.maxSpeedRev, Math.min(spec.maxSpeedFwd, state.speed));
    }

    if (
      Math.abs(state.speed) < 0.025 &&
      Math.abs(slopeAccel) < 0.1 &&
      state.throttle < 0.02 &&
      (!canDrive || state.brake > 0.05)
    ) {
      state.speed = 0;
    }
  }

  if (slopeAccel < -0.5 && state.gear === 'D' && state.speed < -0.15) {
    events.hillRollbackDist = Math.abs(state.speed) * dt;
  }

  // True substepped Ackermann integration (max ~0.22m per substep prevents tunneling at high speed)
  const totalDs = state.speed * dt;
  if (Math.abs(totalDs) > 1e-5) {
    // Allow escaping if the railroad gate closed directly onto the vehicle while already straddling it
    const alreadyOnGate = detectVehicleCollision(state, spec, campus, timeSec, false) === 'gate';
    const substeps = Math.max(1, Math.min(6, Math.ceil(Math.abs(totalDs) / 0.22)));
    const subDs = totalDs / substeps;

    let hit: 'none' | 'curb' | 'pole' | 'wall' | 'building' | 'gate' = 'none';
    for (let s = 0; s < substeps; s++) {
      const prevX = state.x;
      const prevY = state.y;
      const prevH = state.heading;

      const dHeading = (subDs / spec.wheelbase) * Math.tan(state.steerAngle);
      state.x += subDs * Math.cos(state.heading + dHeading * 0.5);
      state.y += subDs * Math.sin(state.heading + dHeading * 0.5);
      state.heading += dHeading;

      while (state.heading > Math.PI) state.heading -= Math.PI * 2;
      while (state.heading < -Math.PI) state.heading += Math.PI * 2;

      hit = detectVehicleCollision(state, spec, campus, timeSec, alreadyOnGate);
      if (hit !== 'none') {
        state.x = prevX;
        state.y = prevY;
        state.heading = prevH;
        state.speed = -state.speed * 0.15;
        if (Math.abs(state.speed) < 0.2) state.speed = 0;
        break;
      }
    }

    state.lastCollision = hit;
    if (hit !== 'none') {
      if (state.hitCooldown <= 0) {
        state.hitCooldown = 1.6;
        if (hit === 'curb') {
          events.hitCurb = true;
        } else {
          events.hitObstacle = true;
        }
      }
    }

    const lastPt = state.rearTrail[state.rearTrail.length - 1];
    if (!lastPt || Math.hypot(state.x - lastPt.x, state.y - lastPt.y) > 0.35) {
      state.rearTrail.push({ x: state.x, y: state.y });
      if (state.rearTrail.length > 90) state.rearTrail.shift();
    }
  }

  return events;
}

/** Walkaround pedestrian movement with axis-independent wall sliding */
export function stepWalkerPhysics(
  walker: WalkerState,
  campus: CampusMap,
  input: ControlInput,
  dt: number
): void {
  if (!walker.active) return;

  const walkSpeed = 5.4;
  let vx = input.walkRight;
  let vy = -input.walkForward;
  const mag = Math.hypot(vx, vy);
  if (mag > 0.05) {
    vx = (vx / Math.max(1, mag)) * walkSpeed;
    vy = (vy / Math.max(1, mag)) * walkSpeed;
    walker.heading = Math.atan2(vy, vx);
    walker.walkPhase += dt * 10;

    // Resolve X and Y axes independently so walking along a building facade slides cleanly
    const nextX = Math.max(9, Math.min(campus.width - 9, walker.x + vx * dt));
    if (!isPointInBuilding(nextX, walker.y, campus, 0.55)) {
      walker.x = nextX;
    }
    const nextY = Math.max(7, Math.min(campus.height - 7, walker.y + vy * dt));
    if (!isPointInBuilding(walker.x, nextY, campus, 0.55)) {
      walker.y = nextY;
    }
  }
}
