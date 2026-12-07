import type { TranslationSchema } from './types';

export const ja: TranslationSchema = {
  meta: {
    langName: 'Japanese',
    nativeName: '日本語',
    htmlLang: 'ja',
    title: 'NEON DS — 自動車教習シミュレーター | エンジン始動・S字・クランク・教習所探索',
    description:
      '車に乗ってエンジンのかけ方からS字・クランク・坂道発進・踏切・駐車・教習所内探索まで練習できる自動車教習アプリ。プリウスや大型トラック対応、スマホジャイロ操舵、フルスクリーンPWA。'
  },
  brand: {
    name: 'NEON DS',
    subtitle: '自動車教習シミュレーター',
    skipToSim: 'シミュレーターへスキップ'
  },
  header: {
    themeToDark: 'ダークモード（夜間教習）へ切替',
    themeToLight: 'ライトモード（昼間教習）へ切替',
    fullscreenEnter: 'フルスクリーン横画面表示',
    fullscreenExit: 'フルスクリーン終了',
    fullscreenLandscapeBtn: '横画面フルスクリーン',
    rotateLandscapeHint: '横向きにするとフルスクリーンで快適に運転できます',
    installApp: 'アプリをインストール',
    soundOn: '音声オン',
    soundOff: 'ミュート中',
    languageLabel: '言語を選択',
    signIn: 'ログイン',
    signInOneTap: 'Google One Tap でログイン',
    signOut: 'ログアウト',
    guestLabel: 'ゲスト教習生',
    guideButton: '教習ガイド'
  },
  modes: {
    driving: '乗車運転中',
    walking: '教習所 徒歩探索中',
    exitCar: '車を降りて探索',
    boardCar: '車に乗る',
    boardNearest: '乗車する',
    walkHint: '徒歩モード: 校舎・S字・クランクを見学したり、パドックの車に近づいて乗り換えできます',
    stopToExit: '完全に停車（0 km/h）してから車を降りてください',
    stopVehicleFirst: '完全に停車（0 km/h）してから操作してください',
    walkControls: '徒歩移動パッド',
    walkUp: '北へ歩く',
    walkDown: '南へ歩く',
    walkLeft: '西へ歩く',
    walkRight: '東へ歩く'
  },
  camera: {
    label: '視点',
    headingUp: '後方 3D',
    cockpit: '運転席 3D',
    cabin: '車内広角 3D',
    northUp: '俯瞰 3D',
    overview: '全体 3D',
    wheelGuide: '内輪差ガイド',
    interiorBtn: '車内視点',
    exteriorBtn: '車外視点',
    glanceLeft: '左確認',
    glanceCenter: '正面',
    glanceRight: '右確認',
    glanceBack: '後方目視'
  },
  cockpit: {
    mainControls: 'メインメニュー',
    cockpitControls: '運転席コントロール',
    steeringWheel: 'ステアリングホイール',
    toggleChecklist: '始動チェックリストを開閉',
    powertrainCol: 'パワートレイン',
    speedUnit: 'km/h',
    gear: 'シフト',
    engineOff: '停止',
    engineReady: 'READY',
    engineRun: '始動中',
    startBtn: 'ENGINE START',
    stopBtn: 'ENGINE STOP',
    powerBtn: 'POWER',
    parkingBrake: 'サイドブレーキ',
    pbEngaged: '作動中',
    pbReleased: '解除済',
    seatbelt: 'シートベルト',
    doorLock: 'ドア施錠',
    mirrors: '座席・ミラー',
    leftSignal: '左ウインカー',
    rightSignal: '右ウインカー',
    hazard: 'ハザード',
    headlights: 'ライト',
    horn: 'クラクション',
    lookLR: '左右確認',
    brakePedal: 'ブレーキ',
    accelPedal: 'アクセル',
    steerLeft: '左へ操舵',
    steerRight: '右へ操舵',
    steerCenter: '直進',
    resetPos: 'スタートへ戻す',
    quickStart: '即発進モード',
    realisticStart: '実車始動モード'
  },
  startup: {
    title: '乗車・エンジン始動チェックリスト',
    subtitle: '教習所の正規手順で安全にエンジンを始動しましょう',
    complete: '始動完了！安全を確認して発進できます',
    steps: {
      door: '1. ドアを閉めて施錠する',
      mirror: '2. 座席位置とミラーを調整する',
      seatbelt: '3. シートベルトを装着する',
      brake: '4. ブレーキペダルを踏み込む（長押し/ON）',
      gearP: '5. シフトレバーが「P」にあることを確認',
      ignition: '6. POWER / ENGINE START ボタンを押す',
      releaseGo: '7. サイドブレーキを解除し「D」に入れて発進'
    },
    hints: {
      needDoor: 'まずドアを閉めて施錠してください',
      needMirror: '座席とミラーを調整してください',
      needSeatbelt: 'シートベルトを装着してください',
      needBrake: '安全装置: ブレーキペダルを踏んだ状態で押してください',
      needGearP: '安全装置: シフトを「P」にしてからエンジンをかけてください',
      needIgnition: 'POWER / ENGINE START ボタンでエンジンを始動してください',
      needReleasePB: 'サイドブレーキを解除してください',
      needGearD: 'シフトを「D」または「R」に入れてください',
      needEngineForMove: 'エンジン（READY）がかかっていません',
      needReleasePBForMove: 'サイドブレーキがかかったままです'
    }
  },
  lessons: {
    sectionTitle: '教習コース',
    selectCourse: 'コース選択',
    scoreLabel: '持ち点',
    passThreshold: '合格ライン 70点',
    passedTitle: '教習クリア！合格です',
    failedTitle: '再チャレンジしましょう',
    retry: 'もう一度挑戦',
    nextLesson: '次の教習へ',
    progressLabel: '達成度',
    items: {
      'engine-start': {
        title: '1. 乗車とエンジン始動',
        shortTitle: 'エンジン始動',
        badge: '基礎',
        description: '乗車確認・シート調整・ベルト装着・ブレーキ確認からエンジン始動、安全発進までを体得します。',
        objective: '7つの手順を完了し、発着点から外周レーンへスムーズに発進する',
        tip: 'プリウスは静かに「READY」点灯、大型トラックはディーゼル音が鳴ります。ブレーキを押したまま始動！'
      },
      's-curve': {
        title: '2. S字コース',
        shortTitle: 'S字',
        badge: '狭路',
        description: '連続する左右のカーブを脱輪・接触せずに低速で駆け抜けます。内輪差を意識しましょう。',
        objective: 'S字入口から出口ゲートまで脱輪せずに通過する',
        tip: '速度は5〜10km/hをキープ。外側の縁石寄りを走ると後輪の内輪差に余裕が生まれます。'
      },
      crank: {
        title: '3. クランクコース',
        shortTitle: 'クランク',
        badge: '狭路',
        description: '連続する90度の直角コーナー。車両の大きさと内輪差に応じた大回り・切り返しが鍵です。',
        objective: '2つの直角コーナーをポール接触・脱輪なしで通過する',
        tip: 'コーナー手前で外側に寄せ、ミラーが角のポールに並んだら一気にハンドルを切ります。大型トラックは特に大回りで！'
      },
      'hill-crossing': {
        title: '4. 坂道発進・踏切通過',
        shortTitle: '坂道・踏切',
        badge: '応用',
        description: '坂道での一時停止と後退しない発進、さらに踏切での一時停止と左右安全確認を練習します。',
        objective: '坂道停止線での発進成功 → 踏切一時停止＆左右確認 → ゴール通過',
        tip: '坂道ではブレーキから素早くアクセルへ。踏切は停止線で完全に止まり「左右確認」を押してから渡りましょう。'
      },
      parking: {
        title: '5. 方向変換・駐車',
        shortTitle: '駐車・バック',
        badge: '後退',
        description: 'ギアを「R」に入れて車庫枠内へ正確に収めます。後退時のハンドル操作を習得しましょう。',
        objective: '駐車枠内に車体を収めてシフトを「P」・サイドブレーキを作動させる',
        tip: 'バック時は内輪差ガイドをONにするとタイヤの軌道が一目で分かります。'
      },
      'free-roam': {
        title: '6. 教習所内フリー探索',
        shortTitle: '所内探索',
        badge: '自由',
        description: '運転でも徒歩でも教習所内を自由に探索！全11箇所の設備を見学し、パドックで好きな車種に乗り換えられます。',
        objective: '教習所内の各エリアを巡り、運転・徒歩・車種切替を自由に体験する',
        tip: '停車中に「車を降りて探索」を押すと徒歩モードに切替。パドックのプリウスや大型トラックに近づいて乗車できます！'
      }
    }
  },
  deductions: {
    curb: '脱輪・縁石接触 (-20)',
    collision: '障害物・ポール接触 (-20)',
    stopSign: '一時停止不履行 (-20)',
    railroadStop: '踏切一時停止不履行 (-20)',
    railroadCheck: '踏切の左右確認不足 (-10)',
    redLight: '信号無視 (-30)',
    hillRollback: '坂道で大きく後退 (-10)',
    noSeatbelt: 'シートベルト未装着発進 (-10)',
    parkingBrakeDrag: 'サイドブレーキ解除忘れ (-10)',
    noSignal: 'ウインカー合図忘れ (-5)',
    safetyCheckOk: '左右安全確認 OK！',
    stopLineOk: '一時停止 OK！',
    checkpointOk: 'チェックポイント通過！'
  },
  vehicles: {
    sectionTitle: '車種ガレージ',
    selectVehicle: '車種を変更',
    specLength: '全長',
    specWidth: '全幅',
    specWheelbase: 'ホイールベース',
    specTurnRadius: '最小回転半径',
    specInnerDiff: '内輪差',
    innerDiffSmall: '小',
    innerDiffMedium: '中',
    innerDiffLarge: '特大',
    items: {
      prius: {
        name: 'トヨタ プリウス (HV)',
        category: 'ハイブリッド乗用車',
        powertrain: 'HV / EV READY',
        note: '静かなEV始動と滑らかな加速。扱いやすい標準サイズでS字・クランクの基礎練習に最適。'
      },
      sedan: {
        name: '教習車セダン (AT)',
        category: '普通教習車',
        powertrain: 'ガソリン AT',
        note: '日本の教習所の定番スタイル。見切りが良く、車両感覚をつかみやすいバランス設計。'
      },
      kei: {
        name: '軽自動車コンパクト',
        category: '軽乗用車',
        powertrain: '660cc AT',
        note: '短いホイールベースと狭い車幅で小回り抜群。狭路のライン取り入門におすすめ。'
      },
      suv: {
        name: 'ミドル SUV (4WD)',
        category: 'SUV / 4WD',
        powertrain: '2.5L AWD',
        note: '車幅が広く重厚なフィーリング。普通車より広めの余裕を意識したハンドル操作が必要。'
      },
      truck: {
        name: '大型トラック (10t)',
        category: '大型貨物車',
        powertrain: 'ディーゼル / エアブレーキ',
        note: '全長7.4m・長いホイールベースによる圧倒的な内輪差！S字やクランクは大回り必須の上級チャレンジ。'
      }
    }
  },
  gyro: {
    title: 'スマホ・ジャイロ操舵',
    enable: 'ジャイロ操舵 ON',
    disable: 'ジャイロ操舵 OFF',
    calibrate: '水平ゼロ点補正',
    calibrated: '水平位置を基準に設定しました',
    sensitivity: '操舵感度',
    deadzone: '中央あそび',
    statusActive: 'ジャイロ稼働中（スマホを傾けて操舵）',
    statusInactive: 'オフ（ボタン・キーボード・ハンドルで操作）',
    statusUnavailable: 'ジャイロセンサー未検出（下の仮想チルトでテスト可能）',
    statusDenied: 'モーションセンサーの許可が拒否されました',
    tiltAngle: '傾き角',
    virtualTest: '仮想ジャイロテスト（PC確認用）',
    virtualTestDesc: 'センサー非搭載PCでもジャイロ操舵の挙動をテストできます',
    desc: 'スマートフォンをハンドルの様に左右へ傾けて操舵できます。縦持ち・横持ち自動対応。'
  },
  explore: {
    title: '教習所マップ・スポット',
    discoveredCount: '発見スポット',
    nearbyLabel: '現在地エリア',
    walkToBoard: '近づいて乗車',
    tapToTeleport: 'このエリアへ移動',
    landmarks: {
      school: {
        name: '教習所 校舎・受付',
        summary: '学科教習室・配車カウンター・待合ロビーがある本館です。',
        tip: '教習開始前に配車券と車種を確認しましょう。'
      },
      'start-bays': {
        name: '発着点（1〜4番ホーム）',
        summary: '教習の出発・帰着を行うホームです。エンジン始動手順を練習します。',
        tip: '発進前は右ウインカーと後方目視確認を忘れずに。'
      },
      's-curve': {
        name: 'S字コース',
        summary: '左右にうねる狭路カーブ。後輪の巻き込みを防ぎながら通過します。',
        tip: 'ハンドルを切りすぎず、カーブの出口を早めに見るのがコツです。'
      },
      crank: {
        name: 'クランクコース',
        summary: '直角に折れ曲がる連続コーナー。車両の前後角と内輪差を体感できます。',
        tip: '曲がる直前に反対側へ寄せておき、危ないと感じたら躊躇なく切り返しましょう。'
      },
      hill: {
        name: '坂道発進コース',
        summary: '勾配のあるスロープ。途中停止からのスムーズな発進を学びます。',
        tip: 'AT/HVでも急坂では後退します。ブレーキ離しから素早くアクセルを踏みましょう。'
      },
      railroad: {
        name: '踏切コース',
        summary: '遮断機と警報機を備えた踏切。一時停止と左右確認が必須です。',
        tip: '停止線の手前で完全に止まり、遮断機が完全に上がってから一気に通過します。'
      },
      'parking-bay': {
        name: '方向変換・車庫入れ枠',
        summary: '後退で車庫に収めるエリア。バック時の操舵感覚を養います。',
        tip: '後輪の位置を軸にして車体が回るイメージを持つと狙いやすくなります。'
      },
      'parallel-bay': {
        name: '縦列駐車スペース',
        summary: '道路脇のスペースへ斜め後ろから収める縦列駐車ゾーンです。',
        tip: '前の基準線に並べてから左全開で後退、45度で真っ直ぐ下げ、右全開で整えます。'
      },
      'signal-cross': {
        name: '信号交差点',
        summary: '青・黄・赤で切り替わる信号機付き交差点。右左折時の安全確認を練習します。',
        tip: '黄色信号は安全に止まれる場合は必ず停止線前で止まりましょう。'
      },
      'stop-cross': {
        name: '見通しの悪い一時停止交差点',
        summary: '赤の逆三角形「止まれ」標識がある交差点。完全停止が必要です。',
        tip: '停止線の直前で0km/hまで完全に停車してから左右確認して進みます。'
      },
      paddock: {
        name: '車両展示パドック',
        summary: 'プリウス・教習車・軽自動車・SUV・大型トラックが待機しています。',
        tip: '車を降りて徒歩で近づくと、そのまま別の車種に乗り換えることができます！'
      }
    }
  },
  auth: {
    modalTitle: '教習生アカウント（Google One Tap）',
    subtitle: 'Google One Tap でワンクリックログインし、教習成績やクリア記録をプロフィールごとに保存します。',
    oneTapPromptBtn: 'Google One Tap を起動',
    signedInAs: 'ログイン中の教習生',
    recordsTitle: 'あなたの教習レコード',
    clearedCourses: 'クリア済みコース',
    bestScore: '最高スコア',
    landmarksFound: '発見スポット',
    localOnlyNotice: '※学習記録はブラウザ内にプロフィール単位で安全に保存されます。',
    oneTapFallbackHint: 'One Tap が表示されない場合は下の Google ログインボタンをご利用ください。',
    signedInToast: 'Google アカウントでログインしました',
    signedOutToast: 'ログアウトしました',
    close: '閉じる'
  },
  guide: {
    heading: '自動車教習カリキュラム & 操作ガイド',
    lead: 'NEON DS は、日本の自動車教習所における第一段階・場内教習（乗車・エンジン始動、S字、クランク、坂道発進、踏切、駐車、所内探索）をブラウザとスマホで安全に反復練習できるフルスクリーンPWAシミュレーターです。',
    startupHeading: '正しい乗車・エンジン始動の7ステップ',
    coursesHeading: '収録コース一覧と合格のコツ',
    vehiclesHeading: '対応車種と内輪差の比較',
    controlsHeading: '操作方法（スマホジャイロ / タッチ / キーボード）',
    controlsList: [
      'スマホ・ジャイロ: 「ジャイロ操舵 ON」を押して端末を左右に傾けるだけでハンドル操作（縦横自動対応・ゼロ点補正付き）。',
      'タッチ操作: 画面下のペダル・ステアリングボタン・シフトレバー・エンジンボタンを直接タップ。',
      'キーボード: W/↑ アクセル、S/↓ ブレーキ、A/D・←/→ ハンドル、E エンジン始動、1〜4 シフト(P/R/N/D)、Space サイドブレーキ、Z/X ウインカー、C ハザード、L ライト、H クラクション、F 乗降（徒歩探索）、V 視点切替。'
    ],
    faqHeading: 'よくある質問（FAQ）',
    faqs: [
      {
        q: 'AT車やプリウスの正しいエンジンのかけ方は？',
        a: 'ドア施錠・座席とミラー調整・シートベルト装着のあと、ブレーキペダルをしっかり踏み込み、シフトが「P」であることを確認してPOWER/ENGINE STARTボタンを押します。プリウスは「READY」表示で始動完了です。'
      },
      {
        q: 'S字コースやクランクで脱輪しないコツは何ですか？',
        a: '時速5〜10kmの極低速を保ち、曲がる前に車体を外側へ寄せておくことが重要です。特に大型トラックはホイールベースが長く内輪差が大きいため、内輪差ガイドを表示しながら早めの大回りを練習できます。'
      },
      {
        q: 'スマートフォンを傾けて運転できますか？',
        a: 'はい。DeviceOrientationEventによるジャイロ操舵に対応しています。画面内の「ジャイロ操舵 ON」ボタンからセンサーを有効化し、水平ゼロ点補正と感度調整を行えます。'
      },
      {
        q: '車から降りて教習所内を探検することはできますか？',
        a: 'はい。完全停車後に「車を降りて探索」（またはFキー）を押すと徒歩探索モードになり、校舎・S字・クランク・踏切を見学したり、パドックに停まっているプリウスや大型トラックに近づいて乗り換えられます。'
      },
      {
        q: 'オフラインやフルスクリーンアプリとして使えますか？',
        a: 'はい。フルスクリーンPWA対応のため、スマートフォンのホーム画面やPCへインストールすると全画面アプリとして起動し、オフライン環境でも練習できます。'
      }
    ],
    footerNote: 'NEON DS Driving School Simulator — 教育・教習イメージトレーニング用シミュレーター'
  }
};
