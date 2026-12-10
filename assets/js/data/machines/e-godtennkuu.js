// eミリオンゴッド-天空の雷撃-
// （2026年12月7日導入 MACY（メーシー） スマパチ/ラッキートリガー/二種）
//
// 情報源: 1geki.jp（https://1geki.jp/pachinko/e_godtennkuu/、最終更新日2026年12月04日）。
// 型式名 eミリオンゴッド3CHB（検定番号6P0233）。スペック表と本文はWebFetchで取得し、
// 振り分けは同ページの円グラフ画像5枚（e_godtennkuu_en1〜en5）とゲームフロー図
// （e_godtennkuu_gameflow）を images.1geki.jp から取得し、Readツールで直接読み取った。
//
// 基本スペック（本文のスペック表）:
//   合算確率（通常時）1/259.0（図柄揃い1/1236.5とANGEL BONUS 1/327.6の合算）
//   図柄揃い確率（GG中）1/73.6
//   GG突入確率 ノーマルモード時1/1998.0 ／ HIGHモード時1/1213.6 ／ HEAVENモード時1/259.0
//   GG回数（時短回数）100回 or 10000回、GG継続率 約75%（ST100回転の継続率）
//   ラウンド 10R/2R ／ 払い出し(実獲得) 10R 約1500個(約1400個)・2R 約300個(約280個)
//   賞球数 1&5&15
//   円グラフの注記: 表記の出玉は払い出し個数（3000個は1500個×2、6000個は1500個×4）
//
// ヘソ入賞時の振り分け:
//  ノーマルモード（en2「通常時(ノーマルモード)」。en1「通常時」はHIGH 51.4%とHEAVEN 7.9%を
//  「チャンスモード 59.3%」にまとめた同じ内訳なので、モードを分けて持つこちらを採用）:
//   ・図柄揃い 約3000個＋1G連 → GG(ST100回)：0.8%
//   ・図柄揃い 約3000個 → GG(ST100回)：11.7%
//   ・図柄揃い 約3000個（GGなし）：8.4%（ゲームフロー図「3000個＋ジャッジ成功でLT!」の失敗側）
//   ・ANGEL BONUS 約300個 → 通常：19.4%
//   ・ANGEL BONUS 約300個 → HIGHモード：51.4%
//   ・ANGEL BONUS 約300個 → HEAVENモード：7.9%
//   ・ANGEL BONUS 約300個 → GG(ST100回)：0.4%
//   （合計100.0%。GG行き 0.8+11.7+0.4=12.9% で本文の「12.9%でGGへ突入」と一致）
//  HIGHモード（en3）:
//   ・図柄揃い 約3000個＋1G連 → GG：0.8% ／ 図柄揃い 約3000個 → GG：20.1%
//   ・ANGEL BONUS 約300個 → GG：0.4% ／ ANGEL BONUS 約300個 → HEAVENモード：78.7%
//   （GG行き 21.3% = 1/259.0÷1/1213.6 と一致）
//  HEAVENモード（en4）:
//   ・図柄揃い 約3000個＋1G連 → GG：0.8% ／ 図柄揃い 約3000個 → GG：20.1%
//   ・ANGEL BONUS 約300個 → GG：79.1%（GG行き100% = 1/259.0÷1/259.0 と一致）
// 電チュー入賞時（en5「GG(LT)中」）:
//   ・約3000個 → GG(ST100回)：93.5%
//   ・約3000個＋1G連（6000個〜）：6.5%
//   検算: 1-(1-1/73.6)^100 ≈ 74.5%（公表の継続率約75%と一致）
//
// 【状態の組み立て】
// ・HIGH/HEAVENモードは本文「50回転滞在」から countDown 50回、抜けたら通常へ。
// ・「＋1G連」は、スペック表の「GG回数 100回 or 10000回」の10000回側として、時短10000回
//   （1/73.6なので次の当たりが事実上確定）の状態 gg1g で表した。gg1g中の当たりはGG中と
//   同じ振り分けなので、6000個のあとさらに1G連が重なることもある（図の「6000個〜」）。
// 【迷った箇所】
// ・HIGH/HEAVENモード中が左打ち（電サポなし）かどうかは本文に記載が無い。当たり確率が通常時と
//   同じ1/259.0なので左打ちの通常状態として扱い、玉は通常時と同じペースで減るようにした。
// ・「SUPER HEAVEN（LT突入濃厚）」は移行条件・確率の記載が無いため実装していない。
// 【出玉は「実獲得個数」を採用】約300個→280個、約3000個(1500×2)→2800個。
//   displayRounds は約3000個を10R×2=20R として表示する。
// 【spinsPer1000Yen】デカヘソ等の記載が無いため既定値16のまま。
window.PachiSim = window.PachiSim || {};

