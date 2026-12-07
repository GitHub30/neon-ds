export type LangCode = 'ja' | 'en' | 'zh' | 'ko' | 'vi';

export type LessonId =
  | 'engine-start'
  | 's-curve'
  | 'crank'
  | 'hill-crossing'
  | 'parking'
  | 'free-roam';

export type VehicleId = 'prius' | 'sedan' | 'kei' | 'suv' | 'truck';

export type LandmarkId =
  | 'school'
  | 'start-bays'
  | 's-curve'
  | 'crank'
  | 'hill'
  | 'railroad'
  | 'parking-bay'
  | 'parallel-bay'
  | 'signal-cross'
  | 'stop-cross'
  | 'paddock';

export interface TranslationSchema {
  meta: {
    langName: string;
    nativeName: string;
    htmlLang: string;
    title: string;
    description: string;
  };
  brand: {
    name: string;
    subtitle: string;
    skipToSim: string;
  };
  header: {
    themeToDark: string;
    themeToLight: string;
    fullscreenEnter: string;
    fullscreenExit: string;
    fullscreenLandscapeBtn: string;
    rotateLandscapeHint: string;
    installApp: string;
    soundOn: string;
    soundOff: string;
    languageLabel: string;
    signIn: string;
    signInOneTap: string;
    signOut: string;
    guestLabel: string;
    guideButton: string;
  };
  modes: {
    driving: string;
    walking: string;
    exitCar: string;
    boardCar: string;
    boardNearest: string;
    walkHint: string;
    stopToExit: string;
    stopVehicleFirst: string;
    walkControls: string;
    walkUp: string;
    walkDown: string;
    walkLeft: string;
    walkRight: string;
  };
  camera: {
    label: string;
    headingUp: string;
    cockpit: string;
    cabin: string;
    northUp: string;
    overview: string;
    wheelGuide: string;
    interiorBtn: string;
    exteriorBtn: string;
    glanceLeft: string;
    glanceCenter: string;
    glanceRight: string;
    glanceBack: string;
  };
  cockpit: {
    mainControls: string;
    cockpitControls: string;
    steeringWheel: string;
    toggleChecklist: string;
    powertrainCol: string;
    speedUnit: string;
    gear: string;
    engineOff: string;
    engineReady: string;
    engineRun: string;
    startBtn: string;
    stopBtn: string;
    powerBtn: string;
    parkingBrake: string;
    pbEngaged: string;
    pbReleased: string;
    seatbelt: string;
    doorLock: string;
    mirrors: string;
    leftSignal: string;
    rightSignal: string;
    hazard: string;
    headlights: string;
    horn: string;
    lookLR: string;
    brakePedal: string;
    accelPedal: string;
    steerLeft: string;
    steerRight: string;
    steerCenter: string;
    resetPos: string;
    quickStart: string;
    realisticStart: string;
  };
  startup: {
    title: string;
    subtitle: string;
    complete: string;
    steps: {
      door: string;
      mirror: string;
      seatbelt: string;
      brake: string;
      gearP: string;
      ignition: string;
      releaseGo: string;
    };
    hints: {
      needDoor: string;
      needMirror: string;
      needSeatbelt: string;
      needBrake: string;
      needGearP: string;
      needIgnition: string;
      needReleasePB: string;
      needGearD: string;
      needEngineForMove: string;
      needReleasePBForMove: string;
    };
  };
  lessons: {
    sectionTitle: string;
    selectCourse: string;
    scoreLabel: string;
    passThreshold: string;
    passedTitle: string;
    failedTitle: string;
    retry: string;
    nextLesson: string;
    progressLabel: string;
    items: Record<
      LessonId,
      {
        title: string;
        shortTitle: string;
        badge: string;
        description: string;
        objective: string;
        tip: string;
      }
    >;
  };
  deductions: {
    curb: string;
    collision: string;
    stopSign: string;
    railroadStop: string;
    railroadCheck: string;
    redLight: string;
    hillRollback: string;
    noSeatbelt: string;
    parkingBrakeDrag: string;
    noSignal: string;
    safetyCheckOk: string;
    stopLineOk: string;
    checkpointOk: string;
  };
  vehicles: {
    sectionTitle: string;
    selectVehicle: string;
    specLength: string;
    specWidth: string;
    specWheelbase: string;
    specTurnRadius: string;
    specInnerDiff: string;
    innerDiffSmall: string;
    innerDiffMedium: string;
    innerDiffLarge: string;
    items: Record<
      VehicleId,
      {
        name: string;
        category: string;
        powertrain: string;
        note: string;
      }
    >;
  };
  gyro: {
    title: string;
    enable: string;
    disable: string;
    calibrate: string;
    calibrated: string;
    sensitivity: string;
    deadzone: string;
    statusActive: string;
    statusInactive: string;
    statusUnavailable: string;
    statusDenied: string;
    tiltAngle: string;
    virtualTest: string;
    virtualTestDesc: string;
    desc: string;
  };
  explore: {
    title: string;
    discoveredCount: string;
    nearbyLabel: string;
    walkToBoard: string;
    tapToTeleport: string;
    landmarks: Record<
      LandmarkId,
      {
        name: string;
        summary: string;
        tip: string;
      }
    >;
  };
  auth: {
    modalTitle: string;
    subtitle: string;
    oneTapPromptBtn: string;
    signedInAs: string;
    recordsTitle: string;
    clearedCourses: string;
    bestScore: string;
    landmarksFound: string;
    localOnlyNotice: string;
    oneTapFallbackHint: string;
    signedInToast: string;
    signedOutToast: string;
    close: string;
  };
  guide: {
    heading: string;
    lead: string;
    startupHeading: string;
    coursesHeading: string;
    vehiclesHeading: string;
    controlsHeading: string;
    controlsList: string[];
    faqHeading: string;
    faqs: Array<{ q: string; a: string }>;
    footerNote: string;
  };
}
