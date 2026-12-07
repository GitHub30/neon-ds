import type { TranslationSchema } from './types';

export const vi: TranslationSchema = {
  meta: {
    langName: 'Vietnamese',
    nativeName: 'Tiếng Việt',
    htmlLang: 'vi',
    title: 'NEON DS — Ứng Dụng Tập Lái Xe Trường Lái | Khởi Động, Đường Chữ S, Khúc Cua Vuông',
    description:
      'Ứng dụng mô phỏng trường lái xe Nhật Bản PWA toàn màn hình: khởi động động cơ 7 bước, đường chữ S, khúc cua vuông 90°, khởi hành ngang dốc, đường sắt, đỗ xe, khám phá sân tập, đổi xe Prius & xe tải lớn, lái bằng con quay hồi chuyển.'
  },
  brand: {
    name: 'NEON DS',
    subtitle: 'Mô Phỏng Trường Lái Xe',
    skipToSim: 'Chuyển tới trình mô phỏng'
  },
  header: {
    themeToDark: 'Chuyển sang Chế độ Tối (Lái đêm)',
    themeToLight: 'Chuyển sang Chế độ Sáng (Lái ngày)',
    fullscreenEnter: 'Toàn màn hình ngang',
    fullscreenExit: 'Thoát toàn màn hình',
    fullscreenLandscapeBtn: 'Toàn màn hình ngang',
    rotateLandscapeHint: 'Xoay ngang điện thoại để lái xe toàn màn hình',
    installApp: 'Cài đặt ứng dụng',
    soundOn: 'Bật âm thanh',
    soundOff: 'Đang tắt tiếng',
    languageLabel: 'Chọn ngôn ngữ',
    signIn: 'Đăng nhập',
    signInOneTap: 'Đăng nhập Google One Tap',
    signOut: 'Đăng xuất',
    guestLabel: 'Học viên khách',
    guideButton: 'Hướng dẫn'
  },
  modes: {
    driving: 'Đang lái xe',
    walking: 'Đi bộ khám phá sân',
    exitCar: 'Xuống xe khám phá',
    boardCar: 'Lên xe',
    boardNearest: 'Lên xe',
    walkHint: 'Chế độ đi bộ: Tham quan tòa nhà trường lái, đường chữ S, cua vuông hoặc đi tới bãi xe để đổi sang Prius, xe tải lớn.',
    stopToExit: 'Hãy dừng xe hoàn toàn (0 km/h) trước khi xuống xe',
    stopVehicleFirst: 'Hãy dừng xe hoàn toàn (0 km/h) trước khi thao tác',
    walkControls: 'Phím điều hướng đi bộ',
    walkUp: 'Đi lên Bắc',
    walkDown: 'Đi xuống Nam',
    walkLeft: 'Đi sang Tây',
    walkRight: 'Đi sang Đông'
  },
  camera: {
    label: 'Góc nhìn',
    headingUp: 'Theo sau 3D',
    cockpit: 'Buồng lái 3D',
    cabin: 'Khoang rộng 3D',
    northUp: 'Góc cao 3D',
    overview: 'Toàn cảnh 3D',
    wheelGuide: 'Vệt bánh trong',
    interiorBtn: 'Trong xe',
    exteriorBtn: 'Ngoài xe',
    glanceLeft: 'Nhìn trái',
    glanceCenter: 'Phía trước',
    glanceRight: 'Nhìn phải',
    glanceBack: 'Nhìn sau'
  },
  cockpit: {
    mainControls: 'Điều khiển chính',
    cockpitControls: 'Bảng điều khiển khoang lái',
    steeringWheel: 'Vô-lăng',
    toggleChecklist: 'Đóng mở bảng kiểm tra khởi động',
    powertrainCol: 'Hệ truyền động',
    speedUnit: 'km/h',
    gear: 'SỐ',
    engineOff: 'TẮT',
    engineReady: 'READY',
    engineRun: 'ĐANG NỔ',
    startBtn: 'KHỞI ĐỘNG',
    stopBtn: 'TẮT MÁY',
    powerBtn: 'POWER',
    parkingBrake: 'Phanh tay',
    pbEngaged: 'ĐANG KÉO',
    pbReleased: 'ĐÃ NHẢ',
    seatbelt: 'Dây an toàn',
    doorLock: 'Khóa cửa',
    mirrors: 'Ghế & Gương',
    leftSignal: 'Xi-nhan trái',
    rightSignal: 'Xi-nhan phải',
    hazard: 'Đèn khẩn cấp',
    headlights: 'Đèn pha',
    horn: 'Còi xe',
    lookLR: 'Quan sát T/P',
    brakePedal: 'PHANH',
    accelPedal: 'GA',
    steerLeft: 'Rẽ trái',
    steerRight: 'Rẽ phải',
    steerCenter: 'Thẳng lái',
    resetPos: 'Đặt lại vị trí',
    quickStart: 'Khởi động nhanh',
    realisticStart: 'Khởi động thật'
  },
  startup: {
    title: 'Quy trình lên xe & khởi động động cơ',
    subtitle: 'Thực hiện đúng 7 bước an toàn chuẩn trường lái Nhật Bản',
    complete: 'Động cơ đã sẵn sàng! Quan sát an toàn và xuất phát.',
    steps: {
      door: '1. Đóng chặt và khóa cửa xe',
      mirror: '2. Chỉnh ghế ngồi và gương chiếu hậu',
      seatbelt: '3. Thắt dây an toàn',
      brake: '4. Đạp giữ bàn đạp phanh chân',
      gearP: '5. Kiểm tra cần số đang ở vị trí P',
      ignition: '6. Nhấn nút POWER / KHỞI ĐỘNG',
      releaseGo: '7. Nhả phanh tay và chuyển sang số D'
    },
    hints: {
      needDoor: 'Hãy đóng và khóa cửa trước',
      needMirror: 'Hãy điều chỉnh ghế và gương',
      needSeatbelt: 'Hãy thắt dây an toàn trước',
      needBrake: 'Khóa an toàn: Đạp giữ phanh khi nhấn khởi động',
      needGearP: 'Khóa an toàn: Đưa cần số về P trước khi khởi động',
      needIgnition: 'Nhấn nút POWER / KHỞI ĐỘNG để nổ máy',
      needReleasePB: 'Hãy nhả phanh tay trước khi đi',
      needGearD: 'Chuyển cần số sang D hoặc R',
      needEngineForMove: 'Động cơ chưa được khởi động (READY)',
      needReleasePBForMove: 'Phanh tay vẫn đang kéo'
    }
  },
  lessons: {
    sectionTitle: 'Bài tập sa hình',
    selectCourse: 'Chọn bài học',
    scoreLabel: 'Điểm số',
    passThreshold: 'Đạt ≥ 70 điểm',
    passedTitle: 'Chúc mừng! Bạn đã đạt',
    failedTitle: 'Hãy thử lại nhé',
    retry: 'Luyện lại',
    nextLesson: 'Bài tiếp theo',
    progressLabel: 'Tiến độ',
    items: {
      'engine-start': {
        title: '1. Lên xe & Khởi động máy',
        shortTitle: 'Khởi động',
        badge: 'Cơ bản',
        description: 'Thực hành đầy đủ 7 bước từ khóa cửa, chỉnh gương, thắt dây, đạp phanh nổ máy đến lăn bánh an toàn.',
        objective: 'Hoàn thành 7 bước khởi động và nhập làn ngoài an toàn',
        tip: 'Prius khởi động êm với đèn READY, còn xe tải lớn phát tiếng máy dầu. Nhớ đạp phanh khi bấm nút!'
      },
      's-curve': {
        title: '2. Đường vòng quanh co chữ S',
        shortTitle: 'Đường chữ S',
        badge: 'Đường hẹp',
        description: 'Lái tốc độ chậm qua khúc cua chữ S liên tiếp mà không để bánh xe leo lề.',
        objective: 'Đi hết đường chữ S từ cổng vào đến cổng ra không chạm lề',
        tip: 'Giữ tốc độ 5–10 km/h và bám sát mép ngoài để bánh sau bên trong không cắt góc chạm lề.'
      },
      crank: {
        title: '3. Đường gấp khúc vuông 90°',
        shortTitle: 'Cua vuông',
        badge: 'Đường hẹp',
        description: 'Hai góc cua vuông 90 độ liên tiếp đòi hỏi căn độ lệch bánh trong chính xác.',
        objective: 'Vượt qua 2 góc vuông không chạm cột mốc và không leo lề',
        tip: 'Áp sát lề ngoài trước khi vào cua, khi gương ngang cột góc mới đánh hết lái. Xe tải lớn cần mở rộng vòng cua tối đa!'
      },
      'hill-crossing': {
        title: '4. Dốc cầu & Đường ngang đường sắt',
        shortTitle: 'Dốc & Tàu',
        badge: 'Nâng cao',
        description: 'Dừng ngang dốc và khởi hành không trôi xe, sau đó dừng hẳn và quan sát trái/phải tại đường sắt.',
        objective: 'Khởi hành ngang dốc → Dừng & Quan sát tại đường sắt → Về đích',
        tip: 'Trên dốc hãy chuyển nhanh từ phanh sang ga. Tại đường sắt, dừng hẳn 0 km/h và bấm Quan sát T/P trước khi qua.'
      },
      parking: {
        title: '5. Ghép chuồng & Đổi hướng',
        shortTitle: 'Đỗ xe lùi',
        badge: 'Lùi xe',
        description: 'Cài số R lùi xe ngay ngắn vào chuồng, sau đó về P và kéo phanh tay.',
        objective: 'Đưa xe gọn vào ô đỗ, chuyển số P và kéo phanh tay',
        tip: 'Bật Vệt bánh trong để dễ dàng căn quỹ đạo bánh sau khi lùi.'
      },
      'free-roam': {
        title: '6. Tự do khám phá trường lái',
        shortTitle: 'Khám phá',
        badge: 'Tự do',
        description: 'Lái xe hoặc đi bộ khám phá toàn bộ 11 khu vực trong sân trường lái và đổi sang mọi loại xe tại bãi đỗ.',
        objective: 'Khám phá các khu vực trong trường lái và lái thử tất cả các dòng xe',
        tip: 'Dừng xe và nhấn "Xuống xe khám phá" để đi bộ tham quan và tiến lại gần Prius hoặc xe tải lớn để lên lái!'
      }
    }
  },
  deductions: {
    curb: 'Chạm lề / Rơi bánh (-20)',
    collision: 'Va chạm cột / vật cản (-20)',
    stopSign: 'Không dừng tại vạch Dừng (-20)',
    railroadStop: 'Không dừng trước đường sắt (-20)',
    railroadCheck: 'Chưa quan sát trái/phải đường sắt (-10)',
    redLight: 'Vượt đèn đỏ (-30)',
    hillRollback: 'Trôi lùi quá mức trên dốc (-10)',
    noSeatbelt: 'Chưa thắt dây an toàn (-10)',
    parkingBrakeDrag: 'Quên nhả phanh tay (-10)',
    noSignal: 'Quên bật xi-nhan (-5)',
    safetyCheckOk: 'Quan sát trái/phải đạt!',
    stopLineOk: 'Dừng vạch chính xác!',
    checkpointOk: 'Qua điểm kiểm tra!'
  },
  vehicles: {
    sectionTitle: 'Ga-ra phương tiện',
    selectVehicle: 'Đổi loại xe',
    specLength: 'Chiều dài',
    specWidth: 'Chiều rộng',
    specWheelbase: 'Chiều dài cơ sở',
    specTurnRadius: 'Bán kính quay',
    specInnerDiff: 'Lệch bánh trong',
    innerDiffSmall: 'Nhỏ',
    innerDiffMedium: 'Trung bình',
    innerDiffLarge: 'Rất lớn',
    items: {
      prius: {
        name: 'Toyota Prius (HV)',
        category: 'Xe Hybrid hạng C',
        powertrain: 'HV / EV READY',
        note: 'Khởi động EV READY êm ái, tăng tốc mượt mà. Kích thước chuẩn lý tưởng để tập chữ S và cua vuông.'
      },
      sedan: {
        name: 'Xe tập lái Sedan (AT)',
        category: 'Xe tập lái tiêu chuẩn',
        powertrain: 'Xăng AT',
        note: 'Mẫu sedan trường lái Nhật Bản quen thuộc, tầm nhìn thoáng và dễ căn góc xe.'
      },
      kei: {
        name: 'Xe cỡ nhỏ Kei Car',
        category: 'Xe đô thị nhỏ gọn',
        powertrain: '660cc AT',
        note: 'Chiều dài cơ sở ngắn nhất, quay đầu cực gọn, dễ dàng đi qua đường hẹp.'
      },
      suv: {
        name: 'SUV cỡ trung (4WD)',
        category: 'SUV / Dẫn động 4 bánh',
        powertrain: '2.5L AWD',
        note: 'Thân xe rộng và đầm hơn, cần mở rộng vòng cua sớm hơn xe con.'
      },
      truck: {
        name: 'Xe tải lớn (10 tấn)',
        category: 'Xe tải hạng nặng',
        powertrain: 'Diesel / Phanh hơi',
        note: 'Dài 7.4m, chiều dài cơ sở 4.2m tạo độ lệch bánh trong cực lớn! Thử thách đỉnh cao cho bài chữ S và cua vuông.'
      }
    }
  },
  gyro: {
    title: 'Lái bằng con quay hồi chuyển',
    enable: 'Bật lái Gyro',
    disable: 'Tắt lái Gyro',
    calibrate: 'Cân bằng góc 0°',
    calibrated: 'Đã đặt góc nghiêng hiện tại làm tâm',
    sensitivity: 'Độ nhạy lái',
    deadzone: 'Vùng trễ giữa',
    statusActive: 'Gyro đang bật (Nghiêng điện thoại để lái)',
    statusInactive: 'Đang tắt (Dùng nút cảm ứng, vô-lăng hoặc bàn phím)',
    statusUnavailable: 'Không tìm thấy cảm biến Gyro (Dùng thanh thử nghiệm bên dưới)',
    statusDenied: 'Quyền truy cập cảm biến chuyển động bị từ chối',
    tiltAngle: 'Góc nghiêng',
    virtualTest: 'Thử nghiệm Gyro ảo (PC)',
    virtualTestDesc: 'Mô phỏng điều khiển nghiêng điện thoại ngay trên máy tính',
    desc: 'Nghiêng điện thoại sang trái hoặc phải như vô-lăng thật. Tự động thích ứng màn hình dọc và ngang.'
  },
  explore: {
    title: 'Bản đồ & Khu vực trường lái',
    discoveredCount: 'Đã khám phá',
    nearbyLabel: 'Khu vực hiện tại',
    walkToBoard: 'Lại gần để lên xe',
    tapToTeleport: 'Đi tới khu vực này',
    landmarks: {
      school: {
        name: 'Tòa nhà chính & Lễ tân',
        summary: 'Phòng học lý thuyết, quầy điều xe và sảnh chờ học viên.',
        tip: 'Kiểm tra bài học và vị trí xe trước khi ra sân tập.'
      },
      'start-bays': {
        name: 'Vị trí xuất phát (Ô 1–4)',
        summary: 'Điểm bắt đầu và kết thúc bài tập, nơi thực hành khởi động máy.',
        tip: 'Nhớ bật xi-nhan phải và quan sát điểm mù trước khi rời bến.'
      },
      's-curve': {
        name: 'Sa hình đường chữ S',
        summary: 'Đoạn đường cong hẹp liên tiếp giúp rèn cảm giác đánh lái mượt.',
        tip: 'Nhìn xa về phía lối ra của khúc cua thay vì chỉ nhìn ngay mũi xe.'
      },
      crank: {
        name: 'Sa hình cua vuông 90°',
        summary: 'Hai góc vuông hẹp có cọc tiêu giúp luyện xử lý độ lệch bánh trong.',
        tip: 'Mở rộng ra sát lề ngoài trước khi ngoặt; nếu thấy hẹp có thể dừng và lùi sửa góc.'
      },
      hill: {
        name: 'Dốc khởi hành ngang dốc',
        summary: 'Đoạn dốc có vạch dừng giữa dốc để luyện xuất phát không tụt dốc.',
        tip: 'Nhả phanh và đạp nhẹ ga dứt khoát ngay lập tức để thắng lực kéo ngược.'
      },
      railroad: {
        name: 'Đường ngang giao cắt đường sắt',
        summary: 'Có thanh chắn tự động, đèn nhấp nháy và chuông báo.',
        tip: 'Luôn dừng hẳn 0 km/h trước vạch trắng, chờ thanh chắn mở hết rồi quan sát hai bên.'
      },
      'parking-bay': {
        name: 'Chuồng ghép dọc / Đổi hướng',
        summary: 'Khu vực luyện lùi xe vào chuồng vuông góc.',
        tip: 'Lấy bánh sau bên trong làm tâm xoay để đưa thân xe vào thẳng chuồng.'
      },
      'parallel-bay': {
        name: 'Khu ghép xe song song',
        summary: 'Ô đỗ dọc lề đường để luyện kỹ thuật đỗ xe song song.',
        tip: 'Đỗ song song vạch chuẩn, lùi góc 45° rồi đánh ngược lái để đưa xe vào thẳng hàng.'
      },
      'signal-cross': {
        name: 'Ngã tư đèn tín hiệu',
        summary: 'Giao lộ trung tâm có đèn xanh, vàng, đỏ hoạt động theo chu kỳ.',
        tip: 'Khi đèn vàng bật và còn dừng an toàn được, hãy dừng trước vạch.'
      },
      'stop-cross': {
        name: 'Ngã tư khuất tầm nhìn (STOP)',
        summary: 'Có biển báo tam giác ngược màu đỏ yêu cầu dừng hẳn.',
        tip: 'Đưa tốc độ về 0 km/h tại vạch dừng và kiểm tra hai bên trước khi đi tiếp.'
      },
      paddock: {
        name: 'Bãi trưng bày & Đổi xe',
        summary: 'Nơi đậu đủ 5 dòng xe: Prius, Sedan tập lái, Kei Car, SUV và Xe tải lớn.',
        tip: 'Xuống xe đi bộ tới đây và lại gần bất kỳ xe nào để lên lái thử!'
      }
    }
  },
  auth: {
    modalTitle: 'Hồ sơ học viên (Google One Tap)',
    subtitle: 'Đăng nhập một chạm bằng Google One Tap để lưu điểm số bài thi và huy hiệu theo từng tài khoản.',
    oneTapPromptBtn: 'Mở Google One Tap',
    signedInAs: 'Đang đăng nhập',
    recordsTitle: 'Thành tích tập lái của bạn',
    clearedCourses: 'Bài đã đạt',
    bestScore: 'Điểm cao nhất',
    landmarksFound: 'Khu vực đã thăm',
    localOnlyNotice: 'Tiến trình học tập được lưu cục bộ theo hồ sơ Google trên trình duyệt của bạn.',
    oneTapFallbackHint: 'Nếu trình duyệt ẩn cửa sổ One Tap, hãy dùng nút Đăng nhập Google bên dưới.',
    signedInToast: 'Đã đăng nhập bằng Google',
    signedOutToast: 'Đã đăng xuất',
    close: 'Đóng'
  },
  guide: {
    heading: 'Giáo trình trường lái & Hướng dẫn sử dụng',
    lead: 'NEON DS là ứng dụng web PWA toàn màn hình mô phỏng chương trình đào tạo lái xe sa hình Nhật Bản: khởi động 7 bước, đường chữ S, cua vuông, khởi hành ngang dốc, đường sắt, đỗ xe và khám phá sân tập.',
    startupHeading: '7 bước lên xe & khởi động động cơ chuẩn',
    coursesHeading: 'Danh sách bài tập & Mẹo đạt điểm cao',
    vehiclesHeading: 'So sánh các dòng xe & Độ lệch bánh trong',
    controlsHeading: 'Cách điều khiển (Gyro / Cảm ứng / Bàn phím)',
    controlsList: [
      'Con quay hồi chuyển: Nhấn "Bật lái Gyro" rồi nghiêng điện thoại trái/phải để đánh lái (hỗ trợ xoay dọc/ngang và cân bằng 0°).',
      'Cảm ứng: Chạm trực tiếp bàn đạp ga/phanh, nút lái, cần số và nút khởi động trên màn hình.',
      'Bàn phím: W/↑ Ga, S/↓ Phanh, A/D hoặc ←/→ Lái, E Khởi động, 1–4 Cần số (P/R/N/D), Space Phanh tay, Z/X Xi-nhan, C Đèn khẩn cấp, L Đèn pha, H Còi, F Lên/Xuống xe, V Đổi góc nhìn.'
    ],
    faqHeading: 'Câu hỏi thường gặp (FAQ)',
    faqs: [
      {
        q: 'Cách khởi động xe số tự động và Toyota Prius đúng chuẩn là gì?',
        a: 'Đóng khóa cửa, chỉnh ghế và gương, thắt dây an toàn, đạp giữ phanh chân, kiểm tra số đang ở P rồi nhấn nút POWER / KHỞI ĐỘNG đến khi đèn READY sáng.'
      },
      {
        q: 'Làm sao đi đường chữ S và cua vuông không bị chạm lề?',
        a: 'Duy trì tốc độ 5–10 km/h và áp sát lề ngoài trước khi đánh lái. Với xe tải lớn có độ lệch bánh trong lớn, hãy bật Vệt bánh trong để căn đường chính xác.'
      },
      {
        q: 'Có thể nghiêng điện thoại để lái xe không?',
        a: 'Có. Ứng dụng hỗ trợ cảm biến con quay hồi chuyển DeviceOrientationEvent kèm hiệu chỉnh góc 0° và tùy chỉnh độ nhạy.'
      },
      {
        q: 'Có thể xuống xe đi bộ tham quan trường lái không?',
        a: 'Có. Dừng xe hoàn toàn rồi nhấn "Xuống xe khám phá" (phím F) để đi bộ tham quan các sa hình và lại gần bất kỳ xe nào ở bãi đậu để lên lái.'
      },
      {
        q: 'Ứng dụng có chạy toàn màn hình và ngoại tuyến (PWA) không?',
        a: 'Có. Bạn có thể cài đặt NEON DS ra màn hình chính để trải nghiệm toàn màn hình và luyện tập ngay cả khi ngoại tuyến.'
      }
    ],
    footerNote: 'NEON DS Driving School Simulator — Ứng dụng tập lái xe mô phỏng tương tác'
  }
};
