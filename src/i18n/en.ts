import type { TranslationSchema } from './types';

export const en: TranslationSchema = {
  meta: {
    langName: 'English',
    nativeName: 'English',
    htmlLang: 'en',
    title: 'NEON DS — Driving School Simulator | Engine Start, S-Curve, Crank & Campus Explorer',
    description:
      'Practice real Japanese driving school skills in a fullscreen PWA: engine start checklist, S-curve, 90° crank, hill start, railroad crossing, parking, campus exploration, Prius & large truck, plus smartphone gyro steering.'
  },
  brand: {
    name: 'NEON DS',
    subtitle: 'Driving School Simulator',
    skipToSim: 'Skip to simulator'
  },
  header: {
    themeToDark: 'Switch to Dark Mode (Night Drive)',
    themeToLight: 'Switch to Light Mode (Day Drive)',
    fullscreenEnter: 'Enter Fullscreen Landscape',
    fullscreenExit: 'Exit Fullscreen',
    fullscreenLandscapeBtn: 'Fullscreen Landscape',
    rotateLandscapeHint: 'Rotate to landscape for fullscreen driving',
    installApp: 'Install App',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    languageLabel: 'Select Language',
    signIn: 'Sign In',
    signInOneTap: 'Sign in with Google One Tap',
    signOut: 'Sign Out',
    guestLabel: 'Guest Learner',
    guideButton: 'Curriculum'
  },
  modes: {
    driving: 'Driving Mode',
    walking: 'Campus Walkaround',
    exitCar: 'Exit Car & Explore',
    boardCar: 'Board Vehicle',
    boardNearest: 'Board',
    walkHint: 'Walk Mode: Explore the school building, S-curve, crank, or walk to any parked vehicle in the paddock to board it.',
    stopToExit: 'Come to a complete stop (0 km/h) before exiting the vehicle',
    stopVehicleFirst: 'Come to a complete stop (0 km/h) first',
    walkControls: 'Walkaround controls',
    walkUp: 'Walk North',
    walkDown: 'Walk South',
    walkLeft: 'Walk West',
    walkRight: 'Walk East'
  },
  camera: {
    label: 'View',
    headingUp: 'Chase 3D',
    cockpit: 'Cockpit 3D',
    cabin: 'Cabin Wide 3D',
    northUp: 'Aerial 3D',
    overview: 'Campus 3D',
    wheelGuide: 'Wheel-Path Guide',
    interiorBtn: 'Interior',
    exteriorBtn: 'Exterior',
    glanceLeft: 'Look L',
    glanceCenter: 'Front',
    glanceRight: 'Look R',
    glanceBack: 'Rear'
  },
  cockpit: {
    mainControls: 'Main controls',
    cockpitControls: 'Vehicle cockpit controls',
    steeringWheel: 'Steering wheel',
    toggleChecklist: 'Toggle engine start checklist',
    powertrainCol: 'Powertrain',
    speedUnit: 'km/h',
    gear: 'GEAR',
    engineOff: 'OFF',
    engineReady: 'READY',
    engineRun: 'RUNNING',
    startBtn: 'ENGINE START',
    stopBtn: 'ENGINE STOP',
    powerBtn: 'POWER',
    parkingBrake: 'Parking Brake',
    pbEngaged: 'ENGAGED',
    pbReleased: 'RELEASED',
    seatbelt: 'Seatbelt',
    doorLock: 'Door Lock',
    mirrors: 'Seat & Mirrors',
    leftSignal: 'Left Signal',
    rightSignal: 'Right Signal',
    hazard: 'Hazard',
    headlights: 'Lights',
    horn: 'Horn',
    lookLR: 'Look L/R',
    brakePedal: 'BRAKE',
    accelPedal: 'GAS',
    steerLeft: 'Steer Left',
    steerRight: 'Steer Right',
    steerCenter: 'Center',
    resetPos: 'Reset Course',
    quickStart: 'Quick Start',
    realisticStart: 'Realistic Start'
  },
  startup: {
    title: 'Boarding & Engine Start Checklist',
    subtitle: 'Follow the authentic driving school safety sequence to start the engine',
    complete: 'Engine Ready! Check safety and pull out smoothly.',
    steps: {
      door: '1. Close and lock doors',
      mirror: '2. Adjust seat and mirrors',
      seatbelt: '3. Fasten seatbelt',
      brake: '4. Press & hold brake pedal',
      gearP: '5. Verify gear selector is in P',
      ignition: '6. Press POWER / ENGINE START button',
      releaseGo: '7. Release parking brake & shift to D'
    },
    hints: {
      needDoor: 'Close and lock the doors first',
      needMirror: 'Adjust seat position and mirrors',
      needSeatbelt: 'Fasten your seatbelt first',
      needBrake: 'Interlock: Hold the brake pedal while starting',
      needGearP: 'Interlock: Shift to P before starting the engine',
      needIgnition: 'Press POWER / ENGINE START to ignite',
      needReleasePB: 'Release the parking brake to drive',
      needGearD: 'Shift into D (Drive) or R (Reverse)',
      needEngineForMove: 'Start the engine (READY) first',
      needReleasePBForMove: 'Parking brake is still engaged'
    }
  },
  lessons: {
    sectionTitle: 'Training Courses',
    selectCourse: 'Select Course',
    scoreLabel: 'Score',
    passThreshold: 'Pass ≥ 70 pts',
    passedTitle: 'Course Passed!',
    failedTitle: 'Try Again',
    retry: 'Retry Course',
    nextLesson: 'Next Course',
    progressLabel: 'Progress',
    items: {
      'engine-start': {
        title: '1. Boarding & Engine Start',
        shortTitle: 'Engine Start',
        badge: 'Basics',
        description: 'Master the full 7-step pre-drive safety sequence from door lock and brake interlock to smooth departure.',
        objective: 'Complete all 7 startup steps and merge safely onto the outer lane',
        tip: 'Prius starts silently with a READY chime while the Large Truck cranks a deep diesel idle. Hold Brake while starting!'
      },
      's-curve': {
        title: '2. S-Curve Course',
        shortTitle: 'S-Curve',
        badge: 'Narrow',
        description: 'Navigate consecutive curved narrow lanes at crawl speed without dropping a wheel over the curb.',
        objective: 'Pass from the S-Curve entry gate to the exit gate with zero curb drop-offs',
        tip: 'Stay around 5–10 km/h and hug the outer curb so your inner rear wheel clears the apex.'
      },
      crank: {
        title: '3. 90° Crank Course',
        shortTitle: 'Crank',
        badge: 'Narrow',
        description: 'Tackle tight back-to-back 90-degree turns where inner-wheel off-tracking determines success.',
        objective: 'Clear both right-angle turns without touching poles or curbs',
        tip: 'Swing wide to the outer edge before turning hard when your mirror aligns with the corner pole. Large Truck requires maximum swing!'
      },
      'hill-crossing': {
        title: '4. Hill Start & Railroad',
        shortTitle: 'Hill & Rail',
        badge: 'Applied',
        description: 'Stop on an incline and pull away without rolling back, then complete a full stop and L/R check at the tracks.',
        objective: 'Stop & depart cleanly on the hill → Stop & Look L/R at the crossing → Reach finish',
        tip: 'Transition swiftly from brake to gas on the slope. At the railway, stop at 0 km/h and tap Look L/R before crossing.'
      },
      parking: {
        title: '5. Direction Change & Parking',
        shortTitle: 'Parking',
        badge: 'Reverse',
        description: 'Reverse cleanly into the recessed parking bay and secure the vehicle in Park with the handbrake.',
        objective: 'Fit inside the bay, shift to P, and engage the parking brake',
        tip: 'Enable Wheel-Path Guide to visualize rear-wheel pivot geometry while reversing.'
      },
      'free-roam': {
        title: '6. Free Campus Exploration',
        shortTitle: 'Explore',
        badge: 'Open',
        description: 'Drive or walk freely across the entire driving school grounds! Visit all 11 areas and board any parked vehicle.',
        objective: 'Explore the campus on wheels or on foot and test every vehicle in the paddock',
        tip: 'Stop and tap "Exit Car & Explore" to walk around the school building, inspect curbs, and board Prius or the Large Truck!'
      }
    }
  },
  deductions: {
    curb: 'Curb Drop-Off (-20)',
    collision: 'Pole / Obstacle Contact (-20)',
    stopSign: 'Missed Mandatory Stop (-20)',
    railroadStop: 'Failed to Stop at Railroad (-20)',
    railroadCheck: 'Missed L/R Safety Check (-10)',
    redLight: 'Ran Red Light (-30)',
    hillRollback: 'Excessive Hill Rollback (-10)',
    noSeatbelt: 'Drove Without Seatbelt (-10)',
    parkingBrakeDrag: 'Drove With Parking Brake On (-10)',
    noSignal: 'Missing Turn Signal (-5)',
    safetyCheckOk: 'L/R Safety Check OK!',
    stopLineOk: 'Full Stop Verified!',
    checkpointOk: 'Checkpoint Cleared!'
  },
  vehicles: {
    sectionTitle: 'Vehicle Garage',
    selectVehicle: 'Change Vehicle',
    specLength: 'Length',
    specWidth: 'Width',
    specWheelbase: 'Wheelbase',
    specTurnRadius: 'Turn Radius',
    specInnerDiff: 'Inner-Wheel Cut',
    innerDiffSmall: 'Small',
    innerDiffMedium: 'Medium',
    innerDiffLarge: 'Very Large',
    items: {
      prius: {
        name: 'Toyota Prius (HV)',
        category: 'Hybrid Hatchback',
        powertrain: 'HV / EV READY',
        note: 'Whisper-quiet EV READY start and smooth low-speed torque. Ideal everyday trainer for S-curve and crank.'
      },
      sedan: {
        name: 'Driving School Sedan',
        category: 'Standard Trainer AT',
        powertrain: 'Petrol AT',
        note: 'Classic Japanese driving school sedan with roof sign and balanced sightlines.'
      },
      kei: {
        name: 'Kei Compact Car',
        category: 'Micro Urban Car',
        powertrain: '660cc AT',
        note: 'Shortest wheelbase and tightest turning circle — effortless through narrow lanes.'
      },
      suv: {
        name: 'Mid-Size SUV (4WD)',
        category: 'SUV / AWD',
        powertrain: '2.5L AWD',
        note: 'Wider track and heavier momentum demanding earlier steering anticipation.'
      },
      truck: {
        name: 'Large Cargo Truck (10t)',
        category: 'Heavy Commercial',
        powertrain: 'Diesel / Air Brake',
        note: '7.4m chassis and 4.2m wheelbase produce huge inner-wheel cut! Master-class challenge for S-curve and crank.'
      }
    }
  },
  gyro: {
    title: 'Smartphone Gyro Steering',
    enable: 'Enable Gyro Steering',
    disable: 'Disable Gyro Steering',
    calibrate: 'Calibrate Center',
    calibrated: 'Neutral tilt angle calibrated',
    sensitivity: 'Sensitivity',
    deadzone: 'Center Deadzone',
    statusActive: 'Gyro Active (Tilt phone to steer)',
    statusInactive: 'Off (Use buttons, wheel, or keyboard)',
    statusUnavailable: 'No gyro sensor detected (Use virtual tilt tester below)',
    statusDenied: 'Motion sensor permission denied',
    tiltAngle: 'Tilt Angle',
    virtualTest: 'Virtual Gyro Test (Desktop)',
    virtualTestDesc: 'Simulate smartphone tilt steering on devices without motion sensors',
    desc: 'Steer naturally by tilting your phone left or right. Auto-adapts to portrait and landscape.'
  },
  explore: {
    title: 'Campus Map & Landmarks',
    discoveredCount: 'Discovered',
    nearbyLabel: 'Current Zone',
    walkToBoard: 'Walk close to board',
    tapToTeleport: 'Jump to zone',
    landmarks: {
      school: {
        name: 'Driving School Main Building',
        summary: 'Classrooms, dispatch counter, and student waiting lounge.',
        tip: 'Confirm your lesson assignment and vehicle bay before stepping outside.'
      },
      'start-bays': {
        name: 'Start / Stop Bays (1–4)',
        summary: 'Official departure bays for boarding and engine startup practice.',
        tip: 'Signal right and check blind spots before merging into the lane.'
      },
      's-curve': {
        name: 'S-Curve Course',
        summary: 'Twisting narrow lane designed to teach smooth steering and rear-wheel tracking.',
        tip: 'Look ahead toward the curve exit instead of staring directly over the hood.'
      },
      crank: {
        name: '90° Crank Course',
        summary: 'Tight sequential right-angle corners lined with curbs and reference poles.',
        tip: 'Hug the outside curb before turning; reversing once to reposition incurs no penalty.'
      },
      hill: {
        name: 'Hill Start Slope',
        summary: 'Inclined ramp with mid-slope stop line to practice zero-rollback departure.',
        tip: 'Use smooth throttle immediately after releasing the brake so gravity cannot pull you back.'
      },
      railroad: {
        name: 'Railroad Crossing',
        summary: 'Gated level crossing with flashing warning lights and bell.',
        tip: 'Always come to 0 km/h before the white line, wait for the gate, and look both ways.'
      },
      'parking-bay': {
        name: 'Direction Change / Reverse Bay',
        summary: 'Recessed bay for practicing reverse parking and three-point direction changes.',
        tip: 'Pivot around your inner rear wheel and straighten smoothly as your sides align.'
      },
      'parallel-bay': {
        name: 'Parallel Parking Zone',
        summary: 'Curbside bay for practicing angled reverse parallel parking.',
        tip: 'Align parallel to the front marker, reverse at 45°, then counter-steer cleanly into the slot.'
      },
      'signal-cross': {
        name: 'Signalized Intersection',
        summary: 'Working green/yellow/red traffic light intersection at the campus core.',
        tip: 'Stop before the white line on yellow whenever you can brake safely.'
      },
      'stop-cross': {
        name: 'Blind Stop Intersection',
        summary: 'Red inverted-triangle STOP sign requiring a full halt before proceeding.',
        tip: 'Hold 0 km/h at the stop line and verify cross-traffic before pulling forward.'
      },
      paddock: {
        name: 'Vehicle Paddock',
        summary: 'All 5 fleet vehicles (Prius, School Sedan, Kei, SUV, Large Truck) parked and ready.',
        tip: 'Exit your car to walk here and board any vehicle directly!'
      }
    }
  },
  auth: {
    modalTitle: 'Learner Profile (Google One Tap)',
    subtitle: 'Sign in with one tap via Google Identity Services to save your course records and badges by profile.',
    oneTapPromptBtn: 'Launch Google One Tap',
    signedInAs: 'Signed in as',
    recordsTitle: 'Your Training Records',
    clearedCourses: 'Courses Cleared',
    bestScore: 'Best Score',
    landmarksFound: 'Landmarks Visited',
    localOnlyNotice: 'Progress is stored locally per Google profile in your browser.',
    oneTapFallbackHint: 'If the One Tap prompt is suppressed by your browser, use the Google Sign-In button below.',
    signedInToast: 'Signed in with Google',
    signedOutToast: 'Signed out',
    close: 'Close'
  },
  guide: {
    heading: 'Driving School Curriculum & User Guide',
    lead: 'NEON DS is an installable Fullscreen PWA driving school simulator covering Japanese stage-1 on-campus training: 7-step engine start, S-curve, 90° crank, hill start, railroad crossing, parking, and open campus exploration.',
    startupHeading: '7-Step Engine Start Sequence',
    coursesHeading: 'Training Courses & Tips',
    vehiclesHeading: 'Vehicle Fleet & Inner-Wheel Comparison',
    controlsHeading: 'Controls (Gyro / Touch / Keyboard)',
    controlsList: [
      'Smartphone Gyro: Tap "Enable Gyro Steering" and tilt your device like a steering wheel (portrait & landscape auto-mapped with calibration).',
      'Touch Controls: Use the on-screen pedals, steering buttons/wheel, shifter, and ignition button directly.',
      'Keyboard: W/↑ Gas, S/↓ Brake, A/D or ←/→ Steer, E Ignition, 1–4 Gear (P/R/N/D), Space Parking Brake, Z/X Signals, C Hazard, L Lights, H Horn, F Exit/Board Car, V Camera.'
    ],
    faqHeading: 'Frequently Asked Questions',
    faqs: [
      {
        q: 'What is the proper way to start an automatic car or Toyota Prius?',
        a: 'Lock the doors, adjust seat and mirrors, fasten your seatbelt, press and hold the brake pedal firmly, verify the shifter is in P, and press the POWER / ENGINE START button until READY illuminates.'
      },
      {
        q: 'How do I avoid dropping a wheel on the S-curve and Crank?',
        a: 'Keep speed between 5–10 km/h and position the vehicle toward the outside curb before turning so the inner rear wheel clears the apex. Use the Wheel-Path Guide to master Large Truck inner-wheel cut.'
      },
      {
        q: 'Can I steer using my smartphone gyroscope?',
        a: 'Yes. Tap Enable Gyro Steering to activate DeviceOrientationEvent steering, grant motion access on iOS if prompted, calibrate neutral tilt, and adjust sensitivity.'
      },
      {
        q: 'Can I leave the car and explore the driving school on foot?',
        a: 'Yes. Stop completely and press Exit Car & Explore (or F) to walk around the school building, study course layouts, and walk up to Prius or the Large Truck in the paddock to drive them.'
      },
      {
        q: 'Does NEON DS work offline as a fullscreen PWA?',
        a: 'Yes. Install it to your home screen for fullscreen display and offline practice powered by its Service Worker.'
      }
    ],
    footerNote: 'NEON DS Driving School Simulator — Interactive driver education & spatial training web app.'
  }
};
