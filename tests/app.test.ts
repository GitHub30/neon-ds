import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { ensureLangLoaded, FLAG_SVGS, LANG_ORDER } from '../src/i18n';
import { createCampusMap, getRailroadGateState, getTrafficSignalState } from '../src/sim/campus';
import { VEHICLES, VEHICLE_ORDER } from '../src/sim/vehicles';
import {
  createInitialVehicleState,
  detectVehicleCollision,
  findSafeWalkExit,
  getHillSlopeAccel,
  isPointInBuilding,
  predictWheelPaths,
  stepVehiclePhysics,
  stepWalkerPhysics
} from '../src/sim/physics';
import {
  createLessonRuntime,
  getLessonSpawn,
  getStartupChecklistStatus,
  LESSON_ORDER,
  triggerSafetyLookLR,
  updateLessonProgress
} from '../src/sim/lessons';
import { GOOGLE_OAUTH_CLIENT_ID, loadStoredUser, parseGoogleIdToken } from '../src/auth/googleOneTap';
import { loadProgress } from '../src/ui/storage';
import { escapeHtml, renderSimulatorHtml } from '../src/ui/templates';

const ROOT = resolve(__dirname, '..');

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object') return [prefix];
  if (Array.isArray(obj)) {
    return obj.flatMap((v, idx) => collectKeys(v, `${prefix}[${idx}]`));
  }
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    collectKeys(v, prefix ? `${prefix}.${k}` : k)
  );
}

