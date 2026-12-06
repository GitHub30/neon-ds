import type { LandmarkId } from '../i18n/types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  kind: 'curb' | 'wall';
}

export interface Pole {
  x: number;
  y: number;
  r: number;
  zone: 's-curve' | 'crank' | 'parking';
}

export interface StopLine {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Direction vector expected when crossing the stop line */
  dirX: number;
  dirY: number;
  kind: 'stop-sign' | 'railroad' | 'hill' | 'signal-ew' | 'signal-ns';
}

export interface Landmark {
  id: LandmarkId;
  x: number;
  y: number;
  radius: number;
  spawnX: number;
  spawnY: number;
  spawnHeading: number;
}

export interface TreeProp {
  x: number;
  y: number;
  r: number;
}

export interface CampusMap {
  width: number;
  height: number;
  roadRects: Rect[];
  sCurveCenterline: Vec2[];
  sCurveLeftEdge: Vec2[];
  sCurveRightEdge: Vec2[];
  sCurveHalfWidth: number;
  crankCenterline: Vec2[];
  crankHalfWidth: number;
  curbSegments: Segment[];
  buildings: Array<Rect & { label: string; kind: 'school' | 'shed' }>;
  poles: Pole[];
  stopLines: StopLine[];
  hillZone: {
    xStart: number;
    xCrestStart: number;
    xCrestEnd: number;
    xEnd: number;
    yMin: number;
    yMax: number;
    gradeAccel: number; // m/s^2 gravity pull on ramp
  };
  railroad: {
    xCenter: number;
    yCenter: number;
    trackXMin: number;
    trackXMax: number;
    roadHalfWidth: number;
    cycleDuration: number; // seconds
    closedDuration: number; // seconds
  };
  parkingBay: Rect & { targetHeading: number };
  parallelBay: Rect & { targetHeading: number };
  signalIntersection: {
    x: number;
    y: number;
    cycleDuration: number;
    greenDuration: number;
    yellowDuration: number;
  };
  landmarks: Landmark[];
  trees: TreeProp[];
}

