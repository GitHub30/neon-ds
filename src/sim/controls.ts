import type { ControlInput } from './physics';

export type GyroStatus = 'inactive' | 'active' | 'unavailable' | 'denied';

export interface GyroSettings {
  sensitivity: number; // 0.6 .. 2.0
  deadzoneDeg: number; // 1 .. 10
}

export class InputManager {
  private keys = new Set<string>();
  private touchThrottle = false;
  private touchBrake = false;
  private touchSteerLeft = false;
  private touchSteerRight = false;
  private wheelSteer: number | null = null;
  private walkPad = { x: 0, y: 0 };

  // Gyro state
  private gyroEnabled = false;
  private gyroStatus: GyroStatus = 'inactive';
  private rawTiltDeg = 0;
  private zeroOffsetDeg = 0;
  private smoothedTiltDeg = 0;
  private hasRealSensorEvent = false;
  private sensorDetectTimer: number | null = null;
  private virtualTiltDeg = 0;
  private virtualZeroOffsetDeg = 0;
  private virtualTiltActive = false;
  private gyroSettings: GyroSettings = { sensitivity: 1.15, deadzoneDeg: 3 };

  private onKeyAction?: (action: string) => void;
  private onGyroStateChange?: () => void;
  private isDrivingActive?: () => boolean;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;
  private boundOrientation: (e: DeviceOrientationEvent) => void;

  constructor(opts: {
    onKeyAction?: (action: string) => void;
    onGyroStateChange?: () => void;
    isDrivingActive?: () => boolean;
  }) {
    this.onKeyAction = opts.onKeyAction;
    this.onGyroStateChange = opts.onGyroStateChange;
    this.isDrivingActive = opts.isDrivingActive;

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundBlur = () => this.clearAllTransientInputs();
    this.boundVisibility = () => {
      if (document.hidden) this.clearAllTransientInputs();
    };
    this.boundOrientation = (e) => this.handleDeviceOrientation(e);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('pagehide', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisibility);
  }

