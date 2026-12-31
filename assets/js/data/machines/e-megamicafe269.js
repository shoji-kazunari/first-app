// 第135号機: e女神のカフェテラス 269ver（2027年1月12日導入 JFJ スマパチ/ライトミドル）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/e_megamicafe269/、最終更新日 2026年12月24日）。
// スペック表の文字と、同ページの円グラフ画像（e_megamicafe269_en1〜en4）とゲームフロー図
// （e_megamicafe269_gameflow）をダウンロードしてReadツールで直接読み取った。
//
// 大当たり確率: 通常時 1/269、女神の交響曲TIME中 約1/73（電チューロング開放確率）
// 振り分け（円グラフ・払い出し）:
//   ・通常時（ヘソ・図柄揃い時）: 約300個→女神の交響曲TIME（100回） 約40% / 約300個→通常（時短なし） 約60%
//   ・女神の交響曲TIME中（電チュー）: 約1000個 約25% / 約2000個 約50% / 約3000個+α 約25%（いずれも継続）
// 女神の交響曲TIME: 100回、継続率約75%（1-(1-1/73)^100≈74.8%と一致）。外しきれば通常へ。
//
// 【+αは入れていない】約3000個の当たりは、2回目以降に吐息CHANCEに成功すると「まるっと爆乗せ」で
// 合計約4000〜6000個以上になる（円グラフ en3）。ただし吐息CHANCEが成功する割合の記載が無いため、
// 爆乗せは実装せず約3000個のまま（e-bluelock.js と同じく+αは基本値で表す）。
// 【チャージは入れていない】TERRACE CHARGE（約300個、一部でLT昇格）は当選率・昇格率の記載が無いため。
//
// 【出玉は払い出し個数】このページには実獲得個数の記載が無いため、払い出し個数をそのまま使う。
// ラウンド数の記載も無いため roundsUnknown にした（e-iseleve-gykten.js と同じ）。
//
// 【spinsPer1000Yen】ボーダー・デカヘソ等の「回る」記載が無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

PachiSim.machineRegistry.register({
  id: "e-megamicafe269",
  slug: "e-megamicafe269",
  name: "e女神のカフェテラス 269ver",
  nameKana: "いーめがみのかふぇてらすにーろくきゅうばーじょん",
  aliases: ["女神のカフェテラス269", "女神のカフェテラス 269", "めがカフェ269", "女神のカフェテラス ライトミドル", "女神のカフェテラス新台"],
  manufacturer: { id: "jfj", name: "JFJ" },
  releaseYear: 2027,
  releaseDate: "2027-01-12",
  category: "スマパチ（ラッキートリガー）",

  spinsPer1000Yen: 16,
  baseStateId: "normal",

  highlights:
    "1/269で、図柄揃いの約40%が女神の交響曲TIME（100回・継続約75%）へ。RUSH中の当たりは約2000個以上が約75%と重く、約3000個の当たりは吐息CHANCEの成功で出玉が上乗せされる（上乗せは未実装）。",

  rules: [
    "通常時の大当たり確率：1/269",
    "女神の交響曲TIME中の大当たり確率：約1/73（電チューロング開放確率）",
    "女神の交響曲TIME：100回、継続率約75%",
    "通常時の振り分け（ヘソ入賞時）：約300個で女神の交響曲TIMEへが約40%、約300個で通常のままが約60%",
    "女神の交響曲TIME中の振り分け（電チュー入賞時）：約1000個が約25%、約2000個が約50%、約3000個+α（+αは未実装）が約25%",
    "女神の交響曲TIMEを全部外すと通常へ",
    "TERRACE CHARGE・まるっと爆乗せは、発生率の記載が無いため未実装",
  ],

  states: {
    normal: {
      id: "normal",
      label: "通常",
      mode: "countUp",
      maxAttempts: null,
      probability: 1 / 269,
      actionLabel: "START",
      theme: "normal",
      accruesInvestment: true,
      isBaseState: true,
      isRushEntry: false,
      onHit: {
        outcomes: [
          { weight: 0.6, rounds: 1, roundsUnknown: true, balls: 300, nextState: "normal", tag: "toNormal" },
          { weight: 0.4, rounds: 1, roundsUnknown: true, balls: 300, nextState: "rush", tag: "toRush" },
        ],
      },
      onExhausted: null,
    },

    rush: {
      id: "rush",
      label: "女神の交響曲TIME",
      mode: "countDown",
      maxAttempts: 100,
      probability: 1 / 73,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          { weight: 0.25, rounds: 1, roundsUnknown: true, balls: 1000, nextState: "rush", tag: "r1000" },
          { weight: 0.5, rounds: 1, roundsUnknown: true, balls: 2000, nextState: "rush", tag: "r2000" },
          { weight: 0.25, rounds: 1, roundsUnknown: true, balls: 3000, nextState: "rush", tag: "r3000", resultNote: "約3000個+α" },
        ],
      },
      onExhausted: { nextState: "normal", tag: "rushEnd", resultLabel: "女神の交響曲TIME終了" },
    },
  },

  distributionTables: {},

  payoutTable: { 1: 300 },
});
