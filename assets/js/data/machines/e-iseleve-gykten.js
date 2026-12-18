// 第130号機: eいせれべ逆転劇への道ver.（2026年 FUJI（藤商事） スマパチ/ラッキートリガー）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/e_iseleve_gykten/、2026-12-17更新版）。
// 大当り振り分けは、同ページに掲載されている3枚の円グラフ画像（通常時・逆転劇への道中・
// RUSH中）とゲームフロー図（e_iseleve_gykten_gameflow.png）をダウンロードし、Readツールで
// 直接読み取った数値。スペック表の数値は同ページの表から取った。
//
// スペック表:
//   図柄揃い確率（通常時）1/399（※大当たり確率は1/348）
//   当選確率（RUSH中）1/72.8（電チューロング開放確率）
//   逆転劇への道突入率 約40% ／ RUSH抽選回数 100回 ／ RUSH継続率 約75%
//   時短回数 0回 or 100回 ／ 10カウント ／ 賞球 1&5&15
//   払い出し個数 約6000個（特図2大当り4回分の合計）／約3000個（同2回分）／約200個
//
// ヘソ入賞時（特図1・通常時）の振り分け（円グラフ「通常時」）:
//   ・約200個→通常時（時短なし）：約60%
//   ・約200個→逆転劇への道：約40%
// 逆転劇への道中（特図2・電チュー入賞時）の振り分け（円グラフ「逆転劇への道中」）:
//   ・約3000個→通常時（時短なし）：約50%
//   ・約6000個→RUSH（ST100回）：約50%
// RUSH中（特図2・電チュー入賞時）の振り分け（円グラフ「RUSH中」）:
//   ・約6000個+α→RUSH（ST100回）：約5%
//   ・約3000個→RUSH（ST100回）：約95%
//
// 【通常時の確率は図柄揃い確率1/399を使う】
// 円グラフとゲームフロー図が「図柄揃い」を起点にしているため、通常時の抽選には
// 図柄揃い確率1/399を使った（e-danberu2.js・e-assaultlily.jsと同じ扱い）。
//
// 【逆転劇への道は1回で結果が出る】
// 円グラフ「逆転劇への道中」は電チュー入賞時の当たりが約50%/約50%に分かれる形で、
// ハズレの枠が無い。ゲームフロー図も「成功率約50%」で、失敗しても約3000個を獲得して
// 通常時へ戻る流れになっている。そのため e-garo12.js の極限7500バトルと同じく
// probability:1（countUp）で表現した。
//
// 【RUSH終了後は通常時へ】
// スペック表の時短回数は「0回 or 100回」の2種類だけで、100回がRUSH（ST100回）にあたる。
// RUSHを抜けたあとに別の時短は無いため、消化しきると通常時へ戻す。
// 継続率の検算: 1-(1-1/72.8)^100 ≈ 74.9% が公表の「約75%」と一致する。
//
// 【ラウンド数は表示しない】
// ページにはラウンド数の記載が無く、出玉の個数だけが公表されているため、
// すべての当たりを roundsUnknown（R数非表示）にした。出玉は払い出し個数をそのまま使う
// （このページには実獲得個数の記載が無い。e-iseleve.js と同じ扱い）。
//
// 【「約6000個+α」の+αは含めない】
// RUSH中約5%の「約6000個+α」は「特図2大当り4回分以上の出玉の合計値」と注記されているが、
// 上乗せ量の内訳は公表されていない。+αを含めない約6000個で実装した（e-bluelock.js と同じ扱い。
// 出玉はやや少なめに出る）。
window.PachiSim = window.PachiSim || {};

PachiSim.machineRegistry.register({
  id: "e-iseleve-gykten",
  slug: "e-iseleve-gykten",
  name: "eいせれべ逆転劇への道ver.",
  nameKana: "いーいせれべぎゃくてんげきへのみちばーじょん",
  aliases: ["いせれべ逆転劇", "いせれべ逆転劇への道", "逆転劇への道", "いせれべ2", "いせれべ新台"],
  manufacturer: { id: "fuji", name: "FUJI（藤商事）" },
  releaseYear: 2026,
  releaseDate: "2026-12-21",
  category: "スマパチ（ラッキートリガー）",

  spinsPer1000Yen: 16,
  baseStateId: "normal",

  highlights: "通常時の図柄揃いの約40%で「逆転劇への道」へ進み、そこで約50%を勝ち取れば約6000個を持ってRUSHへ。負けても約3000個は手に入る。RUSHはST100回・継続約75%で、当たりの約95%が約3000個、約5%が約6000個+αと、1回ごとの出玉が大きい。",
  rules: [
    "通常時の図柄揃い確率：1/399（大当たり確率は1/348）",
    "RUSH中の当選確率：1/72.8（電チューロング開放確率）",
    "RUSH：ST100回、継続率約75%",
    "逆転劇への道突入率：約40%",
    "通常時の振り分け（ヘソ入賞時）：約200個で通常のままが約60%、約200個で逆転劇への道へが約40%",
    "逆転劇への道中の振り分け（電チュー入賞時）：約3000個で通常へが約50%、約6000個でRUSHへが約50%",
    "RUSH中の振り分け（電チュー入賞時）：約3000個が約95%、約6000個+α（+αは未実装）が約5%（いずれもRUSH継続）",
    "RUSHを全部外すと通常へ",
  ],

  states: {
    normal: {
      id: "normal",
      label: "通常",
      mode: "countUp",
      maxAttempts: null,
      probability: 1 / 399,
      actionLabel: "START",
      theme: "normal",
      accruesInvestment: true,
      isBaseState: true,
      isRushEntry: false,
      onHit: {
        outcomes: [
          { weight: 0.6, rounds: 1, roundsUnknown: true, balls: 200, nextState: "normal", tag: "toNormal" },
          {
            weight: 0.4,
            rounds: 1,
            roundsUnknown: true,
            balls: 200,
            nextState: "gyakuten",
            tag: "toGyakuten",
            resultNote: "逆転劇への道",
          },
        ],
      },
      onExhausted: null,
    },

    gyakuten: {
      id: "gyakuten",
      label: "逆転劇への道",
      mode: "countUp",
      maxAttempts: null,
      probability: 1,
      actionLabel: "START",
      theme: "chance",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: false,
      onHit: {
        outcomes: [
          { weight: 0.5, rounds: 1, roundsUnknown: true, balls: 3000, nextState: "normal", tag: "gyakutenFail" },
          {
            weight: 0.5,
            rounds: 1,
            roundsUnknown: true,
            balls: 6000,
            nextState: "rush",
            tag: "gyakutenSuccess",
            resultNote: "逆転劇BONUS 6000",
          },
        ],
      },
      onExhausted: null,
    },

    rush: {
      id: "rush",
      label: "RUSH",
      mode: "countDown",
      maxAttempts: 100,
      probability: 1 / 72.8,
      actionLabel: "START",
      theme: "rush",
      accruesInvestment: false,
      isBaseState: false,
      isRushEntry: true,
      onHit: {
        outcomes: [
          { weight: 0.95, rounds: 1, roundsUnknown: true, balls: 3000, nextState: "rush", tag: "rush3000" },
          {
            weight: 0.05,
            rounds: 1,
            roundsUnknown: true,
            balls: 6000,
            nextState: "rush",
            tag: "rush6000",
            resultNote: "約6000個+α",
          },
        ],
      },
      onExhausted: { nextState: "normal", tag: "rushEnd", resultLabel: "RUSH終了" },
    },
  },

  distributionTables: {},

  payoutTable: { 1: 200 },
});
