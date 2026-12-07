import type { TranslationSchema } from './types';

export const ko: TranslationSchema = {
  meta: {
    langName: 'Korean',
    nativeName: '한국어',
    htmlLang: 'ko',
    title: 'NEON DS — 운전면허 학원 시뮬레이터 | 시동・S자・굴절・학원 탐험',
    description:
      '승차 후 시동 걸기부터 S자, 직각 굴절(크랭크), 경사로 출발, 철길 건널목, 주차, 운전학원 내부 탐험까지 연습하는 풀스크린 PWA 앱. 프리우스·대형 트럭 변경 및 스마트폰 자이로 조향 지원.'
  },
  brand: {
    name: 'NEON DS',
    subtitle: '운전면허 교습 시뮬레이터',
    skipToSim: '시뮬레이터로 건너뛰기'
  },
  header: {
    themeToDark: '다크 모드(야간 주행)로 전환',
    themeToLight: '라이트 모드(주간 주행)로 전환',
    fullscreenEnter: '전체 화면 가로 모드',
    fullscreenExit: '전체 화면 종료',
    fullscreenLandscapeBtn: '전체 화면 가로',
    rotateLandscapeHint: '기기를 가로로 돌리면 전체 화면으로 운전할 수 있습니다',
    installApp: '앱 설치',
    soundOn: '소리 켜짐',
    soundOff: '음소거',
    languageLabel: '언어 선택',
    signIn: '로그인',
    signInOneTap: 'Google One Tap 로그인',
    signOut: '로그아웃',
    guestLabel: '게스트 수강생',
    guideButton: '교습 가이드'
  },
  modes: {
    driving: '주행 모드',
    walking: '학원 도보 탐험',
    exitCar: '하차 후 탐험',
    boardCar: '차량 탑승',
    boardNearest: '탑승하기',
    walkHint: '도보 모드: 본관, S자·굴절 코스를 직접 걸어 살펴보고 차고지의 프리우스나 대형 트럭에 다가가 탑승할 수 있습니다.',
    stopToExit: '차량을 완전히 정지(0 km/h)한 후 하차해 주세요',
    stopVehicleFirst: '차량을 완전히 정지(0 km/h)한 후 조작해 주세요',
    walkControls: '도보 이동 패드',
    walkUp: '북쪽으로 이동',
    walkDown: '남쪽으로 이동',
    walkLeft: '서쪽으로 이동',
    walkRight: '동쪽으로 이동'
  },
  camera: {
    label: '시점',
    headingUp: '추적 3D',
    cockpit: '운전석 3D',
    cabin: '실내 광각 3D',
    northUp: '부감 3D',
    overview: '전체 3D',
    wheelGuide: '내륜차 가이드',
    interiorBtn: '실내 시점',
    exteriorBtn: '실외 시점',
    glanceLeft: '좌측',
    glanceCenter: '정면',
    glanceRight: '우측',
    glanceBack: '후방'
  },
  cockpit: {
    mainControls: '메인 메뉴',
    cockpitControls: '운전석 컨트롤',
    steeringWheel: '스티어링 휠',
    toggleChecklist: '시동 체크리스트 열기/접기',
    powertrainCol: '파워트레인',
    speedUnit: 'km/h',
    gear: '기어',
    engineOff: '정지',
    engineReady: 'READY',
    engineRun: '시동 중',
    startBtn: 'ENGINE START',
    stopBtn: 'ENGINE STOP',
    powerBtn: 'POWER',
    parkingBrake: '주차 브레이크',
    pbEngaged: '체결됨',
    pbReleased: '해제됨',
    seatbelt: '안전벨트',
    doorLock: '도어 잠금',
    mirrors: '시트·미러',
    leftSignal: '좌측 깜빡이',
    rightSignal: '우측 깜빡이',
    hazard: '비상등',
    headlights: '전조등',
    horn: '경적',
    lookLR: '좌우 확인',
    brakePedal: '브레이크',
    accelPedal: '가속',
    steerLeft: '좌회전',
    steerRight: '우회전',
    steerCenter: '직진',
    resetPos: '출발점으로',
    quickStart: '빠른 출발',
    realisticStart: '실차 시동'
  },
  startup: {
    title: '승차 및 시동 체크리스트',
    subtitle: '정규 운전학원 안전 절차에 따라 시동을 걸어보세요',
    complete: '시동 완료! 주변 안전을 확인하고 출발할 수 있습니다.',
    steps: {
      door: '1. 문 닫기 및 도어 잠금',
      mirror: '2. 시트 위치 및 사이드미러 조절',
      seatbelt: '3. 안전벨트 착용',
      brake: '4. 브레이크 페달 밟기',
      gearP: '5. 기어가 「P」에 있는지 확인',
      ignition: '6. POWER / ENGINE START 버튼 누르기',
      releaseGo: '7. 주차 브레이크 해제 후 「D」로 출발'
    },
    hints: {
      needDoor: '먼저 문을 닫고 잠가 주세요',
      needMirror: '시트와 미러를 조절해 주세요',
      needSeatbelt: '안전벨트를 착용해 주세요',
      needBrake: '안전 장치: 브레이크를 밟은 상태에서 시동을 거세요',
      needGearP: '안전 장치: 기어를 「P」에 두고 시동을 거세요',
      needIgnition: 'POWER / ENGINE START 버튼을 눌러 시동을 거세요',
      needReleasePB: '주차 브레이크를 해제해 주세요',
      needGearD: '기어를 「D」 또는 「R」로 변경해 주세요',
      needEngineForMove: '먼저 시동(READY)을 걸어 주세요',
      needReleasePBForMove: '주차 브레이크가 체결되어 있습니다'
    }
  },
  lessons: {
    sectionTitle: '교습 코스',
    selectCourse: '코스 선택',
    scoreLabel: '점수',
    passThreshold: '합격 70점 이상',
    passedTitle: '코스 합격!',
    failedTitle: '다시 도전해 보세요',
    retry: '다시 하기',
    nextLesson: '다음 코스',
    progressLabel: '진행률',
    items: {
      'engine-start': {
        title: '1. 승차 및 엔진 시동',
        shortTitle: '시동 걸기',
        badge: '기초',
        description: '도어 잠금, 시트·미러 조절, 안전벨트, 브레이크 확인부터 시동 및 안전한 출발까지 익힙니다.',
        objective: '7단계 시동 절차를 완료하고 외곽 차선으로 안전하게 출발하기',
        tip: '프리우스는 조용히 READY가 점등되며 대형 트럭은 묵직한 디젤음이 울립니다. 브레이크를 밟고 시동하세요!'
      },
      's-curve': {
        title: '2. S자 코스',
        shortTitle: 'S자',
        badge: '협로',
        description: '연속된 좌우 곡선 협로를 연석 탈선 없이 저속으로 통과합니다.',
        objective: 'S자 입구에서 출구까지 탈선 없이 완주하기',
        tip: '시속 5~10km를 유지하고 바깥쪽 연석에 붙어 주행하면 뒷바퀴 내륜차 여유가 생깁니다.'
      },
      crank: {
        title: '3. 직각 굴절(크랭크) 코스',
        shortTitle: '크랭크',
        badge: '협로',
        description: '연속 90도 직각 코너. 차량 크기와 내륜차를 고려한 크게 돌기와 수정 후진이 핵심입니다.',
        objective: '두 번의 직각 코너를 기둥 접촉·탈선 없이 통과하기',
        tip: '회전 전 바깥쪽으로 충분히 붙이고 미러가 모서리 기둥과 나란할 때 핸들을 끝까지 감으세요. 대형 트럭은 최대 회전 반경 필수!'
      },
      'hill-crossing': {
        title: '4. 경사로 출발 및 철길 건널목',
        shortTitle: '경사로·건널목',
        badge: '응용',
        description: '오르막 정지선 정차 후 밀림 없는 출발과 철길 건널목 일시정지·좌우 확인을 연습합니다.',
        objective: '경사로 출발 성공 → 건널목 일시정지 및 좌우 확인 → 골인',
        tip: '경사로에서는 브레이크에서 빠르게 가속 페달로 옮기세요. 건널목에서는 0 km/h 정지 후 좌우 확인을 누르세요.'
      },
      parking: {
        title: '5. 방향전환 및 후진 주차',
        shortTitle: '주차·후진',
        badge: '후진',
        description: '기어를 「R」에 넣고 주차 칸 안에 정확히 주차한 뒤 「P」 기어와 주차 브레이크를 체결합니다.',
        objective: '주차 칸 안에 정차 후 기어 P 및 주차 브레이크 체결',
        tip: '내륜차 가이드를 켜면 후진 시 뒷바퀴 회전 궤적을 쉽게 확인할 수 있습니다.'
      },
      'free-roam': {
        title: '6. 운전학원 자유 탐험',
        shortTitle: '학원 탐험',
        badge: '자유',
        description: '운전하거나 직접 걸어 다니며 학원 내부 11개 구역을 자유롭게 탐험하고 모든 차량을 시승해 보세요.',
        objective: '학원 곳곳을 주행·도보로 탐험하며 다양한 차량 체험하기',
        tip: '정차 후 「하차 후 탐험」을 누르면 걸어 다니며 차고지의 프리우스나 대형 트럭에 바로 탑승할 수 있습니다!'
      }
    }
  },
  deductions: {
    curb: '연석 탈선·접촉 (-20)',
    collision: '기둥·장애물 접촉 (-20)',
    stopSign: '일시정지 위반 (-20)',
    railroadStop: '건널목 일시정지 위반 (-20)',
    railroadCheck: '건널목 좌우 확인 미실시 (-10)',
    redLight: '신호 위반 (-30)',
    hillRollback: '경사로 후진 밀림 (-10)',
    noSeatbelt: '안전벨트 미착용 출발 (-10)',
    parkingBrakeDrag: '주차 브레이크 미해제 주행 (-10)',
    noSignal: '방향지시등 미점등 (-5)',
    safetyCheckOk: '좌우 안전 확인 완료!',
    stopLineOk: '일시정지 확인!',
    checkpointOk: '체크포인트 통과!'
  },
  vehicles: {
    sectionTitle: '차량 차고지',
    selectVehicle: '차종 변경',
    specLength: '전장',
    specWidth: '전폭',
    specWheelbase: '휠베이스',
    specTurnRadius: '최소 회전반경',
    specInnerDiff: '내륜차',
    innerDiffSmall: '작음',
    innerDiffMedium: '보통',
    innerDiffLarge: '매우 큼',
    items: {
      prius: {
        name: '토요타 프리우스 (HV)',
        category: '하이브리드 승용차',
        powertrain: 'HV / EV READY',
        note: '조용한 EV READY 시동과 부드러운 저속 주행. S자·크랭크 기본 연습에 최적입니다.'
      },
      sedan: {
        name: '교습용 세단 (AT)',
        category: '표준 교습차',
        powertrain: '가솔린 AT',
        note: '전통적인 운전학원 세단 스타일로 시야가 넓고 차폭 감각을 익히기 좋습니다.'
      },
      kei: {
        name: '경차 컴팩트',
        category: '경형 승용차',
        powertrain: '660cc AT',
        note: '짧은 휠베이스와 좁은 차폭으로 회전 반경이 매우 작아 좁은 길에 유리합니다.'
      },
      suv: {
        name: '중형 SUV (4WD)',
        category: 'SUV / 4WD',
        powertrain: '2.5L AWD',
        note: '넓은 전폭과 묵직한 거동으로 코너 진입 시 여유 공간을 더 확보해야 합니다.'
      },
      truck: {
        name: '대형 카고 트럭 (10t)',
        category: '대형 화물차',
        powertrain: '디젤 / 에어브레이크',
        note: '전장 7.4m, 휠베이스 4.2m의 거대한 내륜차! S자와 크랭크의 상급 챌린지 차량입니다.'
      }
    }
  },
  gyro: {
    title: '스마트폰 자이로 조향',
    enable: '자이로 조향 켜기',
    disable: '자이로 조향 끄기',
    calibrate: '수평 영점 보정',
    calibrated: '현재 기울기를 중앙 기준으로 설정했습니다',
    sensitivity: '조향 감도',
    deadzone: '중앙 유격',
    statusActive: '자이로 작동 중 (폰을 기울여 조향)',
    statusInactive: '꺼짐 (버튼·핸들·키보드 사용)',
    statusUnavailable: '자이로 센서 미감지 (아래 가상 기울기로 테스트 가능)',
    statusDenied: '모션 센서 권한이 거부되었습니다',
    tiltAngle: '기울기 각도',
    virtualTest: '가상 자이로 테스트 (PC용)',
    virtualTestDesc: '센서가 없는 PC에서도 기울기 조향 동작을 확인할 수 있습니다',
    desc: '스마트폰을 핸들처럼 좌우로 기울여 조향합니다. 세로·가로 화면 자동 대응.'
  },
  explore: {
    title: '학원 지도 및 주요 스팟',
    discoveredCount: '발견 구역',
    nearbyLabel: '현재 위치',
    walkToBoard: '다가가 탑승',
    tapToTeleport: '이 구역으로 이동',
    landmarks: {
      school: {
        name: '운전학원 본관·접수처',
        summary: '학과 강의실, 배차 카운터, 수강생 대기 로비가 있는 건물입니다.',
        tip: '주행 시작 전 배정된 코스와 차량을 확인하세요.'
      },
      'start-bays': {
        name: '출발·도착 홈 (1~4번)',
        summary: '모든 교습의 출발점이며 시동 절차를 연습하는 구역입니다.',
        tip: '출발 전 우측 깜빡이와 후방 사각지대 확인을 잊지 마세요.'
      },
      's-curve': {
        name: 'S자 코스',
        summary: '연속 곡선 협로에서 부드러운 조향과 뒷바퀴 궤적을 익힙니다.',
        tip: '차 앞부분보다 커브 출구를 미리 바라보면 핸들 조작이 매끄러워집니다.'
      },
      crank: {
        name: '직각 굴절(크랭크) 코스',
        summary: '연석과 폴대가 설치된 90도 연속 직각 코너입니다.',
        tip: '진입 전 바깥쪽으로 붙고 좁다고 느껴지면 정지 후 한 번 후진해 각도를 맞추세요.'
      },
      hill: {
        name: '경사로 출발 코스',
        summary: '경사면 중간 정지선에서 뒤로 밀리지 않고 출발하는 연습 구역입니다.',
        tip: '브레이크를 떼자마자 부드럽게 가속 페달을 밟아 후진을 방지하세요.'
      },
      railroad: {
        name: '철길 건널목',
        summary: '차단기와 경보등이 작동하는 건널목으로 일시정지와 좌우 확인이 필수입니다.',
        tip: '정지선 앞에서 0 km/h로 완전히 멈춘 뒤 차단기가 올라가면 통과하세요.'
      },
      'parking-bay': {
        name: '방향전환·후진 주차 칸',
        summary: '후진으로 차고에 차량을 넣는 연습 공간입니다.',
        tip: '안쪽 뒷바퀴를 축으로 회전한다는 느낌으로 각도를 맞추세요.'
      },
      'parallel-bay': {
        name: '평행 주차 구역',
        summary: '도로변 공간에 비스듬히 후진해 넣는 평행 주차 연습장입니다.',
        tip: '앞 기준선에 나란히 선 뒤 45도로 후진하고 반대 조향으로 정렬하세요.'
      },
      'signal-cross': {
        name: '신호 교차로',
        summary: '초록·황색·적색 신호등이 순환하는 학원 중앙 교차로입니다.',
        tip: '황색 신호 시 안전하게 멈출 수 있다면 반드시 정지선 앞에 정차하세요.'
      },
      'stop-cross': {
        name: '일시정지 교차로',
        summary: '역삼각형 정지 표지판이 있는 시야 제한 교차로입니다.',
        tip: '정지선 바로 앞에서 완전히 멈춘 뒤 좌우를 확인하고 출발하세요.'
      },
      paddock: {
        name: '차량 전시 차고지',
        summary: '프리우스, 교습 세단, 경차, SUV, 대형 트럭이 대기 중입니다.',
        tip: '차에서 내려 걸어오면 원하는 차량에 바로 탑승할 수 있습니다!'
      }
    }
  },
  auth: {
    modalTitle: '수강생 계정 (Google One Tap)',
    subtitle: 'Google One Tap으로 간편 로그인하여 코스별 최고 점수와 배지를 프로필별로 저장하세요.',
    oneTapPromptBtn: 'Google One Tap 실행',
    signedInAs: '로그인된 수강생',
    recordsTitle: '나의 교습 기록',
    clearedCourses: '합격한 코스',
    bestScore: '최고 점수',
    landmarksFound: '탐험 구역',
    localOnlyNotice: '학습 기록은 브라우저 내 Google 프로필별로 안전하게 저장됩니다.',
    oneTapFallbackHint: 'One Tap 창이 표시되지 않으면 아래 Google 로그인 버튼을 사용해 주세요.',
    signedInToast: 'Google 계정으로 로그인했습니다',
    signedOutToast: '로그아웃되었습니다',
    close: '닫기'
  },
  guide: {
    heading: '운전학원 커리큘럼 및 조작 가이드',
    lead: 'NEON DS는 승차·시동 7단계, S자, 크랭크, 경사로, 건널목, 주차, 학원 자유 탐험을 한 번에 연습할 수 있는 풀스크린 PWA 운전 교습 시뮬레이터입니다.',
    startupHeading: '정확한 승차·시동 7단계',
    coursesHeading: '수록 코스 및 합격 팁',
    vehiclesHeading: '차종별 제원 및 내륜차 비교',
    controlsHeading: '조작 방법 (자이로 / 터치 / 키보드)',
    controlsList: [
      '스마트폰 자이로: 「자이로 조향 켜기」를 누르고 휴대폰을 좌우로 기울여 조향(가로·세로 자동 대응 및 영점 보정).',
      '터치 조작: 화면 하단 페달, 조향 버튼, 기어 레버, 시동 버튼을 직접 탭.',
      '키보드: W/↑ 가속, S/↓ 브레이크, A/D·←/→ 조향, E 시동, 1~4 기어(P/R/N/D), Space 주차 브레이크, Z/X 깜빡이, C 비상등, L 라이트, H 경적, F 승하차(도보 탐험), V 시점 전환.'
    ],
    faqHeading: '자주 묻는 질문 (FAQ)',
    faqs: [
      {
        q: '자동변속기 차량이나 프리우스 시동 거는 올바른 순서는?',
        a: '도어 잠금, 시트·미러 조절, 안전벨트 착용 후 브레이크 페달을 깊게 밟고 기어가 P인지 확인한 다음 POWER / ENGINE START 버튼을 누릅니다.'
      },
      {
        q: 'S자와 크랭크에서 탈선하지 않는 요령은?',
        a: '시속 5~10km의 서행을 유지하고 회전 전 바깥쪽 연석으로 차를 붙이세요. 대형 트럭은 내륜차가 크므로 내륜차 가이드를 켜고 연습하면 효과적입니다.'
      },
      {
        q: '스마트폰 자이로 센서로 운전할 수 있나요?',
        a: '네. DeviceOrientationEvent 기반 자이로 조향을 지원하며 영점 보정과 감도 조절이 가능합니다.'
      },
      {
        q: '차에서 내려 운전학원 내부를 걸어 다닐 수 있나요?',
        a: '네. 정차 후 「하차 후 탐험」(F키)을 누르면 도보 모드로 전환되어 학원 시설을 둘러보고 다른 차량으로 갈아탈 수 있습니다.'
      },
      {
        q: '오프라인 및 전체 화면 PWA를 지원하나요?',
        a: '네. 홈 화면에 설치하면 풀스크린 앱으로 실행되며 오프라인 환경에서도 연습할 수 있습니다.'
      }
    ],
    footerNote: 'NEON DS Driving School Simulator — 안전 운전 이미지 트레이닝 시뮬레이터'
  }
};