  destroy(): void {
    this.clearSensorTimer();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('pagehide', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    window.removeEventListener('deviceorientation', this.boundOrientation);
  }

  private clearSensorTimer(): void {
    if (this.sensorDetectTimer !== null) {
      window.clearTimeout(this.sensorDetectTimer);
      this.sensorDetectTimer = null;
    }
  }

  clearAllTransientInputs(): void {
    this.keys.clear();
    this.touchThrottle = false;
    this.touchBrake = false;
    this.touchSteerLeft = false;
    this.touchSteerRight = false;
    this.wheelSteer = null;
    this.walkPad = { x: 0, y: 0 };
  }

  setTouchThrottle(pressed: boolean): void {
    this.touchThrottle = pressed;
  }

  setTouchBrake(pressed: boolean): void {
    this.touchBrake = pressed;
  }

  setTouchSteerLeft(pressed: boolean): void {
    this.touchSteerLeft = pressed;
  }

  setTouchSteerRight(pressed: boolean): void {
    this.touchSteerRight = pressed;
  }

  setWheelSteer(value: number | null): void {
    this.wheelSteer = value === null ? null : Math.max(-1, Math.min(1, value));
  }

  setWalkPad(x: number, y: number): void {
    this.walkPad = { x, y };
  }

  getGyroSettings(): GyroSettings {
    return { ...this.gyroSettings };
  }

  setGyroSettings(partial: Partial<GyroSettings>): void {
    this.gyroSettings = { ...this.gyroSettings, ...partial };
  }

  getGyroStatus(): GyroStatus {
    return this.gyroStatus;
  }

  isGyroEnabled(): boolean {
    return this.gyroEnabled;
  }

  isGyroOrVirtualActive(): boolean {
    return (this.gyroEnabled && this.hasRealSensorEvent) || this.virtualTiltActive;
  }

  getCurrentTiltDeg(): number {
    if (this.virtualTiltActive) return this.virtualTiltDeg - this.virtualZeroOffsetDeg;
    return this.smoothedTiltDeg - this.zeroOffsetDeg;
  }

  setVirtualTilt(deg: number, active: boolean): void {
    this.virtualTiltDeg = Math.max(-45, Math.min(45, deg));
    this.virtualTiltActive = active;
    if (!active) this.virtualZeroOffsetDeg = 0;
  }

  calibrateGyro(): void {
    if (this.virtualTiltActive) {
      this.virtualZeroOffsetDeg = this.virtualTiltDeg;
    } else {
      this.zeroOffsetDeg = this.smoothedTiltDeg;
    }
  }

  async enableGyro(): Promise<GyroStatus> {
    this.clearSensorTimer();
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      this.gyroEnabled = false;
      this.gyroStatus = 'unavailable';
      this.onGyroStateChange?.();
      return this.gyroStatus;
    }

    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        if (res !== 'granted') {
          this.gyroEnabled = false;
          this.gyroStatus = 'denied';
          this.onGyroStateChange?.();
          return this.gyroStatus;
        }
      } catch {
        this.gyroEnabled = false;
        this.gyroStatus = 'denied';
        this.onGyroStateChange?.();
        return this.gyroStatus;
      }
    }

    this.gyroEnabled = true;
    this.hasRealSensorEvent = false;
    this.smoothedTiltDeg = 0;
    this.zeroOffsetDeg = 0;
    this.gyroStatus = 'active';
    window.addEventListener('deviceorientation', this.boundOrientation);
    this.onGyroStateChange?.();

    this.sensorDetectTimer = window.setTimeout(() => {
      this.sensorDetectTimer = null;
      if (this.gyroEnabled && !this.hasRealSensorEvent) {
        this.gyroEnabled = false;
        this.gyroStatus = 'unavailable';
        window.removeEventListener('deviceorientation', this.boundOrientation);
        this.onGyroStateChange?.();
      }
    }, 1200);

    return this.gyroStatus;
  }

  disableGyro(): void {
    this.clearSensorTimer();
    this.gyroEnabled = false;
    this.virtualTiltActive = false;
    this.virtualTiltDeg = 0;
    this.virtualZeroOffsetDeg = 0;
    this.gyroStatus = 'inactive';
    window.removeEventListener('deviceorientation', this.boundOrientation);
    this.onGyroStateChange?.();
  }

  private handleDeviceOrientation(e: DeviceOrientationEvent): void {
    if (e.gamma === null && e.beta === null) return;
    const gamma = e.gamma ?? 0;
    const beta = e.beta ?? 0;

    if (!this.hasRealSensorEvent && (Math.abs(gamma) > 0.01 || Math.abs(beta) > 0.01)) {
      this.hasRealSensorEvent = true;
      this.clearSensorTimer();
      if (this.gyroStatus !== 'active') {
        this.gyroStatus = 'active';
        this.onGyroStateChange?.();
      }
    }

    const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
    const screenAngle =
      typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number'
        ? screen.orientation.angle
        : typeof legacyOrientation === 'number'
          ? legacyOrientation
          : 0;

    let tilt = gamma;
    if (screenAngle === 90) {
      tilt = beta;
    } else if (screenAngle === 270 || screenAngle === -90) {
      tilt = -beta;
    } else if (screenAngle === 180) {
      tilt = -gamma;
    } else if (Math.abs(beta) > 80) {
      // Dampen portrait gimbal-lock sign flip near upright 90 deg
      return;
    }

    this.rawTiltDeg = Math.max(-65, Math.min(65, tilt));
    this.smoothedTiltDeg = this.smoothedTiltDeg * 0.72 + this.rawTiltDeg * 0.28;
  }

  computeGyroSteer(): number {
    if (!this.isGyroOrVirtualActive()) return 0;
    const tilt = this.getCurrentTiltDeg();
    const absTilt = Math.abs(tilt);
    if (absTilt <= this.gyroSettings.deadzoneDeg) return 0;

    const effective = (absTilt - this.gyroSettings.deadzoneDeg) * Math.sign(tilt);
    const maxDeg = 32 / this.gyroSettings.sensitivity;
    return Math.max(-1, Math.min(1, effective / maxDeg));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.isDrivingActive && !this.isDrivingActive()) {
      return;
    }

    const target = e.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (target.closest('#curriculum-guide')) return;

      // Never hijack Space when user is activating a focused button, link, summary, or ARIA widget
      const isInteractive =
        tag === 'BUTTON' ||
        tag === 'A' ||
        tag === 'SUMMARY' ||
        target.getAttribute('role') === 'option' ||
        target.getAttribute('role') === 'button';
      if (e.code === 'Space' && isInteractive) return;
    }

    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    const isRepeat = this.keys.has(code);
    this.keys.add(code);
    if (isRepeat) return;

    switch (code) {
      case 'KeyE':
        this.onKeyAction?.('ignition');
        break;
      case 'Space':
      case 'KeyP':
        this.onKeyAction?.('parkingBrake');
        break;
      case 'Digit1':
        this.onKeyAction?.('gearP');
        break;
      case 'Digit2':
        this.onKeyAction?.('gearR');
        break;
      case 'Digit3':
        this.onKeyAction?.('gearN');
        break;
      case 'Digit4':
        this.onKeyAction?.('gearD');
        break;
      case 'KeyZ':
        this.onKeyAction?.('leftSignal');
        break;
      case 'KeyX':
        this.onKeyAction?.('rightSignal');
        break;
      case 'KeyC':
        this.onKeyAction?.('hazard');
        break;
      case 'KeyL':
        this.onKeyAction?.('headlights');
        break;
      case 'KeyH':
        this.onKeyAction?.('horn');
        break;
      case 'KeyF':
        this.onKeyAction?.('toggleWalk');
        break;
      case 'KeyV':
        this.onKeyAction?.('cycleCamera');
        break;
      case 'KeyI':
        this.onKeyAction?.('toggleInterior');
        break;
      case 'KeyQ':
        this.onKeyAction?.('glanceLeft');
        break;
      case 'KeyR':
        this.onKeyAction?.('glanceRight');
        break;
      case 'KeyG':
        this.onKeyAction?.('glanceBack');
        break;
      case 'KeyK':
        this.onKeyAction?.('lookLR');
        break;
      case 'KeyB':
        this.onKeyAction?.('seatbelt');
        break;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  sample(): ControlInput {
    const keyThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const keyBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const keyLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const keyRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');

    let steerTarget = 0;
    if (keyLeft && !keyRight) steerTarget = -1;
    else if (keyRight && !keyLeft) steerTarget = 1;
    else if (this.touchSteerLeft && !this.touchSteerRight) steerTarget = -1;
    else if (this.touchSteerRight && !this.touchSteerLeft) steerTarget = 1;
    else if (this.wheelSteer !== null) steerTarget = this.wheelSteer;
    else steerTarget = this.computeGyroSteer();

    const walkForward = (keyThrottle ? 1 : 0) - (keyBrake ? 1 : 0) + this.walkPad.y;
    const walkRight = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0) + this.walkPad.x;

    return {
      throttle: keyThrottle || this.touchThrottle ? 1 : 0,
      brake: keyBrake || this.touchBrake ? 1 : 0,
      steerTarget,
      walkForward: Math.max(-1, Math.min(1, walkForward)),
      walkRight: Math.max(-1, Math.min(1, walkRight))
    };
  }
}