function makeFakeJwt(payload: Record<string, unknown>, sig = 'sig'): string {
  const b64url = (str: string) =>
    Buffer.from(str, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify(payload))}.${sig}`;
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    }
  };
}

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

describe('i18n & Multilingual Flag Coverage', () => {
  it('supports all 5 required languages with identical schema keys, crisp SVG flags, and zero duplicate SVG IDs', async () => {
    expect(LANG_ORDER).toEqual(['ja', 'en', 'zh', 'ko', 'vi']);
    const jaDict = await ensureLangLoaded('ja');
    const baseKeys = collectKeys(jaDict).sort();
    for (const lang of LANG_ORDER) {
      const dict = await ensureLangLoaded(lang);
      const keys = collectKeys(dict).sort();
      expect(keys).toEqual(baseKeys);
      expect(FLAG_SVGS[lang]).toContain('<svg');
      expect(FLAG_SVGS[lang]).not.toMatch(/\bid=/);
      expect(dict.meta.title.length).toBeGreaterThan(10);
      expect(dict.meta.description.length).toBeGreaterThan(20);
    }
  });
});

describe('Campus Map & Vehicle Physics', () => {
  const campus = createCampusMap();

  it('spawns every lesson and every vehicle without initial collision', () => {
    for (const lid of LESSON_ORDER) {
      const sp = getLessonSpawn(lid);
      for (const vid of VEHICLE_ORDER) {
        const v = createInitialVehicleState(sp.x, sp.y, sp.heading, true);
        const hit = detectVehicleCollision(v, VEHICLES[vid], campus, 10);
        expect(hit, `Lesson ${lid} spawn collided with vehicle ${vid}`).toBe('none');
      }
    }
  });

  it('parks all 5 paddock vehicles without colliding with buildings or curbs', () => {
    for (const vid of VEHICLE_ORDER) {
      const spec = VEHICLES[vid];
      const v = createInitialVehicleState(spec.paddockSpot.x, spec.paddockSpot.y, spec.paddockSpot.heading, false);
      expect(detectVehicleCollision(v, spec, campus, 10)).toBe('none');
    }
  });

  it('enforces engine-off, P-gear, and parking-brake interlocks before driving', () => {
    const v = createInitialVehicleState(118, 78.5, Math.PI, false);
    const spec = VEHICLES.prius;

    const e1 = stepVehiclePhysics(
      v,
      spec,
      campus,
      { throttle: 1, brake: 0, steerTarget: 0, walkForward: 0, walkRight: 0 },
      0.05,
      10
    );
    expect(e1.triedMoveEngineOff).toBe(true);
    expect(v.speed).toBe(0);

    v.engineOn = true;
    const e2 = stepVehiclePhysics(
      v,
      spec,
      campus,
      { throttle: 1, brake: 0, steerTarget: 0, walkForward: 0, walkRight: 0 },
      0.05,
      10
    );
    expect(e2.triedMoveGearP).toBe(true);
    expect(v.speed).toBe(0);

    v.gear = 'D';
    const e3 = stepVehiclePhysics(
      v,
      spec,
      campus,
      { throttle: 1, brake: 0, steerTarget: 0, walkForward: 0, walkRight: 0 },
      0.05,
      10
    );
    expect(e3.triedMoveParkingBrake).toBe(true);
    expect(v.speed).toBe(0);

    v.parkingBrake = false;
    for (let i = 0; i < 20; i++) {
      stepVehiclePhysics(
        v,
        spec,
        campus,
        { throttle: 1, brake: 0, steerTarget: 0, walkForward: 0, walkRight: 0 },
        0.05,
        10
      );
    }
    expect(v.speed).toBeGreaterThan(1.5);
  });

  it('models larger inner-wheel off-tracking on the Large Truck than Kei Car', () => {
    const truck = createInitialVehicleState(50, 60, 0, true);
    const kei = createInitialVehicleState(50, 60, 0, true);
    truck.steerAngle = 0.45;
    kei.steerAngle = 0.45;

    const tp = predictWheelPaths(truck, VEHICLES.truck, 12, 0.5);
    const kp = predictWheelPaths(kei, VEHICLES.kei, 12, 0.5);

    const truckSpan = Math.hypot(
      tp.frontOuter[12].x - tp.rearInner[12].x,
      tp.frontOuter[12].y - tp.rearInner[12].y
    );
    const keiSpan = Math.hypot(
      kp.frontOuter[12].x - kp.rearInner[12].x,
      kp.frontOuter[12].y - kp.rearInner[12].y
    );
    expect(truckSpan).toBeGreaterThan(keiSpan * 1.5);
  });

  it('applies downhill gravity rollback on the Hill Start incline', () => {
    const v = createInitialVehicleState(110, 30, 0, true);
    const slope = getHillSlopeAccel(v, campus);
    expect(slope).toBeLessThan(-1.0);
  });

  it('computes smooth continuous 3D Hill Start elevation and pitch matching physics hillZone', async () => {
    const { getCampusHeight, getCampusSlopePitch, HILL_MAX_HEIGHT } = await import('../src/sim/three/world3d');
    expect(getCampusHeight(95, 30, campus)).toBe(0);
    expect(getCampusHeight(119.5, 30, campus)).toBeCloseTo(HILL_MAX_HEIGHT, 3);
    expect(getCampusHeight(140, 30, campus)).toBe(0);
    expect(getCampusHeight(119.5, 60, campus)).toBe(0); // off-ramp stays flat
    expect(getCampusSlopePitch(108, 30, 0, 2.75, campus)).toBeGreaterThan(0.08); // climbing East = nose up
    expect(getCampusSlopePitch(128, 30, 0, 2.75, campus)).toBeLessThan(-0.08); // descending East = nose down
  });

  it('detects curb drop-off inside the S-Curve when steering sharply into the wall', () => {
    const v = createInitialVehicleState(30, 50.5, 0, true);
    let hitCurb = false;
    for (let i = 0; i < 120; i++) {
      const ev = stepVehiclePhysics(
        v,
        VEHICLES.prius,
        campus,
        { throttle: 0.7, brake: 0, steerTarget: 1, walkForward: 0, walkRight: 0 },
        0.03,
        10
      );
      if (ev.hitCurb) {
        hitCurb = true;
        break;
      }
    }
    expect(hitCurb).toBe(true);
  });

  it('allows escaping a railroad gate that closes while straddling it', () => {
    // At timeSec=3, railroad gate is closed across y=41.4. Position Prius straddling y=41.4 heading South.
    const v = createInitialVehicleState(146, 39.8, Math.PI / 2, true);
    const startY = v.y;
    for (let i = 0; i < 40; i++) {
      stepVehiclePhysics(
        v,
        VEHICLES.prius,
        campus,
        { throttle: 0.8, brake: 0, steerTarget: 0, walkForward: 0, walkRight: 0 },
        0.04,
        3
      );
    }
    expect(v.y).toBeGreaterThan(startY + 2.0);
  });

  it('blocks walkaround avatar from walking through the school building and finds safe walk exit outside buildings', () => {
    const walker = { active: true, x: 114, y: 85.2, heading: Math.PI / 2, walkPhase: 0 };
    for (let i = 0; i < 30; i++) {
      stepWalkerPhysics(
        walker,
        campus,
        { throttle: 0, brake: 0, steerTarget: 0, walkForward: -1, walkRight: 0 },
        0.05
      );
    }
    expect(walker.y).toBeLessThan(86);

    // Park facing East right above school building north wall (y=86): driver side (+y) is inside building!
    const parkedNearSchool = createInitialVehicleState(114, 84.3, 0, false);
    const exitPos = findSafeWalkExit(parkedNearSchool, VEHICLES.prius, campus);
    expect(isPointInBuilding(exitPos.x, exitPos.y, campus, 0.5)).toBe(false);
  });

  it('cycles traffic signals and railroad gates cleanly over time', () => {
    const s0 = getTrafficSignalState(campus, 1);
    const s1 = getTrafficSignalState(campus, 8);
    const s2 = getTrafficSignalState(campus, 11);
    expect(s0.ew).toBe('green');
    expect(s1.ew).toBe('yellow');
    expect(s2.ew).toBe('red');
    expect(s2.ns).toBe('green');

    expect(getRailroadGateState(campus, 3).isClosed).toBe(true);
    expect(getRailroadGateState(campus, 12).isClosed).toBe(false);
  });
});

describe('Lesson Scoring, Traffic Rules & Adversarial Regressions', () => {
  const campus = createCampusMap();
  const emptyEvents = {
    hitCurb: false,
    hitObstacle: false,
    hillRollbackDist: 0,
    triedMoveEngineOff: false,
    triedMoveParkingBrake: false,
    triedMoveGearP: false
  };

  it('tracks all 7 startup checklist steps accurately', () => {
    const v = createInitialVehicleState(118, 78.5, Math.PI, false);
    expect(getStartupChecklistStatus(v).allComplete).toBe(false);
    v.doorLocked = true;
    v.mirrorsAdjusted = true;
    v.seatbeltOn = true;
    v.brake = 1;
    v.engineOn = true;
    v.parkingBrake = false;
    v.gear = 'D';
    expect(getStartupChecklistStatus(v).allComplete).toBe(true);
  });

  it('deducts points on curb hit and marks safety look L/R', () => {
    const rt = createLessonRuntime('s-curve', campus);
    const v = createInitialVehicleState(30, 50.5, 0, true);
    triggerSafetyLookLR(rt, 5);
    expect(rt.railroadLookedLR).toBe(true);

    updateLessonProgress(rt, v, VEHICLES.prius, campus, { ...emptyEvents, hitCurb: true }, 0.05, 6);
    expect(rt.score).toBe(80);
    expect(rt.deductions.length).toBe(1);
  });

  it('does NOT penalize a legal turn inside a green-light intersection, but DOES penalize running a red approach stop-line', () => {
    // At t=1s, EW is green and NS is red. Turning to face North inside intersection center (92, 60) must NOT deduct!
    const rtGreenTurn = createLessonRuntime('free-roam', campus);
    const turningCar = createInitialVehicleState(92, 60, -Math.PI / 2, true);
    turningCar.speed = 4.0;
    updateLessonProgress(rtGreenTurn, turningCar, VEHICLES.prius, campus, emptyEvents, 0.05, 1);
    expect(rtGreenTurn.score).toBe(100);

    // Approaching sig-north stop line (x: 87.8..91.8, y: 53.2..55.2, dirY=+1) heading South while NS is red at t=1s MUST deduct -30!
    const rtRedRun = createLessonRuntime('free-roam', campus);
    const redRunner = createInitialVehicleState(89.5, 52.8, Math.PI / 2, true); // center y ~ 54.1 inside sig-north
    redRunner.speed = 4.0;
    updateLessonProgress(rtRedRun, redRunner, VEHICLES.prius, campus, emptyEvents, 0.05, 1);
    expect(rtRedRun.score).toBe(70);
    expect(rtRedRun.deductions.some((d) => d.key === 'redLight')).toBe(true);
  });

  it('credits 7.4m Large Truck when stopping cleanly before Hill Start and Railroad stop lines', () => {
    const rt = createLessonRuntime('hill-crossing', campus);
    const truck = VEHICLES.truck;

    // Hill stop line at x~113.5: place front bumper at x=112.5 -> rear axle at 112.5 - (4.2 + 1.4) = 106.9
    const hillTruck = createInitialVehicleState(106.9, 30, 0, true);
    hillTruck.speed = 0;
    for (let i = 0; i < 12; i++) {
      updateLessonProgress(rt, hillTruck, truck, campus, emptyEvents, 0.05, 10 + i * 0.05);
    }
    expect(rt.hillStoppedOk).toBe(true);

    // Railroad stop line at y~40.5: place front bumper at y=39.8 heading South -> rear axle at 39.8 - 5.6 = 34.2
    const railTruck = createInitialVehicleState(146, 34.2, Math.PI / 2, true);
    railTruck.speed = 0;
    for (let i = 0; i < 12; i++) {
      updateLessonProgress(rt, railTruck, truck, campus, emptyEvents, 0.05, 12 + i * 0.05);
    }
    expect(rt.railroadStoppedOk).toBe(true);
  });

  it('rejects forward nose-in parking cheat and passes backed-in South-facing parking', () => {
    const bay = campus.parkingBay;
    const cx = bay.x + bay.w / 2;
    const cy = bay.y + bay.h / 2;

    // Nose-in facing North (-pi/2) -> must stay active!
    const rtNoseIn = createLessonRuntime('parking', campus);
    const noseCar = createInitialVehicleState(cx, cy + 1.1, -Math.PI / 2, true);
    noseCar.speed = 0;
    noseCar.gear = 'P';
    noseCar.parkingBrake = true;
    updateLessonProgress(rtNoseIn, noseCar, VEHICLES.prius, campus, emptyEvents, 0.05, 10);
    expect(rtNoseIn.status).toBe('active');

    // Backed-in facing South (+pi/2) -> must pass!
    const rtBackedIn = createLessonRuntime('parking', campus);
    const backedCar = createInitialVehicleState(cx, cy - 1.1, Math.PI / 2, true);
    backedCar.speed = 0;
    backedCar.gear = 'P';
    backedCar.parkingBrake = true;
    const out = updateLessonProgress(rtBackedIn, backedCar, VEHICLES.prius, campus, emptyEvents, 0.05, 10);
    expect(out.newlyPassed).toBe(true);
    expect(rtBackedIn.status).toBe('passed');
  });
});

describe('Google One Tap Security, Storage Sanitization & XSS Escaping', () => {
  it('decodes valid UTF-8 Google ID tokens and rejects invalid/expired/spoofed/missing-iss tokens', () => {
    const now = 1_750_000_000;
    const valid = makeFakeJwt({
      sub: '1234567890',
      aud: GOOGLE_OAUTH_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: now + 3600,
      name: '教習 太郎 / Nguyễn',
      email: 'taro@example.com',
      picture: 'https://lh3.googleusercontent.com/a/avatar'
    });
    const parsed = parseGoogleIdToken(valid, GOOGLE_OAUTH_CLIENT_ID, now);
    expect(parsed).not.toBeNull();
    expect(parsed?.name).toBe('教習 太郎 / Nguyễn');
    expect(parsed?.picture).toBe('https://lh3.googleusercontent.com/a/avatar');

    // Reject expired
    expect(parseGoogleIdToken(valid, GOOGLE_OAUTH_CLIENT_ID, now + 7200)).toBeNull();

    // Reject missing iss
    const noIss = makeFakeJwt({
      sub: '123',
      aud: GOOGLE_OAUTH_CLIENT_ID,
      exp: now + 3600
    });
    expect(parseGoogleIdToken(noIss, GOOGLE_OAUTH_CLIENT_ID, now)).toBeNull();

    // Reject empty signature
    const emptySig = makeFakeJwt(
      {
        sub: '123',
        aud: GOOGLE_OAUTH_CLIENT_ID,
        iss: 'https://accounts.google.com',
        exp: now + 3600
      },
      ''
    );
    expect(parseGoogleIdToken(emptySig, GOOGLE_OAUTH_CLIENT_ID, now)).toBeNull();

    // Reject wrong audience
    const wrongAud = makeFakeJwt({
      sub: '123',
      aud: 'evil-client-id.apps.googleusercontent.com',
      iss: 'https://accounts.google.com',
      exp: now + 3600
    });
    expect(parseGoogleIdToken(wrongAud, GOOGLE_OAUTH_CLIENT_ID, now)).toBeNull();

    // Strip non-https picture URLs
    const jsPic = makeFakeJwt({
      sub: '123',
      aud: GOOGLE_OAUTH_CLIENT_ID,
      iss: 'https://accounts.google.com',
      exp: now + 3600,
      name: '<script>alert(1)</script>',
      picture: 'javascript:alert(1)'
    });
    const parsedJs = parseGoogleIdToken(jsPic, GOOGLE_OAUTH_CLIENT_ID, now);
    expect(parsedJs?.picture).toBe('');
    expect(escapeHtml(parsedJs?.name || '')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('sanitizes poisoned localStorage progress and purges expired stored auth profiles', () => {
    const prevWin = (globalThis as { window?: unknown }).window;
    const mem = createMemoryStorage();
    (globalThis as { window?: unknown }).window = { localStorage: mem };
    try {
      // Poisoned progress payload (stored XSS string in bestScores + prototype key in lastVehicle)
      mem.setItem(
        'neon-ds-progress-guest',
        JSON.stringify({
          bestScores: { 's-curve': '<img src=x onerror=alert(1)>', crank: 95, bogus: 99 },
          clearedLessons: ['s-curve', 'not-a-lesson', 42],
          discoveredLandmarks: ['school', '<svg/onload=alert(1)>'],
          lastVehicle: 'toString'
        })
      );
      const prog = loadProgress('guest');
      expect(prog.bestScores).toEqual({ crank: 95 });
      expect(prog.clearedLessons).toEqual(['s-curve']);
      expect(prog.discoveredLandmarks).toEqual(['school']);
      expect(prog.lastVehicle).toBe('prius');

      // Expired stored user is rejected and removed
      mem.setItem(
        'neon-ds-google-profile',
        JSON.stringify({
          sub: '123',
          name: 'Expired User',
          email: 'a@b.com',
          picture: 'javascript:alert(1)',
          exp: 100
        })
      );
      expect(loadStoredUser()).toBeNull();
      expect(mem.getItem('neon-ds-google-profile')).toBeNull();
    } finally {
      (globalThis as { window?: unknown }).window = prevWin;
    }
  });
});

describe('SEO, OGP, JSON-LD, PWA & Secret Hygiene', () => {
  it('validates JSON-LD structured data and canonical/hreflang consistency in index.html', () => {
    const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    const json = JSON.parse(match![1]) as { '@graph': Array<Record<string, unknown>> };
    const types = json['@graph'].map((n) => n['@type']);
    expect(types).toContain('WebApplication');
    expect(types).toContain('Course');
    expect(types).toContain('HowTo');
    expect(types).toContain('FAQPage');

    const course = json['@graph'].find((n) => n['@type'] === 'Course');
    expect(course?.offers).toBeTruthy();
    expect(course?.hasCourseInstance).toBeTruthy();
    expect(html).not.toContain('?lang=en"');
  });

  it('validates Fullscreen PWA manifest, required static assets, and zero leaked secrets', () => {
    const manifest = JSON.parse(readFileSync(resolve(ROOT, 'public/manifest.webmanifest'), 'utf8'));
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    expect(manifest.screenshots.some((s: { form_factor?: string }) => s.form_factor === 'wide')).toBe(true);
    expect(manifest.screenshots.some((s: { form_factor?: string }) => s.form_factor === 'narrow')).toBe(true);

    for (const rel of [
      'public/sw.js',
      'public/.nojekyll',
      'public/robots.txt',
      'public/sitemap.xml',
      'public/llms.txt',
      'public/llms-full.txt',
      'public/.well-known/ard.json',
      'public/og-image.jpg',
      'public/favicon.svg',
      'public/icons/icon-192.png',
      'public/icons/icon-512.png',
      'public/icons/icon-maskable-512.png',
      'public/icons/apple-touch-icon.png',
      'public/icons/screenshot-wide.jpg',
      'public/icons/screenshot-narrow.jpg'
    ]) {
      expect(existsSync(resolve(ROOT, rel)), `Missing ${rel}`).toBe(true);
    }

    // Secret hygiene: ensure no Cloudflare credentials ever entered source or public files
    const filesToScan = [
      resolve(ROOT, 'index.html'),
      ...walkFiles(resolve(ROOT, 'src')),
      ...walkFiles(resolve(ROOT, 'public'))
    ].filter((f) => /\.(ts|js|html|css|json|txt|xml|webmanifest|svg)$/.test(f));

    for (const file of filesToScan) {
      const content = readFileSync(file, 'utf8');
      expect(content, `Unexpected secret token in ${file}`).not.toMatch(/cfk_[A-Za-z0-9]{10,}/);
      expect(content, `Unexpected Cloudflare key reference in ${file}`).not.toContain('CLOUDFLARE_GLOBAL_API_KEY');
      expect(content, `Unexpected Qiita key reference in ${file}`).not.toContain('QIITA_API_KEY');
    }
  });

  it('renders 1-tap interior view controls and localized head-turn toolbar across all 5 languages', async () => {
    const campus = createCampusMap();
    for (const lang of LANG_ORDER) {
      const dict = await ensureLangLoaded(lang);
      expect(dict.camera.cabin.length).toBeGreaterThan(0);
      expect(dict.camera.interiorBtn.length).toBeGreaterThan(0);
      expect(dict.camera.exteriorBtn.length).toBeGreaterThan(0);
      expect(dict.camera.glanceLeft.length).toBeGreaterThan(0);
      expect(dict.camera.glanceCenter.length).toBeGreaterThan(0);
      expect(dict.camera.glanceRight.length).toBeGreaterThan(0);
      expect(dict.camera.glanceBack.length).toBeGreaterThan(0);

      const html = renderSimulatorHtml({
        lang,
        theme: 'light',
        muted: false,
        isFullscreen: false,
        canInstallPwa: false,
        user: null,
        activeLesson: 'engine-start',
        activeVehicle: 'prius',
        campus,
        progress: { bestScores: {}, clearedLessons: [], discoveredLandmarks: [], lastVehicle: 'prius' }
      });
      expect(html).toContain('id="btn-interior-view"');
      expect(html).toContain('id="btn-dock-interior"');
      expect(html).toContain('id="interior-hud-bar"');
      expect(html).toContain('data-set-cam="cockpit"');
      expect(html).toContain('data-set-cam="cabin"');
      expect(html).toContain('data-glance="left"');
      expect(html).toContain('data-glance="center"');
      expect(html).toContain('data-glance="right"');
      expect(html).toContain('data-glance="back"');
      expect(html).toContain('id="btn-interior-exit"');
      expect(html).toContain(escapeHtml(dict.camera.cabin));
      expect(dict.header.fullscreenLandscapeBtn.length).toBeGreaterThan(0);
      expect(dict.header.rotateLandscapeHint.length).toBeGreaterThan(0);
      expect(html).toContain('id="landscape-hint-bar"');
      expect(html).toContain('id="btn-retry-landscape"');
      expect(html).toContain('id="btn-dismiss-landscape"');
    }
  });
});
