// eフィーバーダンベル何キロ持てる？2 77ver.
// （2026年12月7日導入 SANKYO スマパチ/甘デジ/ラッキートリガー/一種二種混合機）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/e_danberu2_77ver/、最終更新日2026年11月30日）。
// 型式名 eAフィーバーダンベル何キロ持てる？2YA（検定番号6P0294）。スペック表と本文はWebFetchで
// 取得し、振り分けは同ページの円グラフ画像2枚（e_danberu2_77ver_en1・en2）とゲームフロー図
// （e_danberu2_77ver_gameflow）を images.1geki.jp からダウンロードし、Readツールで直接読み取った。
//
// 基本スペック（本文のスペック表）:
//   大当たり確率 通常時 約1/77.4 ／ 右打ち中 約1/66.9（特図2に限る。普電ロング開放当選時、
//   特図2実質確率1/1当選を経て大当たり）
//   RUSH突入率 約50%
//   ラウンド 8R/2R ／ 払い出し(実獲得) 8R 約800個(約720個)・2R 約200個(約180個)
//
// ヘソ入賞時（特図1・通常時）の振り分け（en1）:
//   ・約200個 → 通常（時短なし）：約50.0%
//   ・約200個 → 超マッスルRUSH（ST61回）：約50.0%
//   （ゲームフロー図では、超マッスルFEVERで直行・チャレンジFEVERのRUSHチャレンジ成功で突入の
//   2経路があり、円グラフはその合算の結果として示されている）
// 右打ち中（特図2）の振り分け（en2。特図2大当たり（約800個or約200個）3回分の合計値）:
//   ・約600個 → 次回ST61回：約37.8%
//   ・約1200個 → 次回ST80回：約43.4%
//   ・約1800個 → 次回ST107回：約16.7%
//   ・約2400個＋ゴールデンタイム → 次回ST153回：約2.1%
//
// 【状態の組み立て】
// 獲得出玉によって次回のST回数が変わるため、ST回数ごとに4つの状態に分けた（振り分けは共通）。
//   検算（1/66.9）: ST61回 ≈ 60.1%・ST80回 ≈ 70.0%・ST107回 ≈ 80.0%・ST153回 ≈ 90.0%
//   （公表の継続率 約60%・約70%・約80%・約90% といずれも一致）
// ゴールデンタイムはST153回のRUSHそのもの（ゲームフロー図「約2400個ならゴールデンタイム突入＋
// 次回STが継続率約90%の153回になる」）。図の「期待出玉 約3500個以上」は注記どおり
// 「突入時2400個＋次の大当たり3回分の期待値約1100個」で、上の振り分けから計算した次の当たりの
// 期待値 0.378×600＋0.434×1200＋0.167×1800＋0.021×2400 ≈ 1099個とも一致する。
//
// 【出玉は「実獲得個数」を採用】200個→180個、800個→720個（比率9/10）。
//   600個(200×3)→540個、1200個(800+200+200)→1080個、1800個(800+800+200)→1620個、
//   2400個(800×3)→2160個。displayRoundsは3回分の合計R（2R×3=6R、8R+2R+2R=12R、
//   8R+8R+2R=18R、8R×3=24R）。
// 【spinsPer1000Yen】デカヘソ等の記載が無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

