import {
  FLAG_SVGS,
  getTranslation,
  LANG_NATIVE_NAMES,
  LANG_ORDER,
  type LangCode,
  type LessonId,
  type VehicleId
} from '../i18n';
import type { CampusMap } from '../sim/campus';
import { LESSON_ORDER } from '../sim/lessons';
import { VEHICLES, VEHICLE_ORDER } from '../sim/vehicles';
import type { GoogleUserProfile } from '../auth/googleOneTap';
import type { ThemeMode, UserProgressRecord } from './storage';

/** Strict HTML escaper to prevent XSS from any dynamic strings (e.g., OAuth profile names). */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ShellRenderParams {
  lang: LangCode;
  theme: ThemeMode;
  muted: boolean;
  isFullscreen: boolean;
  canInstallPwa: boolean;
  user: GoogleUserProfile | null;
  activeLesson: LessonId;
  activeVehicle: VehicleId;
  campus: CampusMap;
  progress: UserProgressRecord;
}

export function renderLangOptionsHtml(currentLang: LangCode): string {
  return LANG_ORDER.map((code) => {
    const selected = code === currentLang;
    return `
      <button type="button" class="lang-option" role="option" data-lang="${code}" aria-selected="${selected}">
        ${FLAG_SVGS[code]}
        <span>${escapeHtml(LANG_NATIVE_NAMES[code])}</span>
        ${selected ? '<span class="lang-option-check" aria-hidden="true">✓</span>' : ''}
      </button>
    `;
  }).join('');
}

export function renderHeaderHtml(params: ShellRenderParams): string {
  const { lang, theme, muted, isFullscreen, canInstallPwa, user, activeVehicle } = params;
  const t = getTranslation(lang);
  const vInfo = t.vehicles.items[activeVehicle];

  const userBtnHtml = user
    ? `
      ${
        user.picture
          ? `<img class="hdr-avatar" src="${escapeHtml(user.picture)}" alt="" width="22" height="22" referrerpolicy="no-referrer" />`
          : `<span class="hdr-avatar-fallback" aria-hidden="true">${escapeHtml(user.name.slice(0, 1).toUpperCase())}</span>`
      }
      <span class="hide-md">${escapeHtml(user.name)}</span>
    `
    : `
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>
      <span class="hide-sm">${escapeHtml(t.header.signIn)}</span>
    `;

  const themeIcon =
    theme === 'dark'
      ? `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`
      : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

  const soundIcon = muted
    ? `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

  const fsIcon = isFullscreen
    ? `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;

  return `
    <header class="app-header">
      <div class="brand-group">
        <img class="brand-logo" src="./favicon.svg" alt="" width="30" height="30" />
        <div>
          <h1 class="brand-title">${escapeHtml(t.brand.name)}</h1>
          <span class="brand-sub">${escapeHtml(t.brand.subtitle)}</span>
        </div>
      </div>

      <nav class="header-actions" aria-label="${escapeHtml(t.cockpit.mainControls)}">
        <button type="button" class="hdr-btn" id="btn-open-courses" aria-label="${escapeHtml(t.lessons.selectCourse)}">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          <span class="hide-sm">${escapeHtml(t.lessons.selectCourse)}</span>
        </button>

        <button type="button" class="hdr-btn" id="btn-open-garage" aria-label="${escapeHtml(vInfo.name)} — ${escapeHtml(t.vehicles.selectVehicle)}">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/></svg>
          <span class="hide-md" id="hdr-vehicle-label">${escapeHtml(vInfo.name)}</span>
        </button>

        <div class="lang-dropdown">
          <button
            type="button"
            class="hdr-btn lang-trigger"
            id="btn-lang-trigger"
            aria-haspopup="listbox"
            aria-expanded="false"
            aria-controls="lang-menu"
            aria-label="${escapeHtml(t.meta.nativeName)} — ${escapeHtml(t.header.languageLabel)}"
          >
            ${FLAG_SVGS[lang]}
            <span class="hide-md">${escapeHtml(t.meta.nativeName)}</span>
            <span aria-hidden="true">▾</span>
          </button>
          <div class="lang-menu" id="lang-menu" role="listbox" aria-label="${escapeHtml(t.header.languageLabel)}"></div>
        </div>

        <button
          type="button"
          class="hdr-btn hdr-btn-icon"
          id="btn-theme"
          aria-label="${escapeHtml(theme === 'dark' ? t.header.themeToLight : t.header.themeToDark)}"
          title="${escapeHtml(theme === 'dark' ? t.header.themeToLight : t.header.themeToDark)}"
        >
          ${themeIcon}
        </button>

        <button
          type="button"
          class="hdr-btn hdr-btn-icon"
          id="btn-sound"
          aria-label="${escapeHtml(muted ? t.header.soundOff : t.header.soundOn)}"
          title="${escapeHtml(muted ? t.header.soundOff : t.header.soundOn)}"
        >
          ${soundIcon}
        </button>

        <button
          type="button"
          class="hdr-btn hdr-btn-icon"
          id="btn-fullscreen"
          aria-label="${escapeHtml(isFullscreen ? t.header.fullscreenExit : t.header.fullscreenEnter)}"
          title="${escapeHtml(isFullscreen ? t.header.fullscreenExit : t.header.fullscreenEnter)}"
        >
          ${fsIcon}
        </button>

        ${
          canInstallPwa
            ? `<button type="button" class="hdr-btn hdr-btn-primary hide-sm" id="btn-install-pwa">${escapeHtml(t.header.installApp)}</button>`
            : ''
        }

        <button type="button" class="hdr-btn" id="btn-open-auth" aria-label="${escapeHtml(user ? `${user.name} — ${t.auth.modalTitle}` : `${t.header.signIn} — ${t.header.signInOneTap}`)}">
          ${userBtnHtml}
        </button>

        <a class="hdr-btn hide-md" href="#curriculum-guide">${escapeHtml(t.header.guideButton)}</a>
      </nav>
    </header>
  `;
}

