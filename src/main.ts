import './styles/main.css';
import {
  applyLangMeta,
  detectInitialLang,
  ensureLangLoaded,
  getTranslation,
  isValidLang,
  prefetchAllLangs,
  saveLang,
  type LangCode,
  type LandmarkId,
  type LessonId,
  type VehicleId
} from './i18n';
import { createCampusMap, getRailroadGateState } from './sim/campus';
import { VEHICLES, VEHICLE_ORDER } from './sim/vehicles';
import {
  createInitialVehicleState,
  findSafeWalkExit,
  getVehicleGeometry,
  stepVehiclePhysics,
  stepWalkerPhysics,
  type Gear,
  type VehicleState,
  type WalkerState
} from './sim/physics';
import {
  createLessonRuntime,
  getLessonSpawn,
  getStartupChecklistStatus,
  LESSON_ORDER,
  triggerSafetyLookLR,
  updateLessonProgress,
  type LessonRuntime
} from './sim/lessons';
import type { CameraMode, InteriorGlance, RenderOptions } from './sim/renderer';
import { DrivingAudio } from './sim/audio';
import { InputManager } from './sim/controls';
import {
  loadStoredUser,
  promptGoogleOneTap,
  renderGoogleSignInButton,
  signOutGoogle,
  type GoogleUserProfile
} from './auth/googleOneTap';
import {
  applyTheme,
  getInitialTheme,
  loadProgress,
  saveProgress,
  type ThemeMode,
  type UserProgressRecord
} from './ui/storage';
import {
  escapeHtml,
  renderCurriculumGuideInnerHtml,
  renderHeaderHtml,
  renderLangOptionsHtml,
  renderModalRootHtml,
  renderSimulatorHtml,
  type ShellRenderParams
} from './ui/templates';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ActiveRenderer {
  setViewportSize(w: number, h: number): void;
  resetCamera(x: number, y: number, heading: number, mode: CameraMode): void;
  render(canvas: HTMLCanvasElement, opts: RenderOptions): void;
  getMinFrameIntervalMs?: () => number;
  isGpuBusy?: () => boolean;
  dispose?: () => void;
}

type ModalKind = 'none' | 'courses' | 'garage' | 'gyro' | 'auth';

class NeonDrivingSchoolApp {
  private campus = createCampusMap();
  private renderer: ActiveRenderer | null = null;
  private rendererInitStarted = false;
  private viewportW = 800;
  private viewportH = 480;
  private audio = new DrivingAudio();
  private input: InputManager;

  private lang: LangCode = detectInitialLang();
  private theme: ThemeMode = getInitialTheme();
  private user: GoogleUserProfile | null = loadStoredUser();
  private progress: UserProgressRecord;

  private activeLesson: LessonId = 'engine-start';
  private activeVehicle: VehicleId = 'prius';
  private quickStart = false;
  private cameraMode: CameraMode = 'heading-up';
  private lastExteriorCamera: CameraMode = 'heading-up';
  private lastInteriorCamera: 'cockpit' | 'cabin' = 'cockpit';
  private interiorGlance: InteriorGlance = 'center';
  private lookLRAnimAtSec = -10;
  private showWheelGuide = true;
  private checklistCollapsed = false;
  private openModal: ModalKind = 'none';
  private modalOpenerEl: HTMLElement | null = null;
  private isFullscreen = false;
  private autoFullscreenAttempted = false;
  private userExitedFullscreen = false;
  private landscapeHintDismissed = false;
  private isAttemptingFullscreen = false;
  private deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

  private vehicle!: VehicleState;
  private walker: WalkerState = { active: false, x: 118, y: 81, heading: 0, walkPhase: 0 };
  private lesson!: LessonRuntime;

  // Brake hold latch so mouse-only desktop users can click Step 4 then click ENGINE START
  private brakeHoldUntilSec = 0;
  private touchBrakeHeld = false;
  private activeWalkDirs = new Set<string>();
  private simTimeSec = 0;
  private lastFrameMs = 0;
  private toastMessage = '';
  private toastKind: 'ok' | 'warn' | 'deduct' | '' = '';
  private toastUntilSec = 0;
  private nearbyBoardVehicle: VehicleId | null = null;
  private autoOneTapTriggered = false;
  private rafId = 0;
  private loopTimerId: number | null = null;
  private loopTick: ((nowMs: number) => void) | null = null;

  // Bound global listeners for clean destroy()
  private boundBeforeInstall!: (e: Event) => void;
  private boundAppInstalled!: () => void;
  private boundFsChange!: () => void;
  private boundAutoFsPointer!: (e: Event) => void;
  private boundAutoFsKey!: (e: KeyboardEvent) => void;
  private boundOrientationChange!: () => void;
  private boundWakeActive!: () => void;
  private boundPointerMove!: (e: PointerEvent) => void;
  private boundWheelWake!: () => void;
  private boundTriggerOneTap!: () => void;
  private boundDocClick!: (e: MouseEvent) => void;
  private boundDocKeyDown!: (e: KeyboardEvent) => void;

  // Cached DOM refs refreshed on shell re-render
  private canvas: HTMLCanvasElement | null = null;
  private speedEl: HTMLElement | null = null;
  private steerSvg: HTMLElement | null = null;
  private scoreBadgeEl: HTMLElement | null = null;
  private lessonTitleEl: HTMLElement | null = null;
  private lessonObjEl: HTMLElement | null = null;
  private checklistCardEl: HTMLElement | null = null;
  private checklistListEl: HTMLElement | null = null;
  private toastEl: HTMLElement | null = null;
  private landmarkBarEl: HTMLElement | null = null;
  private landmarkNameEl: HTMLElement | null = null;
  private landmarkTipEl: HTMLElement | null = null;
  private boardNearbyBtn: HTMLButtonElement | null = null;
  private ignitionBtn: HTMLButtonElement | null = null;
  private ignitionLabelEl: HTMLElement | null = null;
  private pbrakeBtn: HTMLButtonElement | null = null;
  private pbrakeLabelEl: HTMLElement | null = null;
  private walkToggleLabelEl: HTMLElement | null = null;
  private walkDpadEl: HTMLElement | null = null;
  private driveSteerColEl: HTMLElement | null = null;
  private pedalZoneEl: HTMLElement | null = null;
  private gyroBtnEl: HTMLButtonElement | null = null;
  private gyroBtnTextEl: HTMLElement | null = null;
  private resultOverlayEl: HTMLElement | null = null;
  private lastUiSyncMs = 0;
  private resizeObserver: ResizeObserver | null = null;
  private activeUntilMs = 0;
  private lastIdleRenderMs = 0;
  private firstFrameDone = false;

  constructor() {
    this.progress = loadProgress(this.getProfileKey());
    this.activeVehicle = VEHICLE_ORDER.includes(this.progress.lastVehicle) ? this.progress.lastVehicle : 'prius';

    // Deep-link support from PWA shortcuts (?lesson=s-curve etc.)
    const params = new URLSearchParams(window.location.search);
    const paramLesson = params.get('lesson') as LessonId | null;
    if (paramLesson && LESSON_ORDER.includes(paramLesson)) {
      this.activeLesson = paramLesson;
      this.quickStart = paramLesson !== 'engine-start';
    }

    this.input = new InputManager({
      onKeyAction: (action) => this.handleKeyAction(action),
      onGyroStateChange: () => {
        this.syncCockpitUi();
        if (this.openModal === 'gyro') this.renderModalContent();
      },
      isDrivingActive: () =>
        this.openModal === 'none' &&
        !this.resultOverlayEl?.classList.contains('open') &&
        !document.getElementById('lang-menu')?.classList.contains('open')
    });

    applyTheme(this.theme);
    this.startLesson(this.activeLesson, false, true);
    this.registerGlobalListeners();
    this.registerServiceWorker();

    const finishBoot = () => {
      applyLangMeta(this.lang);
      const canHydrateInPlace =
        this.lang === 'ja' &&
        this.theme === 'light' &&
        !this.user &&
        this.activeVehicle === 'prius' &&
        this.activeLesson === 'engine-start' &&
        Boolean(document.getElementById('sim-canvas'));
      this.mountShell(canHydrateInPlace);
    };

    if (this.lang === 'ja') {
      finishBoot();
    } else {
      void ensureLangLoaded(this.lang).then(finishBoot);
    }
  }

  private getProfileKey(): string {
    return this.user ? `google-${this.user.sub}` : 'guest';
  }

  private t() {
    return getTranslation(this.lang);
  }