(function () {
  // GG中・1G連中の当たり（電チュー入賞時、en5）
  const ggOutcomes = [
    { weight: 0.935, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg", tag: "gg3000", resultNote: "約3000個・GG継続" },
    { weight: 0.065, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg1g", tag: "gg3000plus1g", resultNote: "約3000個＋1G連" },
  ];

  PachiSim.machineRegistry.register({
    id: "e-godtennkuu",
    slug: "e-godtennkuu",
    name: "eミリオンゴッド-天空の雷撃-",
    nameKana: "いーみりおんごっど てんくうのらいげき",
    aliases: ["ゴッド天空", "ミリオンゴッド天空", "ミリゴ天空", "ミリオンゴッド", "ゴッド", "天空の雷撃", "GOD GAME", "GG"],
    manufacturer: { id: "macy", name: "MACY（メーシー）" },
    releaseYear: 2026,
    releaseDate: "2026-12-07",
    category: "スマパチ（ラッキートリガー・二種）",

    spinsPer1000Yen: 16,
    baseStateId: "normal",

    highlights:
      "通常時は図柄揃いかANGEL BONUSでGOD GAME（GG）を目指す。ANGEL BONUSの多くはHIGH・HEAVENのチャンスモードへつながり、HEAVENモード中の当たりはすべてGGへ。GGはST100回・継続率約75%で、当たりはALL約3000個。6.5%で1G連が付いて6000個以上になる。",
    rules: [
      "通常時大当り確率：1/259.0（図柄揃い1/1236.5とANGEL BONUS 1/327.6の合算）",
      "GOD GAME（GG）中大当り確率：1/73.6",
      "GG：ST100回、継続率約75%",
      "GG突入率：ノーマルモードの大当りの12.9%、HIGHモードの大当りの21.3%、HEAVENモードの大当りの100%",
      "HIGHモード・HEAVENモード：50回転滞在し、当たらなければ通常へ",
      "ノーマルモードの大当り振り分け（ヘソ入賞時）：図柄揃い・約3000個（実獲得約2800個）＋1G連でGGへが0.8%、図柄揃い・約3000個でGGへが11.7%、図柄揃い・約3000個で通常へが8.4%、ANGEL BONUS・約300個（実獲得約280個）で通常へが19.4%、ANGEL BONUS・約300個でHIGHモードへが51.4%、ANGEL BONUS・約300個でHEAVENモードへが7.9%、ANGEL BONUS・約300個でGGへが0.4%",
      "HIGHモードの大当り振り分け（ヘソ入賞時）：図柄揃い・約3000個＋1G連でGGへが0.8%、図柄揃い・約3000個でGGへが20.1%、ANGEL BONUS・約300個でGGへが0.4%、ANGEL BONUS・約300個でHEAVENモードへが78.7%",
      "HEAVENモードの大当り振り分け（ヘソ入賞時）：図柄揃い・約3000個＋1G連でGGへが0.8%、図柄揃い・約3000個でGGへが20.1%、ANGEL BONUS・約300個でGGへが79.1%",
      "GG中の当選振り分け（電チュー入賞時）：約3000個（実獲得約2800個）でGG継続が93.5%、約3000個＋1G連（合計6000個〜）が6.5%",
      "約3000個は1500個（10R）×2、6000個は1500個×4の払い出し個数",
      "SUPER HEAVEN（LT突入濃厚）は移行条件が非公表のため未実装",
    ],

    states: {
      normal: {
        id: "normal",
        label: "通常（ノーマルモード）",
        mode: "countUp",
        maxAttempts: null,
        probability: 1 / 259.0,
        actionLabel: "START",
        theme: "normal",
        accruesInvestment: true,
        isBaseState: true,
        isRushEntry: false,
        onHit: {
          outcomes: [
            { weight: 0.008, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg1g", tag: "big1g", resultNote: "図柄揃い・GG＋1G連" },
            { weight: 0.117, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg", tag: "bigToGG", resultNote: "図柄揃い・GOD GAME" },
            { weight: 0.084, rounds: 10, displayRounds: 20, balls: 2800, nextState: "normal", tag: "bigToNormal", resultNote: "図柄揃い" },
            { weight: 0.194, rounds: 2, balls: 280, nextState: "normal", tag: "angelToNormal", resultNote: "ANGEL BONUS" },
            { weight: 0.514, rounds: 2, balls: 280, nextState: "high", tag: "angelToHigh", resultNote: "ANGEL BONUS・HIGHモード" },
            { weight: 0.079, rounds: 2, balls: 280, nextState: "heaven", tag: "angelToHeaven", resultNote: "ANGEL BONUS・HEAVENモード" },
            { weight: 0.004, rounds: 2, balls: 280, nextState: "gg", tag: "angelToGG", resultNote: "ANGEL BONUS・GOD GAME" },
          ],
        },
        onExhausted: null,
      },

      high: {
        id: "high",
        label: "HIGHモード（50回）",
        mode: "countDown",
        maxAttempts: 50,
        probability: 1 / 259.0,
        actionLabel: "START",
        theme: "chance",
        accruesInvestment: true,
        isBaseState: false,
        isRushEntry: false,
        onHit: {
          outcomes: [
            { weight: 0.008, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg1g", tag: "big1g", resultNote: "図柄揃い・GG＋1G連" },
            { weight: 0.201, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg", tag: "bigToGG", resultNote: "図柄揃い・GOD GAME" },
            { weight: 0.004, rounds: 2, balls: 280, nextState: "gg", tag: "angelToGG", resultNote: "ANGEL BONUS・GOD GAME" },
            { weight: 0.787, rounds: 2, balls: 280, nextState: "heaven", tag: "angelToHeaven", resultNote: "ANGEL BONUS・HEAVENモード" },
          ],
        },
        onExhausted: { nextState: "normal", tag: "highEnd", resultLabel: "HIGHモード終了" },
      },

      heaven: {
        id: "heaven",
        label: "HEAVENモード（50回）",
        mode: "countDown",
        maxAttempts: 50,
        probability: 1 / 259.0,
        actionLabel: "START",
        theme: "chance",
        accruesInvestment: true,
        isBaseState: false,
        isRushEntry: false,
        onHit: {
          outcomes: [
            { weight: 0.008, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg1g", tag: "big1g", resultNote: "図柄揃い・GG＋1G連" },
            { weight: 0.201, rounds: 10, displayRounds: 20, balls: 2800, nextState: "gg", tag: "bigToGG", resultNote: "図柄揃い・GOD GAME" },
            { weight: 0.791, rounds: 2, balls: 280, nextState: "gg", tag: "angelToGG", resultNote: "ANGEL BONUS・GOD GAME" },
          ],
        },
        onExhausted: { nextState: "normal", tag: "heavenEnd", resultLabel: "HEAVENモード終了" },
      },

      gg: {
        id: "gg",
        label: "GOD GAME（ST100回）",
        mode: "countDown",
        maxAttempts: 100,
        probability: 1 / 73.6,
        actionLabel: "START",
        theme: "rush",
        accruesInvestment: false,
        isBaseState: false,
        isRushEntry: true,
        onHit: { outcomes: ggOutcomes },
        onExhausted: { nextState: "normal", tag: "ggEnd", resultLabel: "GOD GAME終了" },
      },

      gg1g: {
        id: "gg1g",
        label: "GOD GAME（1G連）",
        mode: "countDown",
        maxAttempts: 10000,
        probability: 1 / 73.6,
        actionLabel: "START",
        theme: "rush",
        accruesInvestment: false,
        isBaseState: false,
        isRushEntry: true,
        onHit: { outcomes: ggOutcomes },
        onExhausted: { nextState: "normal", tag: "gg1gEnd", resultLabel: "GOD GAME終了" },
      },
    },

    distributionTables: {},

    payoutTable: { 10: 1400, 2: 280 },
  });
})();
