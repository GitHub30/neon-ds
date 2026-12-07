import type { TranslationSchema } from './types';

export const zh: TranslationSchema = {
  meta: {
    langName: 'Chinese',
    nativeName: '中文',
    htmlLang: 'zh-CN',
    title: 'NEON DS — 驾校模拟训练应用 | 启动发动机・S弯・直角转弯・场地探索',
    description:
      '全屏PWA驾校驾驶模拟器：从上车点火启动到S形弯道、90度直角转弯、坡道起步、铁路道口、倒车入库与驾校场地自由探索。支持普锐斯与大型卡车、手机陀螺仪转向。'
  },
  brand: {
    name: 'NEON DS',
    subtitle: '驾校模拟训练中心',
    skipToSim: '跳转到模拟器'
  },
  header: {
    themeToDark: '切换至深色模式（夜间练车）',
    themeToLight: '切换至浅色模式（日间练车）',
    fullscreenEnter: '进入全屏横屏',
    fullscreenExit: '退出全屏',
    fullscreenLandscapeBtn: '全屏横屏',
    rotateLandscapeHint: '横屏旋转手机即可获得全屏驾驶体验',
    installApp: '安装应用',
    soundOn: '声音开启',
    soundOff: '已静音',
    languageLabel: '选择语言',
    signIn: '登录',
    signInOneTap: '使用 Google One Tap 登录',
    signOut: '退出登录',
    guestLabel: '访客学员',
    guideButton: '教学指南'
  },
  modes: {
    driving: '驾驶模式',
    walking: '驾校步行探索',
    exitCar: '下车探索场地',
    boardCar: '上车驾驶',
    boardNearest: '上车',
    walkHint: '步行模式：可参观教学楼、查看S弯与直角转弯标线，或走到停车场更换普锐斯、大卡车等车型。',
    stopToExit: '请先完全停稳（0 km/h）后再下车',
    stopVehicleFirst: '请先完全停稳（0 km/h）后再操作',
    walkControls: '步行方向键',
    walkUp: '向北步行',
    walkDown: '向南步行',
    walkLeft: '向西步行',
    walkRight: '向东步行'
  },
  camera: {
    label: '视角',
    headingUp: '追尾 3D',
    cockpit: '驾驶室 3D',
    cabin: '车内广角 3D',
    northUp: '俯视 3D',
    overview: '全景 3D',
    wheelGuide: '内轮差轨迹',
    interiorBtn: '车内视角',
    exteriorBtn: '车外视角',
    glanceLeft: '看左',
    glanceCenter: '正前',
    glanceRight: '看右',
    glanceBack: '回头看'
  },
  cockpit: {
    mainControls: '主菜单控制',
    cockpitControls: '驾驶舱控制面板',
    steeringWheel: '方向盘',
    toggleChecklist: '展开或收起启动检查表',
    powertrainCol: '动力系统',
    speedUnit: 'km/h',
    gear: '挡位',
    engineOff: '熄火',
    engineReady: 'READY',
    engineRun: '运行中',
    startBtn: '一键启动',
    stopBtn: '熄火停止',
    powerBtn: 'POWER',
    parkingBrake: '手刹',
    pbEngaged: '已拉起',
    pbReleased: '已松开',
    seatbelt: '安全带',
    doorLock: '车门落锁',
    mirrors: '座椅与后视镜',
    leftSignal: '左转向灯',
    rightSignal: '右转向灯',
    hazard: '双闪警示灯',
    headlights: '大灯',
    horn: '喇叭',
    lookLR: '左右观察',
    brakePedal: '刹车',
    accelPedal: '油门',
    steerLeft: '向左打方向',
    steerRight: '向右打方向',
    steerCenter: '回正',
    resetPos: '重置起点',
    quickStart: '快捷起步',
    realisticStart: '仿真启动'
  },
  startup: {
    title: '上车与发动机启动检查表',
    subtitle: '按照正规驾校安全流程完成车辆启动',
    complete: '启动完成！确认周围安全后即可起步',
    steps: {
      door: '1. 关闭并锁好车门',
      mirror: '2. 调整座椅位置与后视镜',
      seatbelt: '3. 系好安全带',
      brake: '4. 踩住刹车踏板',
      gearP: '5. 确认挡位处于「P」挡',
      ignition: '6. 按下 POWER / 一键启动按钮',
      releaseGo: '7. 松开手刹并挂入「D」挡起步'
    },
    hints: {
      needDoor: '请先关闭并锁好车门',
      needMirror: '请先调整座椅与后视镜',
      needSeatbelt: '请先系好安全带',
      needBrake: '安全联锁：请踩住刹车踏板后再点火',
      needGearP: '安全联锁：请先挂入「P」挡再启动发动机',
      needIgnition: '请按下 POWER / 一键启动按钮',
      needReleasePB: '请先松开手刹',
      needGearD: '请挂入「D」前进挡或「R」倒车挡',
      needEngineForMove: '请先启动发动机（READY）',
      needReleasePBForMove: '手刹尚未松开'
    }
  },
  lessons: {
    sectionTitle: '训练科目',
    selectCourse: '选择科目',
    scoreLabel: '当前分数',
    passThreshold: '合格线 70分',
    passedTitle: '科目合格！',
    failedTitle: '继续加油再试一次',
    retry: '重新挑战',
    nextLesson: '下一科目',
    progressLabel: '进度',
    items: {
      'engine-start': {
        title: '1. 上车与启动发动机',
        shortTitle: '启动点火',
        badge: '基础',
        description: '完整练习从车门落锁、后视镜调节、系安全带、踩刹车点火到平稳驶出的全部步骤。',
        objective: '完成7步启动流程并安全驶入外圈车道',
        tip: '普锐斯启动后静音亮起 READY，大型卡车则发出柴油机声。务必踩住刹车点火！'
      },
      's-curve': {
        title: '2. S形弯道（S字）',
        shortTitle: 'S形弯道',
        badge: '窄路',
        description: '低速平稳通过连续左右弯道，防止车轮压线或掉出路沿。',
        objective: '从S弯入口平稳驶至出口且不压路沿',
        tip: '车速保持在5–10 km/h，贴近弯道外侧行驶可为内侧后轮留足内轮差空间。'
      },
      crank: {
        title: '3. 90度直角转弯（曲拐）',
        shortTitle: '直角转弯',
        badge: '窄路',
        description: '连续两个90度直角窄弯，充分考验车宽感知与内轮差控制。',
        objective: '无碰杆、无压线通过连续直角弯道',
        tip: '入弯前尽量靠外侧，后视镜与内角立柱平齐时迅速打满方向。大型卡车必须大幅借道！'
      },
      'hill-crossing': {
        title: '4. 坡道起步与铁路道口',
        shortTitle: '坡道・道口',
        badge: '进阶',
        description: '在坡道停止线停车后防溜车起步，并在铁路道口完成停车与左右安全确认。',
        objective: '坡道定点起步成功 → 道口停稳并左右观察 → 抵达终点',
        tip: '坡道松刹车后迅速轻给油门。铁路道口必须完全停稳并点击「左右观察」后再通行。'
      },
      parking: {
        title: '5. 倒车入库与方向变换',
        shortTitle: '倒车入库',
        badge: '倒车',
        description: '挂入「R」挡将车辆精准倒进车位，挂「P」挡并拉起手刹完成驻车。',
        objective: '车身完整停入车位框内并挂P挡拉手刹',
        tip: '开启「内轮差轨迹」辅助线，可直观看到倒车时的后轮路径。'
      },
      'free-roam': {
        title: '6. 驾校场地自由探索',
        shortTitle: '场地探索',
        badge: '自由',
        description: '可开车也可步行探索整个驾校！打卡11处设施，在停车场随时切换心仪车型。',
        objective: '自由驾车或步行探索驾校各区域并体验不同车型',
        tip: '停稳后点击「下车探索场地」即可步行参观教学楼和各个弯道，靠近任意车辆即可上车！'
      }
    }
  },
  deductions: {
    curb: '车轮压路沿 / 脱轮 (-20)',
    collision: '碰撞立柱或障碍物 (-20)',
    stopSign: '未在停止线停车 (-20)',
    railroadStop: '铁路道口未停车 (-20)',
    railroadCheck: '道口未左右观察 (-10)',
    redLight: '闯红灯 (-30)',
    hillRollback: '坡道明显溜车 (-10)',
    noSeatbelt: '未系安全带起步 (-10)',
    parkingBrakeDrag: '未松手刹行驶 (-10)',
    noSignal: '未打转向灯 (-5)',
    safetyCheckOk: '左右安全确认完成！',
    stopLineOk: '停止线完全停稳！',
    checkpointOk: '已通过检查点！'
  },
  vehicles: {
    sectionTitle: '车型车库',
    selectVehicle: '切换车型',
    specLength: '车长',
    specWidth: '车宽',
    specWheelbase: '轴距',
    specTurnRadius: '最小转弯半径',
    specInnerDiff: '内轮差',
    innerDiffSmall: '小',
    innerDiffMedium: '中',
    innerDiffLarge: '极大',
    items: {
      prius: {
        name: '丰田普锐斯 (HV)',
        category: '混合动力轿车',
        powertrain: 'HV / EV READY',
        note: '静音EV READY启动与平顺起步，标准车身尺寸，最适合练习S弯与直角弯。'
      },
      sedan: {
        name: '驾校教练轿车 (AT)',
        category: '标准教练车',
        powertrain: '汽油 AT',
        note: '经典日式驾校教练车，视野清晰，操控均衡易上手。'
      },
      kei: {
        name: '轻型紧凑车 (Kei)',
        category: '微型乘用车',
        powertrain: '660cc AT',
        note: '轴距短、车身窄、转弯半径极小，轻松穿梭狭窄路段。'
      },
      suv: {
        name: '中型 SUV (4WD)',
        category: '四驱 SUV',
        powertrain: '2.5L AWD',
        note: '车身更宽、惯性更强，转弯时需提前预判路线。'
      },
      truck: {
        name: '大型货运卡车 (10t)',
        category: '重型货车',
        powertrain: '柴油 / 气刹',
        note: '车长7.4米、轴距4.2米，内轮差极其显著！挑战S弯与直角弯的高难度之选。'
      }
    }
  },
  gyro: {
    title: '手机陀螺仪转向',
    enable: '开启陀螺仪转向',
    disable: '关闭陀螺仪转向',
    calibrate: '水平归零校准',
    calibrated: '已将当前角度设为水平中心',
    sensitivity: '转向灵敏度',
    deadzone: '中心死区',
    statusActive: '陀螺仪已启用（左右倾斜手机即可转向）',
    statusInactive: '已关闭（使用按钮、方向盘或键盘）',
    statusUnavailable: '未检测到陀螺仪传感器（可用下方虚拟倾斜测试）',
    statusDenied: '运动传感器权限被拒绝',
    tiltAngle: '倾斜角度',
    virtualTest: '虚拟陀螺仪测试（电脑端）',
    virtualTestDesc: '在无传感器的电脑浏览器中体验倾斜转向效果',
    desc: '像转动方向盘一样左右倾斜手机控制方向，自动适配竖屏与横屏。'
  },
  explore: {
    title: '驾校地图与景点',
    discoveredCount: '已探索区域',
    nearbyLabel: '当前位置',
    walkToBoard: '靠近上车',
    tapToTeleport: '前往该区域',
    landmarks: {
      school: {
        name: '驾校教学楼与前台',
        summary: '理论教室、排车柜台与学员休息大厅。',
        tip: '练车前确认训练科目与发车点位。'
      },
      'start-bays': {
        name: '发车点（1–4号车位）',
        summary: '所有实车训练的起点与终点，用于练习上车点火流程。',
        tip: '驶出前记得打右转向灯并观察后方来车。'
      },
      's-curve': {
        name: 'S形弯道区',
        summary: '连续左右弯曲的窄路，锻炼平滑转向与车轮位置感。',
        tip: '视线放远看向弯道出口，避免死盯车头。'
      },
      crank: {
        name: '90度直角转弯区',
        summary: '连续直角窄路并设有角柱，真实检验内轮差判断。',
        tip: '入弯前靠外侧行驶；感觉距离紧张时可停车倒车修正。'
      },
      hill: {
        name: '坡道起步区',
        summary: '带有坡度与中途停止线的斜面，练习防溜车平稳起步。',
        tip: '松开刹车后迅速轻踩油门即可防止后溜。'
      },
      railroad: {
        name: '铁路道口',
        summary: '配备升降栏杆、警示灯与铃声的模拟道口。',
        tip: '必须在白线前停至 0 km/h，待栏杆完全升起并左右观察后通过。'
      },
      'parking-bay': {
        name: '倒车入库区',
        summary: '用于练习倒车入位与方向变换的专用车库。',
        tip: '以后轮为转向支点，车身摆正后迅速回正方向盘。'
      },
      'parallel-bay': {
        name: '侧方停车区',
        summary: '道路侧边停车位，用于练习斜向倒车入位。',
        tip: '与前线对齐后先向左打满倒车至45度，再反打方向入位。'
      },
      'signal-cross': {
        name: '红绿灯路口',
        summary: '配有真实红黄绿灯循环的场内中心十字路口。',
        tip: '黄灯亮起且可安全停下时，务必停在停止线内。'
      },
      'stop-cross': {
        name: '盲区停车让行路口',
        summary: '设有红色倒三角「止まれ」标志，要求完全停稳。',
        tip: '在停止线前降至 0 km/h 并确认横向无车再起步。'
      },
      paddock: {
        name: '多车型展示停放区',
        summary: '停放着普锐斯、教练轿车、轻型车、SUV与大型卡车。',
        tip: '下车步行至此，靠近任意车辆即可直接上车驾驶！'
      }
    }
  },
  auth: {
    modalTitle: '学员账号（Google One Tap）',
    subtitle: '使用 Google One Tap 一键登录，按个人账号记录科目成绩与勋章。',
    oneTapPromptBtn: '唤起 Google One Tap',
    signedInAs: '当前登录学员',
    recordsTitle: '我的训练记录',
    clearedCourses: '已通过科目',
    bestScore: '最高成绩',
    landmarksFound: '已探索区域',
    localOnlyNotice: '训练记录按 Google 账号安全保存在当前浏览器本地。',
    oneTapFallbackHint: '如果浏览器未弹出 One Tap，请点击下方 Google 登录按钮。',
    signedInToast: '已使用 Google 账号登录',
    signedOutToast: '已退出登录',
    close: '关闭'
  },
  guide: {
    heading: '驾校训练大纲与操作指南',
    lead: 'NEON DS 是一款支持全屏安装与离线运行的驾校模拟 PWA，涵盖上车点火7步流程、S弯、直角转弯、坡道起步、铁路道口、倒车入库与驾校场地自由探索。',
    startupHeading: '规范上车与启动发动机7步骤',
    coursesHeading: '全部训练科目与通关要点',
    vehiclesHeading: '车型参数与内轮差对比',
    controlsHeading: '操作方式（手机陀螺仪 / 触控 / 键盘）',
    controlsList: [
      '手机陀螺仪：点击「开启陀螺仪转向」，左右倾斜手机即可转向（支持横竖屏自动适配与归零校准）。',
      '触屏控制：直接点击油门、刹车、左右转向、挡位与一键启动按钮。',
      '键盘控制：W/↑ 油门，S/↓ 刹车，A/D 或 ←/→ 转向，E 启动/熄火，1–4 挡位(P/R/N/D)，Space 手刹，Z/X 转向灯，C 双闪，L 灯光，H 喇叭，F 上下车（步行探索），V 切换视角。'
    ],
    faqHeading: '常见问题（FAQ）',
    faqs: [
      {
        q: '自动挡汽车和普锐斯如何正确启动发动机？',
        a: '关门落锁、调好座椅与后视镜并系好安全带后，踩住刹车踏板并确认处于 P 挡，再按下 POWER / 启动按钮，待仪表显示 READY 即启动成功。'
      },
      {
        q: '通过S弯和直角转弯怎样避免压线或脱轮？',
        a: '将车速控制在5–10 km/h，入弯前尽量靠外侧行驶。大型卡车轴距长、内轮差大，建议打开「内轮差轨迹」辅助线练习大回转。'
      },
      {
        q: '支持用手机倾斜重力感应（陀螺仪）开车吗？',
        a: '支持。点击「开启陀螺仪转向」即可启用 DeviceOrientationEvent 倾斜转向，并支持水平归零校准和灵敏度调节。'
      },
      {
        q: '可以下车在驾校里面走路参观吗？',
        a: '可以。车辆停稳后点击「下车探索场地」（或按 F 键）进入步行模式，可自由参观驾校并在停车场靠近任意车型上车。'
      },
      {
        q: '是否支持全屏PWA和离线练习？',
        a: '支持。添加到主屏幕后可以全屏应用模式运行，Service Worker 会缓存核心资源实现离线练习。'
      }
    ],
    footerNote: 'NEON DS Driving School Simulator — 交互式驾校驾驶教学模拟器'
  }
};