PachiSim.machineRegistry.register({
  id: "e-danberu2-77ver",
  slug: "e-danberu2-77ver",
  name: "eフィーバーダンベル何キロ持てる？2 77ver.",
  nameKana: "いーふぃーばーだんべるなんきろもてるにー ななじゅうななばーじょん",
  aliases: ["ダンベル2甘", "ダンベル甘", "ダンベル2 77", "ダンベル何キロ持てる2", "ダンベル", "超マッスルRUSH", "ゴールデンタイム"],
  manufacturer: { id: "sankyo", name: "SANKYO（三共）" },
  releaseYear: 2026,
  releaseDate: "2026-12-07",
  category: "スマパチ（甘デジ・ラッキートリガー・一種二種混合機）",

  spinsPer1000Yen: 16,
  baseStateId: "normal",

  highlights:
    "1/77.4の甘デジで、当たりの半分が超マッスルRUSHへ。RUSH中は当たるたびに3回分の出玉（約600〜2400個）がまとめて告知され、出玉が多いほど次のST回数が伸びて継続率も約60%→70%→80%→90%と上がっていく。最上位の約2400個を引けばゴールデンタイム（ST153回・継続率約90%）へ。",
  rules: [
    "通常時大当たり確率：約1/77.4",
    "右打ち中大当たり確率：約1/66.9",
    "RUSH突入率：約50%（通常時の当たりはすべて約200個。半分が通常、半分が超マッスルRUSH（ST61回）へ）",
    "超マッスルRUSH中の当たりは3回分の合計で、出玉によって次回ST回数と継続率が変わる：約600個→ST61回（約60%）、約1200個→ST80回（約70%）、約1800個→ST107回（約80%）、約2400個＋ゴールデンタイム→ST153回（約90%）",
    "超マッスルRUSH中の振り分け：約600個（実獲得約540個）が約37.8%、約1200個（約1080個）が約43.4%、約1800個（約1620個）が約16.7%、約2400個（約2160個）が約2.1%",
    "STを外しきると通常へ",
  ],

  states: {
    normal: {
      id: "normal",
      label: "通常",
      mode: "countUp",
      maxAttempts: null,
      probability: 1 / 77.4,
      actionLabel: "START",
      theme: "normal",
      accruesInvestment: true,
      isBaseState: true,
      isRushEntry: false,
      onHit: {
        outcomes: [
          { weight: 0.5, rounds: 2, balls: 180, nextState: "normal", tag: "toNormal" },
          { weight: 0.5, rounds: 2, balls: 180, nextState: "rush61", tag: "toRush", resultNote: "超マッスルRUSH" },
        ],
      },
      onExhausted: null,
    },

    rush61: {
      id: "rush61",
      label: "超マッスルRUSH（ST61回）",
      mode: "countDown",
      maxAttempts: 61,
      probability: 1 / 66.9,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          { weight: 0.378, rounds: 2, displayRounds: 6, balls: 540, nextState: "rush61", tag: "rush600", resultNote: "約600個" },
          { weight: 0.434, rounds: 8, displayRounds: 12, balls: 1080, nextState: "rush80", tag: "rush1200", resultNote: "約1200個" },
          { weight: 0.167, rounds: 8, displayRounds: 18, balls: 1620, nextState: "rush107", tag: "rush1800", resultNote: "約1800個" },
          { weight: 0.021, rounds: 8, displayRounds: 24, balls: 2160, nextState: "rush153", tag: "rush2400", resultNote: "約2400個・ゴールデンタイム" },
        ],
      },
      onExhausted: { nextState: "normal", tag: "rush61End", resultLabel: "超マッスルRUSH終了" },
    },
    rush80: {
      id: "rush80",
      label: "超マッスルRUSH（ST80回）",
      mode: "countDown",
      maxAttempts: 80,
      probability: 1 / 66.9,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          { weight: 0.378, rounds: 2, displayRounds: 6, balls: 540, nextState: "rush61", tag: "rush600", resultNote: "約600個" },
          { weight: 0.434, rounds: 8, displayRounds: 12, balls: 1080, nextState: "rush80", tag: "rush1200", resultNote: "約1200個" },
          { weight: 0.167, rounds: 8, displayRounds: 18, balls: 1620, nextState: "rush107", tag: "rush1800", resultNote: "約1800個" },
          { weight: 0.021, rounds: 8, displayRounds: 24, balls: 2160, nextState: "rush153", tag: "rush2400", resultNote: "約2400個・ゴールデンタイム" },
        ],
      },
      onExhausted: { nextState: "normal", tag: "rush80End", resultLabel: "超マッスルRUSH終了" },
    },
    rush107: {
      id: "rush107",
      label: "超マッスルRUSH（ST107回）",
      mode: "countDown",
      maxAttempts: 107,
      probability: 1 / 66.9,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          { weight: 0.378, rounds: 2, displayRounds: 6, balls: 540, nextState: "rush61", tag: "rush600", resultNote: "約600個" },
          { weight: 0.434, rounds: 8, displayRounds: 12, balls: 1080, nextState: "rush80", tag: "rush1200", resultNote: "約1200個" },
          { weight: 0.167, rounds: 8, displayRounds: 18, balls: 1620, nextState: "rush107", tag: "rush1800", resultNote: "約1800個" },
          { weight: 0.021, rounds: 8, displayRounds: 24, balls: 2160, nextState: "rush153", tag: "rush2400", resultNote: "約2400個・ゴールデンタイム" },
        ],
      },
      onExhausted: { nextState: "normal", tag: "rush107End", resultLabel: "超マッスルRUSH終了" },
    },
    rush153: {
      id: "rush153",
      label: "ゴールデンタイム（ST153回）",
      mode: "countDown",
      maxAttempts: 153,
      probability: 1 / 66.9,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          { weight: 0.378, rounds: 2, displayRounds: 6, balls: 540, nextState: "rush61", tag: "rush600", resultNote: "約600個" },
          { weight: 0.434, rounds: 8, displayRounds: 12, balls: 1080, nextState: "rush80", tag: "rush1200", resultNote: "約1200個" },
          { weight: 0.167, rounds: 8, displayRounds: 18, balls: 1620, nextState: "rush107", tag: "rush1800", resultNote: "約1800個" },
          { weight: 0.021, rounds: 8, displayRounds: 24, balls: 2160, nextState: "rush153", tag: "rush2400", resultNote: "約2400個・ゴールデンタイム" },
        ],
      },
      onExhausted: { nextState: "normal", tag: "rush153End", resultLabel: "超マッスルRUSH終了" },
    },
  },

  distributionTables: {},

  payoutTable: { 8: 720, 2: 180 },
});