function buildSCurveGeometry() {
  const halfWidth = 2.55; // 5.1m lane: challenging for cars, passable for 7.4m truck with wide swing
  const center: Vec2[] = [];

  // Straight entry from West outer road (x=21 to x=36 at y=50.5)
  for (let i = 0; i <= 6; i++) {
    center.push({ x: 21 + (15 * i) / 6, y: 50.5 });
  }

  // Arc 1: CCW (Left turn), center (36, 41), R=9.5, angle pi/2 -> -15 deg (-0.2618 rad)
  const r = 9.5;
  const c1 = { x: 36, y: 41 };
  const a1Start = Math.PI / 2;
  const a1End = (-15 * Math.PI) / 180;
  const arcSteps = 20;
  for (let i = 1; i <= arcSteps; i++) {
    const a = a1Start + ((a1End - a1Start) * i) / arcSteps;
    center.push({ x: c1.x + r * Math.cos(a), y: c1.y + r * Math.sin(a) });
  }

  // Arc 2: CW (Right turn), inflection at end of Arc 1, center C2
  const end1 = center[center.length - 1];
  const c2 = {
    x: end1.x + r * Math.cos(a1End),
    y: end1.y + r * Math.sin(a1End)
  };
  const a2Start = Math.PI + a1End; // 165 deg
  const a2End = (270 * Math.PI) / 180; // 270 deg (top of circle -> heading East)
  for (let i = 1; i <= arcSteps; i++) {
    const a = a2Start + ((a2End - a2Start) * i) / arcSteps;
    center.push({ x: c2.x + r * Math.cos(a), y: c2.y + r * Math.sin(a) });
  }

  // Exit straight to Central Street (x=87.5)
  const end2 = center[center.length - 1];
  const exitSteps = 8;
  for (let i = 1; i <= exitSteps; i++) {
    center.push({
      x: end2.x + ((87.5 - end2.x) * i) / exitSteps,
      y: end2.y
    });
  }

  // Compute left & right boundary polylines from center normals
  const leftEdge: Vec2[] = [];
  const rightEdge: Vec2[] = [];
  for (let i = 0; i < center.length; i++) {
    const prev = center[Math.max(0, i - 1)];
    const next = center[Math.min(center.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left normal in canvas coords (y down): (dy, -dx)
    const nx = dy / len;
    const ny = -dx / len;
    leftEdge.push({ x: center[i].x + nx * halfWidth, y: center[i].y + ny * halfWidth });
    rightEdge.push({ x: center[i].x - nx * halfWidth, y: center[i].y - ny * halfWidth });
  }

  const segments: Segment[] = [];
  // Skip first/last 1 segment so road join is flush without stray lips
  for (let i = 1; i < leftEdge.length - 2; i++) {
    segments.push({
      ax: leftEdge[i].x,
      ay: leftEdge[i].y,
      bx: leftEdge[i + 1].x,
      by: leftEdge[i + 1].y,
      kind: 'curb'
    });
    segments.push({
      ax: rightEdge[i].x,
      ay: rightEdge[i].y,
      bx: rightEdge[i + 1].x,
      by: rightEdge[i + 1].y,
      kind: 'curb'
    });
  }

  // Red/white marker poles at key apexes
  const poles: Pole[] = [
    { x: leftEdge[12].x, y: leftEdge[12].y, r: 0.22, zone: 's-curve' },
    { x: leftEdge[18].x, y: leftEdge[18].y, r: 0.22, zone: 's-curve' },
    { x: rightEdge[22].x, y: rightEdge[22].y, r: 0.22, zone: 's-curve' },
    { x: rightEdge[34].x, y: rightEdge[34].y, r: 0.22, zone: 's-curve' },
    { x: rightEdge[40].x, y: rightEdge[40].y, r: 0.22, zone: 's-curve' }
  ];

  return { center, leftEdge, rightEdge, halfWidth, segments, poles };
}

function buildCrankGeometry() {
  // Entry from West outer road at (21, 93) -> East to (47, 93) -> 90° Left (North) to (47, 74) -> 90° Right (East) to (87.5, 74)
  const hw = 2.8; // 5.6m lane width: tight 90° turns, passable by both Prius and 7.4m Large Truck!
  const cx = 47;
  const y1 = 93;
  const y2 = 74;

  const centerline: Vec2[] = [
    { x: 21, y: y1 },
    { x: cx, y: y1 },
    { x: cx, y: y2 },
    { x: 87.5, y: y2 }
  ];

  // Exact rectangular corridor curbs (leaving x=21 entrance and x=87.5 exit open)
  const segments: Segment[] = [
    // South curb of leg 1 (x=22 to cx+hw)
    { ax: 22, ay: y1 + hw, bx: cx + hw, by: y1 + hw, kind: 'curb' },
    // North curb of leg 1 (x=22 to cx-hw)
    { ax: 22, ay: y1 - hw, bx: cx - hw, by: y1 - hw, kind: 'curb' },
    // East outer curb of vertical leg (cx+hw from y1+hw to y2+hw)
    { ax: cx + hw, ay: y1 + hw, bx: cx + hw, by: y2 + hw, kind: 'curb' },
    // West outer curb of vertical leg (cx-hw from y1-hw to y2-hw)
    { ax: cx - hw, ay: y1 - hw, bx: cx - hw, by: y2 - hw, kind: 'curb' },
    // North curb of leg 3 (cx-hw to 86.5)
    { ax: cx - hw, ay: y2 - hw, bx: 86.5, by: y2 - hw, kind: 'curb' },
    // South curb of leg 3 (cx+hw to 86.5)
    { ax: cx + hw, ay: y2 + hw, bx: 86.5, by: y2 + hw, kind: 'curb' }
  ];

  const poles: Pole[] = [
    { x: cx - hw, y: y1 - hw, r: 0.24, zone: 'crank' }, // Inner corner 1 (left-turn apex)
    { x: cx + hw, y: y1 + hw, r: 0.24, zone: 'crank' }, // Outer corner 1
    { x: cx + hw, y: y2 + hw, r: 0.24, zone: 'crank' }, // Inner corner 2 (right-turn apex)
    { x: cx - hw, y: y2 - hw, r: 0.24, zone: 'crank' } // Outer corner 2
  ];

  return { centerline, halfWidth: hw, segments, poles };
}

export function createCampusMap(): CampusMap {
  const sCurve = buildSCurveGeometry();
  const crank = buildCrankGeometry();

  // Base rectangular road surfaces (asphalt)
  const roadRects: Rect[] = [
    // Outer perimeter loop (10m wide)
    { x: 11, y: 9, w: 158, h: 10 }, // North road
    { x: 11, y: 101, w: 158, h: 10 }, // South road
    { x: 11, y: 9, w: 10, h: 102 }, // West road
    { x: 159, y: 9, w: 10, h: 102 }, // East road
    // Central cross boulevards (9m wide)
    { x: 16, y: 55.5, w: 148, h: 9 }, // Main East-West avenue
    { x: 87.5, y: 14, w: 9, h: 92 }, // Central North-South street
    // Crank corridor asphalt rects
    { x: 21, y: 93 - crank.halfWidth, w: 47 + crank.halfWidth - 21, h: crank.halfWidth * 2 },
    { x: 47 - crank.halfWidth, y: 74 - crank.halfWidth, w: crank.halfWidth * 2, h: 93 - 74 + crank.halfWidth * 2 },
    { x: 47 - crank.halfWidth, y: 74 - crank.halfWidth, w: 87.5 - (47 - crank.halfWidth), h: crank.halfWidth * 2 },
    // Quadrant 3: Hill Start horizontal lane (y=30, height=7) + vertical Railroad connector (x=146, width=7)
    { x: 96, y: 26.5, w: 53.5, h: 7 },
    { x: 142.5, y: 26.5, w: 7, h: 30 },
    // Quadrant 4: School apron, Start Bays, Parking Bays & Vehicle Paddock
    { x: 96, y: 64.5, w: 64, h: 19 }, // Open paved apron (Start Bays + Parking + Paddock entry)
    { x: 132, y: 74, w: 28, h: 27 } // Vehicle Paddock lot
  ];

  // Outer perimeter fence / wall segments + parking bay curbs
  const outerCurbs: Segment[] = [
    // Outer world safety boundary (just outside perimeter road)
    { ax: 8, ay: 6, bx: 172, by: 6, kind: 'wall' },
    { ax: 172, ay: 6, bx: 172, by: 114, kind: 'wall' },
    { ax: 172, ay: 114, bx: 8, by: 114, kind: 'wall' },
    { ax: 8, ay: 114, bx: 8, by: 6, kind: 'wall' },
    // Direction change reverse bay walls (left, back, right of bay x:103..108.4, y:65..73.5)
    // Open at south (y=73.5) so you reverse north into it!
    { ax: 103, ay: 65.2, bx: 103, by: 73.5, kind: 'curb' },
    { ax: 103, ay: 65.2, bx: 108.4, by: 65.2, kind: 'curb' },
    { ax: 108.4, ay: 65.2, bx: 108.4, by: 73.5, kind: 'curb' },
    // Hill start bridge guardrails (north and south edges of ramp x:101..137)
    { ax: 101, ay: 26.5, bx: 137, by: 26.5, kind: 'curb' },
    { ax: 101, ay: 33.5, bx: 137, by: 33.5, kind: 'curb' }
  ];

  const buildings: Array<Rect & { label: string; kind: 'school' | 'shed' }> = [
    { x: 100, y: 86, w: 28, h: 12, label: 'NEON DS', kind: 'school' }
  ];

  const poles: Pole[] = [
    ...sCurve.poles,
    ...crank.poles,
    { x: 103, y: 73.5, r: 0.22, zone: 'parking' },
    { x: 108.4, y: 73.5, r: 0.22, zone: 'parking' }
  ];

  const stopLines: StopLine[] = [
    // Hill Start mid-slope stop line (heading East)
    { id: 'hill-stop', x: 111.5, y: 27, w: 2.2, h: 6, dirX: 1, dirY: 0, kind: 'hill' },
    // Railroad crossing north stop line (heading South)
    { id: 'railroad-stop', x: 143, y: 39.5, w: 6, h: 2.2, dirX: 0, dirY: 1, kind: 'railroad' },
    // Stop Sign intersection on Main Ave approaching West road
    { id: 'stop-west', x: 22.5, y: 56, w: 2.2, h: 4.5, dirX: -1, dirY: 0, kind: 'stop-sign' },
    // Stop Sign on Central Street approaching South road
    { id: 'stop-south', x: 88, y: 98.5, w: 4.5, h: 2.2, dirX: 0, dirY: 1, kind: 'stop-sign' },
    // Traffic light stop lines at (92, 60)
    { id: 'sig-west', x: 85.2, y: 60.2, w: 2.0, h: 4.0, dirX: 1, dirY: 0, kind: 'signal-ew' },
    { id: 'sig-east', x: 96.8, y: 55.8, w: 2.0, h: 4.0, dirX: -1, dirY: 0, kind: 'signal-ew' },
    { id: 'sig-north', x: 87.8, y: 53.2, w: 4.0, h: 2.0, dirX: 0, dirY: 1, kind: 'signal-ns' },
    { id: 'sig-south', x: 92.2, y: 64.8, w: 4.0, h: 2.0, dirX: 0, dirY: -1, kind: 'signal-ns' }
  ];

  const landmarks: Landmark[] = [
    {
      id: 'school',
      x: 114,
      y: 86,
      radius: 9,
      spawnX: 114,
      spawnY: 80.5,
      spawnHeading: Math.PI
    },
    {
      id: 'start-bays',
      x: 118,
      y: 78.5,
      radius: 8,
      spawnX: 118,
      spawnY: 79,
      spawnHeading: Math.PI
    },
    {
      id: 's-curve',
      x: 45,
      y: 38,
      radius: 13,
      spawnX: 25,
      spawnY: 50.5,
      spawnHeading: 0
    },
    {
      id: 'crank',
      x: 47,
      y: 83,
      radius: 12,
      spawnX: 26,
      spawnY: 93,
      spawnHeading: 0
    },
    {
      id: 'hill',
      x: 118,
      y: 30,
      radius: 10,
      spawnX: 98,
      spawnY: 30,
      spawnHeading: 0
    },
    {
      id: 'railroad',
      x: 146,
      y: 44,
      radius: 9,
      spawnX: 146,
      spawnY: 34,
      spawnHeading: Math.PI / 2
    },
    {
      id: 'parking-bay',
      x: 105.7,
      y: 69.5,
      radius: 7,
      spawnX: 115,
      spawnY: 77.5,
      spawnHeading: Math.PI
    },
    {
      id: 'parallel-bay',
      x: 126,
      y: 68,
      radius: 7,
      spawnX: 136,
      spawnY: 62.2,
      spawnHeading: Math.PI
    },
    {
      id: 'signal-cross',
      x: 92,
      y: 60,
      radius: 9,
      spawnX: 76,
      spawnY: 62.2,
      spawnHeading: 0
    },
    {
      id: 'stop-cross',
      x: 22,
      y: 60,
      radius: 8,
      spawnX: 36,
      spawnY: 57.8,
      spawnHeading: Math.PI
    },
    {
      id: 'paddock',
      x: 144,
      y: 86,
      radius: 12,
      spawnX: 134,
      spawnY: 88,
      spawnHeading: 0
    }
  ];

  // Decorative manicured campus trees placed safely on grass islands
  const trees: TreeProp[] = [
    { x: 5, y: 12, r: 2.6 },
    { x: 5, y: 34, r: 2.3 },
    { x: 5, y: 60, r: 2.8 },
    { x: 5, y: 88, r: 2.4 },
    { x: 5, y: 108, r: 2.5 },
    { x: 175, y: 16, r: 2.6 },
    { x: 175, y: 48, r: 2.5 },
    { x: 175, y: 82, r: 2.7 },
    { x: 175, y: 108, r: 2.3 },
    { x: 35, y: 4.5, r: 2.2 },
    { x: 72, y: 4.5, r: 2.4 },
    { x: 120, y: 4.5, r: 2.5 },
    { x: 152, y: 4.5, r: 2.2 },
    { x: 26, y: 24, r: 2.2 },
    { x: 75, y: 46, r: 2.6 },
    { x: 66, y: 48, r: 2.1 },
    { x: 31, y: 74, r: 2.5 },
    { x: 72, y: 92, r: 2.5 },
    { x: 106, y: 45, r: 2.4 },
    { x: 124, y: 45, r: 2.6 },
    { x: 100, y: 22, r: 1.9 },
    { x: 155, y: 22, r: 2.0 },
    { x: 35, y: 115.5, r: 2.2 },
    { x: 92, y: 115.5, r: 2.4 },
    { x: 145, y: 115.5, r: 2.3 }
  ];

  return {
    width: 180,
    height: 120,
    roadRects,
    sCurveCenterline: sCurve.center,
    sCurveLeftEdge: sCurve.leftEdge,
    sCurveRightEdge: sCurve.rightEdge,
    sCurveHalfWidth: sCurve.halfWidth,
    crankCenterline: crank.centerline,
    crankHalfWidth: crank.halfWidth,
    curbSegments: [...outerCurbs, ...sCurve.segments, ...crank.segments],
    buildings,
    poles,
    stopLines,
    hillZone: {
      xStart: 102,
      xCrestStart: 116,
      xCrestEnd: 123,
      xEnd: 136,
      yMin: 26.5,
      yMax: 33.5,
      gradeAccel: 1.55 // Noticeable gravity rollback if brake released without throttle!
    },
    railroad: {
      xCenter: 146,
      yCenter: 44,
      trackXMin: 135,
      trackXMax: 156,
      roadHalfWidth: 3.5,
      cycleDuration: 18,
      closedDuration: 5.5
    },
    parkingBay: { x: 103.3, y: 65.5, w: 4.8, h: 8.0, targetHeading: Math.PI / 2 },
    parallelBay: { x: 120, y: 64.7, w: 11.5, h: 3.8, targetHeading: Math.PI },
    signalIntersection: {
      x: 92,
      y: 60,
      cycleDuration: 18,
      greenDuration: 7,
      yellowDuration: 2
    },
    landmarks,
    trees
  };
}

export type SignalColor = 'green' | 'yellow' | 'red';

export function getTrafficSignalState(
  campus: CampusMap,
  timeSec: number
): { ew: SignalColor; ns: SignalColor } {
  const { cycleDuration, greenDuration, yellowDuration } = campus.signalIntersection;
  const half = cycleDuration / 2;
  const t = ((timeSec % cycleDuration) + cycleDuration) % cycleDuration;

  if (t < greenDuration) return { ew: 'green', ns: 'red' };
  if (t < greenDuration + yellowDuration) return { ew: 'yellow', ns: 'red' };
  if (t < half + greenDuration) return { ew: 'red', ns: 'green' };
  return { ew: 'red', ns: 'yellow' };
}

export function getRailroadGateState(
  campus: CampusMap,
  timeSec: number
): { isClosed: boolean; isWarning: boolean; gateRatio: number } {
  const { cycleDuration, closedDuration } = campus.railroad;
  const t = ((timeSec % cycleDuration) + cycleDuration) % cycleDuration;
  // 0..1.5s closing, 1.5..closedDuration closed, closedDuration..closedDuration+1.2 opening, rest open
  if (t < 1.5) {
    return { isClosed: true, isWarning: true, gateRatio: t / 1.5 };
  }
  if (t < closedDuration) {
    return { isClosed: true, isWarning: true, gateRatio: 1 };
  }
  if (t < closedDuration + 1.2) {
    const p = 1 - (t - closedDuration) / 1.2;
    return { isClosed: p > 0.25, isWarning: p > 0.1, gateRatio: p };
  }
  return { isClosed: false, isWarning: false, gateRatio: 0 };
}