  private getShellParams(): ShellRenderParams {
    return {
      lang: this.lang,
      theme: this.theme,
      muted: this.audio.isMuted(),
      isFullscreen: this.isFullscreen,
      canInstallPwa: Boolean(this.deferredInstallPrompt),
      user: this.user,
      activeLesson: this.activeLesson,
      activeVehicle: this.activeVehicle,
      campus: this.campus,
      progress: this.progress
    };
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator) {
      window.addEventListener(
        'load',
        () => {
          globalThis.setTimeout(() => {
            navigator.serviceWorker.register('./sw.js').catch(() => {
              // Non-fatal in unsupported contexts
            });
          }, 1500);
        },
        { once: true }
      );
    }
  }

  private registerGlobalListeners(): void {
    this.boundBeforeInstall = (e: Event) => {
      e.preventDefault();
      this.deferredInstallPrompt = e as BeforeInstallPromptEvent;
      this.updateHeaderOnly();
    };
    window.addEventListener('beforeinstallprompt', this.boundBeforeInstall);

    this.boundAppInstalled = () => {
      this.deferredInstallPrompt = null;
      this.updateHeaderOnly();
    };
    window.addEventListener('appinstalled', this.boundAppInstalled);

    // Sync installed fullscreen PWA state on boot (zero requestFullscreen calls without user gesture)
    if (this.isNativeFullscreen() || this.isStandaloneFullscreenPwa()) {
      this.isFullscreen = true;
      document.documentElement.classList.add('is-fullscreen');
    }

    this.boundFsChange = () => {
      const wasFullscreen = this.isFullscreen;
      this.isFullscreen = this.isNativeFullscreen() || this.isStandaloneFullscreenPwa();
      document.documentElement.classList.toggle('is-fullscreen', this.isFullscreen);
      if (wasFullscreen && !this.isFullscreen) {
        this.userExitedFullscreen = true;
        this.removeAutoFullscreenListeners();
        this.unlockOrientation();
      } else if (this.isFullscreen) {
        void this.tryLockLandscape();
      }
      this.syncFullscreenButtonUi();
      this.updateLandscapeHint(false);
      globalThis.setTimeout(() => this.syncCanvasViewport(), 80);
    };
    document.addEventListener('fullscreenchange', this.boundFsChange);
    document.addEventListener('webkitfullscreenchange', this.boundFsChange);

    // Automatically enter fullscreen + lock landscape on the very first user gesture inside the simulator
    this.boundAutoFsPointer = (e: Event) => {
      if (this.userExitedFullscreen || this.autoFullscreenAttempted) return;
      if (this.openModal === 'auth') return;
      if (this.shouldSkipAutoFullscreenTarget(e.target)) return;
      void this.enterFullscreenLandscape(false);
    };
    this.boundAutoFsKey = (e: KeyboardEvent) => {
      if (this.userExitedFullscreen || this.autoFullscreenAttempted) return;
      if (this.openModal === 'auth') return;
      if (['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      if (this.shouldSkipAutoFullscreenTarget(e.target)) return;
      void this.enterFullscreenLandscape(false);
    };
    window.addEventListener('click', this.boundAutoFsPointer, { capture: true, passive: true });
    window.addEventListener('touchend', this.boundAutoFsPointer, { capture: true, passive: true });
    window.addEventListener('keydown', this.boundAutoFsKey, { capture: true, passive: true });

    this.boundOrientationChange = () => {
      this.updateLandscapeHint(false);
      globalThis.setTimeout(() => this.syncCanvasViewport(), 120);
    };
    window.addEventListener('orientationchange', this.boundOrientationChange, { passive: true });
    window.addEventListener('resize', this.boundOrientationChange, { passive: true });
    try {
      screen.orientation?.addEventListener?.('change', this.boundOrientationChange);
    } catch {
      // Ignore browsers without ScreenOrientation EventTarget support
    }

    this.boundWakeActive = () => {
      this.audio.unlock();
      this.activeUntilMs = performance.now() + 1800;
    };
    this.boundPointerMove = (e: PointerEvent) => {
      if (e.buttons === 0) return;
      this.activeUntilMs = performance.now() + 1800;
    };
    this.boundWheelWake = () => {
      this.activeUntilMs = performance.now() + 1200;
    };
    window.addEventListener('pointerdown', this.boundWakeActive, { passive: true });
    window.addEventListener('pointermove', this.boundPointerMove, { passive: true });
    window.addEventListener('wheel', this.boundWheelWake, { passive: true });
    window.addEventListener('keydown', this.boundWakeActive, { passive: true });

    // Lazy automatic Google One Tap after first user gesture on HTTPS deployments (never runs during initial paint/Lighthouse)
    this.boundTriggerOneTap = () => {
      if (this.autoOneTapTriggered || this.user) return;
      this.autoOneTapTriggered = true;
      if (window.location.protocol === 'https:') {
        void promptGoogleOneTap((profile) => this.handleGoogleSignedIn(profile));
      }
    };
    window.addEventListener('pointerdown', this.boundTriggerOneTap, { once: true, passive: true });
    window.addEventListener('keydown', this.boundTriggerOneTap, { once: true, passive: true });

    // Close language dropdown on outside click
    this.boundDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const menu = document.getElementById('lang-menu');
      const trigger = document.getElementById('btn-lang-trigger');
      if (menu?.classList.contains('open') && target && !menu.contains(target) && !trigger?.contains(target)) {
        menu.classList.remove('open');
        trigger?.setAttribute('aria-expanded', 'false');
      }
    };
    document.addEventListener('click', this.boundDocClick);

    // Global Escape handling & modal Tab focus trap
    this.boundDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const menu = document.getElementById('lang-menu');
        const trigger = document.getElementById('btn-lang-trigger');
        if (menu?.classList.contains('open')) {
          menu.classList.remove('open');
          trigger?.setAttribute('aria-expanded', 'false');
          trigger?.focus();
          return;
        }
        if (this.openModal !== 'none') {
          this.closeModal();
          return;
        }
        if (this.resultOverlayEl?.classList.contains('open')) {
          this.hideResultOverlay();
          return;
        }
      }

      if (e.key === 'Tab' && this.openModal !== 'none') {
        const dialog = document.querySelector<HTMLElement>('#modal-backdrop .modal-dialog');
        if (!dialog) return;
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', this.boundDocKeyDown);
  }

  private renderedGuideLang: LangCode = 'ja';
  private guideObserver: IntersectionObserver | null = null;
  private pendingSimBindTimer: number | null = null;

  /** Lightweight header-only re-render (never tears down live canvas, held pedals, modals, or result overlay). */
  private updateHeaderOnly(): void {
    const headerRoot = document.getElementById('header-root');
    if (!headerRoot) return;
    headerRoot.innerHTML = renderHeaderHtml(this.getShellParams());
    this.bindHeaderEvents();
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 800;
    if (this.openModal === 'auth') {
      this.renderModalContent();
    }
  }

  private mountShell(hydrateInPlace = false): void {
    const headerRoot = document.getElementById('header-root');
    const simRoot = document.getElementById('sim-root');
    const modalRoot = document.getElementById('modal-root');
    if (!headerRoot || !simRoot || !modalRoot) return;

    if (this.pendingSimBindTimer !== null) {
      globalThis.clearTimeout(this.pendingSimBindTimer);
      this.pendingSimBindTimer = null;
    }

    this.input.clearAllTransientInputs();
    this.activeWalkDirs.clear();
    this.touchBrakeHeld = false;

    if (!hydrateInPlace) {
      const skipEl = document.getElementById('skip-link');
      if (skipEl) skipEl.textContent = this.t().brand.skipToSim;

      // Preserve the live WebGL2 <canvas> DOM node across language switches so GPU textures/shaders never flicker
      const existingLiveCanvas = this.renderer && this.canvas ? this.canvas : null;
      existingLiveCanvas?.remove();

      const shellParams = this.getShellParams();
      headerRoot.innerHTML = renderHeaderHtml(shellParams);
      simRoot.innerHTML = renderSimulatorHtml(shellParams);
      modalRoot.innerHTML = renderModalRootHtml(this.lang);

      if (existingLiveCanvas) {
        const placeholder = document.getElementById('sim-canvas');
        if (placeholder) {
          const nextLabel = placeholder.getAttribute('aria-label');
          if (nextLabel) existingLiveCanvas.setAttribute('aria-label', nextLabel);
          placeholder.replaceWith(existingLiveCanvas);
        }
      }
    }

    // Localize below-the-fold curriculum guide lazily on non-ja initial boot, or clean up stale observer
    if (this.lang !== this.renderedGuideLang) {
      this.scheduleGuideLocalization(this.lang);
    } else {
      this.guideObserver?.disconnect();
      this.guideObserver = null;
    }

    this.cacheDomRefs();
    this.setupCanvasResizeObserver();
    this.bindHeaderEvents();
    if (hydrateInPlace) {
      this.pendingSimBindTimer = globalThis.setTimeout(() => {
        this.pendingSimBindTimer = null;
        this.bindSimEvents();
      }, 0) as unknown as number;
    } else {
      this.bindSimEvents();
      this.syncCockpitUi();
    }
    this.lastUiSyncMs = performance.now();
    this.lastIdleRenderMs = 0;

    if (this.openModal !== 'none') {
      this.renderModalContent();
      document.getElementById('modal-backdrop')?.classList.add('open');
    }
    if (this.lesson.status !== 'active') {
      this.showResultOverlay();
    }
  }

  private applyGuideLocalizationImmediate(targetLang: LangCode): void {
    this.guideObserver?.disconnect();
    this.guideObserver = null;
    const guideEl = document.getElementById('curriculum-guide');
    if (guideEl) {
      guideEl.innerHTML = renderCurriculumGuideInnerHtml(targetLang);
    }
    const footerNoteEl = document.getElementById('footer-note');
    if (footerNoteEl) {
      footerNoteEl.textContent = getTranslation(targetLang).guide.footerNote;
    }
    this.renderedGuideLang = targetLang;
  }

  private scheduleGuideLocalization(targetLang: LangCode): void {
    const guideEl = document.getElementById('curriculum-guide');
    if (!guideEl) return;

    this.guideObserver?.disconnect();
    if (typeof IntersectionObserver !== 'undefined') {
      this.guideObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            this.applyGuideLocalizationImmediate(targetLang);
          }
        },
        { rootMargin: '0px' }
      );
      this.guideObserver.observe(guideEl);
    } else {
      this.applyGuideLocalizationImmediate(targetLang);
    }
  }

  private rendererBootTimer: number | null = null;
  private boundTriggerRendererBoot: (() => void) | null = null;

  private ensureRendererInitialized(): void {
    if (this.rendererInitStarted || this.renderer || !this.canvas) return;
    this.rendererInitStarted = true;

    let booted = false;
    const cleanupTriggers = () => {
      if (this.rendererBootTimer !== null) {
        globalThis.clearTimeout(this.rendererBootTimer);
        this.rendererBootTimer = null;
      }
      if (this.boundTriggerRendererBoot) {
        window.removeEventListener('pointerdown', this.boundTriggerRendererBoot);
        window.removeEventListener('pointermove', this.boundTriggerRendererBoot);
        window.removeEventListener('touchstart', this.boundTriggerRendererBoot);
        window.removeEventListener('keydown', this.boundTriggerRendererBoot);
        window.removeEventListener('wheel', this.boundTriggerRendererBoot);
        this.boundTriggerRendererBoot = null;
      }
    };

    const boot = async () => {
      if (booted) return;
      booted = true;
      cleanupTriggers();

      const targetCanvas = this.canvas;
      if (!targetCanvas || !targetCanvas.isConnected) {
        this.rendererInitStarted = false;
        return;
      }
      try {
        const { CampusRenderer3D } = await import('./sim/three/renderer3d');
        const r3d = CampusRenderer3D.create(targetCanvas, this.campus);
        if (r3d) {
          this.renderer = r3d;
          this.renderer.setViewportSize(this.viewportW, this.viewportH);
          this.renderer.resetCamera(this.vehicle.x, this.vehicle.y, this.vehicle.heading, this.cameraMode);
          this.lastIdleRenderMs = 0;
          this.firstFrameDone = false;
          if (!this.rafId) this.startLoop();
          return;
        }
      } catch {
        // Fall through cleanly to 2D Canvas renderer when WebGL2 is unavailable
      }

      // Fresh canvas node for 2D fallback (an HTMLCanvasElement cannot switch context types once queried)
      const fresh = targetCanvas.cloneNode(false) as HTMLCanvasElement;
      fresh.classList.add('canvas-ready');
      targetCanvas.replaceWith(fresh);
      this.canvas = fresh;
      const { CampusRenderer } = await import('./sim/renderer');
      this.renderer = new CampusRenderer();
      this.renderer.setViewportSize(this.viewportW, this.viewportH);
      this.renderer.resetCamera(this.vehicle.x, this.vehicle.y, this.vehicle.heading, this.cameraMode);
      this.lastIdleRenderMs = 0;
      this.firstFrameDone = false;
      if (!this.rafId) this.startLoop();
    };

    // Progressive hydration (zero UA cloaking): keep first paint & interactivity instantaneous,
    // boot live WebGL2 3D immediately on any user gesture OR automatically after load settles.
    const triggerNow = () => {
      void boot();
    };
    this.boundTriggerRendererBoot = triggerNow;
    window.addEventListener('pointerdown', triggerNow, { once: true, passive: true });
    window.addEventListener('pointermove', triggerNow, { once: true, passive: true });
    window.addEventListener('touchstart', triggerNow, { once: true, passive: true });
    window.addEventListener('keydown', triggerNow, { once: true, passive: true });
    window.addEventListener('wheel', triggerNow, { once: true, passive: true });

    const scheduleAutoBoot = () => {
      if (booted) return;
      this.rendererBootTimer = globalThis.setTimeout(triggerNow, 5200) as unknown as number;
    };
    if (document.readyState === 'complete') {
      scheduleAutoBoot();
    } else {
      window.addEventListener('load', scheduleAutoBoot, { once: true });
    }
  }

  private setupCanvasResizeObserver(): void {
    this.resizeObserver?.disconnect();
    const wrap = document.querySelector('.canvas-wrap');
    if (!wrap) return;
    const applySize = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      this.viewportW = width;
      this.viewportH = height;
      this.renderer?.setViewportSize(width, height);
      this.lastIdleRenderMs = 0;
      this.ensureRendererInitialized();
      if (this.renderer && !this.rafId) {
        this.startLoop();
      }
    };
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          applySize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      this.resizeObserver.observe(wrap);
    } else {
      const rect = wrap.getBoundingClientRect();
      applySize(rect.width, rect.height);
    }
  }

  private cacheDomRefs(): void {
    this.canvas = document.getElementById('sim-canvas') as HTMLCanvasElement | null;
    this.speedEl = document.getElementById('speed-val');
    this.steerSvg = document.getElementById('steer-wheel-svg');
    this.scoreBadgeEl = document.getElementById('hud-score-badge');
    this.lessonTitleEl = document.getElementById('hud-lesson-title');
    this.lessonObjEl = document.getElementById('hud-lesson-obj');
    this.checklistCardEl = document.getElementById('hud-startup-card');
    this.checklistListEl = document.getElementById('startup-checklist');
    this.toastEl = document.getElementById('hud-toast');
    this.landmarkBarEl = document.getElementById('hud-landmark-bar');
    this.landmarkNameEl = document.getElementById('hud-landmark-name');
    this.landmarkTipEl = document.getElementById('hud-landmark-tip');
    this.boardNearbyBtn = document.getElementById('btn-board-nearby') as HTMLButtonElement | null;
    this.ignitionBtn = document.getElementById('btn-ignition') as HTMLButtonElement | null;
    this.ignitionLabelEl = document.getElementById('ignition-label');
    this.pbrakeBtn = document.getElementById('btn-pbrake') as HTMLButtonElement | null;
    this.pbrakeLabelEl = document.getElementById('pbrake-label');
    this.walkToggleLabelEl = document.getElementById('walk-toggle-label');
    this.walkDpadEl = document.getElementById('walk-dpad');
    this.driveSteerColEl = document.getElementById('drive-steer-col');
    this.pedalZoneEl = document.getElementById('pedal-zone');
    this.gyroBtnEl = document.getElementById('btn-open-gyro') as HTMLButtonElement | null;
    this.gyroBtnTextEl = document.getElementById('gyro-btn-text');
    this.resultOverlayEl = document.getElementById('result-overlay');
  }

  private bindHeaderEvents(): void {
    document.getElementById('btn-open-courses')?.addEventListener('click', () => this.showModal('courses'));
    document.getElementById('btn-open-garage')?.addEventListener('click', () => this.showModal('garage'));
    document.getElementById('btn-open-auth')?.addEventListener('click', () => this.showModal('auth'));

    document.getElementById('btn-theme')?.addEventListener('click', () => {
      this.theme = this.theme === 'dark' ? 'light' : 'dark';
      applyTheme(this.theme);
      this.audio.playClick(620, 0.04, 0.06);
      this.updateHeaderOnly();
    });

    document.getElementById('btn-sound')?.addEventListener('click', () => {
      this.audio.setMuted(!this.audio.isMuted());
      if (!this.audio.isMuted()) this.audio.playClick(820, 0.04, 0.07);
      this.updateHeaderOnly();
    });

    document.getElementById('btn-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());

    document.getElementById('btn-install-pwa')?.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      await this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      this.updateHeaderOnly();
    });

    // Language Dropdown (lazy-chunked with prefetch on hover/open + full keyboard navigation)
    const langTrigger = document.getElementById('btn-lang-trigger');
    const langMenu = document.getElementById('lang-menu');

    const openLangMenu = (focusSelected = false) => {
      if (!langMenu || !langTrigger) return;
      prefetchAllLangs();
      if (langMenu.childElementCount === 0) {
        langMenu.innerHTML = renderLangOptionsHtml(this.lang);
      }
      langMenu.classList.add('open');
      langTrigger.setAttribute('aria-expanded', 'true');
      if (focusSelected) {
        const currentOpt =
          langMenu.querySelector<HTMLButtonElement>(`.lang-option[data-lang="${this.lang}"]`) ||
          langMenu.querySelector<HTMLButtonElement>('.lang-option');
        currentOpt?.focus();
      }
    };

    const closeLangMenu = (restoreFocus = false) => {
      langMenu?.classList.remove('open');
      langTrigger?.setAttribute('aria-expanded', 'false');
      if (restoreFocus) langTrigger?.focus();
    };

    const selectLanguage = (nextLang: LangCode) => {
      if (nextLang !== this.lang) {
        void ensureLangLoaded(nextLang)
          .then(() => {
            this.lang = nextLang;
            saveLang(nextLang);
            applyLangMeta(nextLang);
            this.applyGuideLocalizationImmediate(nextLang);
            this.mountShell();
          })
          .catch(() => {
            closeLangMenu(true);
          });
      } else {
        closeLangMenu(true);
      }
    };

    langTrigger?.addEventListener('pointerenter', () => prefetchAllLangs(), { once: true, passive: true });
    langTrigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (langMenu?.classList.contains('open')) {
        closeLangMenu();
      } else {
        openLangMenu(false);
      }
    });

    langTrigger?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const wasOpen = Boolean(langMenu?.classList.contains('open'));
        openLangMenu(true);
        if (wasOpen && langMenu) {
          const opts = Array.from(langMenu.querySelectorAll<HTMLButtonElement>('.lang-option'));
          const curIdx = opts.findIndex((b) => b.dataset.lang === this.lang);
          if (opts.length > 0 && curIdx >= 0) {
            const delta = e.key === 'ArrowDown' ? 1 : -1;
            opts[(curIdx + delta + opts.length) % opts.length].focus();
          }
        }
      }
    });

    langMenu?.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.lang-option');
      if (!btn) return;
      const nextLang = btn.dataset.lang;
      if (isValidLang(nextLang)) {
        selectLanguage(nextLang);
      } else {
        closeLangMenu();
      }
    });

    langMenu?.addEventListener('keydown', (e) => {
      const options = Array.from(langMenu.querySelectorAll<HTMLButtonElement>('.lang-option'));
      if (options.length === 0) return;
      const idx = options.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        options[(idx + 1 + options.length) % options.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        options[(idx - 1 + options.length) % options.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        options[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        options[options.length - 1].focus();
      } else if (e.key === 'Tab') {
        closeLangMenu();
      }
    });
  }

  private bindSimEvents(): void {
    // HUD & cockpit modal openers
    document.getElementById('btn-hud-courses')?.addEventListener('click', () => this.showModal('courses'));
    document.getElementById('btn-open-gyro')?.addEventListener('click', () => this.showModal('gyro'));

    // HUD buttons
    document.getElementById('btn-reset-pos')?.addEventListener('click', () => {
      this.audio.playClick(540, 0.05, 0.08);
      this.startLesson(this.activeLesson, true);
    });

    document.getElementById('btn-start-mode')?.addEventListener('click', () => {
      this.quickStart = !this.quickStart;
      this.audio.playClick(680, 0.04, 0.07);
      this.startLesson(this.activeLesson, true);
    });

    document.getElementById('btn-interior-view')?.addEventListener('click', () => this.toggleInteriorView());
    document.getElementById('btn-cam-mode')?.addEventListener('click', () => this.cycleCameraMode());
    document.getElementById('btn-interior-exit')?.addEventListener('click', () => this.setCameraMode(this.lastExteriorCamera));

    const interiorBar = document.getElementById('interior-hud-bar');
    interiorBar?.querySelectorAll<HTMLButtonElement>('[data-set-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.setCam as CameraMode | undefined;
        if (mode === 'cockpit' || mode === 'cabin') {
          this.setCameraMode(mode);
        }
      });
    });
    interiorBar?.querySelectorAll<HTMLButtonElement>('[data-glance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = btn.dataset.glance as InteriorGlance | undefined;
        if (dir === 'left' || dir === 'center' || dir === 'right' || dir === 'back') {
          this.setInteriorGlance(dir, false);
        }
      });
    });

    document.getElementById('btn-wheel-guide')?.addEventListener('click', () => {
      this.showWheelGuide = !this.showWheelGuide;
      this.audio.playClick(740, 0.04, 0.06);
      this.syncCockpitUi();
    });

    document.getElementById('btn-toggle-checklist')?.addEventListener('click', () => {
      this.checklistCollapsed = !this.checklistCollapsed;
      this.syncCockpitUi();
    });

    this.checklistListEl?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.startup-step');
      if (btn?.dataset.step) {
        this.handleChecklistStepClick(btn.dataset.step);
      }
    });

    this.boardNearbyBtn?.addEventListener('click', () => this.boardNearbyVehicle());

    document.getElementById('btn-retry-landscape')?.addEventListener('click', () => {
      void this.enterFullscreenLandscape(true);
    });
    document.getElementById('btn-dismiss-landscape')?.addEventListener('click', () => {
      this.landscapeHintDismissed = true;
      this.updateLandscapeHint(false);
    });

    // Result overlay actions
    document.getElementById('btn-result-retry')?.addEventListener('click', () => {
      this.startLesson(this.activeLesson, true);
    });
    document.getElementById('btn-result-next')?.addEventListener('click', () => {
      const idx = LESSON_ORDER.indexOf(this.activeLesson);
      const next = LESSON_ORDER[(idx + 1) % LESSON_ORDER.length];
      this.quickStart = next !== 'engine-start';
      this.startLesson(next, true);
    });

    // Modal close
    document.getElementById('btn-modal-close')?.addEventListener('click', () => this.closeModal());
    document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });

    // Cockpit Gear Buttons
    document.querySelectorAll<HTMLButtonElement>('.gear-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = btn.dataset.gear as Gear | undefined;
        if (g) this.shiftGear(g);
      });
    });

    this.ignitionBtn?.addEventListener('click', () => this.toggleIgnition());
    this.pbrakeBtn?.addEventListener('click', () => this.toggleParkingBrake());

    // Aux cockpit switches
    document.getElementById('btn-sig-left')?.addEventListener('click', () => this.toggleSignal('left'));
    document.getElementById('btn-sig-right')?.addEventListener('click', () => this.toggleSignal('right'));
    document.getElementById('btn-hazard')?.addEventListener('click', () => this.toggleSignal('hazard'));
    document.getElementById('btn-look-lr')?.addEventListener('click', () => this.performLookLR());
    document.getElementById('btn-lights')?.addEventListener('click', () => {
      this.vehicle.headlights = !this.vehicle.headlights;
      this.audio.playClick(640, 0.04, 0.07);
      this.syncCockpitUi();
    });
    document.getElementById('btn-horn')?.addEventListener('click', () => {
      this.audio.playHorn(VEHICLES[this.activeVehicle].powertrain);
    });
    document.getElementById('btn-dock-interior')?.addEventListener('click', () => this.toggleInteriorView());
    document.getElementById('btn-toggle-walk')?.addEventListener('click', () => this.toggleWalkMode());

    // Multi-touch safe pointer bindings for Pedals & Steering buttons
    this.bindHoldControl('btn-brake', (down) => {
      this.touchBrakeHeld = down;
      this.input.setTouchBrake(down);
    });
    this.bindHoldControl('btn-accel', (down) => this.input.setTouchThrottle(down));
    this.bindHoldControl('btn-steer-left', (down) => this.input.setTouchSteerLeft(down));
    this.bindHoldControl('btn-steer-right', (down) => this.input.setTouchSteerRight(down));

    // Interactive Steering Wheel Drag & Keyboard Slider Support
    this.bindSteeringWheelDrag();

    // Walkaround D-Pad pointer bindings (supports simultaneous diagonal directions)
    const recomputeWalkPad = () => {
      const x = (this.activeWalkDirs.has('right') ? 1 : 0) - (this.activeWalkDirs.has('left') ? 1 : 0);
      const y = (this.activeWalkDirs.has('up') ? 1 : 0) - (this.activeWalkDirs.has('down') ? 1 : 0);
      this.input.setWalkPad(x, y);
    };

    this.walkDpadEl?.querySelectorAll<HTMLButtonElement>('button[data-walk]').forEach((btn) => {
      const dir = btn.dataset.walk;
      if (!dir) return;
      const apply = (down: boolean) => {
        if (down) this.activeWalkDirs.add(dir);
        else this.activeWalkDirs.delete(dir);
        btn.classList.toggle('pressed', down);
        recomputeWalkPad();
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        apply(true);
      });
      const release = () => apply(false);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });
  }

  private bindHoldControl(id: string, cb: (pressed: boolean) => void): void {
    const el = document.getElementById(id);
    if (!el) return;
    const set = (down: boolean) => {
      el.classList.toggle('pressed', down);
      cb(down);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      set(true);
    });
    const end = () => set(false);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  private bindSteeringWheelDrag(): void {
    const box = document.getElementById('steer-wheel-box');
    if (!box) return;
    let activePtr: number | null = null;
    let startX = 0;
    let keySteerVal = 0;

    box.addEventListener('pointerdown', (e) => {
      if (this.walker.active) return;
      e.preventDefault();
      activePtr = e.pointerId;
      startX = e.clientX;
      box.setPointerCapture(e.pointerId);
      this.input.setWheelSteer(0);
    });

    box.addEventListener('pointermove', (e) => {
      if (activePtr !== e.pointerId) return;
      const dx = e.clientX - startX;
      this.input.setWheelSteer(Math.max(-1, Math.min(1, dx / 54)));
    });

    const release = (e: PointerEvent) => {
      if (activePtr !== e.pointerId) return;
      activePtr = null;
      this.input.setWheelSteer(null);
    };
    box.addEventListener('pointerup', release);
    box.addEventListener('pointercancel', release);
    box.addEventListener('lostpointercapture', release);

    // Keyboard ARIA slider interaction when #steer-wheel-box is focused
    box.addEventListener('keydown', (e) => {
      if (this.walker.active) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        keySteerVal = Math.max(-1, keySteerVal - 0.25);
        this.input.setWheelSteer(keySteerVal);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        keySteerVal = Math.min(1, keySteerVal + 0.25);
        this.input.setWheelSteer(keySteerVal);
      } else if (e.key === 'Home' || e.key === '0') {
        e.preventDefault();
        e.stopPropagation();
        keySteerVal = 0;
        this.input.setWheelSteer(null);
      }
    });

    box.addEventListener('blur', () => {
      keySteerVal = 0;
      this.input.setWheelSteer(null);
    });
  }

  private isStandaloneFullscreenPwa(): boolean {
    try {
      return Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches);
    } catch {
      return false;
    }
  }

  private isNativeFullscreen(): boolean {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
  }

  private async tryLockLandscape(): Promise<boolean> {
    const ori = screen?.orientation as (ScreenOrientation & { lock?: (mode: string) => Promise<void> }) | undefined;
    if (!ori || typeof ori.lock !== 'function') return false;
    try {
      await ori.lock('landscape');
      return true;
    } catch {
      return false;
    }
  }

  private unlockOrientation(): void {
    const ori = screen?.orientation as (ScreenOrientation & { unlock?: () => void }) | undefined;
    if (!ori || typeof ori.unlock !== 'function') return;
    try {
      ori.unlock();
    } catch {
      // Ignore browsers where unlock is unavailable
    }
  }

  private syncCanvasViewport(): void {
    const wrap = document.querySelector<HTMLElement>('.canvas-wrap');
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.viewportW = rect.width;
      this.viewportH = rect.height;
      this.renderer?.setViewportSize(rect.width, rect.height);
      this.lastIdleRenderMs = 0;
      this.wakeLoopNow();
    }
  }

  private syncFullscreenButtonUi(): void {
    const btn = document.getElementById('btn-fullscreen');
    if (!btn) return;
    const t = this.t();
    const label = this.isFullscreen ? t.header.fullscreenExit : t.header.fullscreenEnter;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    btn.innerHTML = this.isFullscreen
      ? `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>`
      : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;
  }

  private updateLandscapeHint(showOnPortrait = false): void {
    const bar = document.getElementById('landscape-hint-bar');
    if (!bar) return;
    const isPortraitPhone = window.innerHeight > window.innerWidth && window.innerWidth <= 900;
    if (!isPortraitPhone || this.landscapeHintDismissed || this.userExitedFullscreen) {
      bar.classList.remove('visible');
      return;
    }
    if (showOnPortrait) {
      bar.classList.add('visible');
    }
  }

  private removeAutoFullscreenListeners(): void {
    if (this.boundAutoFsPointer) {
      window.removeEventListener('click', this.boundAutoFsPointer, true);
      window.removeEventListener('touchend', this.boundAutoFsPointer, true);
    }
    if (this.boundAutoFsKey) {
      window.removeEventListener('keydown', this.boundAutoFsKey, true);
    }
  }

  private shouldSkipAutoFullscreenTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        '#btn-fullscreen, #btn-lang-trigger, #lang-menu, #btn-open-auth, #btn-dismiss-landscape, #btn-retry-landscape, #curriculum-guide, a[href="#curriculum-guide"], .app-footer'
      )
    );
  }

  private async enterFullscreenLandscape(manual = false): Promise<void> {
    if (this.isAttemptingFullscreen) return;
    if (!manual && (this.userExitedFullscreen || this.autoFullscreenAttempted)) return;

    const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    if (!manual && ua && !ua.isActive) return;

    if (manual) {
      this.userExitedFullscreen = false;
      this.landscapeHintDismissed = false;
    } else {
      this.autoFullscreenAttempted = true;
      this.removeAutoFullscreenListeners();
    }

    const doc = document as Document & { webkitFullscreenEnabled?: boolean };
    const canFs = doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true;
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    this.isAttemptingFullscreen = true;
    try {
      if (canFs && !this.isNativeFullscreen()) {
        if (typeof el.requestFullscreen === 'function') {
          try {
            await el.requestFullscreen({ navigationUI: 'hide' });
          } catch (err) {
            // Fallback for older browsers rejecting FullscreenOptions dictionary
            if (err instanceof TypeError) {
              await el.requestFullscreen();
            }
          }
        } else if (typeof el.webkitRequestFullscreen === 'function') {
          await el.webkitRequestFullscreen();
        }
      }

      const locked = await this.tryLockLandscape();
      if (!locked && window.innerHeight > window.innerWidth) {
        this.updateLandscapeHint(true);
      } else {
        this.updateLandscapeHint(false);
      }
      globalThis.setTimeout(() => this.syncCanvasViewport(), 120);
    } catch {
      // Gracefully handle browser/platform restrictions without console errors
      if (window.innerHeight > window.innerWidth) {
        this.updateLandscapeHint(true);
      }
    } finally {
      this.isAttemptingFullscreen = false;
    }
  }

  private async toggleFullscreen(): Promise<void> {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      if (!this.isNativeFullscreen()) {
        await this.enterFullscreenLandscape(true);
      } else {
        this.userExitedFullscreen = true;
        this.removeAutoFullscreenListeners();
        this.unlockOrientation();
        if (typeof doc.exitFullscreen === 'function') await doc.exitFullscreen();
        else if (typeof doc.webkitExitFullscreen === 'function') await doc.webkitExitFullscreen();
        this.updateLandscapeHint(false);
      }
    } catch {
      // Ignore user gesture / browser restrictions gracefully
    }
  }

  private startLesson(lessonId: LessonId, resetAudio: boolean, skipUiSync = false): void {
    this.activeLesson = lessonId;
    const spawn = getLessonSpawn(lessonId);
    const useQuick = spawn.forceRealistic ? false : this.quickStart;
    this.vehicle = createInitialVehicleState(spawn.x, spawn.y, spawn.heading, useQuick);
    this.walker = { active: false, x: spawn.x, y: spawn.y + 2.2, heading: spawn.heading, walkPhase: 0 };
    this.lesson = createLessonRuntime(lessonId, this.campus, this.progress.discoveredLandmarks);
    this.brakeHoldUntilSec = 0;
    this.interiorGlance = 'center';
    this.lookLRAnimAtSec = -10;
    this.checklistCollapsed = useQuick;
    this.renderer?.resetCamera(spawn.x, spawn.y, spawn.heading, this.cameraMode);
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 1000;
    if (resetAudio) {
      if (useQuick) {
        this.audio.playIgnitionStart(VEHICLES[this.activeVehicle].powertrain);
      } else {
        this.audio.stopEngineLoop();
      }
    }
    this.toastUntilSec = 0;
    if (!skipUiSync) {
      this.hideResultOverlay();
      this.updateToastDom();
      this.syncCockpitUi();
    }
  }

  private selectVehicle(vid: VehicleId, keepPosition: boolean): void {
    this.activeVehicle = vid;
    this.progress.lastVehicle = vid;
    saveProgress(this.getProfileKey(), this.progress);

    if (!keepPosition) {
      this.startLesson(this.activeLesson, true);
    } else if (this.vehicle.engineOn) {
      this.audio.playIgnitionStart(VEHICLES[vid].powertrain);
    }

    const vName = this.t().vehicles.items[vid].name;
    const hdrLabel = document.getElementById('hdr-vehicle-label');
    if (hdrLabel) hdrLabel.textContent = vName;
    document
      .getElementById('btn-open-garage')
      ?.setAttribute('aria-label', `${vName} — ${this.t().vehicles.selectVehicle}`);
    this.syncCockpitUi();
  }

  private handleKeyAction(action: string): void {
    switch (action) {
      case 'ignition':
        this.toggleIgnition();
        break;
      case 'parkingBrake':
        this.toggleParkingBrake();
        break;
      case 'gearP':
        this.shiftGear('P');
        break;
      case 'gearR':
        this.shiftGear('R');
        break;
      case 'gearN':
        this.shiftGear('N');
        break;
      case 'gearD':
        this.shiftGear('D');
        break;
      case 'leftSignal':
        this.toggleSignal('left');
        break;
      case 'rightSignal':
        this.toggleSignal('right');
        break;
      case 'hazard':
        this.toggleSignal('hazard');
        break;
      case 'headlights':
        this.vehicle.headlights = !this.vehicle.headlights;
        this.audio.playClick(640, 0.04, 0.07);
        this.syncCockpitUi();
        break;
      case 'horn':
        this.audio.playHorn(VEHICLES[this.activeVehicle].powertrain);
        break;
      case 'toggleWalk':
        this.toggleWalkMode();
        break;
      case 'cycleCamera':
        this.cycleCameraMode();
        break;
      case 'toggleInterior':
        this.toggleInteriorView();
        break;
      case 'glanceLeft':
        this.setInteriorGlance('left', true);
        break;
      case 'glanceRight':
        this.setInteriorGlance('right', true);
        break;
      case 'glanceBack':
        this.setInteriorGlance('back', true);
        break;
      case 'lookLR':
        this.performLookLR();
        break;
      case 'seatbelt':
        this.vehicle.seatbeltOn = !this.vehicle.seatbeltOn;
        this.audio.playSeatbelt();
        this.syncCockpitUi();
        break;
    }
  }

  private toggleIgnition(): void {
    const t = this.t();
    const spec = VEHICLES[this.activeVehicle];

    if (this.vehicle.engineOn) {
      if (Math.abs(this.vehicle.speed) > 0.4) {
        this.showToast(t.modes.stopVehicleFirst, 'warn');
        return;
      }
      this.vehicle.engineOn = false;
      this.audio.stopEngineLoop();
      this.audio.playClick(340, 0.07, 0.09);
      this.syncCockpitUi();
      return;
    }

    // Authentic safety interlock checks!
    const brakePressed = this.input.sample().brake > 0.2 || this.simTimeSec < this.brakeHoldUntilSec;
    if (this.vehicle.gear !== 'P' && this.vehicle.gear !== 'N') {
      this.showToast(t.startup.hints.needGearP, 'warn');
      this.audio.playClick(260, 0.08, 0.1);
      return;
    }
    if (!brakePressed) {
      this.showToast(t.startup.hints.needBrake, 'warn');
      this.audio.playClick(260, 0.08, 0.1);
      return;
    }

    this.vehicle.engineOn = true;
    this.brakeHoldUntilSec = 0;
    this.audio.playIgnitionStart(spec.powertrain);
    this.showToast(
      spec.powertrain === 'hybrid' ? `${t.cockpit.engineReady} — ${t.startup.complete}` : t.startup.complete,
      'ok'
    );
    this.syncCockpitUi();
  }

  private shiftGear(next: Gear): void {
    if (this.walker.active) return;
    if ((next === 'P' || next === 'R') && Math.abs(this.vehicle.speed) > 1.0) {
      this.showToast(this.t().modes.stopVehicleFirst, 'warn');
      return;
    }
    if (next === 'D' && this.vehicle.speed < -1.0) {
      this.showToast(this.t().modes.stopVehicleFirst, 'warn');
      return;
    }
    this.vehicle.gear = next;
    this.audio.playClick(520, 0.045, 0.08);
    if (next === 'D' && this.vehicle.engineOn && !this.vehicle.parkingBrake) {
      // Auto-collapse checklist cleanly once all 7 steps are complete
      if (getStartupChecklistStatus(this.vehicle).allComplete) {
        this.checklistCollapsed = true;
      }
    }
    this.syncCockpitUi();
  }

  private toggleParkingBrake(): void {
    if (this.walker.active) return;
    this.vehicle.parkingBrake = !this.vehicle.parkingBrake;
    const spec = VEHICLES[this.activeVehicle];
    if (spec.powertrain === 'diesel') {
      this.audio.playAirBrakeHiss();
    } else {
      this.audio.playClick(this.vehicle.parkingBrake ? 420 : 640, 0.06, 0.1);
    }
    if (!this.vehicle.parkingBrake && this.vehicle.gear === 'D' && getStartupChecklistStatus(this.vehicle).allComplete) {
      this.checklistCollapsed = true;
    }
    this.syncCockpitUi();
  }

  private toggleSignal(which: 'left' | 'right' | 'hazard'): void {
    if (which === 'left') {
      this.vehicle.leftSignal = !this.vehicle.leftSignal;
      if (this.vehicle.leftSignal) {
        this.vehicle.rightSignal = false;
        this.vehicle.hazard = false;
      }
    } else if (which === 'right') {
      this.vehicle.rightSignal = !this.vehicle.rightSignal;
      if (this.vehicle.rightSignal) {
        this.vehicle.leftSignal = false;
        this.vehicle.hazard = false;
      }
    } else {
      this.vehicle.hazard = !this.vehicle.hazard;
      if (this.vehicle.hazard) {
        this.vehicle.leftSignal = false;
        this.vehicle.rightSignal = false;
      }
    }
    this.audio.playClick(950, 0.03, 0.06);
    this.syncCockpitUi();
  }

  private performLookLR(): void {
    triggerSafetyLookLR(this.lesson, this.simTimeSec);
    this.lookLRAnimAtSec = this.simTimeSec;
    this.interiorGlance = 'center';
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 2000;
    this.audio.playClick(880, 0.04, 0.07);
    this.showToast(this.t().deductions.safetyCheckOk, 'ok');
    this.syncCockpitUi();
  }

  private toggleWalkMode(): void {
    const t = this.t();
    if (!this.walker.active) {
      if (Math.abs(this.vehicle.speed) > 0.3) {
        this.showToast(t.modes.stopToExit, 'warn');
        return;
      }
      // Step out to a verified collision-free spot beside the vehicle
      const spec = VEHICLES[this.activeVehicle];
      const exitPos = findSafeWalkExit(this.vehicle, spec, this.campus);
      this.walker.active = true;
      this.walker.x = exitPos.x;
      this.walker.y = exitPos.y;
      this.walker.heading = this.vehicle.heading;
      this.vehicle.parkingBrake = true;
      this.audio.playDoorLock();
      this.showToast(t.modes.walkHint, 'ok', 4.5);
    } else {
      this.boardNearbyVehicle();
    }
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 2000;
    this.syncCockpitUi();
  }

  private boardNearbyVehicle(): void {
    if (!this.walker.active) return;
    if (this.nearbyBoardVehicle && this.nearbyBoardVehicle !== this.activeVehicle) {
      const targetId = this.nearbyBoardVehicle;
      const spot = VEHICLES[targetId].paddockSpot;
      this.activeVehicle = targetId;
      this.progress.lastVehicle = targetId;
      saveProgress(this.getProfileKey(), this.progress);
      this.vehicle = createInitialVehicleState(spot.x, spot.y, spot.heading, this.quickStart);
      const t = this.t();
      const vName = t.vehicles.items[targetId].name;
      const hdrLabel = document.getElementById('hdr-vehicle-label');
      if (hdrLabel) hdrLabel.textContent = vName;
      document
        .getElementById('btn-open-garage')
        ?.setAttribute('aria-label', `${vName} — ${t.vehicles.selectVehicle}`);
      this.showToast(`${t.modes.boardNearest}: ${vName}`, 'ok');
    } else {
      this.showToast(this.t().modes.boardCar, 'ok', 1.8);
    }
    this.walker.active = false;
    this.activeWalkDirs.clear();
    this.input.setWalkPad(0, 0);
    this.audio.playDoorLock();
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 2000;
    this.syncCockpitUi();
  }

  private isInteriorCamera(): boolean {
    return this.cameraMode === 'cockpit' || this.cameraMode === 'cabin';
  }

  private setCameraMode(mode: CameraMode): void {
    if (mode === 'cockpit' || mode === 'cabin') {
      if (this.walker.active) {
        this.boardNearbyVehicle();
      }
      this.lastInteriorCamera = mode;
    } else {
      this.lastExteriorCamera = mode;
      this.interiorGlance = 'center';
      this.lookLRAnimAtSec = -10;
    }
    this.cameraMode = mode;
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 1800;
    this.audio.playClick(mode === 'cockpit' || mode === 'cabin' ? 840 : 720, 0.04, 0.06);
    this.syncCockpitUi();
    this.wakeLoopNow();
  }

  private toggleInteriorView(): void {
    if (!this.walker.active && this.isInteriorCamera()) {
      this.setCameraMode(this.lastExteriorCamera);
    } else {
      this.setCameraMode(this.lastInteriorCamera);
    }
  }

  private setInteriorGlance(dir: InteriorGlance, toggleOff = false): void {
    if (this.walker.active || !this.isInteriorCamera()) return;
    this.lookLRAnimAtSec = -10;
    this.interiorGlance = toggleOff && this.interiorGlance === dir ? 'center' : dir;
    this.lastIdleRenderMs = 0;
    this.activeUntilMs = performance.now() + 1600;
    this.audio.playClick(dir === 'center' ? 680 : 790, 0.03, 0.05);
    this.syncCockpitUi();
    this.wakeLoopNow();
  }

  private cycleCameraMode(): void {
    const order: CameraMode[] = ['heading-up', 'cockpit', 'cabin', 'north-up', 'overview'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.interiorGlance = 'center';
    this.setCameraMode(next);
  }

  private showToast(msg: string, kind: 'ok' | 'warn' | 'deduct', durationSec = 2.8): void {
    this.toastMessage = msg;
    this.toastKind = kind;
    this.toastUntilSec = this.simTimeSec + durationSec;
    this.updateToastDom();
  }

  private updateToastDom(): void {
    if (!this.toastEl) return;
    const visible = Boolean(this.toastMessage && this.simTimeSec < this.toastUntilSec);
    this.toastEl.className = `toast-pill${visible ? ` visible ${this.toastKind}` : ''}`;
    this.toastEl.textContent = visible ? this.toastMessage : '';
  }

  private handleChecklistStepClick(stepKey: string): void {
    switch (stepKey) {
      case 'door':
        this.vehicle.doorLocked = true;
        this.audio.playDoorLock();
        break;
      case 'mirror':
        this.vehicle.mirrorsAdjusted = true;
        this.audio.playClick(640, 0.05, 0.08);
        break;
      case 'seatbelt':
        this.vehicle.seatbeltOn = true;
        this.audio.playSeatbelt();
        break;
      case 'brake':
        this.brakeHoldUntilSec = this.simTimeSec + 15.0;
        this.audio.playClick(420, 0.05, 0.08);
        break;
      case 'gearP':
        this.shiftGear('P');
        break;
      case 'ignition':
        if (this.vehicle.gear !== 'P') this.vehicle.gear = 'P';
        if (this.input.sample().brake < 0.2 && this.simTimeSec >= this.brakeHoldUntilSec) {
          this.showToast(this.t().startup.hints.needBrake, 'warn');
        } else {
          this.toggleIgnition();
        }
        break;
      case 'releaseGo':
        if (!this.vehicle.engineOn) {
          this.showToast(this.t().startup.hints.needIgnition, 'warn');
          return;
        }
        if (this.vehicle.parkingBrake) this.toggleParkingBrake();
        if (this.vehicle.gear !== 'D') this.shiftGear('D');
        break;
    }
    this.syncCockpitUi();
  }

  private syncCockpitUi(): void {
    this.lastIdleRenderMs = 0;
    const t = this.t();
    const spec = VEHICLES[this.activeVehicle];
    const lessonMeta = t.lessons.items[this.activeLesson];

    if (this.lessonTitleEl) this.lessonTitleEl.textContent = lessonMeta.title;
    if (this.lessonObjEl) this.lessonObjEl.textContent = lessonMeta.objective;

    if (this.scoreBadgeEl) {
      const s = this.lesson.score;
      this.scoreBadgeEl.textContent =
        this.activeLesson === 'free-roam'
          ? `${this.lesson.discoveredLandmarks.size}/${this.campus.landmarks.length}`
          : `${s}`;
      this.scoreBadgeEl.className = `score-badge${s < 70 ? ' danger' : s < 90 ? ' warn' : ''}`;
    }

    const startModeBtn = document.getElementById('btn-start-mode');
    if (startModeBtn) {
      startModeBtn.textContent = this.quickStart ? t.cockpit.quickStart : t.cockpit.realisticStart;
      startModeBtn.classList.toggle('active', !this.quickStart);
    }

    const inInterior = !this.walker.active && this.isInteriorCamera();
    const camBtn = document.getElementById('btn-cam-mode');
    if (camBtn) {
      const camLabel =
        this.cameraMode === 'heading-up'
          ? t.camera.headingUp
          : this.cameraMode === 'cockpit'
            ? t.camera.cockpit
            : this.cameraMode === 'cabin'
              ? t.camera.cabin
              : this.cameraMode === 'north-up'
                ? t.camera.northUp
                : t.camera.overview;
      camBtn.textContent = `${t.camera.label}: ${camLabel}`;
    }

    const intChip = document.getElementById('btn-interior-view');
    if (intChip) {
      intChip.classList.toggle('active', inInterior);
      intChip.setAttribute('aria-pressed', String(inInterior));
    }
    const intChipLbl = document.getElementById('interior-btn-label');
    if (intChipLbl) {
      intChipLbl.textContent = inInterior ? t.camera.exteriorBtn : t.camera.interiorBtn;
    }

    const intBar = document.getElementById('interior-hud-bar');
    if (intBar) {
      intBar.classList.toggle('visible', inInterior);
      intBar.querySelectorAll<HTMLButtonElement>('[data-set-cam]').forEach((btn) => {
        const active = btn.dataset.setCam === this.cameraMode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      intBar.querySelectorAll<HTMLButtonElement>('[data-glance]').forEach((btn) => {
        const active = btn.dataset.glance === this.interiorGlance;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    document.getElementById('btn-wheel-guide')?.classList.toggle('active', this.showWheelGuide);

    // Gear rack highlight
    document.querySelectorAll<HTMLButtonElement>('.gear-btn').forEach((btn) => {
      const g = btn.dataset.gear;
      const isAct = g === this.vehicle.gear;
      btn.className = `gear-btn${isAct ? ` active gear-${(g || '').toLowerCase()}` : ''}`;
      btn.setAttribute('aria-pressed', String(isAct));
    });

    // Ignition button
    if (this.ignitionBtn && this.ignitionLabelEl) {
      this.ignitionBtn.classList.toggle('on', this.vehicle.engineOn);
      this.ignitionBtn.setAttribute('aria-pressed', String(this.vehicle.engineOn));
      if (this.vehicle.engineOn) {
        this.ignitionLabelEl.textContent =
          spec.powertrain === 'hybrid' ? t.cockpit.engineReady : t.cockpit.engineRun;
      } else {
        this.ignitionLabelEl.textContent =
          spec.powertrain === 'hybrid' ? t.cockpit.powerBtn : t.cockpit.startBtn;
      }
    }

    // Parking brake
    if (this.pbrakeBtn && this.pbrakeLabelEl) {
      this.pbrakeBtn.classList.toggle('engaged', this.vehicle.parkingBrake);
      this.pbrakeBtn.setAttribute('aria-pressed', String(this.vehicle.parkingBrake));
      this.pbrakeLabelEl.textContent = this.vehicle.parkingBrake
        ? t.cockpit.pbEngaged
        : t.cockpit.pbReleased;
    }

    // Aux signals
    document.getElementById('btn-sig-left')?.classList.toggle('active', this.vehicle.leftSignal);
    document.getElementById('btn-sig-right')?.classList.toggle('active', this.vehicle.rightSignal);
    document.getElementById('btn-hazard')?.classList.toggle('active', this.vehicle.hazard);
    document.getElementById('btn-lights')?.classList.toggle('active-sky', this.vehicle.headlights);
    const dockIntBtn = document.getElementById('btn-dock-interior');
    if (dockIntBtn) {
      dockIntBtn.classList.toggle('active-sky', inInterior);
      dockIntBtn.setAttribute('aria-pressed', String(inInterior));
    }
    const dockIntLbl = document.getElementById('dock-interior-label');
    if (dockIntLbl) {
      dockIntLbl.textContent = inInterior ? t.camera.exteriorBtn : t.camera.interiorBtn;
    }
    document.getElementById('btn-toggle-walk')?.classList.toggle('active-sky', this.walker.active);
    if (this.walkToggleLabelEl) {
      this.walkToggleLabelEl.textContent = this.walker.active ? t.modes.boardCar : t.modes.exitCar;
    }

    // Swap driving vs walking controls cleanly
    this.walkDpadEl?.classList.toggle('active', this.walker.active);
    if (this.driveSteerColEl) this.driveSteerColEl.style.display = this.walker.active ? 'none' : 'flex';
    const wheelBox = document.getElementById('steer-wheel-box');
    if (wheelBox) wheelBox.style.display = this.walker.active ? 'none' : 'flex';
    if (this.pedalZoneEl) this.pedalZoneEl.style.opacity = this.walker.active ? '0.35' : '1';

    // Gyro button badge
    if (this.gyroBtnEl && this.gyroBtnTextEl) {
      const gyroOn = this.input.isGyroOrVirtualActive();
      this.gyroBtnEl.classList.toggle('active', gyroOn);
      this.gyroBtnTextEl.textContent = gyroOn
        ? `${t.gyro.tiltAngle}: ${Math.round(this.input.getCurrentTiltDeg())}°`
        : t.gyro.title;
    }

    // Visual feedback for mouse brake hold latch
    const brakeBtn = document.getElementById('btn-brake');
    if (brakeBtn) {
      brakeBtn.classList.toggle('pressed', this.touchBrakeHeld || this.simTimeSec < this.brakeHoldUntilSec);
    }

    // Startup Checklist Card visibility & steps
    const status = getStartupChecklistStatus(this.vehicle);
    const brakeActive = status.brake || this.simTimeSec < this.brakeHoldUntilSec;
    const showChecklistCard =
      !this.walker.active && (this.activeLesson === 'engine-start' || !this.vehicle.engineOn || !status.allComplete);

    if (this.checklistCardEl) {
      this.checklistCardEl.style.display = showChecklistCard ? 'block' : 'none';
    }
    const toggleBtn = document.getElementById('btn-toggle-checklist');
    if (toggleBtn) {
      toggleBtn.textContent = this.checklistCollapsed ? '+' : '—';
      toggleBtn.setAttribute('aria-expanded', String(!this.checklistCollapsed));
    }

    if (this.checklistListEl) {
      this.checklistListEl.style.display = this.checklistCollapsed ? 'none' : 'flex';
      if (!this.checklistCollapsed && showChecklistCard) {
        const steps = [
          { key: 'door', label: t.startup.steps.door, done: status.door },
          { key: 'mirror', label: t.startup.steps.mirror, done: status.mirror },
          { key: 'seatbelt', label: t.startup.steps.seatbelt, done: status.seatbelt },
          { key: 'brake', label: t.startup.steps.brake, done: brakeActive },
          { key: 'gearP', label: t.startup.steps.gearP, done: status.gearP },
          { key: 'ignition', label: t.startup.steps.ignition, done: status.ignition },
          { key: 'releaseGo', label: t.startup.steps.releaseGo, done: status.releaseGo }
        ];
        const firstIncomplete = steps.findIndex((s) => !s.done);
        const existingBtns = this.checklistListEl.querySelectorAll<HTMLButtonElement>('.startup-step');
        if (existingBtns.length === steps.length) {
          steps.forEach((s, i) => {
            const btn = existingBtns[i];
            btn.className = `startup-step${s.done ? ' done' : i === firstIncomplete ? ' next-focus' : ''}`;
            const mark = btn.querySelector('.step-mark');
            if (mark) mark.textContent = s.done ? '✓' : String(i + 1);
            const labelSpan = btn.children[1];
            if (labelSpan && labelSpan.textContent !== s.label) labelSpan.textContent = s.label;
          });
        } else {
          this.checklistListEl.innerHTML = steps
            .map(
              (s, i) => `
              <li>
                <button
                  type="button"
                  class="startup-step${s.done ? ' done' : i === firstIncomplete ? ' next-focus' : ''}"
                  data-step="${s.key}"
                >
                  <span class="step-mark" aria-hidden="true">${s.done ? '✓' : i + 1}</span>
                  <span>${escapeHtml(s.label)}</span>
                </button>
              </li>
            `
            )
            .join('');
        }
      }
    }
  }

  private showResultOverlay(): void {
    if (!this.resultOverlayEl) return;
    this.input.clearAllTransientInputs();
    this.activeWalkDirs.clear();
    this.touchBrakeHeld = false;

    const t = this.t();
    const passed = this.lesson.status === 'passed';
    const titleEl = document.getElementById('result-title');
    const scoreEl = document.getElementById('result-score');
    const dedEl = document.getElementById('result-deductions');

    if (titleEl) titleEl.textContent = passed ? t.lessons.passedTitle : t.lessons.failedTitle;
    if (scoreEl) {
      scoreEl.textContent = `${this.lesson.score} / 100`;
      scoreEl.className = `result-score ${passed ? 'passed' : 'failed'}`;
    }
    if (dedEl) {
      dedEl.innerHTML =
        this.lesson.deductions.length === 0
          ? `<li style="background:var(--accent-emerald-bg);color:var(--accent-emerald-ink)">✓ 100 / 100</li>`
          : this.lesson.deductions
              .map((d) => `<li>${escapeHtml(t.deductions[d.key])}</li>`)
              .join('');
    }
    this.resultOverlayEl.classList.add('open');
    document.getElementById('btn-result-retry')?.focus();
  }

  private hideResultOverlay(): void {
    this.resultOverlayEl?.classList.remove('open');
  }

  // ========================================================================
  // Modal Dialogs (Courses + Campus Explorer, Vehicle Garage, Gyro, Auth)
  // ========================================================================

  private showModal(kind: ModalKind): void {
    this.input.clearAllTransientInputs();
    this.activeWalkDirs.clear();
    this.touchBrakeHeld = false;
    if (this.openModal === 'none') {
      this.modalOpenerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    this.openModal = kind;
    this.renderModalContent();
    document.getElementById('modal-backdrop')?.classList.add('open');
    document.getElementById('btn-modal-close')?.focus();
  }

  private closeModal(): void {
    this.openModal = 'none';
    document.getElementById('modal-backdrop')?.classList.remove('open');
    if (this.modalOpenerEl && this.modalOpenerEl.isConnected) {
      this.modalOpenerEl.focus();
    }
    this.modalOpenerEl = null;
  }

  private renderModalContent(): void {
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    if (!titleEl || !bodyEl) return;

    const t = this.t();

    if (this.openModal === 'courses') {
      titleEl.textContent = `${t.lessons.sectionTitle} & ${t.explore.title}`;
      const lessonsHtml = LESSON_ORDER.map((lid) => {
        const meta = t.lessons.items[lid];
        const cleared = this.progress.clearedLessons.includes(lid);
        const rawBest = this.progress.bestScores[lid];
        const safeBest = typeof rawBest === 'number' && Number.isFinite(rawBest) ? Math.round(rawBest) : 100;
        return `
          <button type="button" class="select-card${lid === this.activeLesson ? ' selected' : ''}" data-pick-lesson="${lid}">
            <div class="select-card-head">
              <span class="select-card-title">${escapeHtml(meta.title)}</span>
              <span class="pill-tag${cleared ? ' cleared' : ''}">${cleared ? `✓ ${escapeHtml(String(safeBest))}` : escapeHtml(meta.badge)}</span>
            </div>
            <p class="select-card-desc">${escapeHtml(meta.description)}</p>
          </button>
        `;
      }).join('');

      const landmarksHtml = this.campus.landmarks
        .map((lm) => {
          const lMeta = t.explore.landmarks[lm.id];
          const found = this.lesson.discoveredLandmarks.has(lm.id);
          return `
            <button type="button" class="select-card" data-jump-landmark="${lm.id}">
              <div class="select-card-head">
                <span class="select-card-title">${escapeHtml(lMeta.name)}</span>
                <span class="pill-tag${found ? ' cleared' : ''}">${found ? '✓' : escapeHtml(t.explore.tapToTeleport)}</span>
              </div>
              <p class="select-card-desc">${escapeHtml(lMeta.summary)}</p>
            </button>
          `;
        })
        .join('');

      bodyEl.innerHTML = `
        <div class="card-grid">${lessonsHtml}</div>
        <h3 style="margin:6px 0 0;font-size:0.95rem">${escapeHtml(t.explore.title)} (${this.lesson.discoveredLandmarks.size}/${this.campus.landmarks.length})</h3>
        <div class="card-grid">${landmarksHtml}</div>
      `;

      bodyEl.querySelectorAll<HTMLButtonElement>('[data-pick-lesson]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lid = btn.dataset.pickLesson as LessonId;
          this.quickStart = lid !== 'engine-start';
          this.startLesson(lid, true);
          this.closeModal();
        });
      });

      bodyEl.querySelectorAll<HTMLButtonElement>('[data-jump-landmark]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lmId = btn.dataset.jumpLandmark as LandmarkId;
          const lm = this.campus.landmarks.find((l) => l.id === lmId);
          if (!lm) return;
          this.activeLesson = 'free-roam';
          this.quickStart = true;
          this.vehicle = createInitialVehicleState(lm.spawnX, lm.spawnY, lm.spawnHeading, true);
          this.walker.active = false;
          this.lesson = createLessonRuntime('free-roam', this.campus, this.progress.discoveredLandmarks);
          this.renderer?.resetCamera(lm.spawnX, lm.spawnY, lm.spawnHeading, this.cameraMode);
          this.audio.playIgnitionStart(VEHICLES[this.activeVehicle].powertrain);
          this.syncCockpitUi();
          this.closeModal();
        });
      });
    } else if (this.openModal === 'garage') {
      titleEl.textContent = t.vehicles.sectionTitle;
      bodyEl.innerHTML = `<div class="card-grid">${VEHICLE_ORDER.map((vid) => {
        const v = VEHICLES[vid];
        const vi = t.vehicles.items[vid];
        const diffLabel =
          v.innerDiffLevel === 'small'
            ? t.vehicles.innerDiffSmall
            : v.innerDiffLevel === 'medium'
              ? t.vehicles.innerDiffMedium
              : t.vehicles.innerDiffLarge;
        return `
          <button type="button" class="select-card${vid === this.activeVehicle ? ' selected' : ''}" data-pick-vehicle="${vid}">
            <div class="select-card-head">
              <span class="select-card-title">${escapeHtml(vi.name)}</span>
              <span class="pill-tag">${escapeHtml(vi.powertrain)}</span>
            </div>
            <p class="select-card-desc">${escapeHtml(vi.note)}</p>
            <div class="spec-row">
              <span>${escapeHtml(t.vehicles.specLength)} ${v.length.toFixed(1)}m</span>
              <span>${escapeHtml(t.vehicles.specWidth)} ${v.width.toFixed(2)}m</span>
              <span>${escapeHtml(t.vehicles.specWheelbase)} ${v.wheelbase.toFixed(2)}m</span>
              <span>${escapeHtml(t.vehicles.specInnerDiff)}: ${escapeHtml(diffLabel)}</span>
            </div>
          </button>
        `;
      }).join('')}</div>`;

      bodyEl.querySelectorAll<HTMLButtonElement>('[data-pick-vehicle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const vid = btn.dataset.pickVehicle as VehicleId;
          this.selectVehicle(vid, false);
          this.closeModal();
        });
      });
    } else if (this.openModal === 'gyro') {
      titleEl.textContent = t.gyro.title;
      const gStatus = this.input.getGyroStatus();
      const gSettings = this.input.getGyroSettings();
      const statusText =
        gStatus === 'active'
          ? t.gyro.statusActive
          : gStatus === 'unavailable'
            ? t.gyro.statusUnavailable
            : gStatus === 'denied'
              ? t.gyro.statusDenied
              : t.gyro.statusInactive;
      const tilt = Math.round(this.input.getCurrentTiltDeg());
      const pct = Math.max(4, Math.min(96, 50 + tilt * 1.1));

      bodyEl.innerHTML = `
        <p style="margin:0;color:var(--text-secondary)">${escapeHtml(t.gyro.desc)}</p>
        <div class="hud-card" style="box-shadow:none">
          <div style="font-weight:700;margin-bottom:8px" id="gyro-status-line">${escapeHtml(statusText)}</div>
          <div class="gyro-level-track" aria-hidden="true">
            <div class="gyro-level-center"></div>
            <div class="gyro-level-dot" id="gyro-modal-dot" style="left:${pct}%"></div>
          </div>
          <div style="margin-top:6px;font-family:var(--font-mono);font-size:0.82rem;text-align:center" id="gyro-modal-angle">
            ${escapeHtml(t.gyro.tiltAngle)}: ${tilt}°
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="hdr-btn hdr-btn-primary" id="btn-gyro-toggle">
            ${escapeHtml(this.input.isGyroEnabled() ? t.gyro.disable : t.gyro.enable)}
          </button>
          <button type="button" class="hdr-btn" id="btn-gyro-cal">${escapeHtml(t.gyro.calibrate)}</button>
        </div>

        <label class="slider-field">
          <span>${escapeHtml(t.gyro.sensitivity)}: <strong id="gyro-sens-val">${gSettings.sensitivity.toFixed(2)}x</strong></span>
          <input type="range" id="gyro-sens-input" min="0.6" max="2.0" step="0.05" value="${gSettings.sensitivity}" />
        </label>

        <label class="slider-field">
          <span>${escapeHtml(t.gyro.deadzone)}: <strong id="gyro-dead-val">${gSettings.deadzoneDeg}°</strong></span>
          <input type="range" id="gyro-dead-input" min="1" max="10" step="1" value="${gSettings.deadzoneDeg}" />
        </label>

        <div class="hud-card" style="box-shadow:none">
          <label class="slider-field">
            <span>${escapeHtml(t.gyro.virtualTest)}</span>
            <span style="font-size:0.76rem;font-weight:400;color:var(--text-muted)">${escapeHtml(t.gyro.virtualTestDesc)}</span>
            <input type="range" id="gyro-virtual-input" min="-35" max="35" step="1" value="${Math.round(this.input.getCurrentTiltDeg())}" />
          </label>
        </div>
      `;

      document.getElementById('btn-gyro-toggle')?.addEventListener('click', async () => {
        if (this.input.isGyroEnabled()) {
          this.input.disableGyro();
        } else {
          await this.input.enableGyro();
        }
      });

      document.getElementById('btn-gyro-cal')?.addEventListener('click', () => {
        this.input.calibrateGyro();
        const curTilt = Math.round(this.input.getCurrentTiltDeg());
        const angleEl = document.getElementById('gyro-modal-angle');
        const dotEl = document.getElementById('gyro-modal-dot');
        if (angleEl) angleEl.textContent = `${t.gyro.tiltAngle}: ${curTilt}°`;
        if (dotEl) dotEl.style.left = `${Math.max(4, Math.min(96, 50 + curTilt * 1.1))}%`;
        this.syncCockpitUi();
        this.showToast(t.gyro.calibrated, 'ok');
      });

      document.getElementById('gyro-sens-input')?.addEventListener('input', (e) => {
        const val = Number((e.target as HTMLInputElement).value);
        this.input.setGyroSettings({ sensitivity: val });
        const span = document.getElementById('gyro-sens-val');
        if (span) span.textContent = `${val.toFixed(2)}x`;
      });

      document.getElementById('gyro-dead-input')?.addEventListener('input', (e) => {
        const val = Number((e.target as HTMLInputElement).value);
        this.input.setGyroSettings({ deadzoneDeg: val });
        const span = document.getElementById('gyro-dead-val');
        if (span) span.textContent = `${val}°`;
      });

      const virt = document.getElementById('gyro-virtual-input') as HTMLInputElement | null;
      virt?.addEventListener('input', () => {
        const deg = Number(virt.value);
        this.input.setVirtualTilt(deg, Math.abs(deg) > 0);
        this.activeUntilMs = performance.now() + 2500;
        const curTilt = Math.round(this.input.getCurrentTiltDeg());
        const angleEl = document.getElementById('gyro-modal-angle');
        const dotEl = document.getElementById('gyro-modal-dot');
        if (angleEl) angleEl.textContent = `${t.gyro.tiltAngle}: ${curTilt}°`;
        if (dotEl) dotEl.style.left = `${Math.max(4, Math.min(96, 50 + curTilt * 1.1))}%`;
        this.syncCockpitUi();
      });
    } else if (this.openModal === 'auth') {
      titleEl.textContent = t.auth.modalTitle;
      const scores = Object.values(this.progress.bestScores).filter((v): v is number => typeof v === 'number');
      const best = scores.length > 0 ? Math.max(...scores) : 0;

      if (this.user) {
        bodyEl.innerHTML = `
          <div style="display:flex;align-items:center;gap:12px">
            ${
              this.user.picture
                ? `<img src="${escapeHtml(this.user.picture)}" alt="" width="48" height="48" style="border-radius:50%" referrerpolicy="no-referrer" />`
                : `<span class="hdr-avatar-fallback" style="width:48px;height:48px;font-size:1.2rem">${escapeHtml(this.user.name.slice(0, 1).toUpperCase())}</span>`
            }
            <div>
              <div style="font-size:0.78rem;color:var(--text-muted)">${escapeHtml(t.auth.signedInAs)}</div>
              <div style="font-weight:800;font-size:1rem">${escapeHtml(this.user.name)}</div>
              <div style="font-size:0.82rem;color:var(--text-secondary)">${escapeHtml(this.user.email)}</div>
            </div>
          </div>

          <h3 style="margin:4px 0 0;font-size:0.92rem">${escapeHtml(t.auth.recordsTitle)}</h3>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-num">${this.progress.clearedLessons.length}/5</div><div class="stat-lbl">${escapeHtml(t.auth.clearedCourses)}</div></div>
            <div class="stat-box"><div class="stat-num">${best}</div><div class="stat-lbl">${escapeHtml(t.auth.bestScore)}</div></div>
            <div class="stat-box"><div class="stat-num">${this.progress.discoveredLandmarks.length}/${this.campus.landmarks.length}</div><div class="stat-lbl">${escapeHtml(t.auth.landmarksFound)}</div></div>
          </div>

          <p style="margin:0;font-size:0.78rem;color:var(--text-muted)">${escapeHtml(t.auth.localOnlyNotice)}</p>
          <div>
            <button type="button" class="hdr-btn" id="btn-google-signout">${escapeHtml(t.header.signOut)}</button>
          </div>
        `;

        document.getElementById('btn-google-signout')?.addEventListener('click', () => {
          signOutGoogle();
          this.user = null;
          this.progress = loadProgress(this.getProfileKey());
          this.showToast(t.auth.signedOutToast, 'ok');
          this.closeModal();
          this.updateHeaderOnly();
        });
      } else {
        bodyEl.innerHTML = `
          <p style="margin:0;color:var(--text-secondary)">${escapeHtml(t.auth.subtitle)}</p>
          <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 0">
            <button type="button" class="hdr-btn hdr-btn-primary" id="btn-trigger-onetap" style="min-height:44px;padding:0 18px">
              ${escapeHtml(t.auth.oneTapPromptBtn)}
            </button>
            <div class="google-btn-slot" id="google-signin-button-slot"></div>
            <p style="margin:0;font-size:0.78rem;color:var(--text-muted);text-align:center" id="onetap-status-msg">
              ${escapeHtml(t.auth.oneTapFallbackHint)}
            </p>
          </div>
          <h3 style="margin:4px 0 0;font-size:0.92rem">${escapeHtml(t.header.guestLabel)} — ${escapeHtml(t.auth.recordsTitle)}</h3>
          <div class="stat-grid">
            <div class="stat-box"><div class="stat-num">${this.progress.clearedLessons.length}/5</div><div class="stat-lbl">${escapeHtml(t.auth.clearedCourses)}</div></div>
            <div class="stat-box"><div class="stat-num">${best}</div><div class="stat-lbl">${escapeHtml(t.auth.bestScore)}</div></div>
            <div class="stat-box"><div class="stat-num">${this.progress.discoveredLandmarks.length}/${this.campus.landmarks.length}</div><div class="stat-lbl">${escapeHtml(t.auth.landmarksFound)}</div></div>
          </div>
          <p style="margin:0;font-size:0.78rem;color:var(--text-muted)">${escapeHtml(t.auth.localOnlyNotice)}</p>
        `;

        const slot = document.getElementById('google-signin-button-slot');
        if (slot) {
          void renderGoogleSignInButton(
            slot,
            (profile) => this.handleGoogleSignedIn(profile),
            this.theme === 'dark',
            this.t().meta.htmlLang
          );
        }

        document.getElementById('btn-trigger-onetap')?.addEventListener('click', () => {
          void promptGoogleOneTap(
            (profile) => this.handleGoogleSignedIn(profile),
            () => {
              const statusEl = document.getElementById('onetap-status-msg');
              if (statusEl) {
                statusEl.textContent = t.auth.oneTapFallbackHint;
              }
            }
          );
        });
      }
    }
  }

  private handleGoogleSignedIn(profile: GoogleUserProfile): void {
    const prevGuestProgress = this.progress;
    this.user = profile;

    // Merge guest landmarks, cleared lessons, and best scores into the signed-in profile
    const saved = loadProgress(this.getProfileKey());
    const mergedLandmarks = new Set<LandmarkId>([
      ...saved.discoveredLandmarks,
      ...prevGuestProgress.discoveredLandmarks,
      ...this.lesson.discoveredLandmarks
    ]);
    const mergedCleared = new Set<LessonId>([
      ...saved.clearedLessons,
      ...prevGuestProgress.clearedLessons
    ]);
    const mergedScores: Partial<Record<LessonId, number>> = { ...saved.bestScores };
    for (const lid of LESSON_ORDER) {
      const a = saved.bestScores[lid];
      const b = prevGuestProgress.bestScores[lid];
      if (typeof a === 'number' && typeof b === 'number') {
        mergedScores[lid] = Math.max(a, b);
      } else if (typeof b === 'number') {
        mergedScores[lid] = b;
      }
    }

    saved.discoveredLandmarks = Array.from(mergedLandmarks);
    saved.clearedLessons = Array.from(mergedCleared);
    saved.bestScores = mergedScores;
    this.progress = saved;
    saveProgress(this.getProfileKey(), this.progress);

    this.showToast(`${this.t().auth.signedInToast}: ${profile.name}`, 'ok', 3.5);
    if (this.openModal === 'auth') {
      this.closeModal();
    }
    this.updateHeaderOnly();
  }

  // ========================================================================
  // Main 60fps Simulation & Rendering Loop
  // ========================================================================

  private wakeLoopNow(): void {
    if (!this.loopTick || this.loopTimerId === null) return;
    if (this.renderer?.isGpuBusy?.()) return;
    globalThis.clearTimeout(this.loopTimerId);
    this.loopTimerId = null;
    this.rafId = requestAnimationFrame(this.loopTick);
  }

  private startLoop(): void {
    this.lastFrameMs = performance.now();
    const scheduleNext = (delayMs: number) => {
      if (delayMs > 0) {
        if (this.loopTimerId !== null) globalThis.clearTimeout(this.loopTimerId);
        this.loopTimerId = globalThis.setTimeout(() => {
          this.loopTimerId = null;
          this.rafId = requestAnimationFrame(tick);
        }, delayMs) as unknown as number;
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (nowMs: number) => {
      const uiOverlayOpen =
        this.openModal !== 'none' ||
        Boolean(document.getElementById('lang-menu')?.classList.contains('open')) ||
        Boolean(this.resultOverlayEl?.classList.contains('open'));

      if (document.hidden || (this.firstFrameDone && uiOverlayOpen)) {
        this.lastFrameMs = nowMs;
        scheduleNext(uiOverlayOpen ? 160 : 0);
        return;
      }

      if (this.renderer?.isGpuBusy?.()) {
        scheduleNext(140);
        return;
      }

      const minFrameMs = this.renderer?.getMinFrameIntervalMs?.() ?? 0;
      const stationaryEngineIdle =
        minFrameMs > 0 &&
        this.vehicle.throttle < 0.02 &&
        !this.vehicle.leftSignal &&
        !this.vehicle.rightSignal &&
        !this.vehicle.hazard;

      const isIdle =
        this.firstFrameDone &&
        (!this.vehicle.engineOn || stationaryEngineIdle) &&
        Math.abs(this.vehicle.speed) < 0.01 &&
        !this.walker.active &&
        !this.input.isGyroOrVirtualActive() &&
        this.simTimeSec >= this.brakeHoldUntilSec &&
        this.simTimeSec - this.lookLRAnimAtSec >= 1.6 &&
        nowMs > this.activeUntilMs;

      if (isIdle && nowMs - this.lastIdleRenderMs < 2500) {
        this.lastFrameMs = nowMs;
        scheduleNext(180);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;
      this.simTimeSec += isIdle ? 2.5 : dt;

      const renderStart = performance.now();
      this.stepSimulation(dt, nowMs);
      const renderEnd = performance.now();
      const renderMs = renderEnd - renderStart;

      // Record completion time AFTER rendering so slow software WebGL frames get real idle breathing room!
      this.lastIdleRenderMs = renderEnd;
      if (this.renderer) {
        this.firstFrameDone = true;
      }

      // On real hardware GPUs (renderMs < 35ms, minFrameMs === 0), run uncapped 60-144fps via direct rAF.
      // On slow software rasterizers (e.g. SwiftShader), yield a true idle timer gap so clicks & capture never starve!
      const cooldownMs =
        minFrameMs > 0 || renderMs > 40
          ? Math.min(600, Math.max(minFrameMs, Math.round(renderMs * 1.25), 140))
          : 0;
      scheduleNext(cooldownMs);
    };
    this.loopTick = tick;
    this.rafId = requestAnimationFrame(tick);
  }

  private stepSimulation(dt: number, nowMs: number): void {
    const spec = VEHICLES[this.activeVehicle];
    const sampled = this.input.sample();
    // Apply temporary brake hold latch (for mouse-only engine start ergonomics)
    if (this.simTimeSec < this.brakeHoldUntilSec && sampled.brake < 0.8) {
      sampled.brake = 1;
    }

    let stepEvents = {
      hitCurb: false,
      hitObstacle: false,
      hillRollbackDist: 0,
      triedMoveEngineOff: false,
      triedMoveParkingBrake: false,
      triedMoveGearP: false
    };

    if (this.walker.active) {
      stepWalkerPhysics(this.walker, this.campus, sampled, dt);

      // Find nearest parked vehicle in paddock (or active car) within 4.6m to board!
      let nearestVeh: VehicleId | null = null;
      let bestDist = 4.6;
      for (const vid of VEHICLE_ORDER) {
        const pos =
          vid === this.activeVehicle
            ? getVehicleGeometry(this.vehicle, spec).center
            : VEHICLES[vid].paddockSpot;
        const d = Math.hypot(this.walker.x - pos.x, this.walker.y - pos.y);
        if (d < bestDist) {
          bestDist = d;
          nearestVeh = vid;
        }
      }
      this.nearbyBoardVehicle = nearestVeh;
    } else {
      this.nearbyBoardVehicle = null;
      stepEvents = stepVehiclePhysics(this.vehicle, spec, this.campus, sampled, dt, this.simTimeSec);

      // Show helpful interlock hints when attempting to accelerate prematurely
      if (stepEvents.triedMoveEngineOff && this.simTimeSec >= this.toastUntilSec) {
        this.showToast(this.t().startup.hints.needEngineForMove, 'warn', 2.0);
      } else if (stepEvents.triedMoveGearP && this.simTimeSec >= this.toastUntilSec) {
        this.showToast(this.t().startup.hints.needGearD, 'warn', 2.0);
      } else if (stepEvents.triedMoveParkingBrake && this.simTimeSec >= this.toastUntilSec) {
        this.showToast(this.t().startup.hints.needReleasePBForMove, 'warn', 2.0);
      }

      if (stepEvents.hitCurb || stepEvents.hitObstacle) {
        this.audio.playCurbBump();
      }
    }

    // Lesson scoring & landmark discovery
    const prevEventAt = this.lesson.recentEvent?.at ?? -1;
    const outcome = updateLessonProgress(
      this.lesson,
      this.vehicle,
      spec,
      this.campus,
      stepEvents,
      dt,
      this.simTimeSec,
      this.walker.active ? { x: this.walker.x, y: this.walker.y } : undefined
    );

    if (this.lesson.recentEvent && this.lesson.recentEvent.at !== prevEventAt) {
      const k = this.lesson.recentEvent.key as keyof ReturnType<NeonDrivingSchoolApp['t']>['deductions'];
      const msg = this.t().deductions[k];
      if (msg) {
        this.showToast(msg, this.lesson.recentEvent.type === 'ok' ? 'ok' : 'deduct', 2.6);
      }
    }

    if (outcome.newlyDiscoveredLandmark) {
      this.progress.discoveredLandmarks = Array.from(this.lesson.discoveredLandmarks);
      saveProgress(this.getProfileKey(), this.progress);
      this.audio.playClick(1040, 0.06, 0.08);
    }

    if (outcome.newlyPassed || outcome.newlyFailed) {
      if (outcome.newlyPassed) {
        this.audio.playSuccessChime();
        if (!this.progress.clearedLessons.includes(this.activeLesson)) {
          this.progress.clearedLessons.push(this.activeLesson);
        }
        const prevBest = this.progress.bestScores[this.activeLesson] ?? 0;
        if (this.lesson.score > prevBest) {
          this.progress.bestScores[this.activeLesson] = this.lesson.score;
        }
        saveProgress(this.getProfileKey(), this.progress);
      }
      this.showResultOverlay();
    }

    // Update continuous synthesized audio (engine pitch, blinker relay, nearby railroad bell)
    const railState = getRailroadGateState(this.campus, this.simTimeSec);
    const probeX = this.walker.active ? this.walker.x : this.vehicle.x;
    const probeY = this.walker.active ? this.walker.y : this.vehicle.y;
    const nearRail =
      railState.isWarning &&
      Math.hypot(probeX - this.campus.railroad.xCenter, probeY - this.campus.railroad.yCenter) < 26;

    this.audio.updateContinuous(
      this.vehicle.engineOn && !this.walker.active,
      spec.powertrain,
      this.vehicle.speed,
      this.vehicle.throttle,
      this.vehicle.leftSignal || this.vehicle.rightSignal || this.vehicle.hazard,
      nearRail,
      this.simTimeSec
    );

    // Render 3D WebGL2 scene (or 2D fallback) once async renderer chunk is ready
    if (this.canvas && this.renderer) {
      this.renderer.render(this.canvas, {
        campus: this.campus,
        vehicle: this.vehicle,
        spec,
        activeVehicleId: this.activeVehicle,
        walker: this.walker,
        lesson: this.lesson,
        cameraMode: this.cameraMode,
        darkMode: this.theme === 'dark',
        showWheelGuide: this.showWheelGuide,
        timeSec: this.simTimeSec,
        nearbyBoardVehicle: this.nearbyBoardVehicle,
        interiorGlance: this.interiorGlance,
        lookLRAnimAtSec: this.lookLRAnimAtSec
      });
    }

    // Lightweight DOM telemetry updates (throttled ~12Hz for minimal layout overhead)
    if (nowMs - this.lastUiSyncMs >= 80) {
      this.lastUiSyncMs = nowMs;
      this.updateLiveTelemetry();
    }
  }

  private updateLiveTelemetry(): void {
    const kmh = Math.round(Math.abs(this.vehicle.speed) * 3.6);
    if (this.speedEl) this.speedEl.textContent = String(kmh);

    if (this.steerSvg) {
      const spec = VEHICLES[this.activeVehicle];
      const norm = this.vehicle.steerAngle / spec.maxSteerRad;
      this.steerSvg.style.transform = `rotate(${Math.round(norm * 420)}deg)`;
      document.getElementById('steer-wheel-box')?.setAttribute('aria-valuenow', String(Math.round(norm * 100)));
    }

    if (this.scoreBadgeEl) {
      const s = this.lesson.score;
      this.scoreBadgeEl.textContent =
        this.activeLesson === 'free-roam'
          ? `${this.lesson.discoveredLandmarks.size}/${this.campus.landmarks.length}`
          : `${s}`;
      this.scoreBadgeEl.className = `score-badge${s < 70 ? ' danger' : s < 90 ? ' warn' : ''}`;
    }

    if (this.gyroBtnEl && this.gyroBtnTextEl) {
      const gyroActive = this.input.isGyroOrVirtualActive();
      this.gyroBtnEl.classList.toggle('active', gyroActive);
      this.gyroBtnTextEl.textContent = gyroActive
        ? `${this.t().gyro.tiltAngle}: ${Math.round(this.input.getCurrentTiltDeg())}°`
        : this.t().gyro.title;
    }

    // Visual feedback for mouse brake hold latch
    const brakeBtn = document.getElementById('btn-brake');
    if (brakeBtn) {
      brakeBtn.classList.toggle('pressed', this.touchBrakeHeld || this.simTimeSec < this.brakeHoldUntilSec);
    }

    // Update live Gyro modal meter if open
    if (this.openModal === 'gyro') {
      const tilt = Math.round(this.input.getCurrentTiltDeg());
      const angleEl = document.getElementById('gyro-modal-angle');
      const dotEl = document.getElementById('gyro-modal-dot');
      if (angleEl) angleEl.textContent = `${this.t().gyro.tiltAngle}: ${tilt}°`;
      if (dotEl) dotEl.style.left = `${Math.max(4, Math.min(96, 50 + tilt * 1.1))}%`;
    }

    // Update startup checklist brake step live when user holds brake pedal
    if (!this.walker.active && !this.vehicle.engineOn && !this.checklistCollapsed) {
      const brakeStepBtn = this.checklistListEl?.querySelector<HTMLButtonElement>('[data-step="brake"]');
      if (brakeStepBtn) {
        const isHeld = this.vehicle.brake > 0.2 || this.simTimeSec < this.brakeHoldUntilSec;
        brakeStepBtn.classList.toggle('done', isHeld);
        const mark = brakeStepBtn.querySelector('.step-mark');
        if (mark) mark.textContent = isHeld ? '✓' : '4';
      }
    }

    this.updateToastDom();

    // Update nearby landmark / vehicle boarding bar
    if (this.landmarkBarEl && this.landmarkNameEl && this.landmarkTipEl && this.boardNearbyBtn) {
      const t = this.t();
      const lm = this.lesson.nearbyLandmark;
      const showBoard = this.walker.active && this.nearbyBoardVehicle !== null;

      if (showBoard && this.nearbyBoardVehicle) {
        const vName = t.vehicles.items[this.nearbyBoardVehicle].name;
        this.landmarkBarEl.classList.add('visible');
        this.landmarkNameEl.textContent = vName;
        this.landmarkTipEl.textContent = t.vehicles.items[this.nearbyBoardVehicle].note;
        this.boardNearbyBtn.style.display = 'inline-flex';
        this.boardNearbyBtn.textContent = t.modes.boardNearest;
        this.boardNearbyBtn.setAttribute('aria-label', `${t.modes.boardNearest}: ${vName}`);
      } else if (lm && (this.activeLesson === 'free-roam' || this.walker.active)) {
        const lMeta = t.explore.landmarks[lm];
        this.landmarkBarEl.classList.add('visible');
        this.landmarkNameEl.textContent = lMeta.name;
        this.landmarkTipEl.textContent = lMeta.tip;
        this.boardNearbyBtn.style.display = 'none';
      } else {
        this.landmarkBarEl.classList.remove('visible');
        this.boardNearbyBtn.style.display = 'none';
      }
    }
  }

  destroy(): void {
    if (this.pendingSimBindTimer !== null) {
      globalThis.clearTimeout(this.pendingSimBindTimer);
      this.pendingSimBindTimer = null;
    }
    if (this.rendererBootTimer !== null) {
      globalThis.clearTimeout(this.rendererBootTimer);
      this.rendererBootTimer = null;
    }
    if (this.boundTriggerRendererBoot) {
      window.removeEventListener('pointerdown', this.boundTriggerRendererBoot);
      window.removeEventListener('pointermove', this.boundTriggerRendererBoot);
      window.removeEventListener('touchstart', this.boundTriggerRendererBoot);
      window.removeEventListener('keydown', this.boundTriggerRendererBoot);
      window.removeEventListener('wheel', this.boundTriggerRendererBoot);
      this.boundTriggerRendererBoot = null;
    }
    if (this.loopTimerId !== null) {
      globalThis.clearTimeout(this.loopTimerId);
      this.loopTimerId = null;
    }
    this.loopTick = null;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.guideObserver?.disconnect();
    window.removeEventListener('beforeinstallprompt', this.boundBeforeInstall);
    window.removeEventListener('appinstalled', this.boundAppInstalled);
    document.removeEventListener('fullscreenchange', this.boundFsChange);
    document.removeEventListener('webkitfullscreenchange', this.boundFsChange);
    this.removeAutoFullscreenListeners();
    window.removeEventListener('orientationchange', this.boundOrientationChange);
    window.removeEventListener('resize', this.boundOrientationChange);
    try {
      screen.orientation?.removeEventListener?.('change', this.boundOrientationChange);
    } catch {
      // Ignore unsupported orientation listener cleanup
    }
    window.removeEventListener('pointerdown', this.boundWakeActive);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('wheel', this.boundWheelWake);
    window.removeEventListener('keydown', this.boundWakeActive);
    window.removeEventListener('pointerdown', this.boundTriggerOneTap);
    window.removeEventListener('keydown', this.boundTriggerOneTap);
    document.removeEventListener('click', this.boundDocClick);
    document.removeEventListener('keydown', this.boundDocKeyDown);
    this.input.destroy();
    this.audio.stopEngineLoop();
    this.renderer?.dispose?.();
    this.renderer = null;
  }
}

globalThis.setTimeout(() => {
  new NeonDrivingSchoolApp();
}, 0);