export function renderSimulatorHtml(params: ShellRenderParams): string {
  const { lang, campus, activeLesson } = params;
  const t = getTranslation(lang);
  const lessonMeta = t.lessons.items[activeLesson];
  const initialSteps = [
    { key: 'door', label: t.startup.steps.door },
    { key: 'mirror', label: t.startup.steps.mirror },
    { key: 'seatbelt', label: t.startup.steps.seatbelt },
    { key: 'brake', label: t.startup.steps.brake },
    { key: 'gearP', label: t.startup.steps.gearP, done: true },
    { key: 'ignition', label: t.startup.steps.ignition },
    { key: 'releaseGo', label: t.startup.steps.releaseGo }
  ];
  const initialStepsHtml = initialSteps
    .map(
      (s, i) => `
      <li>
        <button
          type="button"
          class="startup-step${s.done ? ' done' : i === 0 ? ' next-focus' : ''}"
          data-step="${s.key}"
        >
          <span class="step-mark" aria-hidden="true">${s.done ? '✓' : i + 1}</span>
          <span>${escapeHtml(s.label)}</span>
        </button>
      </li>
    `
    )
    .join('');

  return `
    <section class="sim-stage" id="simulator-stage" aria-label="${escapeHtml(t.brand.subtitle)}">
      <div class="canvas-wrap">
        <canvas
          id="sim-canvas"
          role="img"
          aria-label="${escapeHtml(t.brand.subtitle)} — 3D ${escapeHtml(String(campus.width))}m x ${escapeHtml(String(campus.height))}m"
        ></canvas>
        <canvas
          id="minimap-canvas"
          class="minimap-overlay"
          width="150"
          height="100"
          aria-hidden="true"
        ></canvas>

        <!-- Floating Top-Left Mission & Engine Start HUD -->
        <div class="hud-top-left">
          <div class="hud-card" id="hud-mission-card">
            <div class="mission-row">
              <button type="button" class="mission-title-btn" id="btn-hud-courses">
                <span id="hud-lesson-title">${escapeHtml(lessonMeta.title)}</span>
                <span aria-hidden="true">▾</span>
              </button>
              <span class="score-badge" id="hud-score-badge">100</span>
            </div>
            <p class="mission-obj" id="hud-lesson-obj">${escapeHtml(lessonMeta.objective)}</p>
            <div class="mission-meta-bar">
              <button type="button" class="chip-btn" id="btn-reset-pos">${escapeHtml(t.cockpit.resetPos)}</button>
              <button type="button" class="chip-btn active" id="btn-start-mode">${escapeHtml(t.cockpit.realisticStart)}</button>
              <button type="button" class="chip-btn chip-interior" id="btn-interior-view" aria-pressed="false">🚘 <span id="interior-btn-label">${escapeHtml(t.camera.interiorBtn)}</span></button>
              <button type="button" class="chip-btn" id="btn-cam-mode">${escapeHtml(t.camera.label)}: ${escapeHtml(t.camera.headingUp)}</button>
              <button type="button" class="chip-btn active" id="btn-wheel-guide">${escapeHtml(t.camera.wheelGuide)}</button>
            </div>
          </div>

          <div class="hud-card startup-card" id="hud-startup-card">
            <div class="startup-header">
              <h2 class="startup-title">${escapeHtml(t.startup.title)}</h2>
              <button
                type="button"
                class="startup-toggle-btn"
                id="btn-toggle-checklist"
                aria-expanded="true"
                aria-label="${escapeHtml(t.cockpit.toggleChecklist)}"
              >—</button>
            </div>
            <ol class="startup-list" id="startup-checklist">${initialStepsHtml}</ol>
          </div>
        </div>

        <!-- Floating In-Car Seat & Head-Turn Glance Bar (visible only in cockpit / cabin interior views) -->
        <div class="interior-hud-bar" id="interior-hud-bar" role="toolbar" aria-label="${escapeHtml(t.camera.interiorBtn)}">
          <button type="button" class="int-pill active" data-set-cam="cockpit" aria-pressed="true">${escapeHtml(t.camera.cockpit)}</button>
          <button type="button" class="int-pill" data-set-cam="cabin" aria-pressed="false">${escapeHtml(t.camera.cabin)}</button>
          <span class="int-sep" aria-hidden="true"></span>
          <button type="button" class="int-pill" data-glance="left" aria-pressed="false">◀ ${escapeHtml(t.camera.glanceLeft)}</button>
          <button type="button" class="int-pill active" data-glance="center" aria-pressed="true">${escapeHtml(t.camera.glanceCenter)}</button>
          <button type="button" class="int-pill" data-glance="right" aria-pressed="false">${escapeHtml(t.camera.glanceRight)} ▶</button>
          <button type="button" class="int-pill" data-glance="back" aria-pressed="false">↩ ${escapeHtml(t.camera.glanceBack)}</button>
          <span class="int-sep" aria-hidden="true"></span>
          <button type="button" class="int-pill int-exit" id="btn-interior-exit">${escapeHtml(t.camera.exteriorBtn)}</button>
        </div>

        <!-- Floating Bottom-Center Instructor Toast, Landscape Hint & Landmark Explorer Bar -->
        <div class="hud-bottom-banner">
          <div class="landscape-hint-bar" id="landscape-hint-bar" role="status" aria-live="polite">
            <span class="landscape-hint-text">📱 ${escapeHtml(t.header.rotateLandscapeHint)}</span>
            <button type="button" class="int-pill active" id="btn-retry-landscape">${escapeHtml(t.header.fullscreenLandscapeBtn)}</button>
            <button type="button" class="landscape-hint-close" id="btn-dismiss-landscape" aria-label="${escapeHtml(t.auth.close)}">✕</button>
          </div>
          <div class="toast-pill" id="hud-toast" role="status" aria-live="polite"></div>
          <div class="landmark-bar" id="hud-landmark-bar">
            <div class="landmark-text">
              <div class="landmark-name" id="hud-landmark-name"></div>
              <div class="landmark-tip" id="hud-landmark-tip"></div>
            </div>
            <button type="button" class="hdr-btn hdr-btn-primary" id="btn-board-nearby" style="display:none"></button>
          </div>
        </div>

        <!-- Course Result Overlay -->
        <div class="result-overlay" id="result-overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div class="result-card">
            <h3 id="result-title"></h3>
            <div class="result-score" id="result-score">100</div>
            <p id="result-threshold" style="margin:0;color:var(--text-muted);font-size:0.82rem">${escapeHtml(t.lessons.passThreshold)}</p>
            <ul class="result-deductions" id="result-deductions"></ul>
            <div class="result-actions">
              <button type="button" class="hdr-btn" id="btn-result-retry">${escapeHtml(t.lessons.retry)}</button>
              <button type="button" class="hdr-btn hdr-btn-primary" id="btn-result-next">${escapeHtml(t.lessons.nextLesson)}</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Tactile Automotive Cockpit Deck -->
      <div class="cockpit-deck" aria-label="${escapeHtml(t.cockpit.cockpitControls)}">
        <div class="steer-zone">
          <div
            class="steer-wheel-box"
            id="steer-wheel-box"
            role="slider"
            tabindex="0"
            aria-valuemin="-100"
            aria-valuemax="100"
            aria-valuenow="0"
            aria-label="${escapeHtml(t.cockpit.steeringWheel)}"
            title="${escapeHtml(t.cockpit.steeringWheel)}"
          >
            <svg class="steer-wheel-svg" id="steer-wheel-svg" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-width="5.5"/>
              <circle cx="32" cy="10" r="3" fill="#f59e0b"/>
              <circle cx="32" cy="32" r="6" fill="currentColor"/>
              <line x1="10" y1="30" x2="26" y2="32" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
              <line x1="54" y1="30" x2="38" y2="32" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
              <line x1="32" y1="38" x2="32" y2="54" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
            </svg>
          </div>

          <div class="steer-pad-col" id="drive-steer-col">
            <div class="steer-btn-row">
              <button type="button" class="steer-btn" id="btn-steer-left" aria-label="${escapeHtml(t.cockpit.steerLeft)}">◀</button>
              <button type="button" class="steer-btn" id="btn-steer-right" aria-label="${escapeHtml(t.cockpit.steerRight)}">▶</button>
            </div>
            <button type="button" class="gyro-quick-btn" id="btn-open-gyro">
              <span aria-hidden="true">📱</span>
              <span id="gyro-btn-text">${escapeHtml(t.gyro.title)}</span>
            </button>
          </div>

          <div class="walk-dpad" id="walk-dpad" aria-label="${escapeHtml(t.modes.walkControls)}">
            <span></span>
            <button type="button" data-walk="up" aria-label="${escapeHtml(t.modes.walkUp)}">▲</button>
            <span></span>
            <button type="button" data-walk="left" aria-label="${escapeHtml(t.modes.walkLeft)}">◀</button>
            <button type="button" data-walk="down" aria-label="${escapeHtml(t.modes.walkDown)}">▼</button>
            <button type="button" data-walk="right" aria-label="${escapeHtml(t.modes.walkRight)}">▶</button>
          </div>
        </div>

        <div class="cluster-zone">
          <div class="cluster-top">
            <div class="speedo-box" aria-live="off">
              <span class="speedo-val" id="speed-val">0</span>
              <span class="speedo-unit">${escapeHtml(t.cockpit.speedUnit)}</span>
            </div>

            <div class="gear-rack" role="group" aria-label="${escapeHtml(t.cockpit.gear)}">
              <button type="button" class="gear-btn active gear-p" data-gear="P" aria-pressed="true">P</button>
              <button type="button" class="gear-btn" data-gear="R" aria-pressed="false">R</button>
              <button type="button" class="gear-btn" data-gear="N" aria-pressed="false">N</button>
              <button type="button" class="gear-btn" data-gear="D" aria-pressed="false">D</button>
            </div>

            <button type="button" class="ignition-btn" id="btn-ignition" aria-pressed="false">
              <span class="ignition-led" aria-hidden="true"></span>
              <span id="ignition-label">${escapeHtml(t.cockpit.powerBtn)}</span>
            </button>

            <button type="button" class="pbrake-btn engaged" id="btn-pbrake" aria-pressed="true">
              (P) <span id="pbrake-label">${escapeHtml(t.cockpit.pbEngaged)}</span>
            </button>
          </div>

          <div class="cluster-bottom">
            <button type="button" class="aux-btn" id="btn-sig-left" aria-label="${escapeHtml(t.cockpit.leftSignal)}">◀ ${escapeHtml(t.cockpit.leftSignal)}</button>
            <button type="button" class="aux-btn" id="btn-sig-right" aria-label="${escapeHtml(t.cockpit.rightSignal)}">${escapeHtml(t.cockpit.rightSignal)} ▶</button>
            <button type="button" class="aux-btn" id="btn-hazard" aria-label="${escapeHtml(t.cockpit.hazard)}">⚠</button>
            <button type="button" class="aux-btn" id="btn-look-lr">${escapeHtml(t.cockpit.lookLR)}</button>
            <button type="button" class="aux-btn" id="btn-lights" aria-label="${escapeHtml(t.cockpit.headlights)}">💡</button>
            <button type="button" class="aux-btn" id="btn-horn" aria-label="${escapeHtml(t.cockpit.horn)}">📢</button>
            <button type="button" class="aux-btn" id="btn-dock-interior" aria-pressed="false">🚘 <span id="dock-interior-label">${escapeHtml(t.camera.interiorBtn)}</span></button>
            <button type="button" class="aux-btn" id="btn-toggle-walk">🚶 <span id="walk-toggle-label">${escapeHtml(t.modes.exitCar)}</span></button>
          </div>
        </div>

        <div class="pedal-zone" id="pedal-zone">
          <button type="button" class="pedal-btn pedal-brake" id="btn-brake">
            <span>${escapeHtml(t.cockpit.brakePedal)}</span>
          </button>
          <button type="button" class="pedal-btn pedal-accel" id="btn-accel">
            <span>${escapeHtml(t.cockpit.accelPedal)}</span>
          </button>
        </div>
      </div>
    </section>
  `;
}

