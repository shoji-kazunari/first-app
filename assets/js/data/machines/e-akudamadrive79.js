// 第131号機: eアクダマドライブ79ver.（2027年1月4日導入 SANYO（三洋物産） スマパチ/甘デジ/一種二種混合機）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/e_akudamadrive79/、最終更新日 2026年12月22日）。
// スペック表・各状態の表の文字と、同ページの円グラフ画像3枚（e_akudamadrive79_en1〜en3）と
// ゲームフロー図（e_akudamadrive79_gameflow）をダウンロードしてReadツールで直接読み取った。
//
// 大当たり確率（スペック表）:
//   ・通常時/突破チャレンジ/残保留 約1/79.9
//   ・アクダマドライブ 約1/76.4
// 振り分け（円グラフ3枚。どれも1パターンのみの100%）:
//   ・通常時（ヘソ・特図1）: 4R大当り 約360個 → 突破チャレンジ（ST36回）100%
//   ・突破チャレンジ中/残保留（電チュー・特図2）: 4R大当り 約360個 → アクダマドライブ（ST100回）100%
//   ・アクダマドライブ中（電チュー・特図2）: 4R大当り×2 約720個 → アクダマドライブ（ST100回）100%
//     （円グラフの注記「※2 RUSH「アクダマドライブ」100回中の特図2当たりに限る」。
//       ST100回を消化しきった後の残保留での当たりは、上の「突破チャレンジ中/残保留」の側＝約360個）
//
// 【残保留を独立した状態にした理由】
// 継続率の注記がそれぞれ次のとおり内訳まで書かれている:
//   ※1 ST36回での継続率約36.4%+残保留4個での継続率約4.9%（トータル約39.6%）
//   ※2 ST100回での継続率約73.2%＋残保留4個での継続率約4.9%（トータル約74.5%）
// 素の計算で 1-(1-1/79.9)^36≈36.5%、1-(1-1/79.9)^4≈4.9%、1-(1-1/76.4)^100≈73.2% と一致する。
// 残保留は確率がRUSH中の1/76.4ではなく1/79.9で、出玉も約720個ではなく約360個になるため、
// ST回数に4を足すのではなく、pa-momotetsu.js と同じく「ST→残保留4個のcountDown→通常」と
// 状態を分けた。突破チャレンジ後とアクダマドライブ後の残保留は、確率・出玉・移行先が同じ
// （「※ 残保留での大当たり後は「アクダマドライブ」に突入」）ので1つの状態を共有する。
// 時短回数は「36回 or 100回」のみで、ST消化後に別の時短は無いため、残保留で外れれば通常へ。
//
// 【出玉は「実獲得個数」を採用】（e-akudamadrive.js と同じ方針）
// 表の「払い出し個数（実獲得個数）」: 4R 約360個（約320個）、4R×2 約720個（約640個）。
//
// 【検算】RUSH突入時の期待出玉は公表「約2790個（RUSH突入までの約720個を含む）」。
// 払い出し個数で、RUSHのST中当選q=0.732・残保留での当選z=0.049として
// 期待値 E=(q×720 + (1-q)×z×360)/(1-q-(1-q)×z)≈2086、これに突入までの720を足すと約2806個で、
// 公表とおおむね一致する。
//
// 【spinsPer1000Yen】ボーダーは「現在調査中」で、デカヘソ等の「回る」記載も無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

PachiSim.machineRegistry.register({
  id: "e-akudamadrive79",
  slug: "e-akudamadrive79",
  name: "eアクダマドライブ79ver.",
  nameKana: "いーあくだまどらいぶななじゅうきゅうばーじょん",
  aliases: ["アクダマドライブ79", "アクダマ79", "アクダマドライブ甘", "アクダマ甘", "eアクダマドライブ79", "アクダマドライブ 甘デジ"],
  manufacturer: { id: "sanyo-bussan", name: "SANYO（三洋物産）" },
  releaseYear: 2027,
  releaseDate: "2027-01-04",
  category: "パチンコ（スマパチ・甘デジ・一種二種混合機）",

  spinsPer1000Yen: 16,
  baseStateId: "normal",

  highlights:
    "1/79.9の甘デジで、初当たりは全部ST36回の突破チャレンジへ。ここを約40%で抜ければRUSH「アクダマドライブ」（ST100回・継続約75%）で、RUSH中の当たりはすべて約720個。ST後の残保留4個でも引き戻しがあり、残保留で当たればRUSHへ入る。",

  rules: [
    "通常時・突破チャレンジ・残保留の大当たり確率：約1/79.9",
    "アクダマドライブ中の大当たり確率：約1/76.4",
    "突破チャレンジ：ST36回、成功率約40%（残保留4個込み）",
    "アクダマドライブ：ST100回、継続率約75%（残保留4個込み）",
    "通常時の振り分け（ヘソ入賞時）：4R・実獲得約320個で突破チャレンジへが100%",
    "突破チャレンジ中・残保留の振り分け：4R・実獲得約320個でアクダマドライブへが100%",
    "アクダマドライブ中の振り分け：4R×2・実獲得約640個で継続が100%",
    "STを消化しきると残保留4個（約1/79.9）。そこで外れれば通常へ",
  ],

  states: {
    normal: {
      id: "normal",
      label: "通常",
      mode: "countUp",
      maxAttempts: null,
      probability: 1 / 79.9,
      actionLabel: "START",
      theme: "normal",
      accruesInvestment: true,
      isBaseState: true,
      isRushEntry: false,
      onHit: {
        outcomes: [
          {
            weight: 1,
            rounds: 4,
            balls: 320,
            nextState: "toppa",
            tag: "toToppa",
            resultNote: "突破チャレンジ",
          },
        ],
      },
      onExhausted: null,
    },

    toppa: {
      id: "toppa",
      label: "突破チャレンジ",
      mode: "countDown",
      maxAttempts: 36,
      probability: 1 / 79.9,
      actionLabel: "START",
      theme: "chance",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: false,
      onHit: {
        outcomes: [
          {
            weight: 1,
            rounds: 4,
            balls: 320,
            nextState: "rush",
            tag: "toppaSuccess",
            resultNote: "アクダマドライブ突入",
          },
        ],
      },
      onExhausted: { nextState: "zanHoryu", tag: "toppaEnd", resultLabel: "突破チャレンジ終了・残保留4個へ" },
    },

    rush: {
      id: "rush",
      label: "アクダマドライブ",
      mode: "countDown",
      maxAttempts: 100,
      probability: 1 / 76.4,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          {
            weight: 1,
            rounds: 4,
            displayRounds: 8,
            balls: 640,
            nextState: "rush",
            tag: "continue",
          },
        ],
      },
      onExhausted: { nextState: "zanHoryu", tag: "rushEnd", resultLabel: "アクダマドライブ終了・残保留4個へ" },
    },

    zanHoryu: {
      id: "zanHoryu",
      label: "残保留4個",
      mode: "countDown",
      maxAttempts: 4,
      probability: 1 / 79.9,
      actionLabel: "START",
      theme: "chance",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: false,
      onHit: {
        outcomes: [
          {
            weight: 1,
            rounds: 4,
            balls: 320,
            nextState: "rush",
            tag: "zanToRush",
            resultNote: "アクダマドライブ突入",
          },
        ],
      },
      onExhausted: { nextState: "normal", tag: "zanEnd", resultLabel: "残保留終了" },
    },
  },

  distributionTables: {},

  payoutTable: { 4: 320 },
});