export function renderModalRootHtml(lang: LangCode): string {
  const t = getTranslation(lang);
  return `
    <div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-panel">
        <div class="modal-header">
          <h2 id="modal-title"></h2>
          <button type="button" class="modal-close" id="btn-modal-close" aria-label="${escapeHtml(t.auth.close)}">✕</button>
        </div>
        <div class="modal-body" id="modal-body"></div>
      </div>
    </div>
  `;
}

export function renderCurriculumGuideInnerHtml(lang: LangCode): string {
  const t = getTranslation(lang);

  const vehicleRowsHtml = VEHICLE_ORDER.map((vid) => {
    const v = VEHICLES[vid];
    const vi = t.vehicles.items[vid];
    const diffLabel =
      v.innerDiffLevel === 'small'
        ? t.vehicles.innerDiffSmall
        : v.innerDiffLevel === 'medium'
          ? t.vehicles.innerDiffMedium
          : t.vehicles.innerDiffLarge;
    return `
      <tr>
        <td><strong>${escapeHtml(vi.name)}</strong></td>
        <td>${escapeHtml(vi.powertrain)}</td>
        <td>${v.length.toFixed(2)} m</td>
        <td>${v.width.toFixed(2)} m</td>
        <td>${v.wheelbase.toFixed(2)} m</td>
        <td>${v.turnRadiusM.toFixed(1)} m</td>
        <td>${escapeHtml(diffLabel)}</td>
      </tr>
    `;
  }).join('');

  const courseGuideListHtml = LESSON_ORDER.map((lid) => {
    const li = t.lessons.items[lid];
    return `<li><strong>${escapeHtml(li.title)}</strong>: ${escapeHtml(li.description)} <em>(${escapeHtml(li.tip)})</em></li>`;
  }).join('');

  const faqHtml = t.guide.faqs
    .map(
      (f, i) => `
      <details class="faq-item"${i === 0 ? ' open' : ''}>
        <summary>${escapeHtml(f.q)}</summary>
        <p>${escapeHtml(f.a)}</p>
      </details>
    `
    )
    .join('');

  return `
    <h2 id="guide-main-heading">${escapeHtml(t.guide.heading)}</h2>
    <p class="curriculum-lead">${escapeHtml(t.guide.lead)}</p>

    <article class="guide-block">
      <h3>${escapeHtml(t.guide.startupHeading)}</h3>
      <ol class="guide-ol">
        <li>${escapeHtml(t.startup.steps.door)}</li>
        <li>${escapeHtml(t.startup.steps.mirror)}</li>
        <li>${escapeHtml(t.startup.steps.seatbelt)}</li>
        <li>${escapeHtml(t.startup.steps.brake)}</li>
        <li>${escapeHtml(t.startup.steps.gearP)}</li>
        <li>${escapeHtml(t.startup.steps.ignition)}</li>
        <li>${escapeHtml(t.startup.steps.releaseGo)}</li>
      </ol>
    </article>

    <article class="guide-block">
      <h3>${escapeHtml(t.guide.coursesHeading)}</h3>
      <ul class="guide-ul">${courseGuideListHtml}</ul>
    </article>

    <article class="guide-block">
      <h3>${escapeHtml(t.guide.vehiclesHeading)}</h3>
      <div class="table-scroll">
        <table class="spec-table">
          <thead>
            <tr>
              <th>${escapeHtml(t.vehicles.selectVehicle)}</th>
              <th>${escapeHtml(t.cockpit.powertrainCol)}</th>
              <th>${escapeHtml(t.vehicles.specLength)}</th>
              <th>${escapeHtml(t.vehicles.specWidth)}</th>
              <th>${escapeHtml(t.vehicles.specWheelbase)}</th>
              <th>${escapeHtml(t.vehicles.specTurnRadius)}</th>
              <th>${escapeHtml(t.vehicles.specInnerDiff)}</th>
            </tr>
          </thead>
          <tbody>${vehicleRowsHtml}</tbody>
        </table>
      </div>
    </article>

    <article class="guide-block">
      <h3>${escapeHtml(t.guide.controlsHeading)}</h3>
      <ul class="guide-ul">
        ${t.guide.controlsList.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
      </ul>
    </article>

    <article class="guide-block">
      <h3>${escapeHtml(t.guide.faqHeading)}</h3>
      <div class="faq-list">${faqHtml}</div>
    </article>
  `;
}
